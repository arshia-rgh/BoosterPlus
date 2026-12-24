// Package submissions owns private seller intake before any commercial agreement.
package submissions

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountsubmission"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/submissionevent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
)

// ErrConflict requires reloading the observed submission or current intake catalog.
var ErrConflict = errors.New("submission changed or unavailable")

// ErrInvalid never echoes private ownership information.
var ErrInvalid = errors.New("invalid submission input")

// Store shares the identity authorization fence with private conversations and catalog changes.
type Store struct {
	client *ent.Client
	auth   *identity.Service
	now    func() time.Time
}

// New never runs migrations or creates commercial terms.
func New(client *ent.Client, auth *identity.Service, now func() time.Time) *Store {
	if now == nil {
		now = time.Now
	}
	return &Store{client, auth, now}
}
func capability(admin bool) string {
	if admin {
		return "admin"
	}
	return "account"
}
func text(value string, minimum, maximum int) bool {
	return utf8.ValidString(value) && utf8.RuneCountInString(strings.TrimSpace(value)) >= minimum && utf8.RuneCountInString(value) <= maximum && !strings.ContainsRune(value, 0)
}
func document(value any) (map[string]any, error) {
	raw, err := json.Marshal(value)
	if err != nil {
		return nil, err
	}
	var out map[string]any
	err = json.Unmarshal(raw, &out)
	return out, err
}
func decode[T any](value map[string]any) (T, error) {
	var out T
	raw, err := json.Marshal(value)
	if err != nil {
		return out, err
	}
	err = json.Unmarshal(raw, &out)
	return out, err
}
func owned(ctx context.Context, c *ent.Client, p *identity.Principal, id string, admin bool) (*ent.AccountSubmission, error) {
	if err := identity.Require(p, capability(admin)); err != nil {
		return nil, err
	}
	q := c.AccountSubmission.Query().Where(accountsubmission.IDEQ(id))
	if !admin {
		q.Where(accountsubmission.UserIDEQ(p.User.ID))
	}
	return q.Only(ctx)
}

// CreateInput binds one private draft to the catalog the seller actually saw.
type CreateInput struct {
	RequestKey string `json:"request_key"`
	Slug       string `json:"slug"`
	ReleaseID  string `json:"release_id"`
	Title      string `json:"title"`
}

// statementTransfer is what submissions created since card #571 declare; earlier
// ones keep the column default, "authority".
const (
	statementAuthority = "authority"
	statementTransfer  = "transfer"
)

// Edit contains ordinary private data; pictures and the video are bound to fixed
// media slots through MediaInput, never through this versioned form.
type Edit struct {
	Version           int             `json:"version"`
	Title             string          `json:"title"`
	Answers           catalog.Answers `json:"answers"`
	OwnershipNotes    string          `json:"ownership_notes"`
	OwnershipDeclared bool            `json:"ownership_declared"`
	// OwnershipStatement is the sentence the form showed next to the tick. It is
	// only compared with the record, never stored; a form that predates it sends none.
	OwnershipStatement string `json:"ownership_statement"`
}

// MediaInput binds, replaces or (with an empty media ID) clears one fixed seller slot.
type MediaInput struct {
	Slot    string `json:"slot"`
	MediaID string `json:"media_id"`
}

// Action cannot issue or accept commercial offers, mark ownership transferred or create payouts.
type Action struct {
	Version int    `json:"version"`
	Note    string `json:"note"`
}

// Summary omits form answers, account identities and ownership evidence from lists.
type Summary struct {
	ID        string    `json:"id"`
	Version   int       `json:"version"`
	Title     string    `json:"title"`
	Game      string    `json:"game"`
	Slug      string    `json:"slug"`
	State     string    `json:"state"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
	// OfferState and ListingState are set only in the seller's own list.
	OfferState   string `json:"offer_state,omitempty"`
	ListingState string `json:"listing_state,omitempty"`
}

// Seller names the customer on the staff record.
type Seller struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// View is private to the seller and authenticated administrators, never assigned boosters.
type View struct {
	Submission        Summary         `json:"submission"`
	Offer             catalog.Release `json:"offer"`
	Answers           catalog.Answers `json:"answers"`
	OwnershipNotes    string          `json:"ownership_notes"`
	OwnershipDeclared bool            `json:"ownership_declared"`
	// OwnershipStatement names the sentence this seller ticks: "authority" or "transfer".
	OwnershipStatement string `json:"ownership_statement"`
	Note               string `json:"note"`
	ConversationID     string `json:"conversation_id"`
	// Media lists bound slot files: the seller sees current files, administrators
	// see every bound file once the submission has left draft.
	Media []media.SlotMedia `json:"media"`
	// Seller and SubmittedAt, the latest time they sent it, are present for administrators only.
	Seller      *Seller    `json:"seller,omitempty"`
	SubmittedAt *time.Time `json:"submitted_at,omitempty"`
}

func summary(row *ent.AccountSubmission) Summary {
	return Summary{ID: row.ID, Version: row.Version, Title: row.Title, Game: row.GameName, Slug: row.Slug, State: string(row.State), CreatedAt: row.CreatedAt, UpdatedAt: row.UpdatedAt}
}
func view(ctx context.Context, c *ent.Client, row *ent.AccountSubmission, admin bool) (View, error) {
	release, err := decode[catalog.Release](row.Snapshot)
	if err != nil {
		return View{}, err
	}
	answers, err := decode[catalog.Answers](row.Answers)
	if err != nil {
		return View{}, err
	}
	thread, err := c.Conversation.Query().Where(conversation.SubmissionIDEQ(row.ID), conversation.UserIDEQ(row.UserID), conversation.KindEQ(conversation.KindSubmission)).Only(ctx)
	if err != nil {
		return View{}, err
	}
	files, err := media.SubmissionMedia(ctx, c, row.ID, string(row.State), admin)
	if err != nil {
		return View{}, err
	}
	if files == nil {
		files = []media.SlotMedia{}
	}
	result := View{summary(row), release, answers, row.OwnershipNotes, row.OwnershipDeclared, row.OwnershipStatement, row.CurrentNote, thread.ID, files, nil, nil}
	if admin {
		seller, err := c.User.Get(ctx, row.UserID)
		if err != nil {
			return View{}, err
		}
		result.Seller = &Seller{seller.ID, strings.Join(strings.Fields(seller.DisplayName), " ")}
		sent, err := c.SubmissionEvent.Query().Where(submissionevent.SubmissionIDEQ(row.ID), submissionevent.ActionEQ("submit")).Order(ent.Desc(submissionevent.FieldVersion)).First(ctx)
		if err != nil && !ent.IsNotFound(err) {
			return View{}, err
		}
		if sent != nil {
			result.SubmittedAt = &sent.CreatedAt
		}
	}
	return result, nil
}

// Get rechecks current account authority inside the read transaction.
func (s *Store) Get(ctx context.Context, p *identity.Principal, id string, admin bool) (View, error) {
	var result View
	err := s.auth.AuthorizedTransaction(ctx, p, capability(admin), false, func(tx *ent.Tx, current *identity.Principal) error {
		row, err := owned(ctx, tx.Client(), current, id, admin)
		if err != nil {
			return err
		}
		result, err = view(ctx, tx.Client(), row, admin)
		return err
	})
	return result, err
}
