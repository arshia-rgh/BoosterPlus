//go:build integration

package integration

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/mediafile"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/mediavideo"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/conversations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/submissions"
)

func mediaIssue(err error, path string) bool {
	var invalid *catalog.Invalid
	if !errors.As(err, &invalid) {
		return false
	}
	for _, issue := range invalid.Issues {
		if issue.Path == path {
			return true
		}
	}
	return false
}

func slotView(files []media.SlotMedia, id string) (media.SlotMedia, bool) {
	for _, file := range files {
		if file.ID == id {
			return file, true
		}
	}
	return media.SlotMedia{}, false
}

// MEDIA202 §15 scenario 4 (rules): the submit rule, draft deletion versus
// needs_information supersession, the sentinel expiry and state fences.
func TestSubmissionMediaSlotsSubmitRuleReplacementAndStates(t *testing.T) {
	f := submissionDB(t)
	ctx := t.Context()
	files := media.New(f.auth.client, f.auth.service, &memoryObjects{}, cleanScanner{})
	v := f.createSubmission(t)
	id := v.Submission.ID
	v, err := f.intake.Edit(ctx, f.buyer, id, submissionEdit(v))
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.intake.Transition(ctx, f.buyer, id, false, "submit", submissions.Action{Version: v.Submission.Version}); !mediaIssue(err, "media.profile") {
		t.Fatal("submit without a profile picture", err)
	}
	a := readyImage(t, f.auth, files, f.buyer, v.ConversationID)
	b := readyImage(t, f.auth, files, f.buyer, v.ConversationID)
	view, err := f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotProfile, MediaID: a})
	if err != nil || len(view.Media) != 1 || view.Media[0].ID != a || view.Media[0].Slot != "profile" || view.Media[0].Kind != "image" || !view.Media[0].Current {
		t.Fatal("bind profile", err)
	}
	first, err := f.auth.client.MediaFile.Get(ctx, a)
	if err != nil || first.SubmissionID == nil || *first.SubmissionID != id || first.BoundAt == nil || !first.ExpiresAt.Equal(time.Date(2100, 1, 1, 0, 0, 0, 0, time.UTC)) {
		t.Fatal("slot binding must record the submission and the rollback sentinel", err)
	}
	if again, e := f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotProfile, MediaID: a}); e != nil || again.Submission.Version != v.Submission.Version {
		t.Fatal("rebinding the current file must be a no-op that keeps the form version", e)
	}
	// Draft replacement: staff never saw the old file, so it is deleted.
	if _, err = f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotProfile, MediaID: b}); err != nil {
		t.Fatal(err)
	}
	if old, e := f.auth.client.MediaFile.Get(ctx, a); e != nil || old.State != mediafile.StateDeleted || old.CurrentSlot != nil {
		t.Fatal("draft replacement must delete the old file", e)
	}
	c := readyImage(t, f.auth, files, f.buyer, v.ConversationID)
	if _, err = f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotSeasons, MediaID: c}); err != nil {
		t.Fatal(err)
	}
	if _, err = f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotSeasons}); err != nil {
		t.Fatal("clearing a draft slot", err)
	}
	if cleared, e := f.auth.client.MediaFile.Get(ctx, c); e != nil || cleared.State != mediafile.StateDeleted {
		t.Fatal("a cleared draft file must be deleted", e)
	}
	if read, e := f.intake.Get(ctx, f.admin, id, true); e != nil || len(read.Media) != 0 {
		t.Fatal("draft slot media listed for staff", e)
	}
	if _, err = files.Get(ctx, f.admin, b, true); !ent.IsNotFound(err) {
		t.Fatal("draft slot picture visible to staff", err)
	}
	bindSubmissionVideo(t, f.auth, f.intake, f.buyer, v)
	v, err = f.intake.Transition(ctx, f.buyer, id, false, "submit", submissions.Action{Version: v.Submission.Version})
	if err != nil || v.Submission.State != "submitted" {
		t.Fatal("submit with a profile picture and video", err)
	}
	d := readyImage(t, f.auth, files, f.buyer, v.ConversationID)
	if _, err = f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotOther, MediaID: d}); !errors.Is(err, submissions.ErrConflict) {
		t.Fatal("binding while submitted", err)
	}
	if _, err = files.Grant(ctx, f.admin, b, true); err != nil {
		t.Fatal("submitted profile unavailable to staff", err)
	}
	if v, err = f.intake.Transition(ctx, f.admin, id, true, "clarify", submissions.Action{Version: v.Submission.Version, Note: "Please replace the profile picture."}); err != nil {
		t.Fatal(err)
	}
	// needs_information replacement: the reviewed file stays as superseded evidence.
	replacement := readyImage(t, f.auth, files, f.buyer, v.ConversationID)
	if _, err = f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotProfile, MediaID: replacement}); err != nil {
		t.Fatal(err)
	}
	if old, readErr := f.auth.client.MediaFile.Get(ctx, b); readErr != nil || old.State != mediafile.StateReady || old.CurrentSlot != nil || old.Slot == nil || *old.Slot != "profile" {
		t.Fatal("superseded evidence must be retained", readErr)
	}
	sellerView, err := f.intake.Get(ctx, f.buyer, id, false)
	if err != nil || len(sellerView.Media) != 2 || sellerView.Media[0].ID != replacement {
		t.Fatal("the seller sees only current files", err)
	}
	adminView, err := f.intake.Get(ctx, f.admin, id, true)
	if err != nil || len(adminView.Media) != 3 {
		t.Fatal("staff see superseded and current files", err)
	}
	if old, ok := slotView(adminView.Media, b); !ok || old.Current || old.Slot != "profile" {
		t.Fatal("superseded file not marked", old)
	}
	if current, ok := slotView(adminView.Media, replacement); !ok || !current.Current {
		t.Fatal("current file not marked", current)
	}
	if _, err = files.Grant(ctx, f.admin, b, true); err != nil {
		t.Fatal("superseded evidence unavailable to staff", err)
	}
	if _, err = f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotProfile}); !mediaIssue(err, "media.profile") {
		t.Fatal("the profile picture was cleared while information was requested", err)
	}
	if err = files.Remove(ctx, f.buyer, replacement, false); !errors.Is(err, media.ErrConflict) {
		t.Fatal("a slot-bound picture was discarded", err)
	}
	if _, err = supportStore(f.orderFixture).Send(ctx, f.buyer, v.ConversationID, false, conversations.SendInput{RequestKey: uuid.NewString(), Body: "Reuse the slot picture", Visibility: "public", Attachments: []string{replacement}}); err == nil {
		t.Fatal("a slot-bound picture was attached to a message")
	}
	v = f.submit(t, v)
	if _, err = f.intake.Transition(ctx, f.admin, id, true, "approve_review", submissions.Action{Version: v.Submission.Version, Note: "Review complete; terms pending."}); err != nil {
		t.Fatal(err)
	}
	if _, err = f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotOther, MediaID: d}); !errors.Is(err, submissions.ErrConflict) {
		t.Fatal("binding after review", err)
	}
	if _, err = f.intake.BindMedia(ctx, f.other, id, submissions.MediaInput{Slot: media.SlotOther, MediaID: d}); !ent.IsNotFound(err) {
		t.Fatal("another customer bound into a foreign submission", err)
	}
}

