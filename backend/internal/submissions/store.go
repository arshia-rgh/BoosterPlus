package submissions

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountsubmission"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/selleroffer"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/notifications"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/ownerevents"
)

func validVersion(version int) bool { return version >= 1 && version < 2147483646 }

// Create atomically creates a deduplicated private draft and separate seller review thread.
func (s *Store) Create(ctx context.Context, p *identity.Principal, input CreateInput) (View, error) {
	key, err := uuid.Parse(input.RequestKey)
	if err != nil || key.String() != input.RequestKey || !text(input.Title, 1, 120) || len(input.Slug) > 80 || len(input.ReleaseID) > 36 {
		return View{}, ErrInvalid
	}
	raw, err := json.Marshal(input)
	if err != nil {
		return View{}, err
	}
	digest := s.auth.RequestDigest("submission-create", raw)
	var result View
	err = s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		existing, e := tx.AccountSubmission.Query().Where(accountsubmission.UserIDEQ(current.User.ID), accountsubmission.RequestKeyEQ(input.RequestKey)).Only(ctx)
		if e == nil {
			if existing.RequestHash != digest {
				return ErrConflict
			}
			result, e = view(ctx, tx.Client(), existing, false)
			return e
		}
		if !ent.IsNotFound(e) {
			return e
		}
		count, e := tx.AccountSubmission.Query().Where(accountsubmission.UserIDEQ(current.User.ID), accountsubmission.StateNotIn(accountsubmission.StateRejected, accountsubmission.StateWithdrawn)).Count(ctx)
		if e != nil {
			return e
		}
		if count >= 20 {
			return ErrConflict
		}
		release, e := catalog.New(tx.Client(), s.auth).Published(ctx, input.Slug)
		if e != nil {
			return e
		}
		if release.ID != input.ReleaseID || !catalog.Available(release.Configuration, release.Paused, "accounts") || release.Configuration.Intake == nil {
			return ErrConflict
		}
		snapshot, e := document(release)
		if e != nil {
			return e
		}
		now := s.now().UTC()
		row, e := tx.AccountSubmission.Create().SetUserID(current.User.ID).SetGameID(release.GameID).SetGameName(release.Configuration.Name).SetSlug(release.Slug).SetTitle(input.Title).SetSnapshot(snapshot).SetAnswers(map[string]any{}).SetOwnershipNotes("").SetOwnershipStatement(statementTransfer).SetCurrentNote("Private draft; no commercial agreement has been offered.").SetRequestKey(input.RequestKey).SetRequestHash(digest).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
		if e != nil {
			return e
		}
		threadID, e := uuid.NewV7()
		if e != nil {
			return e
		}
		_, e = tx.Conversation.Create().SetID(threadID.String()).SetUserID(row.UserID).SetSubmissionID(row.ID).SetKind(conversation.KindSubmission).SetSubject("Account submission review").SetSlug(row.Slug).SetRequestKey(uuid.NewString()).SetRequestHash(s.auth.RequestDigest("submission-thread", []byte(row.ID))).SetCreatedBy(current.User.ID).SetCreatedAt(now).SetStateChangedAt(now).SetUpdatedAt(now).SetPublicUpdatedAt(now).Save(ctx)
		if e != nil {
			return e
		}
		if e = s.event(ctx, tx, current, row, "created", row.CurrentNote, now); e != nil {
			return e
		}
		result, e = view(ctx, tx.Client(), row, false)
		return e
	})
	return result, err
}

