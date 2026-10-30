//go:build integration

package integration

import (
	"bytes"
	"crypto/sha256"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/submissions"
)

// MEDIA202 §15 scenario 1: seller intent → chunks → finalize → bounded,
// interleaved steps → ready → bind → seller preview → admin Range after submit.
func TestMediaVideoSellerUploadStepsBindAndRangeStreams(t *testing.T) {
	f := submissionDB(t)
	ctx := t.Context()
	// Sign-ins drain the mail queue, so they happen before any media job exists.
	sellerToken, seller := f.auth.login(t, "video-seller@example.test")
	_, pending := f.auth.staffLogin(t, "video-admin@example.test", identity.RoleAdmin)
	_, _, adminToken, admin := f.auth.enrollToken(t, pending)
	objects := videoObjects(t, f.auth.client)
	scanner := &recordingScanner{}
	store := videoStore(f.auth, objects, scanner)
	server := mediaServer(t, f.auth, store.Register, f.intake.Register)
	customer := newPortalClient(t, server, identity.PortalCustomer, sellerToken)
	staff := newPortalClient(t, server, identity.PortalAdmin, adminToken)
	input := f.input
	input.RequestKey = uuid.NewString()
	draft, err := f.intake.Create(ctx, seller, input)
	if err != nil {
		t.Fatal(err)
	}
	if draft, err = f.intake.Edit(ctx, seller, draft.Submission.ID, submissionEdit(draft)); err != nil {
		t.Fatal(err)
	}
	m := syntheticMovie(t, movieSpec{size: 200 << 10, udtaPad: 70 << 10})
	if m.udta >= testVideoChunk || m.udtaEnd <= testVideoChunk {
		t.Fatal("the metadata box must span a chunk boundary")
	}
	created := customer.json(http.MethodPost, "/api/v1/media/videos", videoIntent(m.data, "seller", draft.Submission.ID))
	if created.status != http.StatusOK {
		t.Fatal("seller intent", created.status, string(created.body))
	}
	view := decodeJSON[media.VideoView](t, created)
	if view.State != "pending" || !slices.Equal(view.Missing, []int{0, 1, 2, 3}) || view.Purpose != "seller" || view.ContentType != "video/mp4" {
		t.Fatalf("unexpected intent view %+v", view)
	}
	for n, chunk := range videoChunks(m.data) {
		if put := customer.do(http.MethodPut, fmt.Sprintf("/api/v1/media/videos/%s/chunks/%d/bytes", view.ID, n), chunk, "application/octet-stream", nil); put.status != http.StatusNoContent {
			t.Fatal("chunk upload", n, put.status, string(put.body))
		}
	}
	// Only this upload's processing and one unrelated job remain queued.
	executeSQL(t, f.auth.db, "UPDATE jobs SET state='complete' WHERE state IN ('pending','running')")
	finalized := customer.json(http.MethodPost, "/api/v1/media/videos/"+view.ID+"/finalize", map[string]any{})
	if finalized.status != http.StatusOK || decodeJSON[media.VideoView](t, finalized).State != "processing" {
		t.Fatal("finalize", finalized.status, string(finalized.body))
	}
	tx, err := f.auth.db.BeginTx(ctx, nil)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = jobs.EnqueueTx(ctx, tx, "integration.marker", uuid.NewString(), []byte(`{}`)); err != nil {
		t.Fatal(errors.Join(err, tx.Rollback()))
	}
	if err = tx.Commit(); err != nil {
		t.Fatal(err)
	}
	order := []string{}
	for range 8 {
		step := runQueue(t, f.auth.db, store, 1)
		if len(step) == 0 {
			break
		}
		order = append(order, step[0])
		if !strings.HasPrefix(step[0], "video:") {
			continue
		}
		var continuations int
		if err = f.auth.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM jobs WHERE kind='media.video' AND state='pending'").Scan(&continuations); err != nil {
			t.Fatal(err)
		}
		if want := map[bool]int{true: 0, false: 1}[step[0] == "video:finish:0"]; continuations != want {
			t.Fatal("each job must run exactly one bounded step and enqueue one continuation", step[0], continuations)
		}
	}
	if want := []string{"video:validate:0", "integration.marker", "video:scan:0", "video:clean:0", "video:finish:0"}; !slices.Equal(order, want) {
		t.Fatal("video steps must interleave with other queued work", order)
	}
	row, err := f.auth.client.MediaVideo.Get(ctx, view.ID)
	if err != nil {
		t.Fatal(err)
	}
	if string(row.State) != "ready" || row.Container != "mp4" || row.VideoCodec != "avc1" || row.AudioCodec != "mp4a" || row.Width != 1920 || row.Height != 1080 || row.DurationMs != 12500 || len(row.CleanManifest) != 64 {
		t.Fatalf("unexpected ready video facts %+v", row)
	}
	if sizes, digests := scanner.windows(); !slices.Equal(sizes, []int{len(m.data)}) || digests[0] != sha256.Sum256(m.data) {
		t.Fatal("every byte must be scanned once in one window", sizes)
	}
	for i := range row.ChunkCount {
		if _, err = objects.Get(ctx, videoObjectKey("quarantine", row.ID, i)); err == nil {
			t.Fatal("quarantine chunk retained after ready", i)
		}
	}
	clean := cleanVideo(t, objects, row)
	assertNeutralized(t, m, clean)
	status := customer.do(http.MethodGet, "/api/v1/media/videos/"+view.ID+"/status", nil, "", nil)
	described := decodeJSON[media.VideoView](t, status)
	if status.status != http.StatusOK || described.State != "ready" || described.Progress != 100 || described.Missing != nil || described.DurationMS != 12500 {
		t.Fatal("ready status", status.status, string(status.body))
	}
	for _, private := range []string{row.CleanManifest, row.ChunkChecksums[0], row.CleanChecksums[0], "quarantine", "clean/", row.JobKey} {
		if bytes.Contains(status.body, []byte(private)) {
			t.Fatal("status exposed private processing detail")
		}
	}

	bound := customer.json(http.MethodPost, "/api/v1/submissions/"+draft.Submission.ID+"/media", submissions.MediaInput{Slot: media.SlotVideo, MediaID: view.ID})
	if bound.status != http.StatusOK {
		t.Fatal("bind video slot", bound.status, string(bound.body))
	}
	if got := decodeJSON[submissions.View](t, bound); len(got.Media) != 1 || got.Media[0].Kind != "video" || got.Media[0].ID != view.ID || !got.Media[0].Current || got.Media[0].DurationMS != 12500 {
		t.Fatalf("bound seller media %+v", got.Media)
	}
	etag := `"` + row.CleanManifest + `"`
	preview := grantURL(t, customer, "/api/v1/media/videos", view.ID, "preview")
	if !strings.Contains(preview, "disposition=inline") || !strings.Contains(preview, "&portal=customer") {
		t.Fatal("seller grant shape", preview)
	}
	sellerGet := func(method string, headers map[string]string) httpResult {
		return customer.do(method, preview, nil, "", headers)
	}
	full := sellerGet(http.MethodGet, nil)
	assertVideoHeaders(t, full, "video/mp4", `inline; filename="seller-video.mp4"`, "no-store", etag)
	if full.header.Get("Referrer-Policy") != "no-referrer" {
		t.Fatal("private stream referrer policy")
	}
	assertRangeServing(t, sellerGet, clean, etag)

	// Administrators never see unsubmitted seller files.
	if hidden := staff.json(http.MethodPost, "/api/v1/admin/media/videos/"+view.ID+"/preview", map[string]any{}); hidden.status != http.StatusNotFound {
		t.Fatal("draft seller video visible to staff", hidden.status)
	}
	if hidden := staff.do(http.MethodGet, "/api/v1/admin/media/videos/"+view.ID+"/status", nil, "", nil); hidden.status != http.StatusNotFound {
		t.Fatal("draft seller status visible to staff", hidden.status)
	}
	if read, e := f.intake.Get(ctx, admin, draft.Submission.ID, true); e != nil || len(read.Media) != 0 {
		t.Fatal("draft slot media listed for staff", e)
	}
	bindSubmissionProfile(t, f.auth, f.intake, seller, draft)
	if _, err = f.intake.Transition(ctx, seller, draft.Submission.ID, false, "submit", submissions.Action{Version: draft.Submission.Version}); err != nil {
		t.Fatal(err)
	}
	if read, e := f.intake.Get(ctx, admin, draft.Submission.ID, true); e != nil || len(read.Media) != 2 {
		t.Fatal("submitted slot media must be listed for staff", e)
	}
	adminPreview := grantURL(t, staff, "/api/v1/admin/media/videos", view.ID, "preview")
	if strings.Contains(adminPreview, "portal=") || !strings.HasPrefix(adminPreview, "/api/v1/admin/media/videos/"+view.ID+"/content?") {
		t.Fatal("admin grant shape", adminPreview)
	}
	adminGet := func(method string, headers map[string]string) httpResult {
		return staff.do(method, adminPreview, nil, "", headers)
	}
	assertVideoHeaders(t, adminGet(http.MethodGet, nil), "video/mp4", `inline; filename="seller-video.mp4"`, "no-store", etag)
	assertRangeServing(t, adminGet, clean, etag)
	download := staff.do(http.MethodGet, grantURL(t, staff, "/api/v1/admin/media/videos", view.ID, "download"), nil, "", nil)
	assertVideoHeaders(t, download, "video/mp4", `attachment; filename="seller-video.mp4"`, "no-store", etag)
	if !bytes.Equal(download.body, clean) {
		t.Fatal("download differs from the verified clean file")
	}
}