// MEDIA202 §15 scenario 4 (refused files): files from another thread, message
// or order intake, unfinished files and the wrong kind for a slot.
func TestSubmissionMediaSlotsRefuseForeignUnreadyAndWrongKindFiles(t *testing.T) {
	f := submissionDB(t)
	ctx := t.Context()
	store := videoStore(f.auth, &memoryObjects{}, cleanScanner{})
	v := f.createSubmission(t)
	id := v.Submission.ID
	second := f.input
	second.RequestKey = uuid.NewString()
	elsewhere, err := f.intake.Create(ctx, f.buyer, second)
	if err != nil {
		t.Fatal(err)
	}
	refused := func(name, slot, mediaID string) {
		t.Helper()
		if _, e := f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: slot, MediaID: mediaID}); !errors.Is(e, media.ErrConflict) {
			t.Fatal("refused file was bound:", name, e)
		}
	}
	refused("another submission's thread", media.SlotProfile, readyImage(t, f.auth, store, f.buyer, elsewhere.ConversationID))
	attached := readyImage(t, f.auth, store, f.buyer, v.ConversationID)
	if _, err = supportStore(f.orderFixture).Send(ctx, f.buyer, v.ConversationID, false, conversations.SendInput{RequestKey: uuid.NewString(), Body: "Earlier screenshot", Visibility: "public", Attachments: []string{attached}}); err != nil {
		t.Fatal(err)
	}
	refused("message-bound", media.SlotSeasons, attached)
	data := imageBytes(t)
	sum := sha256.Sum256(data)
	intake, err := store.Create(ctx, f.buyer, false, media.Intent{RequestKey: uuid.NewString(), IntakeKey: uuid.NewString(), Visibility: "public", Checksum: hex.EncodeToString(sum[:]), Size: int64(len(data)), ContentType: "image/png"})
	if err != nil {
		t.Fatal(err)
	}
	if err = store.Upload(ctx, f.buyer, intake.ID, false, data); err != nil {
		t.Fatal(err)
	}
	if _, err = store.Finalize(ctx, f.buyer, intake.ID, false); err != nil {
		t.Fatal(err)
	}
	scanJob(t, store, intake.ID)
	refused("order intake", media.SlotOther, intake.ID)
	unfinished, err := store.Create(ctx, f.buyer, false, mediaIntent(v.ConversationID, "public", data))
	if err != nil {
		t.Fatal(err)
	}
	refused("not ready", media.SlotProfile, unfinished.ID)
	m := syntheticMovie(t, movieSpec{size: 2048})
	pendingVideo, err := store.CreateVideo(ctx, f.buyer, false, videoIntent(m.data, "seller", id))
	if err != nil {
		t.Fatal(err)
	}
	refused("video unfinished", media.SlotVideo, pendingVideo.ID)
	picture := readyImage(t, f.auth, store, f.buyer, v.ConversationID)
	refused("picture in the video slot", media.SlotVideo, picture)
	refused("video in a picture slot", media.SlotProfile, pendingVideo.ID)
	foreignVideo := readyVideo(t, f.auth, store, f.buyer, false, "seller", elsewhere.Submission.ID, m.data)
	refused("another submission's video", media.SlotVideo, foreignVideo.ID)
	for name, input := range map[string]submissions.MediaInput{"slot": {Slot: "history", MediaID: picture}, "identifier": {Slot: media.SlotProfile, MediaID: "clean/" + picture}} {
		if _, err = f.intake.BindMedia(ctx, f.buyer, id, input); !errors.Is(err, submissions.ErrInvalid) {
			t.Fatal("invalid media input accepted:", name, err)
		}
	}
	if bound, e := f.auth.client.MediaFile.Query().Where(mediafile.SubmissionIDNotNil()).Count(ctx); e != nil || bound != 0 {
		t.Fatal("a refused picture was bound", bound, e)
	}
	if bound, e := f.auth.client.MediaVideo.Query().Where(mediavideo.BoundAtNotNil()).Count(ctx); e != nil || bound != 0 {
		t.Fatal("a refused video was bound", bound, e)
	}
	if _, err = f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotProfile, MediaID: picture}); err != nil {
		t.Fatal("a valid picture must still bind", err)
	}
}

