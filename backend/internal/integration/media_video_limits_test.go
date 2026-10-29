//go:build integration

package integration

import (
	"bytes"
	"fmt"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/mediavideo"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
)

// MEDIA202 §15 scenario 9: size/chunk bounds, pending, per-user and global
// byte caps through the real routes, the chunk-0 format check, and a chunk
// throttle bucket that never consumes the image media-bytes budget.
func TestMediaVideoLimitsQuotasAndIndependentChunkBucket(t *testing.T) {
	f := submissionDB(t)
	ctx := t.Context()
	type seller struct {
		client     *portalClient
		principal  *identity.Principal
		submission string
		thread     string
	}
	_, adminPending := f.auth.staffLogin(t, "limits-admin@example.test", identity.RoleAdmin)
	_, _, adminToken, admin := f.auth.enrollToken(t, adminPending)
	tokens := map[string]string{}
	principals := map[string]*identity.Principal{}
	for _, name := range []string{"pending", "bytes", "global", "format", "bucket"} {
		tokens[name], principals[name] = f.auth.login(t, "limits-"+name+"@example.test")
	}
	objects := videoObjects(t, f.auth.client)
	store := videoStore(f.auth, objects, &recordingScanner{})
	server := mediaServer(t, f.auth, store.Register)
	staff := newPortalClient(t, server, identity.PortalAdmin, adminToken)
	sellers := map[string]seller{}
	for name, token := range tokens {
		input := f.input
		input.RequestKey = uuid.NewString()
		v, err := f.intake.Create(ctx, principals[name], input)
		if err != nil {
			t.Fatal(err)
		}
		sellers[name] = seller{newPortalClient(t, server, identity.PortalCustomer, token), principals[name], v.Submission.ID, v.ConversationID}
	}
	m := syntheticMovie(t, movieSpec{size: 2*testVideoChunk + 9})
	intent := func(name string) media.VideoIntent {
		return videoIntent(m.data, "seller", sellers[name].submission)
	}
	expect := func(result httpResult, status int, code string) {
		t.Helper()
		if result.status != status || code != "" && decodeJSON[map[string]string](t, result)["code"] != code {
			t.Fatal("unexpected limit response", result.status, string(result.body))
		}
	}
	pending := sellers["pending"].client
	oversized := intent("pending")
	oversized.Size = media.MaxVideoBytes + 1
	expect(pending.json(http.MethodPost, "/api/v1/media/videos", oversized), http.StatusUnprocessableEntity, "media_invalid")
	tooMany := intent("pending")
	tooMany.Size = 64*testVideoChunk + 1
	tooMany.Chunks = nil
	for range 65 {
		tooMany.Chunks = append(tooMany.Chunks, intent("pending").Chunks[0])
	}
	expect(pending.json(http.MethodPost, "/api/v1/media/videos", tooMany), http.StatusUnprocessableEntity, "media_invalid")
	expect(staff.json(http.MethodPost, "/api/v1/admin/media/videos", intent("pending")), http.StatusForbidden, "")

	// Two unbound live uploads per seller; discarding one frees the slot.
	first := pending.json(http.MethodPost, "/api/v1/media/videos", intent("pending"))
	expect(first, http.StatusOK, "")
	expect(pending.json(http.MethodPost, "/api/v1/media/videos", intent("pending")), http.StatusOK, "")
	expect(pending.json(http.MethodPost, "/api/v1/media/videos", intent("pending")), http.StatusTooManyRequests, "media_limited")
	removed := pending.json(http.MethodPost, "/api/v1/media/videos/"+decodeJSON[media.VideoView](t, first).ID+"/remove", map[string]any{})
	expect(removed, http.StatusNoContent, "")
	expect(pending.json(http.MethodPost, "/api/v1/media/videos", intent("pending")), http.StatusOK, "")

	// Per-seller retained bytes (1 GiB) and the global video cap (40 GiB).
	now := time.Now().UTC()
	synthetic := func(user, purpose string, submission *string, size int64) string {
		t.Helper()
		create := f.auth.client.MediaVideo.Create().SetUserID(user).SetPurpose(mediavideo.Purpose(purpose)).SetRequestKey(uuid.NewString()).SetRequestHash(strings.Repeat("e", 64)).SetDeclaredType("video/mp4").SetSize(size).SetChunkCount(1).SetChunkChecksums([]string{strings.Repeat("0", 64)}).SetReceived("1").SetState(mediavideo.StateReady).SetCleanChecksums([]string{}).SetExpiresAt(now.Add(time.Hour)).SetBoundAt(now).SetCreatedAt(now).SetUpdatedAt(now)
		if submission != nil {
			create.SetSubmissionID(*submission)
		}
		row, err := create.Save(ctx)
		if err != nil {
			t.Fatal(err)
		}
		return row.ID
	}
	bytesSubmission := sellers["bytes"].submission
	synthetic(sellers["bytes"].principal.User.ID, "seller", &bytesSubmission, 1<<30-int64(len(m.data))+1)
	expect(sellers["bytes"].client.json(http.MethodPost, "/api/v1/media/videos", intent("bytes")), http.StatusTooManyRequests, "media_limited")
	global := synthetic(admin.User.ID, media.PurposeListing, nil, 40<<30-int64(len(m.data))+1)
	expect(sellers["global"].client.json(http.MethodPost, "/api/v1/media/videos", intent("global")), http.StatusTooManyRequests, "media_capacity")
	expect(staff.json(http.MethodPost, "/api/v1/admin/media/videos", videoIntent(m.data, media.PurposeNews, "")), http.StatusTooManyRequests, "media_capacity")
	executeSQL(t, f.auth.db, "DELETE FROM media_videos WHERE id=?", global)
	expect(sellers["global"].client.json(http.MethodPost, "/api/v1/media/videos", intent("global")), http.StatusOK, "")

	// Chunk 0 must start with an allowlisted ftyp box.
	notVideo := bytes.Repeat([]byte("x"), 2*testVideoChunk+9)
	refused := sellers["format"].client.json(http.MethodPost, "/api/v1/media/videos", videoIntent(notVideo, "seller", sellers["format"].submission))
	expect(refused, http.StatusOK, "")
	id := decodeJSON[media.VideoView](t, refused).ID
	put := sellers["format"].client.do(http.MethodPut, "/api/v1/media/videos/"+id+"/chunks/0/bytes", notVideo[:testVideoChunk], "application/octet-stream", nil)
	if put.status != http.StatusUnprocessableEntity || decodeJSON[map[string]string](t, put)["reject_code"] != "format" {
		t.Fatal("a non-video first chunk was accepted", put.status, string(put.body))
	}

	// 41 chunk PUTs exceed the 40/hour image bucket; an image upload still succeeds.
	bucket := sellers["bucket"]
	small := syntheticMovie(t, movieSpec{size: 2000})
	created := bucket.client.json(http.MethodPost, "/api/v1/media/videos", videoIntent(small.data, "seller", bucket.submission))
	expect(created, http.StatusOK, "")
	videoID := decodeJSON[media.VideoView](t, created).ID
	for i := range 41 {
		if got := bucket.client.do(http.MethodPut, fmt.Sprintf("/api/v1/media/videos/%s/chunks/0/bytes", videoID), small.data, "application/octet-stream", nil); got.status != http.StatusNoContent {
			t.Fatal("chunk PUT within the video bucket", i, got.status, string(got.body))
		}
	}
	image := bucket.client.json(http.MethodPost, "/api/v1/media", mediaIntent(bucket.thread, "public", imageBytes(t)))
	expect(image, http.StatusOK, "")
	if got := bucket.client.do(http.MethodPut, "/api/v1/media/"+decodeJSON[media.View](t, image).ID+"/bytes", imageBytes(t), "application/octet-stream", nil); got.status != http.StatusNoContent {
		t.Fatal("video chunks consumed the image media-bytes budget", got.status, string(got.body))
	}
}
