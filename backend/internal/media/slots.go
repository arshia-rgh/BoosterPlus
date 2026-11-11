package media

import (
	"context"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountsubmission"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/mediafile"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/mediavideo"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// MEDIA202 cross-package contract. The submissions, resale and news packages
// call only these functions; the media package owns every media row rule.

// Seller submission slots. Pictures live in media_files; the video slot in media_videos.
const (
	SlotProfile = "profile"
	SlotSeasons = "seasons"
	SlotOther   = "other"
	SlotVideo   = "video"
)

// Staff video purposes. Seller videos use "seller" and are never public.
const (
	PurposeListing = "listing"
	PurposeNews    = "news"
)

// SlotMedia is the private submission view of one bound seller file.
type SlotMedia struct {
	Slot        string    `json:"slot"`
	Kind        string    `json:"kind"` // image | video
	ID          string    `json:"id"`
	Current     bool      `json:"current"`
	State       string    `json:"state"`
	Size        int64     `json:"size"`
	ContentType string    `json:"content_type"`
	BoundAt     time.Time `json:"bound_at"`
	DurationMS  int64     `json:"duration_ms,omitempty"`
	Width       int       `json:"width,omitempty"`
	Height      int       `json:"height,omitempty"`
}

// PublicVideo is the public listing/news projection of a ready staff video.
type PublicVideo struct {
	URL        string `json:"url"`
	DurationMS int64  `json:"duration_ms"`
	Width      int    `json:"width"`
	Height     int    `json:"height"`
}

// slotSentinel keeps slot-bound pictures out of the schema-55 reaper, which
// deletes unbound rows by expiry; it makes a forward recovery non-destructive.
var slotSentinel = time.Date(2100, 1, 1, 0, 0, 0, 0, time.UTC)

const (
	maxSlotImages = 16
	maxSlotVideos = 3
)

func pictureSlot(slot string) bool {
	return slot == SlotProfile || slot == SlotSeasons || slot == SlotOther
}

// BindSlot binds, replaces or (with mediaID "") clears one seller slot inside the
// caller's authorized submission transaction. The caller has already locked the
// submission row FOR UPDATE and checked ownership and state (draft or
// needs_information); state is passed so replacement can delete (draft) or
// supersede (needs_information) the previous file. Errors: ErrInvalid, ErrConflict,
// identity.ErrLimited.
func BindSlot(ctx context.Context, tx *ent.Tx, userID, submissionID, state, conversationID, slot, mediaID string, now time.Time) error {
	if !pictureSlot(slot) && slot != SlotVideo || mediaID != "" && !canonicalID(mediaID) {
		return ErrInvalid
	}
	draft := state == string(accountsubmission.StateDraft)
	if !draft && state != string(accountsubmission.StateNeedsInformation) {
		return ErrConflict
	}
	if mediaID == "" && (slot == SlotProfile || slot == SlotVideo) && !draft {
		return ErrConflict
	}
	if slot == SlotVideo {
		return bindVideoSlot(ctx, tx, userID, submissionID, mediaID, draft, now)
	}
	current, err := tx.MediaFile.Query().Where(mediafile.SubmissionIDEQ(submissionID), mediafile.CurrentSlotEQ(slot)).Only(ctx)
	if err != nil && !ent.IsNotFound(err) {
		return err
	}
	if current != nil && current.ID == mediaID {
		return nil
	}
	if mediaID != "" {
		file, e := tx.MediaFile.Get(ctx, mediaID)
		if ent.IsNotFound(e) {
			return ErrConflict
		}
		if e != nil {
			return e
		}
		if file.UserID != userID || file.ConversationID != conversationID || file.Visibility != mediafile.VisibilityPublic || file.State != mediafile.StateReady || file.MessageID != nil || file.IntakeKey != "" || file.IntakeOrderID != nil || file.SubmissionID != nil || !file.ExpiresAt.After(now) {
			return ErrConflict
		}
		bound, e := tx.MediaFile.Query().Where(mediafile.SubmissionIDEQ(submissionID), mediafile.StateNEQ(mediafile.StateDeleted)).Count(ctx)
		if e != nil {
			return e
		}
		if bound >= maxSlotImages {
			return identity.ErrLimited
		}
	}
	if current != nil {
		update := tx.MediaFile.Update().Where(mediafile.IDEQ(current.ID), mediafile.CurrentSlotEQ(slot)).ClearCurrentSlot().SetUpdatedAt(now)
		if draft {
			// Never submitted, so staff never saw it: purge through the normal expiry path.
			update.SetState(mediafile.StateDeleted).ClearPurgedAt().SetExpiresAt(now)
		}
		if err = changedOne(update.Save(ctx)); err != nil {
			return err
		}
	}
	if mediaID == "" {
		return nil
	}
	return changedOne(tx.MediaFile.Update().Where(mediafile.IDEQ(mediaID), mediafile.SubmissionIDIsNil(), mediafile.StateEQ(mediafile.StateReady), mediafile.MessageIDIsNil(), mediafile.IntakeOrderIDIsNil(), mediafile.ExpiresAtGT(now)).SetSubmissionID(submissionID).SetSlot(slot).SetCurrentSlot(slot).SetBoundAt(now).SetExpiresAt(slotSentinel).SetUpdatedAt(now).Save(ctx))
}

func bindVideoSlot(ctx context.Context, tx *ent.Tx, userID, submissionID, mediaID string, draft bool, now time.Time) error {
	current, err := tx.MediaVideo.Query().Where(mediavideo.SubmissionIDEQ(submissionID), mediavideo.CurrentSlotEQ(SlotVideo)).Only(ctx)
	if err != nil && !ent.IsNotFound(err) {
		return err
	}
	if current != nil && current.ID == mediaID {
		return nil
	}
	if mediaID != "" {
		video, e := tx.MediaVideo.Get(ctx, mediaID)
		if ent.IsNotFound(e) {
			return ErrConflict
		}
		if e != nil {
			return e
		}
		if video.UserID != userID || video.Purpose != mediavideo.PurposeSeller || video.SubmissionID == nil || *video.SubmissionID != submissionID || video.State != mediavideo.StateReady || video.CurrentSlot != nil || video.BoundAt != nil || !video.ExpiresAt.After(now) {
			return ErrConflict
		}
		bound, e := tx.MediaVideo.Query().Where(mediavideo.SubmissionIDEQ(submissionID), mediavideo.BoundAtNotNil(), mediavideo.StateNEQ(mediavideo.StateDeleted)).Count(ctx)
		if e != nil {
			return e
		}
		if bound >= maxSlotVideos {
			return identity.ErrLimited
		}
	}
	if current != nil {
		update := tx.MediaVideo.Update().Where(mediavideo.IDEQ(current.ID), mediavideo.CurrentSlotEQ(SlotVideo)).ClearCurrentSlot().SetUpdatedAt(now)
		if draft {
			update.SetState(mediavideo.StateDeleted).ClearPurgedAt()
		}
		if err = changedOne(update.Save(ctx)); err != nil {
			return err
		}
	}
	if mediaID == "" {
		return nil
	}
	return changedOne(tx.MediaVideo.Update().Where(mediavideo.IDEQ(mediaID), mediavideo.CurrentSlotIsNil(), mediavideo.BoundAtIsNil(), mediavideo.StateEQ(mediavideo.StateReady), mediavideo.ExpiresAtGT(now)).SetCurrentSlot(SlotVideo).SetBoundAt(now).SetUpdatedAt(now).Save(ctx))
}

// changedOne requires a conditional update to have changed exactly one row.
func changedOne(count int, err error) error {
	if err != nil {
		return err
	}
	if count != 1 {
		return ErrConflict
	}
	return nil
}

// SubmissionMedia lists bound seller files. Sellers receive current files only;
// administrators receive all bound files, and nothing while the submission is a draft.
func SubmissionMedia(ctx context.Context, client *ent.Client, submissionID, state string, admin bool) ([]SlotMedia, error) {
	out := []SlotMedia{}
	if admin && state == string(accountsubmission.StateDraft) {
		return out, nil
	}
	images := client.MediaFile.Query().Where(mediafile.SubmissionIDEQ(submissionID), mediafile.StateNEQ(mediafile.StateDeleted))
	videos := client.MediaVideo.Query().Where(mediavideo.SubmissionIDEQ(submissionID), mediavideo.BoundAtNotNil(), mediavideo.StateNEQ(mediavideo.StateDeleted))
	if !admin {
		images.Where(mediafile.CurrentSlotNotNil())
		videos.Where(mediavideo.CurrentSlotNotNil())
	}
	files, err := images.Order(ent.Asc(mediafile.FieldBoundAt), ent.Asc(mediafile.FieldID)).All(ctx)
	if err != nil {
		return nil, err
	}
	for _, f := range files {
		if f.Slot == nil || f.BoundAt == nil {
			continue
		}
		out = append(out, SlotMedia{Slot: *f.Slot, Kind: "image", ID: f.ID, Current: f.CurrentSlot != nil, State: string(f.State), Size: f.CleanSize, ContentType: f.CleanContentType, BoundAt: *f.BoundAt})
	}
	rows, err := videos.Order(ent.Asc(mediavideo.FieldBoundAt), ent.Asc(mediavideo.FieldID)).All(ctx)
	if err != nil {
		return nil, err
	}
	for _, v := range rows {
		kind := "video/mp4"
		if v.Container == "mov" {
			kind = "video/quicktime"
		}
		out = append(out, SlotMedia{Slot: SlotVideo, Kind: "video", ID: v.ID, Current: v.CurrentSlot != nil, State: string(v.State), Size: v.Size, ContentType: kind, BoundAt: *v.BoundAt, DurationMS: v.DurationMs, Width: v.Width, Height: v.Height})
	}
	return out, nil
}

// HasProfile reports whether the submission has a current ready profile picture.
func HasProfile(ctx context.Context, client *ent.Client, submissionID string) (bool, error) {
	return client.MediaFile.Query().Where(mediafile.SubmissionIDEQ(submissionID), mediafile.CurrentSlotEQ(SlotProfile), mediafile.StateEQ(mediafile.StateReady)).Exist(ctx)
}

// HasVideo reports whether the submission has a current, bound, ready seller video.
func HasVideo(ctx context.Context, client *ent.Client, submissionID string) (bool, error) {
	return client.MediaVideo.Query().Where(
		mediavideo.SubmissionIDEQ(submissionID),
		mediavideo.PurposeEQ(mediavideo.PurposeSeller),
		mediavideo.CurrentSlotEQ(SlotVideo),
		mediavideo.BoundAtNotNil(),
		mediavideo.StateEQ(mediavideo.StateReady),
	).Exist(ctx)
}

// CheckStaffVideo is the read-only form of ReferenceStaffVideo for blocker and
// progress reads: it requires a ready video of purpose and never records a reference.
func CheckStaffVideo(ctx context.Context, client *ent.Client, id, purpose string) error {
	if !canonicalID(id) || purpose != PurposeListing && purpose != PurposeNews {
		return ErrInvalid
	}
	row, err := client.MediaVideo.Get(ctx, id)
	if ent.IsNotFound(err) {
		return ErrInvalid
	}
	if err != nil {
		return err
	}
	if string(row.Purpose) != purpose {
		return ErrInvalid
	}
	if row.State != mediavideo.StateReady {
		return ErrConflict
	}
	return nil
}

// ReferenceStaffVideo validates a staff video reference for purpose, requiring
// state ready when ready is true, and records its first reference (bound_at)
// inside the caller's transaction. Errors: ErrInvalid (missing/wrong purpose),
// ErrConflict (not ready or deleted).
func ReferenceStaffVideo(ctx context.Context, tx *ent.Tx, id, purpose string, ready bool, now time.Time) (*ent.MediaVideo, error) {
	if !canonicalID(id) || purpose != PurposeListing && purpose != PurposeNews {
		return nil, ErrInvalid
	}
	row, err := tx.MediaVideo.Get(ctx, id)
	if ent.IsNotFound(err) {
		return nil, ErrInvalid
	}
	if err != nil {
		return nil, err
	}
	if string(row.Purpose) != purpose {
		return nil, ErrInvalid
	}
	if row.State == mediavideo.StateDeleted || ready && row.State != mediavideo.StateReady {
		return nil, ErrConflict
	}
	if row.BoundAt != nil {
		return row, nil
	}
	// Referenced staff videos are retained like artwork; the reaper only revokes
	// unbound rows, and the state predicate serializes with it.
	if err = changedOne(tx.MediaVideo.Update().Where(mediavideo.IDEQ(id), mediavideo.BoundAtIsNil(), mediavideo.StateNEQ(mediavideo.StateDeleted)).SetBoundAt(now).SetUpdatedAt(now).Save(ctx)); err != nil {
		return nil, err
	}
	return tx.MediaVideo.Get(ctx, id)
}

// VideoInfo returns the public projection of a ready staff video for a listing
// or article that already references it; it performs no publication check.
func VideoInfo(ctx context.Context, client *ent.Client, id string) (PublicVideo, error) {
	if !canonicalID(id) {
		return PublicVideo{}, ErrInvalid
	}
	row, err := client.MediaVideo.Query().Where(mediavideo.IDEQ(id), mediavideo.StateEQ(mediavideo.StateReady), mediavideo.PurposeIn(mediavideo.PurposeListing, mediavideo.PurposeNews)).Only(ctx)
	if err != nil {
		return PublicVideo{}, err
	}
	return PublicVideo{URL: VideoPath(id), DurationMS: row.DurationMs, Width: row.Width, Height: row.Height}, nil
}

// VideoPath is the stable public URL of a staff video.
func VideoPath(id string) string { return "/api/v1/videos/" + id }
