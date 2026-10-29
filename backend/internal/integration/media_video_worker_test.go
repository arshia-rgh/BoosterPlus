//go:build integration

package integration

import (
	"bytes"
	"crypto/sha256"
	"errors"
	"slices"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
)

// MEDIA202 §15 scenario 6 (rejections): an invalid container is refused before
// scanning, a signature in a later overlapping window rejects the file, and a
// tampered quarantine chunk is an integrity rejection.
func TestMediaVideoWorkerRejectsFormatInfectedWindowAndTampering(t *testing.T) {
	f := submissionDB(t)
	ctx := t.Context()
	objects := videoObjects(t, f.auth.client)
	v := f.createSubmission(t)

	formatScanner := &recordingScanner{}
	formatStore := videoStore(f.auth, objects, formatScanner)
	junk := syntheticMovie(t, movieSpec{size: 2048, junk: true})
	view := uploadVideo(t, formatStore, f.buyer, false, videoIntent(junk.data, "seller", v.Submission.ID), junk.data)
	row := processVideo(t, f.auth, formatStore, view.ID)
	if string(row.State) != "rejected" || row.RejectCode != "format" {
		t.Fatal("invalid container accepted", row.State, row.RejectCode)
	}
	if sizes, _ := formatScanner.windows(); len(sizes) != 0 {
		t.Fatal("an invalid container must be refused before scanning")
	}
	if status, err := formatStore.VideoStatus(ctx, f.buyer, view.ID, false); err != nil || status.State != "rejected" || status.RejectCode != "format" {
		t.Fatal("rejection status", status, err)
	}
	if _, err := formatStore.GrantVideo(ctx, f.buyer, view.ID, false, "inline"); !errors.Is(err, media.ErrConflict) {
		t.Fatal("rejected video granted", err)
	}

	// 64 chunks of 64 KiB is the per-file chunk maximum and spans two production
	// windows; the signature lies only inside window 1.
	size := 64 * testVideoChunk
	marker := []byte("SYNTHETIC-SIGNATURE-ONLY-IN-WINDOW-ONE")
	infected := syntheticMovie(t, movieSpec{size: size, marker: marker, markerAt: videoScanWindow + 4096})
	if bytes.Contains(infected.data[:videoScanWindow], marker) {
		t.Fatal("marker must not lie in window 0")
	}
	scanner := &recordingScanner{marker: marker}
	store := videoStore(f.auth, objects, scanner)
	view = uploadVideo(t, store, f.buyer, false, videoIntent(infected.data, "seller", v.Submission.ID), infected.data)
	row = processVideo(t, f.auth, store, view.ID)
	if string(row.State) != "rejected" || row.RejectCode != "rejected" {
		t.Fatal("infected window accepted", row.State, row.RejectCode)
	}
	sizes, digests := scanner.windows()
	if !slices.Equal(sizes, []int{videoScanWindow, size - videoScanStride}) || digests[0] != sha256.Sum256(infected.data[:videoScanWindow]) || digests[1] != sha256.Sum256(infected.data[videoScanStride:]) {
		t.Fatal("windows must overlap by 64 KiB and cover every byte", sizes)
	}
	if _, err := objects.Get(ctx, videoObjectKey("clean", row.ID, 0)); err == nil {
		t.Fatal("a rejected video produced clean output")
	}

	scanner = &recordingScanner{}
	store = videoStore(f.auth, objects, scanner)
	tampered := syntheticMovie(t, movieSpec{size: 4 * testVideoChunk})
	view = uploadVideo(t, store, f.buyer, false, videoIntent(tampered.data, "seller", v.Submission.ID), tampered.data)
	altered := bytes.Clone(videoChunks(tampered.data)[2])
	altered[100] ^= 0xFF
	if err := objects.Put(ctx, videoObjectKey("quarantine", view.ID, 2), altered, "application/octet-stream"); err != nil {
		t.Fatal(err)
	}
	row = processVideo(t, f.auth, store, view.ID)
	if string(row.State) != "rejected" || row.RejectCode != "integrity" {
		t.Fatal("tampered quarantine chunk accepted", row.State, row.RejectCode)
	}
	if sizes, _ := scanner.windows(); len(sizes) != 0 {
		t.Fatal("tampered bytes reached the scanner")
	}
}

