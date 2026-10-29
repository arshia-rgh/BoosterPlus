//go:build integration

package integration

import (
	"encoding/json"
	"slices"
	"strings"
	"testing"
	"time"

	"entgo.io/ent/dialect"
	entsql "entgo.io/ent/dialect/sql"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/mediavideo"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
)

// MEDIA202 §15 scenario 10: the migrated schema-56 database passes the actual
// API/worker startup readiness, pre-existing media rows and listing releases
// decode unchanged, the new uniqueness fences hold and Down stays forward-only.
func TestMediaVideoMigrationStartupReadinessAndLegacyRows(t *testing.T) {
	db := testDB(t)
	r := runner(t, db)
	ctx := t.Context()
	if err := r.Apply(ctx, 55); err != nil {
		t.Fatal(err)
	}
	user, thread, message := uuid.NewString(), uuid.NewString(), uuid.NewString()
	unbound, attached, cover, gallery := uuid.NewString(), uuid.NewString(), uuid.NewString(), uuid.NewString()
	for _, row := range []struct {
		id      string
		message any
	}{{unbound, nil}, {attached, message}} {
		executeSQL(t, db, "INSERT INTO media_files (id,user_id,conversation_id,visibility,request_key,request_hash,checksum,size,content_type,state,message_id,clean_content_type,clean_checksum,clean_size,expires_at,created_at,updated_at) VALUES (?,?,?,'public',?,?,?,64,'image/png','ready',?,'image/png',?,60,'2026-10-30 09:00:00.000000',UTC_TIMESTAMP(6),UTC_TIMESTAMP(6))", row.id, user, thread, uuid.NewString(), strings.Repeat("a", 64), strings.Repeat("b", 64), row.message, strings.Repeat("c", 64))
	}
	release, listing := uuid.NewString(), uuid.NewString()
	legacy := `{"title":"Legacy synthetic account","description":"Synthetic","region":"Region","rank":"Rank","attributes":[],"media_ids":["` + gallery + `","` + cover + `"],"cover_media_id":"` + cover + `","currency":"USD","amount_minor":"1234","sale_terms":"Terms","transfer_requirements":"Transfer","dispute_terms":"Disputes","acknowledgement_terms":"Acknowledge","dispute_hours":168,"delivery_min_hours":1,"delivery_max_hours":24}`
	executeSQL(t, db, "INSERT INTO account_listing_releases (id,listing_id,version,data,created_by,created_at) VALUES (?,?,2,?,?,UTC_TIMESTAMP(6))", release, listing, legacy, user)
	snapshot := func() []string {
		t.Helper()
		var out []string
		read := func(query string) {
			rows, err := db.QueryContext(ctx, query)
			if err != nil {
				t.Fatal(err)
			}
			defer func() {
				if closeErr := rows.Close(); closeErr != nil {
					t.Error(closeErr)
				}
			}()
			for rows.Next() {
				var value string
				if err = rows.Scan(&value); err != nil {
					t.Fatal(err)
				}
				out = append(out, value)
			}
			if err = rows.Err(); err != nil {
				t.Fatal(err)
			}
		}
		for _, query := range []string{
			"SELECT CONCAT_WS('|',id,user_id,conversation_id,state,COALESCE(message_id,''),checksum,clean_checksum,clean_size,CAST(expires_at AS CHAR)) FROM media_files ORDER BY id",
			"SELECT CAST(data AS CHAR) FROM account_listing_releases ORDER BY id",
		} {
			read(query)
		}
		return out
	}
	before := snapshot()
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("schema55 must not start a schema56 application")
	}
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal("migrated media must pass actual API/worker startup readiness:", err)
	}
	if after := snapshot(); !slices.Equal(before, after) {
		t.Fatal("migration changed pre-existing media rows or listing releases")
	}
	client := ent.NewClient(ent.Driver(entsql.OpenDB(dialect.MySQL, db)))
	for _, id := range []string{unbound, attached} {
		file, err := client.MediaFile.Get(ctx, id)
		if err != nil {
			t.Fatal("pre-existing media row must decode", err)
		}
		if file.SubmissionID != nil || file.Slot != nil || file.CurrentSlot != nil || file.BoundAt != nil || !file.ExpiresAt.Equal(time.Date(2026, 10, 30, 9, 0, 0, 0, time.UTC)) {
			t.Fatal("pre-existing media gained slot state")
		}
	}
	stored, err := client.AccountListingRelease.Get(ctx, release)
	if err != nil {
		t.Fatal(err)
	}
	raw, err := json.Marshal(stored.Data)
	if err != nil {
		t.Fatal(err)
	}
	var product resale.Product
	if err = json.Unmarshal(raw, &product); err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(product.MediaIDs, []string{gallery, cover}) || product.CoverMediaID != cover || product.ThumbnailID != "" || product.PictureIDs != nil || product.VideoID != "" {
		t.Fatal("legacy listing release decoded differently")
	}
	// Ent maps the new table, including JSON chunk lists and the nullable edit plan.
	now := time.Now().UTC().Truncate(time.Microsecond)
	submission := uuid.NewString()
	video, err := client.MediaVideo.Create().SetUserID(user).SetPurpose(mediavideo.PurposeSeller).SetSubmissionID(submission).SetCurrentSlot("video").SetRequestKey(uuid.NewString()).SetRequestHash(strings.Repeat("f", 64)).SetDeclaredType("video/quicktime").SetSize(70000).SetChunkCount(2).SetChunkChecksums([]string{strings.Repeat("1", 64), strings.Repeat("2", 64)}).SetReceived("10").SetCleanChecksums([]string{}).SetEdits([][]int64{{40, 4, 1}, {44, 12, 0}}).SetExpiresAt(now.Add(24 * time.Hour)).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	read, err := client.MediaVideo.Get(ctx, video.ID)
	if err != nil || read.State != mediavideo.StatePending || read.Stage != mediavideo.StageValidate || !slices.Equal(read.ChunkChecksums, video.ChunkChecksums) || len(read.Edits) != 2 || read.Edits[0][2] != 1 || read.BoundAt != nil || read.PurgedAt != nil {
		t.Fatal("media_videos does not round-trip through Ent", err)
	}
	if _, err = client.MediaVideo.Create().SetUserID(user).SetPurpose(mediavideo.PurposeSeller).SetSubmissionID(submission).SetCurrentSlot("video").SetRequestKey(uuid.NewString()).SetRequestHash(strings.Repeat("f", 64)).SetDeclaredType("video/mp4").SetSize(1).SetChunkCount(1).SetChunkChecksums([]string{strings.Repeat("3", 64)}).SetReceived("0").SetCleanChecksums([]string{}).SetExpiresAt(now).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx); err == nil {
		t.Fatal("two current videos in one submission slot")
	}
	if _, err = client.MediaVideo.Create().SetUserID(user).SetPurpose(mediavideo.PurposeSeller).SetSubmissionID(submission).SetRequestKey(video.RequestKey).SetRequestHash(strings.Repeat("f", 64)).SetDeclaredType("video/mp4").SetSize(1).SetChunkCount(1).SetChunkChecksums([]string{strings.Repeat("3", 64)}).SetReceived("0").SetCleanChecksums([]string{}).SetExpiresAt(now).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx); err == nil {
		t.Fatal("a reused request key created a second video")
	}
	slot := func(id string, current any) error {
		_, e := db.ExecContext(ctx, "INSERT INTO media_files (id,user_id,conversation_id,visibility,request_key,request_hash,checksum,size,content_type,state,expires_at,created_at,updated_at,submission_id,slot,current_slot,bound_at) VALUES (?,?,?,'public',?,?,?,64,'image/png','ready','2100-01-01 00:00:00',UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),?,'profile',?,UTC_TIMESTAMP(6))", id, user, thread, uuid.NewString(), strings.Repeat("a", 64), strings.Repeat("b", 64), submission, current)
		return e
	}
	if err = slot(uuid.NewString(), "profile"); err != nil {
		t.Fatal(err)
	}
	if err = slot(uuid.NewString(), "profile"); err == nil {
		t.Fatal("two current pictures in one submission slot")
	}
	for range 2 {
		if err = slot(uuid.NewString(), nil); err != nil {
			t.Fatal("superseded pictures must not conflict", err)
		}
	}
	if err = r.Down(ctx, 1); err == nil || !strings.Contains(err.Error(), "forward-only") {
		t.Fatal("submission media slots and videos must be forward-only:", err)
	}
}