// Edit saves only a draft or explicitly requested clarification, never a reviewed submission.
func (s *Store) Edit(ctx context.Context, p *identity.Principal, id string, input Edit) (View, error) {
	if !validVersion(input.Version) || len(input.Answers) > 40 {
		return View{}, ErrInvalid
	}
	if issues := editIssues(input); len(issues) > 0 {
		return View{}, &catalog.Invalid{Issues: issues}
	}
	var result View
	err := s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		row, e := owned(ctx, tx.Client(), current, id, false)
		if e != nil {
			return e
		}
		if row.Version != input.Version || !slices.Contains([]accountsubmission.State{accountsubmission.StateDraft, accountsubmission.StateNeedsInformation}, row.State) {
			return ErrConflict
		}
		// A form opened before a release may show the other sentence; its tick must
		// not be recorded as this one.
		shown := input.OwnershipStatement
		if shown == "" {
			shown = statementAuthority
		}
		if input.OwnershipDeclared && shown != row.OwnershipStatement {
			return ErrConflict
		}
		release, e := decode[catalog.Release](row.Snapshot)
		if e != nil {
			return e
		}
		validated := catalog.ValidateIntake(release.Configuration, input.Answers, false)
		if len(validated.Issues) > 0 {
			return &catalog.Invalid{Issues: validated.Issues}
		}
		data, e := document(validated.Answers)
		if e != nil {
			return e
		}
		now := s.now().UTC()
		row, e = tx.AccountSubmission.UpdateOneID(id).AddVersion(1).SetTitle(input.Title).SetAnswers(data).SetOwnershipNotes(input.OwnershipNotes).SetOwnershipDeclared(input.OwnershipDeclared).SetUpdatedAt(now).Save(ctx)
		if e != nil {
			return e
		}
		if e = s.event(ctx, tx, current, row, "edited", "Private draft information updated; submit it when ready for review.", now); e != nil {
			return e
		}
		result, e = view(ctx, tx.Client(), row, false)
		return e
	})
	return result, err
}

// Transition records intake decisions only. Commercial acceptance and payout are separate gates.
func (s *Store) Transition(ctx context.Context, p *identity.Principal, id string, admin bool, action string, input Action) (View, error) {
	if !validVersion(input.Version) {
		return View{}, ErrInvalid
	}
	if !text(input.Note, 0, 2000) {
		return View{}, &catalog.Invalid{Issues: []catalog.Issue{{Path: "note", Message: "Use no more than 2,000 characters, without control characters."}}}
	}
	var result View
	err := s.auth.AuthorizedTransaction(ctx, p, capability(admin), admin, func(tx *ent.Tx, current *identity.Principal) error {
		row, e := owned(ctx, tx.Client(), current, id, admin)
		if e != nil {
			return e
		}
		if row.Version != input.Version {
			return ErrConflict
		}
		var next accountsubmission.State
		note := input.Note
		if admin {
			if !text(note, 1, 2000) {
				return &catalog.Invalid{Issues: []catalog.Issue{{Path: "note", Message: "Explain this review decision in 1–2,000 characters."}}}
			}
			if !slices.Contains([]accountsubmission.State{accountsubmission.StateSubmitted, accountsubmission.StateNeedsInformation, accountsubmission.StateApprovedPendingTerms}, row.State) {
				return ErrConflict
			}
			switch action {
			case "clarify":
				next = accountsubmission.StateNeedsInformation
			case "reject":
				next = accountsubmission.StateRejected
			case "approve_review":
				if row.State != accountsubmission.StateSubmitted {
					return ErrConflict
				}
				next = accountsubmission.StateApprovedPendingTerms
			default:
				return ErrInvalid
			}
		} else {
			switch action {
			case "submit":
				if row.State != accountsubmission.StateDraft && row.State != accountsubmission.StateNeedsInformation {
					return ErrConflict
				}
				release, decodeErr := decode[catalog.Release](row.Snapshot)
				if decodeErr != nil {
					return decodeErr
				}
				answers, decodeErr := decode[catalog.Answers](row.Answers)
				if decodeErr != nil {
					return decodeErr
				}
				validated := catalog.ValidateIntake(release.Configuration, answers, true)
				if len(validated.Issues) > 0 {
					return &catalog.Invalid{Issues: validated.Issues}
				}
				if !row.OwnershipDeclared {
					return &catalog.Invalid{Issues: []catalog.Issue{{Path: "ownership_declared", Message: "Confirm your authority to submit this account for sale."}}}
				}
				profile, profileErr := media.HasProfile(ctx, tx.Client(), row.ID)
				if profileErr != nil {
					return profileErr
				}
				if !profile {
					return &catalog.Invalid{Issues: []catalog.Issue{{Path: "media.profile", Message: "Add a profile picture before submitting."}}}
				}
				video, videoErr := media.HasVideo(ctx, tx.Client(), row.ID)
				if videoErr != nil {
					return videoErr
				}
				if !video {
					return &catalog.Invalid{Issues: []catalog.Issue{{Path: "media.video", Message: "Add a video of your Elite and higher skins."}}}
				}
				next, note = accountsubmission.StateSubmitted, "Account submitted for private review. No purchase or payout agreement exists yet."
			case "withdraw":
				if row.State == accountsubmission.StateRejected || row.State == accountsubmission.StateWithdrawn || row.State == accountsubmission.StateAccepted {
					return ErrConflict
				}
				next, note = accountsubmission.StateWithdrawn, "Submission withdrawn before any commercial acceptance."
			default:
				return ErrInvalid
			}
		}
		if next == row.State {
			return ErrConflict
		}
		now := s.now().UTC()
		again := row.State == accountsubmission.StateNeedsInformation
		row, e = tx.AccountSubmission.UpdateOneID(id).AddVersion(1).SetState(next).SetCurrentNote(note).SetUpdatedAt(now).Save(ctx)
		if e != nil {
			return e
		}
		if e = s.closeOffer(ctx, tx, current, row, now); e != nil {
			return e
		}
		if e = s.event(ctx, tx, current, row, action, note, now); e != nil {
			return e
		}
		if action == "submit" {
			if e = ownerevents.AccountSubmitted(ctx, tx, row.ID, row.Version, again); e != nil {
				return e
			}
		}
		result, e = view(ctx, tx.Client(), row, admin)
		return e
	})
	return result, err
}