// MEDIA202 §15 scenario 4 (concurrency and caps): concurrent binds leave one
// current file, binding serializes with review transitions, and per-submission
// caps count superseded files.
func TestSubmissionMediaSlotsConcurrencyAndCaps(t *testing.T) {
	f := submissionDB(t)
	ctx := t.Context()
	store := videoStore(f.auth, &memoryObjects{}, cleanScanner{})
	v := f.createSubmission(t)
	id := v.Submission.ID
	candidates := []string{}
	for range 4 {
		candidates = append(candidates, readyImage(t, f.auth, store, f.buyer, v.ConversationID))
	}
	var wg sync.WaitGroup
	for _, candidate := range candidates {
		wg.Go(func() {
			if _, e := f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotProfile, MediaID: candidate}); e != nil && !errors.Is(e, media.ErrConflict) {
				t.Error(e)
			}
		})
	}
	wg.Wait()
	if current, e := f.auth.client.MediaFile.Query().Where(mediafile.SubmissionIDEQ(id), mediafile.CurrentSlotEQ(media.SlotProfile)).Count(ctx); e != nil || current != 1 {
		t.Fatal("concurrent binds must leave exactly one current profile", current, e)
	}
	if live, e := f.auth.client.MediaFile.Query().Where(mediafile.SubmissionIDEQ(id), mediafile.StateNEQ(mediafile.StateDeleted)).Count(ctx); e != nil || live != 1 {
		t.Fatal("replaced draft pictures must be deleted", live, e)
	}
	v = f.submit(t, v)
	v, err := f.intake.Transition(ctx, f.admin, id, true, "clarify", submissions.Action{Version: v.Submission.Version, Note: "Add the season history."})
	if err != nil {
		t.Fatal(err)
	}
	racing := readyImage(t, f.auth, store, f.buyer, v.ConversationID)
	var bindErr, rejectErr error
	wg.Go(func() {
		_, bindErr = f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotSeasons, MediaID: racing})
	})
	wg.Go(func() {
		_, rejectErr = f.intake.Transition(ctx, f.admin, id, true, "reject", submissions.Action{Version: v.Submission.Version, Note: "Rejected during a concurrent upload."})
	})
	wg.Wait()
	file, err := f.auth.client.MediaFile.Get(ctx, racing)
	if rejectErr != nil || err != nil {
		t.Fatal("review must complete", rejectErr, err)
	}
	switch {
	case bindErr == nil && file.CurrentSlot != nil && *file.CurrentSlot == media.SlotSeasons:
	case errors.Is(bindErr, submissions.ErrConflict) && file.SubmissionID == nil:
	default:
		t.Fatal("binding and review must serialize", bindErr, file.SubmissionID)
	}

	// Caps count superseded files of one submission.
	next := f.input
	next.RequestKey = uuid.NewString()
	capped, err := f.intake.Create(ctx, f.buyer, next)
	if err != nil {
		t.Fatal(err)
	}
	capped = f.submit(t, capped)
	if capped, err = f.intake.Transition(ctx, f.admin, capped.Submission.ID, true, "clarify", submissions.Action{Version: capped.Submission.Version, Note: "Add more pictures."}); err != nil {
		t.Fatal(err)
	}
	slots := []string{media.SlotSeasons, media.SlotOther}
	for i := range 15 {
		picture := readyImage(t, f.auth, store, f.buyer, capped.ConversationID)
		if _, err = f.intake.BindMedia(ctx, f.buyer, capped.Submission.ID, submissions.MediaInput{Slot: slots[i%2], MediaID: picture}); err != nil {
			t.Fatal("bind within the picture cap", i, err)
		}
	}
	over := readyImage(t, f.auth, store, f.buyer, capped.ConversationID)
	if _, err = f.intake.BindMedia(ctx, f.buyer, capped.Submission.ID, submissions.MediaInput{Slot: media.SlotOther, MediaID: over}); !errors.Is(err, identity.ErrLimited) {
		t.Fatal("the 17th bound picture was accepted", err)
	}
	m := syntheticMovie(t, movieSpec{size: 2*testVideoChunk + 3})
	// The required video used for submission already occupies one of three slots.
	for i := range 2 {
		video := readyVideo(t, f.auth, store, f.buyer, false, "seller", capped.Submission.ID, m.data)
		if _, err = f.intake.BindMedia(ctx, f.buyer, capped.Submission.ID, submissions.MediaInput{Slot: media.SlotVideo, MediaID: video.ID}); err != nil {
			t.Fatal("bind within the video cap", i, err)
		}
	}
	extra := readyVideo(t, f.auth, store, f.buyer, false, "seller", capped.Submission.ID, m.data)
	if _, err = f.intake.BindMedia(ctx, f.buyer, capped.Submission.ID, submissions.MediaInput{Slot: media.SlotVideo, MediaID: extra.ID}); !errors.Is(err, identity.ErrLimited) {
		t.Fatal("the fourth bound video was accepted", err)
	}
	adminView, err := f.intake.Get(ctx, f.admin, capped.Submission.ID, true)
	if err != nil || len(adminView.Media) != 16+3 {
		t.Fatal("staff must see every bound file", len(adminView.Media), err)
	}
	sellerView, err := f.intake.Get(ctx, f.buyer, capped.Submission.ID, false)
	if err != nil || len(sellerView.Media) != 4 {
		t.Fatal("the seller sees one current file per slot", len(sellerView.Media), err)
	}
}