// assertNeutralized checks the clean output byte by byte: metadata box type
// becomes free with a zero-filled payload (here spanning a chunk boundary),
// header timestamps are zeroed and every other byte is unchanged.
func assertNeutralized(t *testing.T, m movie, clean []byte) {
	t.Helper()
	if len(clean) != len(m.data) || bytes.Contains(clean, gpsMarker) {
		t.Fatal("clean output length changed or location metadata survived")
	}
	stamps := m.mvhd + 8 + 4
	if !bytes.Equal(clean[:stamps], m.data[:stamps]) || !bytes.Equal(clean[stamps:stamps+8], make([]byte, 8)) || bytes.Equal(m.data[stamps:stamps+8], make([]byte, 8)) {
		t.Fatal("movie header timestamps were not zeroed in place")
	}
	if string(clean[m.udta+4:m.udta+8]) != "free" || !bytes.Equal(clean[m.udta+8:m.udtaEnd], make([]byte, m.udtaEnd-m.udta-8)) || !bytes.Equal(clean[m.udta:m.udta+4], m.data[m.udta:m.udta+4]) {
		t.Fatal("metadata box was not neutralized in place")
	}
	if !bytes.Equal(clean[m.udtaEnd:], m.data[m.udtaEnd:]) {
		t.Fatal("bytes after the neutralized box changed")
	}
}

