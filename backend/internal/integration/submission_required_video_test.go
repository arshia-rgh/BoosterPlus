//go:build integration

package integration

import (
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/mediavideo"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/submissions"
)

func TestSubmissionRequiresCurrentReadyVideoOnSubmitAndResubmit(t *testing.T) {
	f := submissionDB(t)
	ctx := t.Context()
	v := f.createSubmission(t)
	id := v.Submission.ID
	// Complete account details remain saveable before either required upload exists.
	v, err := f.intake.Edit(ctx, f.buyer, id, submissionEdit(v))
	if err != nil || v.Submission.State != "draft" {
		t.Fatal("draft details must save without media", err)
	}
	bindSubmissionProfile(t, f.auth, f.intake, f.buyer, v)
	refuseWithoutVideo := func(label string) {
		t.Helper()
		before, e := f.intake.Events(ctx, f.buyer, id, false, 0)
		if e != nil {
			t.Fatal(e)
		}
		if _, e = f.intake.Transition(ctx, f.buyer, id, false, "submit", submissions.Action{Version: v.Submission.Version}); !mediaIssue(e, "media.video") {
			t.Fatal(label, "must identify the required video", e)
		}
		current, e := f.intake.Get(ctx, f.buyer, id, false)
		if e != nil || current.Submission != v.Submission {
			t.Fatal(label, "must not change the submission", current.Submission, e)
		}
		after, e := f.intake.Events(ctx, f.buyer, id, false, 0)
		if e != nil || len(after) != len(before) {
			t.Fatal(label, "must not record a submission event", e)
		}
	}
	refuseWithoutVideo("missing video")
	store := videoStore(f.auth, &memoryObjects{}, cleanScanner{})
	sample := syntheticMovie(t, movieSpec{size: 2048})
	if _, err = store.CreateVideo(ctx, f.buyer, false, videoIntent(sample.data, "seller", id)); err != nil {
		t.Fatal(err)
	}
	refuseWithoutVideo("unfinished upload")
	uploaded := uploadVideo(t, store, f.buyer, false, videoIntent(sample.data, "seller", id), sample.data)
	refuseWithoutVideo("processing video")
	ready := processVideo(t, f.auth, store, uploaded.ID)
	if ready.State != mediavideo.StateReady {
		t.Fatal("synthetic video must finish scanning", ready.State)
	}
	refuseWithoutVideo("ready but unbound video")
	if _, err = f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotVideo, MediaID: ready.ID}); err != nil {
		t.Fatal(err)
	}
	if _, err = f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotVideo}); err != nil {
		t.Fatal("a draft video must remain removable", err)
	}
	refuseWithoutVideo("cleared draft video")
	ready = readyVideo(t, f.auth, store, f.buyer, false, "seller", id, sample.data)
	if _, err = f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotVideo, MediaID: ready.ID}); err != nil {
		t.Fatal(err)
	}
	v, err = f.intake.Transition(ctx, f.buyer, id, false, "submit", submissions.Action{Version: v.Submission.Version})
	if err != nil || v.Submission.State != "submitted" {
		t.Fatal("current ready video must allow submission", err)
	}
	v, err = f.intake.Transition(ctx, f.admin, id, true, "clarify", submissions.Action{Version: v.Submission.Version, Note: "Please replace the skins video."})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotVideo}); !mediaIssue(err, "media.video") {
		t.Fatal("requested changes must replace the required video instead of clearing it", err)
	}
	retained, err := f.auth.client.MediaVideo.Get(ctx, ready.ID)
	if err != nil || retained.CurrentSlot == nil || *retained.CurrentSlot != media.SlotVideo || retained.State != mediavideo.StateReady {
		t.Fatal("refused removal must retain the current ready video", err)
	}
	// Before this requirement, a seller could clear a video during clarification.
	// Recreate that persisted legacy state so superseded evidence cannot pass the
	// new resubmission rule, while ordinary requested details remain saveable.
	if _, err = f.auth.client.MediaVideo.UpdateOneID(ready.ID).ClearCurrentSlot().Save(ctx); err != nil {
		t.Fatal(err)
	}
	previous, err := f.auth.client.MediaVideo.Get(ctx, ready.ID)
	if err != nil || previous.State != mediavideo.StateReady || previous.CurrentSlot != nil || previous.BoundAt == nil {
		t.Fatal("staff must retain the superseded ready video", err)
	}
	v, err = f.intake.Edit(ctx, f.buyer, id, submissionEdit(v))
	if err != nil || v.Submission.State != "needs_information" {
		t.Fatal("requested details must save while the replacement is missing", err)
	}
	refuseWithoutVideo("superseded ready video")
	replacement := readyVideo(t, f.auth, store, f.buyer, false, "seller", id, sample.data)
	if _, err = f.intake.BindMedia(ctx, f.buyer, id, submissions.MediaInput{Slot: media.SlotVideo, MediaID: replacement.ID}); err != nil {
		t.Fatal(err)
	}
	v, err = f.intake.Transition(ctx, f.buyer, id, false, "submit", submissions.Action{Version: v.Submission.Version})
	if err != nil || v.Submission.State != "submitted" {
		t.Fatal("replacement ready video must allow resubmission", err)
	}
}