// MEDIA202 §15 scenario 5: the reaper purges unbound expired, replaced and
// rejected videos (every chunk key) and keeps bound videos; slot-bound pictures
// survive both the new reaper and the schema-55 reaper predicate.
func TestMediaVideoCleanupPurgesAndKeepsSlotBoundMedia(t *testing.T) {
	f := submissionDB(t)
	ctx := t.Context()
	objects := videoObjects(t, f.auth.client)
	store := videoStore(f.auth, objects, &recordingScanner{})
	v := f.createSubmission(t)
	id := v.Submission.ID
	profile := readyImage(t, f.auth, store, f.buyer, v.ConversationID)
	if _, err := f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotProfile, MediaID: profile}); err != nil {
		t.Fatal(err)
	}
	unboundImage := readyImage(t, f.auth, store, f.buyer, v.ConversationID)
	messageImage := readyImage(t, f.auth, store, f.buyer, v.ConversationID)
	if _, err := supportStore(f.orderFixture).Send(ctx, f.buyer, v.ConversationID, false, conversations.SendInput{RequestKey: uuid.NewString(), Body: "Legacy screenshot", Visibility: "public", Attachments: []string{messageImage}}); err != nil {
		t.Fatal(err)
	}
	m := syntheticMovie(t, movieSpec{size: 2*testVideoChunk + 5})
	replaced := readyVideo(t, f.auth, store, f.buyer, false, "seller", id, m.data)
	if _, err := f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotVideo, MediaID: replaced.ID}); err != nil {
		t.Fatal(err)
	}
	bound := readyVideo(t, f.auth, store, f.buyer, false, "seller", id, m.data)
	if _, err := f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotVideo, MediaID: bound.ID}); err != nil {
		t.Fatal(err)
	}
	unbound := readyVideo(t, f.auth, store, f.buyer, false, "seller", id, m.data)
	junk := syntheticMovie(t, movieSpec{size: 2*testVideoChunk + 5, junk: true})
	rejectedView := uploadVideo(t, store, f.buyer, false, videoIntent(junk.data, "seller", id), junk.data)
	if row := processVideo(t, f.auth, store, rejectedView.ID); string(row.State) != "rejected" {
		t.Fatal("rejection fixture", row.State)
	}
	executeSQL(t, f.auth.db, "UPDATE media_videos SET expires_at=DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 2 DAY)")
	executeSQL(t, f.auth.db, "UPDATE media_files SET expires_at=DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 2 DAY) WHERE submission_id IS NULL")
	// The schema-55 reaper's exact predicate, evaluated a month ahead: the
	// sentinel keeps slot-bound pictures out of an old application's cleanup.
	rows, err := f.auth.db.QueryContext(ctx, "SELECT id FROM media_files WHERE message_id IS NULL AND intake_order_id IS NULL AND expires_at<=DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 30 DAY) AND state<>'deleted'")
	if err != nil {
		t.Fatal(err)
	}
	defer func() {
		if closeErr := rows.Close(); closeErr != nil {
			t.Error(closeErr)
		}
	}()
	legacy := map[string]bool{}
	for rows.Next() {
		var found string
		if err = rows.Scan(&found); err != nil {
			t.Fatal(err)
		}
		legacy[found] = true
	}
	if err = rows.Err(); err != nil {
		t.Fatal(err)
	}
	if legacy[profile] || !legacy[unboundImage] || legacy[messageImage] {
		t.Fatal("schema-55 reaper predicate would reach slot-bound pictures", legacy)
	}
	if err = store.Cleanup(ctx); err != nil {
		t.Fatal(err)
	}
	state := func(videoID string) *ent.MediaVideo {
		t.Helper()
		row, e := f.auth.client.MediaVideo.Get(ctx, videoID)
		if e != nil {
			t.Fatal(e)
		}
		return row
	}
	if row := state(bound.ID); string(row.State) != "ready" || row.CurrentSlot == nil || objectsGone(t, objects, row) {
		t.Fatal("a bound video was reaped")
	}
	if _, err = objects.Get(ctx, videoObjectKey("clean", bound.ID, 0)); err != nil {
		t.Fatal("bound clean chunks removed", err)
	}
	for name, gone := range map[string]string{"unbound expired": unbound.ID, "draft replacement": replaced.ID, "rejected": rejectedView.ID} {
		row := state(gone)
		if string(row.State) != "deleted" && string(row.State) != "rejected" || !objectsGone(t, objects, row) || row.PurgedAt != nil {
			t.Fatal("video objects not purged (purged_at waits five minutes):", name, row.State)
		}
	}
	if string(state(unbound.ID).State) != "deleted" {
		t.Fatal("an unbound expired video must be revoked")
	}
	for name, file := range map[string]string{"slot-bound": profile, "message-bound": messageImage} {
		row, e := f.auth.client.MediaFile.Get(ctx, file)
		if e != nil || row.State != mediafile.StateReady {
			t.Fatal("picture reaped:", name, e)
		}
	}
	if row, e := f.auth.client.MediaFile.Get(ctx, profile); e != nil || row.CurrentSlot == nil || !row.ExpiresAt.Equal(time.Date(2100, 1, 1, 0, 0, 0, 0, time.UTC)) {
		t.Fatal("slot binding changed by cleanup", e)
	}
	if row, e := f.auth.client.MediaFile.Get(ctx, unboundImage); e != nil || row.State != mediafile.StateDeleted {
		t.Fatal("legacy unbound expiry changed", e)
	}
	executeSQL(t, f.auth.db, "UPDATE media_videos SET updated_at=DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 10 MINUTE) WHERE state IN ('deleted','rejected')")
	if err = store.Cleanup(ctx); err != nil {
		t.Fatal(err)
	}
	for _, gone := range []string{unbound.ID, replaced.ID, rejectedView.ID} {
		if state(gone).PurgedAt == nil {
			t.Fatal("purged_at not recorded after the in-flight window")
		}
	}
	if row := state(bound.ID); row.PurgedAt != nil || string(row.State) != "ready" {
		t.Fatal("a bound video was purged")
	}
}