// MEDIA202 §15 scenario 2: idempotent intents, conflicting payloads, re-PUT,
// rejected chunks, finalize gating and resume through missing chunks.
func TestMediaVideoIdempotencyConflictsAndResume(t *testing.T) {
	f := submissionDB(t)
	ctx := t.Context()
	store := videoStore(f.auth, videoObjects(t, f.auth.client), &recordingScanner{})
	v := f.createSubmission(t)
	m := syntheticMovie(t, movieSpec{size: 3*testVideoChunk + 100})
	chunks := videoChunks(m.data)
	intent := videoIntent(m.data, "seller", v.Submission.ID)
	first, err := store.CreateVideo(ctx, f.buyer, false, intent)
	if err != nil || !slices.Equal(first.Missing, []int{0, 1, 2, 3}) {
		t.Fatal("intent", first.Missing, err)
	}
	same, err := store.CreateVideo(ctx, f.buyer, false, intent)
	if err != nil || same.ID != first.ID {
		t.Fatal("same key and payload must return the same row", err)
	}
	changed := intent
	changed.Chunks = slices.Clone(intent.Chunks)
	changed.Chunks[3] = strings.Repeat("0", 64)
	if _, err = store.CreateVideo(ctx, f.buyer, false, changed); !errors.Is(err, media.ErrConflict) {
		t.Fatal("changed checksums under a reused key", err)
	}
	changed = intent
	changed.ContentType = "video/quicktime"
	if _, err = store.CreateVideo(ctx, f.buyer, false, changed); !errors.Is(err, media.ErrConflict) {
		t.Fatal("changed payload under a reused key", err)
	}
	if count, e := f.auth.client.MediaVideo.Query().Count(ctx); e != nil || count != 1 {
		t.Fatal("idempotent intents created extra rows", count, e)
	}
	missing := func(want ...int) {
		t.Helper()
		status, e := store.VideoStatus(ctx, f.buyer, first.ID, false)
		if e != nil || status.State != "pending" || !slices.Equal(status.Missing, want) {
			t.Fatal("resume view", status.Missing, want, e)
		}
	}
	if err = store.PutChunk(ctx, f.buyer, first.ID, false, 1, chunks[1]); err != nil {
		t.Fatal(err)
	}
	if err = store.PutChunk(ctx, f.buyer, first.ID, false, 1, chunks[1]); err != nil {
		t.Fatal("identical re-PUT refused", err)
	}
	missing(0, 2, 3)
	altered := bytes.Clone(chunks[2])
	altered[10] ^= 1
	for name, attempt := range map[string]struct {
		n    int64
		data []byte
	}{"checksum": {2, altered}, "short": {2, chunks[2][:100]}, "long": {3, append(bytes.Clone(chunks[3]), 0)}, "index": {4, chunks[3]}, "negative": {-1, chunks[0]}} {
		if err = store.PutChunk(ctx, f.buyer, first.ID, false, attempt.n, attempt.data); !errors.Is(err, media.ErrInvalid) {
			t.Fatal("invalid chunk accepted:", name, err)
		}
	}
	missing(0, 2, 3)
	if _, err = store.FinalizeVideo(ctx, f.buyer, first.ID, false); !errors.Is(err, media.ErrConflict) {
		t.Fatal("finalize with missing chunks", err)
	}
	for _, n := range []int{0, 2, 3} {
		if err = store.PutChunk(ctx, f.buyer, first.ID, false, int64(n), chunks[n]); err != nil {
			t.Fatal(err)
		}
	}
	queued, err := store.FinalizeVideo(ctx, f.buyer, first.ID, false)
	if err != nil || queued.State != "processing" || queued.Missing != nil {
		t.Fatal("finalize", queued.State, err)
	}
	again, err := store.FinalizeVideo(ctx, f.buyer, first.ID, false)
	if err != nil || again.ID != first.ID || again.State != "processing" {
		t.Fatal("repeated finalize must return the view", err)
	}
	if err = store.PutChunk(ctx, f.buyer, first.ID, false, 0, chunks[0]); !errors.Is(err, media.ErrConflict) {
		t.Fatal("PUT after finalize", err)
	}
	row, err := f.auth.client.MediaVideo.Get(ctx, first.ID)
	if err != nil || row.Received != "1111" || row.JobKey != "video:"+first.ID+":validate:0" {
		t.Fatal("persisted upload progress", err)
	}
	var steps int
	if err = f.auth.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM jobs WHERE kind='media.video' AND idempotency_key=?", row.JobKey).Scan(&steps); err != nil || steps != 1 {
		t.Fatal("finalize must enqueue exactly one processing step", steps, err)
	}
}