// closeOffer ends a proposal the seller has not answered: its submission has moved
// on, so nobody may accept it later (owner, 24 December 2026, #934). An accepted
// agreement is never touched.
func (s *Store) closeOffer(ctx context.Context, tx *ent.Tx, p *identity.Principal, row *ent.AccountSubmission, now time.Time) error {
	offer, err := tx.SellerOffer.Query().Where(selleroffer.ActiveSubmissionIDEQ(row.ID), selleroffer.StateEQ("offered")).Only(ctx)
	if ent.IsNotFound(err) {
		return nil
	}
	if err != nil {
		return err
	}
	state, action := "withdrawn", "offer_closed"
	if !offer.ExpiresAt.After(now) {
		state, action = "expired", "offer_expired" // Time ended it first.
	}
	offer, err = tx.SellerOffer.UpdateOneID(offer.ID).SetState(state).ClearActiveSubmissionID().AddVersion(1).SetUpdatedAt(now).Save(ctx)
	if err != nil {
		return err
	}
	if _, err = tx.AuthAudit.Create().SetID(uuid.NewString()).SetActorID(p.User.ID).SetAction("resale_" + action).SetTargetID(offer.ID).SetMetadata(map[string]string{}).SetCreatedAt(now).Save(ctx); err != nil || state == "expired" {
		return err
	}
	role := "staff"
	if p.User.ID == row.UserID {
		role = "seller"
	}
	reason := "PLAYORA asked for more information, so this offer closed."
	if row.State == accountsubmission.StateRejected {
		reason = "PLAYORA rejected the submission, so this offer closed."
	}
	if row.State == accountsubmission.StateWithdrawn {
		reason = "The seller withdrew the submission, so this offer closed."
	}
	return tx.SellerOfferEvent.Create().SetOfferID(offer.ID).SetVersion(offer.Version).SetAction(action).SetActorID(p.User.ID).SetActorRole(role).SetNote(reason).SetCreatedAt(now).Exec(ctx)
}