// A draft may reference a staff video that never finished uploading (save sets
// bound_at without requiring ready). Once expired, the reaper deletes and purges
// it anyway, while a ready referenced video in the same run is retained.
func TestMediaVideoCleanupReapsAbandonedReferencedStaffUpload(t *testing.T) {
	f := submissionDB(t)
	ctx := t.Context()
	objects := videoObjects(t, f.auth.client)
	store := videoStore(f.auth, objects, &recordingScanner{})
	m := syntheticMovie(t, movieSpec{size: 2*testVideoChunk + 5})
	kept := readyVideo(t, f.auth, store, f.admin, true, "listing", "", m.data)
	intent := videoIntent(m.data, "listing", "")
	abandoned, err := store.CreateVideo(ctx, f.admin, true, intent)
	if err != nil {
		t.Fatal(err)
	}
	if err = store.PutChunk(ctx, f.admin, abandoned.ID, true, 0, videoChunks(m.data)[0]); err != nil {
		t.Fatal(err)
	}
	// Exactly what listing save does inside its transaction.
	tx, err := f.auth.client.Tx(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{kept.ID, abandoned.ID} {
		if _, err = media.ReferenceStaffVideo(ctx, tx, id, media.PurposeListing, false, time.Now().UTC()); err != nil {
			t.Fatal(errors.Join(err, tx.Rollback()))
		}
	}
	if err = tx.Commit(); err != nil {
		t.Fatal(err)
	}
	executeSQL(t, f.auth.db, "UPDATE media_videos SET expires_at=DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 8 DAY)")
	if err = store.Cleanup(ctx); err != nil {
		t.Fatal(err)
	}
	gone, err := f.auth.client.MediaVideo.Get(ctx, abandoned.ID)
	if err != nil {
		t.Fatal(err)
	}
	if gone.State != mediavideo.StateDeleted || gone.BoundAt == nil || !objectsGone(t, objects, gone) {
		t.Fatal("abandoned referenced upload kept its objects", gone.State)
	}
	live, err := f.auth.client.MediaVideo.Get(ctx, kept.ID)
	if err != nil {
		t.Fatal(err)
	}
	if live.State != mediavideo.StateReady || live.BoundAt == nil || objectsGone(t, objects, live) {
		t.Fatal("ready referenced listing video was reaped", live.State)
	}
	if _, err = objects.Get(ctx, videoObjectKey("clean", kept.ID, 0)); err != nil {
		t.Fatal("ready referenced clean chunks removed", err)
	}
}