// MEDIA202 §15 scenario 3: cross-customer, booster and portal/purpose
// boundaries; drafts hidden from staff; grants bound to session, expiry and disposition.
func TestMediaVideoAuthorizationBoundaries(t *testing.T) {
	f := submissionDB(t)
	ctx := t.Context()
	sellerToken, seller := f.auth.login(t, "authz-video-seller@example.test")
	f.auth.clock.Add(121) // A second session of the same account waits out the email cooldown.
	secondToken, _ := f.auth.login(t, "authz-video-seller@example.test")
	otherToken, other := f.auth.login(t, "authz-video-other@example.test")
	_, boosterPending := f.auth.staffLogin(t, "authz-video-booster@example.test", identity.RoleBooster)
	_, _, booster := f.auth.enroll(t, boosterPending)
	_, adminPending := f.auth.staffLogin(t, "authz-video-admin@example.test", identity.RoleAdmin)
	_, _, admin := f.auth.enroll(t, adminPending)
	store := videoStore(f.auth, videoObjects(t, f.auth.client), &recordingScanner{})
	server := mediaServer(t, f.auth, store.Register)
	input := f.input
	input.RequestKey = uuid.NewString()
	draft, err := f.intake.Create(ctx, seller, input)
	if err != nil {
		t.Fatal(err)
	}
	m := syntheticMovie(t, movieSpec{size: 2*testVideoChunk + 10})
	intent := videoIntent(m.data, "seller", draft.Submission.ID)
	if _, err = store.CreateVideo(ctx, other, false, intent); !ent.IsNotFound(err) {
		t.Fatal("another customer created an intent in a foreign submission", err)
	}
	for _, staffPath := range []bool{false, true} {
		if _, err = store.CreateVideo(ctx, booster, staffPath, intent); !errors.Is(err, identity.ErrForbidden) {
			t.Fatal("booster portal created a video intent", staffPath, err)
		}
	}
	if _, err = store.CreateVideo(ctx, admin, true, intent); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("administrator created a seller intent", err)
	}
	for _, purpose := range []string{media.PurposeListing, media.PurposeNews} {
		if _, err = store.CreateVideo(ctx, seller, false, videoIntent(m.data, purpose, "")); !errors.Is(err, identity.ErrForbidden) {
			t.Fatal("customer created a staff video intent", purpose, err)
		}
	}
	view, err := store.CreateVideo(ctx, seller, false, intent)
	if err != nil {
		t.Fatal(err)
	}
	if err = store.PutChunk(ctx, other, view.ID, false, 0, videoChunks(m.data)[0]); !ent.IsNotFound(err) {
		t.Fatal("foreign chunk upload", err)
	}
	if _, err = store.VideoStatus(ctx, other, view.ID, false); !ent.IsNotFound(err) {
		t.Fatal("foreign status read", err)
	}
	if _, err = store.FinalizeVideo(ctx, other, view.ID, false); !ent.IsNotFound(err) {
		t.Fatal("foreign finalize", err)
	}
	for n, chunk := range videoChunks(m.data) {
		if err = store.PutChunk(ctx, seller, view.ID, false, int64(n), chunk); err != nil {
			t.Fatal(err)
		}
	}
	if _, err = store.FinalizeVideo(ctx, seller, view.ID, false); err != nil {
		t.Fatal(err)
	}
	if row := processVideo(t, f.auth, store, view.ID); string(row.State) != "ready" {
		t.Fatal("video not ready", row.State, row.RejectCode)
	}
	if _, err = store.GrantVideo(ctx, other, view.ID, false, "inline"); !ent.IsNotFound(err) {
		t.Fatal("foreign grant", err)
	}
	if _, err = store.VideoStatus(ctx, booster, view.ID, false); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("booster status read", err)
	}
	if err = store.RemoveVideo(ctx, other, view.ID, false); !ent.IsNotFound(err) {
		t.Fatal("foreign removal", err)
	}
	if _, err = store.GrantVideo(ctx, seller, view.ID, false, "embed"); !errors.Is(err, media.ErrInvalid) {
		t.Fatal("unknown disposition granted", err)
	}
	// The seller's own unsubmitted file stays hidden from staff, bound or not.
	bindSubmissionProfile(t, f.auth, f.intake, seller, draft)
	if _, err = f.intake.BindMedia(ctx, seller, draft.Submission.ID, submissions.MediaInput{Slot: media.SlotVideo, MediaID: view.ID}); err != nil {
		t.Fatal(err)
	}
	if _, err = store.VideoStatus(ctx, admin, view.ID, true); !ent.IsNotFound(err) {
		t.Fatal("draft seller video visible to staff", err)
	}
	if _, err = store.GrantVideo(ctx, admin, view.ID, true, "attachment"); !ent.IsNotFound(err) {
		t.Fatal("draft seller video downloadable by staff", err)
	}
	read, err := f.intake.Get(ctx, admin, draft.Submission.ID, true)
	if err != nil || len(read.Media) != 0 {
		t.Fatal("draft slot media listed for staff", err)
	}
	sellerRead, err := f.intake.Get(ctx, seller, draft.Submission.ID, false)
	if err != nil || len(sellerRead.Media) != 2 {
		t.Fatal("seller must see current slot files", err)
	}
	images := media.New(f.auth.client, f.auth.service, &memoryObjects{}, cleanScanner{})
	for _, file := range sellerRead.Media {
		if file.Kind == "image" {
			if _, err = images.Get(ctx, admin, file.ID, true); !ent.IsNotFound(err) {
				t.Fatal("draft slot picture visible to staff", err)
			}
		}
	}
	if err = store.RemoveVideo(ctx, seller, view.ID, false); !errors.Is(err, media.ErrConflict) {
		t.Fatal("a bound seller video was discarded", err)
	}

	customer := newPortalClient(t, server, identity.PortalCustomer, sellerToken)
	grant := grantURL(t, customer, "/api/v1/media/videos", view.ID, "preview")
	if got := customer.do(http.MethodGet, grant, nil, "", nil); got.status != http.StatusOK {
		t.Fatal("owner grant", got.status)
	}
	if got := newPortalClient(t, server, identity.PortalCustomer, secondToken).do(http.MethodGet, grant, nil, "", nil); got.status != http.StatusForbidden {
		t.Fatal("grant used by another session of the same account", got.status)
	}
	if got := newPortalClient(t, server, identity.PortalCustomer, otherToken).do(http.MethodGet, grant, nil, "", nil); got.status != http.StatusForbidden {
		t.Fatal("grant used by another customer", got.status)
	}
	if got := customer.do(http.MethodGet, strings.Replace(grant, "disposition=inline", "disposition=attachment", 1), nil, "", nil); got.status != http.StatusForbidden {
		t.Fatal("disposition tamper accepted", got.status)
	}
	// Correctly signed URLs prove the refusals below are about the time bound.
	signed := func(expires int64) string {
		value := strconv.FormatInt(expires, 10)
		signature := f.auth.service.RequestDigest("media-video-download", []byte(seller.Session.ID+":"+view.ID+":"+value+":inline"))
		return "/api/v1/media/videos/" + view.ID + "/content?expires=" + value + "&signature=" + url.QueryEscape(signature) + "&disposition=inline&portal=customer"
	}
	now := time.Now().Unix()
	if got := customer.do(http.MethodGet, signed(now+60), nil, "", nil); got.status != http.StatusOK {
		t.Fatal("valid signed grant", got.status)
	}
	if got := customer.do(http.MethodGet, signed(now-1), nil, "", nil); got.status != http.StatusForbidden {
		t.Fatal("expired grant accepted", got.status)
	}
	if got := customer.do(http.MethodGet, signed(now+16*60), nil, "", nil); got.status != http.StatusForbidden {
		t.Fatal("grant beyond 15 minutes accepted", got.status)
	}
	assertCookielessStream(t, f.auth, customer, newPortalClient(t, server, identity.PortalCustomer, secondToken), secondToken, seller, view.ID, grant)

	// After submission, staff may read the bound file; boosters never may.
	if _, err = f.intake.Edit(ctx, seller, draft.Submission.ID, submissionEdit(sellerRead)); err != nil {
		t.Fatal(err)
	}
	current, err := f.intake.Get(ctx, seller, draft.Submission.ID, false)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.intake.Transition(ctx, seller, draft.Submission.ID, false, "submit", submissions.Action{Version: current.Submission.Version}); err != nil {
		t.Fatal(err)
	}
	if _, err = store.VideoStatus(ctx, admin, view.ID, true); err != nil {
		t.Fatal("submitted seller video unavailable to staff", err)
	}
	if _, err = store.GrantVideo(ctx, admin, view.ID, true, "attachment"); err != nil {
		t.Fatal("submitted seller video download unavailable to staff", err)
	}
	if _, err = store.VideoStatus(ctx, booster, view.ID, true); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("booster used the staff video route", err)
	}
	if err = store.RemoveVideo(ctx, admin, view.ID, true); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("staff discarded seller evidence", err)
	}
	if got := customer.do(http.MethodGet, "/api/v1/videos/"+view.ID, nil, "", nil); got.status != http.StatusNotFound {
		t.Fatal("seller video publicly reachable", got.status)
	}
}