// BindMedia binds, replaces or clears one fixed seller media slot. It holds the
// submission row lock so binding serializes with review transitions, and it
// deliberately leaves the details form version unchanged.
func (s *Store) BindMedia(ctx context.Context, p *identity.Principal, id string, input MediaInput) (View, error) {
	if !validMediaInput(input) {
		return View{}, ErrInvalid
	}
	var result View
	err := s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		if e := lockOwned(ctx, tx, id, current.User.ID); e != nil {
			return e
		}
		row, e := owned(ctx, tx.Client(), current, id, false)
		if e != nil {
			return e
		}
		if row.State != accountsubmission.StateDraft && row.State != accountsubmission.StateNeedsInformation {
			return ErrConflict
		}
		if input.MediaID == "" && input.Slot == media.SlotProfile && row.State == accountsubmission.StateNeedsInformation {
			return &catalog.Invalid{Issues: []catalog.Issue{{Path: "media.profile", Message: "Replace the profile picture instead of removing it."}}}
		}
		if input.MediaID == "" && input.Slot == media.SlotVideo && row.State == accountsubmission.StateNeedsInformation {
			return &catalog.Invalid{Issues: []catalog.Issue{{Path: "media.video", Message: "Replace the skins video instead of removing it."}}}
		}
		thread, e := tx.Conversation.Query().Where(conversation.SubmissionIDEQ(row.ID), conversation.UserIDEQ(row.UserID), conversation.KindEQ(conversation.KindSubmission)).Only(ctx)
		if e != nil {
			return e
		}
		now := s.now().UTC()
		if e = media.BindSlot(ctx, tx, current.User.ID, row.ID, string(row.State), thread.ID, input.Slot, input.MediaID, now); e != nil {
			return e
		}
		action := "submission_media_bound"
		if input.MediaID == "" {
			action = "submission_media_cleared"
		}
		if _, e = tx.AuthAudit.Create().SetID(uuid.NewString()).SetActorID(current.User.ID).SetAction(action).SetTargetID(row.ID).SetMetadata(map[string]string{"slot": input.Slot}).SetCreatedAt(now).Save(ctx); e != nil {
			return e
		}
		result, e = view(ctx, tx.Client(), row, false)
		return e
	})
	return result, err
}

// lockOwned takes the seller's submission row lock before any media rule reads.
func lockOwned(ctx context.Context, tx *ent.Tx, id, userID string) (result error) {
	rows, err := tx.QueryContext(ctx, "SELECT id FROM account_submissions WHERE id=? AND user_id=? FOR UPDATE", id, userID)
	if err != nil {
		return err
	}
	defer func() { result = errors.Join(result, rows.Close()) }()
	rows.Next() // Missing rows are reported by the following ownership read.
	return rows.Err()
}

func (s *Store) event(ctx context.Context, tx *ent.Tx, p *identity.Principal, row *ent.AccountSubmission, action, note string, now time.Time) error {
	_, err := tx.AuthAudit.Create().SetID(uuid.NewString()).SetActorID(p.User.ID).SetTargetID(row.ID).SetAction("submission_" + action).SetMetadata(map[string]string{}).SetCreatedAt(now).Save(ctx)
	if err != nil {
		return err
	}
	role := "staff"
	if p.User.ID == row.UserID {
		role = "seller"
	}
	event, err := tx.SubmissionEvent.Create().SetSubmissionID(row.ID).SetVersion(row.Version).SetState(string(row.State)).SetAction(action).SetMessage(note).SetActorRole(role).SetCreatedAt(now).Save(ctx)
	if err != nil {
		return err
	}
	if p.User.ID != row.UserID {
		return notifications.Enqueue(ctx, tx, row.UserID, row.ID, event.ID, "submission_seller", now)
	}
	if action != "submit" && action != "withdraw" {
		return nil
	}
	thread, err := tx.Conversation.Query().Where(conversation.SubmissionIDEQ(row.ID)).Only(ctx)
	if err != nil {
		return err
	}
	if thread.AssignedTo != "" && thread.AssignedTo != p.User.ID {
		return notifications.Enqueue(ctx, tx, thread.AssignedTo, thread.ID, event.ID, "conversation_staff", now)
	}
	return nil
}