// MEDIA202 §15 scenario 6 (outage): scanner errors never pass a file; the
// exhausted step reports scan_failed, and a manual retry resumes at the
// persisted stage and offset without repeating validation.
func TestMediaVideoWorkerScannerOutageRetryResumesPersistedStage(t *testing.T) {
	f := submissionDB(t)
	ctx := t.Context()
	scanner := &recordingScanner{unavailable: true}
	store := videoStore(f.auth, videoObjects(t, f.auth.client), scanner)
	v := f.createSubmission(t)
	m := syntheticMovie(t, movieSpec{size: 3*testVideoChunk + 7})
	view := uploadVideo(t, store, f.buyer, false, videoIntent(m.data, "seller", v.Submission.ID), m.data)
	executeSQL(t, f.auth.db, "UPDATE jobs SET state='complete' WHERE kind<>'media.video' AND state='pending'")
	if steps := runQueue(t, f.auth.db, store, 8); !slices.Equal(steps, []string{"video:validate:0", "video:scan:0!"}) {
		t.Fatal("scanner outage must fail only the scan step", steps)
	}
	row, err := f.auth.client.MediaVideo.Get(ctx, view.ID)
	if err != nil || string(row.State) != "queued" || string(row.Stage) != "scan" || row.ScanOffset != 0 || row.VideoCodec != "avc1" || row.JobKey != "video:"+view.ID+":scan:0" {
		t.Fatal("validated stage must persist across the outage", err)
	}
	status, err := store.VideoStatus(ctx, f.buyer, view.ID, false)
	if err != nil || status.State != "processing" {
		t.Fatal("retrying step must still be processing", status.State, err)
	}
	if err = store.RetryVideo(ctx, f.buyer, view.ID, false); !errors.Is(err, media.ErrConflict) {
		t.Fatal("an active step was manually restarted", err)
	}
	executeSQL(t, f.auth.db, "UPDATE jobs SET state='failed',attempts=max_attempts WHERE kind='media.video' AND idempotency_key=?", row.JobKey)
	if status, err = store.VideoStatus(ctx, f.buyer, view.ID, false); err != nil || status.State != "scan_failed" {
		t.Fatal("exhausted step must report scan_failed", status.State, err)
	}
	if _, err = store.GrantVideo(ctx, f.buyer, view.ID, false, "inline"); !errors.Is(err, media.ErrConflict) {
		t.Fatal("unscanned video granted", err)
	}
	if err = store.RetryVideo(ctx, f.other, view.ID, false); !ent.IsNotFound(err) {
		t.Fatal("foreign retry", err)
	}
	if err = store.RetryVideo(ctx, f.buyer, view.ID, false); err != nil {
		t.Fatal(err)
	}
	if status, err = store.VideoStatus(ctx, f.buyer, view.ID, false); err != nil || status.State != "processing" {
		t.Fatal("retried step must be processing", status.State, err)
	}
	scanner.set(nil, false)
	if steps := runQueue(t, f.auth.db, store, 8); !slices.Equal(steps, []string{"video:scan:0", "video:clean:0", "video:finish:0"}) {
		t.Fatal("retry must resume from the persisted scan stage", steps)
	}
	if sizes, digests := scanner.windows(); !slices.Equal(sizes, []int{len(m.data)}) || digests[0] != sha256.Sum256(m.data) {
		t.Fatal("the resumed scan must cover the whole file once", sizes)
	}
	if row, err = f.auth.client.MediaVideo.Get(ctx, view.ID); err != nil || string(row.State) != "ready" {
		t.Fatal("retried video not ready", err)
	}
}

// MEDIA202 §15 scenario 6 (metadata tracks): seller files neutralize a
// timed-metadata track in place; public staff files reject it.
func TestMediaVideoWorkerNeutralizesSellerTracksAndRejectsStaffTracks(t *testing.T) {
	f := submissionDB(t)
	_, pending := f.auth.staffLogin(t, "tracks-admin@example.test", identity.RoleAdmin)
	_, _, admin := f.auth.enroll(t, pending)
	objects := videoObjects(t, f.auth.client)
	store := videoStore(f.auth, objects, &recordingScanner{})
	v := f.createSubmission(t)
	m := syntheticMovie(t, movieSpec{size: 3 * testVideoChunk, metaTrack: true})
	row := readyVideo(t, f.auth, store, f.buyer, false, "seller", v.Submission.ID, m.data)
	clean := cleanVideo(t, objects, row)
	if string(clean[m.meta+4:m.meta+8]) != "free" || !bytes.Equal(clean[m.meta+8:m.metaEnd], make([]byte, m.metaEnd-m.meta-8)) {
		t.Fatal("seller metadata track was not neutralized in place")
	}
	assertNeutralized(t, m, clean)
	if row.VideoCodec != "avc1" || row.AudioCodec != "mp4a" {
		t.Fatal("audio/video facts changed by neutralization", row.VideoCodec, row.AudioCodec)
	}
	for _, purpose := range []string{media.PurposeListing, media.PurposeNews} {
		view := uploadVideo(t, store, admin, true, videoIntent(m.data, purpose, ""), m.data)
		staff := processVideo(t, f.auth, store, view.ID)
		if string(staff.State) != "rejected" || staff.RejectCode != "tracks" {
			t.Fatal("public video kept a metadata track", purpose, staff.State, staff.RejectCode)
		}
	}
}

// MEDIA202 §15 scenario 6 (removal): discarding a file mid-processing stops
// the next stale step; the reaper later purges its objects.
func TestMediaVideoWorkerRemovalStopsStaleStepsAndPurges(t *testing.T) {
	f := submissionDB(t)
	ctx := t.Context()
	objects := videoObjects(t, f.auth.client)
	scanner := &recordingScanner{}
	store := videoStore(f.auth, objects, scanner)
	v := f.createSubmission(t)
	m := syntheticMovie(t, movieSpec{size: 3 * testVideoChunk})
	view := uploadVideo(t, store, f.buyer, false, videoIntent(m.data, "seller", v.Submission.ID), m.data)
	executeSQL(t, f.auth.db, "UPDATE jobs SET state='complete' WHERE kind<>'media.video' AND state='pending'")
	if steps := runQueue(t, f.auth.db, store, 1); !slices.Equal(steps, []string{"video:validate:0"}) {
		t.Fatal("first step", steps)
	}
	if err := store.RemoveVideo(ctx, f.buyer, view.ID, false); err != nil {
		t.Fatal(err)
	}
	if steps := runQueue(t, f.auth.db, store, 8); !slices.Equal(steps, []string{"video:scan:0"}) {
		t.Fatal("the stale step must complete without continuing", steps)
	}
	if sizes, _ := scanner.windows(); len(sizes) != 0 {
		t.Fatal("a removed video was scanned")
	}
	row, err := f.auth.client.MediaVideo.Get(ctx, view.ID)
	if err != nil || string(row.State) != "deleted" || row.PurgedAt != nil {
		t.Fatal("removed state", err)
	}
	if _, err = objects.Get(ctx, videoObjectKey("clean", row.ID, 0)); err == nil {
		t.Fatal("a removed video produced clean output")
	}
	if _, err = store.VideoStatus(ctx, f.buyer, view.ID, false); !ent.IsNotFound(err) {
		t.Fatal("a removed video remained readable", err)
	}
	if err = store.Cleanup(ctx); err != nil {
		t.Fatal(err)
	}
	if !objectsGone(t, objects, row) {
		t.Fatal("removed video objects retained")
	}
	if row, err = f.auth.client.MediaVideo.Get(ctx, view.ID); err != nil || row.PurgedAt != nil {
		t.Fatal("purge must wait for any in-flight bounded step", err)
	}
	executeSQL(t, f.auth.db, "UPDATE media_videos SET updated_at=DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 10 MINUTE) WHERE id=?", view.ID)
	if err = store.Cleanup(ctx); err != nil {
		t.Fatal(err)
	}
	if row, err = f.auth.client.MediaVideo.Get(ctx, view.ID); err != nil || row.PurgedAt == nil {
		t.Fatal("removed video not marked purged", err)
	}
}
