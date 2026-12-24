// Package resale owns reviewed account offers, unique inventory and protected ownership delivery.
package resale

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/accountpricing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/sellerofferevent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments/nowpayments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

// ErrInvalid rejects malformed commerce input without reflecting private data.
var ErrInvalid = errors.New("invalid account commerce input")

// ErrConflict requires refreshing an unavailable or changed agreement.
var ErrConflict = errors.New("account commerce changed or unavailable")

// ErrGameUnavailable refuses publication while the game's account sales are off.
var ErrGameUnavailable = errors.New("account sales unavailable for this game")

const maxVersion = 2147483646

var coinCode = regexp.MustCompile(`^[a-z0-9]{1,32}$`)
var currencyCode = regexp.MustCompile(`^[A-Z]{3}$`)
var minorAmount = regexp.MustCompile(`^[1-9][0-9]{0,11}$`)

// Store shares transactional identity checks and the existing envelope keyring.
type Store struct {
	client *ent.Client
	auth   *identity.Service
	keys   *vault.Keyring
	now    func() time.Time
}

// New constructs account commerce without migrations or default commercial terms.
func New(client *ent.Client, auth *identity.Service, keys *vault.Keyring, now func() time.Time) *Store {
	if now == nil {
		now = time.Now
	}
	return &Store{client, auth, keys, now}
}
func (s *Store) instant() time.Time { return s.now().UTC().Truncate(time.Microsecond) }
func validID(id string) bool        { value, err := uuid.Parse(id); return err == nil && value.String() == id }
func text(value string, minimum, maximum int) bool {
	return utf8.ValidString(value) && utf8.RuneCountInString(strings.TrimSpace(value)) >= minimum && utf8.RuneCountInString(value) <= maximum && !strings.ContainsRune(value, 0)
}
func version(value int) bool { return value >= 1 && value < maxVersion }
func document(value any) (map[string]any, error) {
	raw, err := json.Marshal(value)
	if err != nil {
		return nil, err
	}
	var result map[string]any
	err = json.Unmarshal(raw, &result)
	return result, err
}
func decode[T any](data map[string]any) (T, error) {
	var result T
	raw, err := json.Marshal(data)
	if err != nil {
		return result, err
	}
	err = json.Unmarshal(raw, &result)
	return result, err
}
func (s *Store) audit(ctx context.Context, tx *ent.Tx, p *identity.Principal, action, id string) error {
	return s.auditWith(ctx, tx, p, action, id, map[string]string{})
}
func (s *Store) auditWith(ctx context.Context, tx *ent.Tx, p *identity.Principal, action, id string, metadata map[string]string) error {
	_, err := tx.AuthAudit.Create().SetID(uuid.NewString()).SetActorID(p.User.ID).SetAction("resale_" + action).SetTargetID(id).SetMetadata(metadata).SetCreatedAt(s.instant()).Save(ctx)
	return err
}

// SellerTerms explicitly price a direct crypto obligation; no wallet balance or assumed exchange rate.
type SellerTerms struct {
	Commission           *accountpricing.Seller `json:"commission,omitempty"`
	Model                string                 `json:"model"`
	Currency             string                 `json:"currency"`
	Network              string                 `json:"network"`
	Amount               string                 `json:"amount"`
	ProceedsBasis        string                 `json:"proceeds_basis"`
	Fees                 string                 `json:"fees"`
	TransferRequirements string                 `json:"transfer_requirements"`
	DisputeTerms         string                 `json:"dispute_terms"`
	WithdrawalTerms      string                 `json:"withdrawal_terms"`
	PayoutDelayHours     int                    `json:"payout_delay_hours"`
	PayoutDeadlineHours  int                    `json:"payout_deadline_hours"`
}

func validateTerms(v SellerTerms) error {
	if v.Model != "consignment" && v.Model != "buy_first" {
		return ErrInvalid
	}
	amount, err := nowpayments.Decimal(v.Amount).Rational()
	if err != nil || amount.Sign() <= 0 || !coinCode.MatchString(v.Currency) || !text(v.Network, 1, 64) || v.PayoutDelayHours < 0 || v.PayoutDeadlineHours < 1 || v.PayoutDelayHours >= v.PayoutDeadlineHours || v.PayoutDeadlineHours > 8760 {
		return ErrInvalid
	}
	for _, value := range []string{v.ProceedsBasis, v.Fees, v.TransferRequirements, v.DisputeTerms, v.WithdrawalTerms} {
		if !text(value, 20, 2000) {
			return ErrInvalid
		}
	}
	return nil
}

// OfferInput binds a staff proposal to the reviewed submission revision.
type OfferInput struct {
	RequestKey        string      `json:"request_key"`
	SubmissionVersion int         `json:"submission_version"`
	Terms             SellerTerms `json:"terms"`
	ExpiresAt         time.Time   `json:"expires_at"`
}

// OfferChange carries explicit acceptance or a versioned staff decision.
type OfferChange struct {
	Version int    `json:"version"`
	Accept  bool   `json:"accept"`
	Note    string `json:"note"`
}

// OfferView is private commercial history, with no seller identifiers.
type OfferView struct {
	ID                string      `json:"id"`
	SubmissionID      string      `json:"submission_id"`
	Version           int         `json:"version"`
	Terms             SellerTerms `json:"terms"`
	State             string      `json:"state"`
	ExpiresAt         time.Time   `json:"expires_at"`
	AcceptedAt        *time.Time  `json:"accepted_at"`
	ControlVerifiedAt *time.Time  `json:"control_verified_at"`
	CreatedAt         time.Time   `json:"created_at"`
	// EndedAt and EndedNote say when, and why, a proposal was declined or withdrawn.
	EndedAt   *time.Time `json:"ended_at,omitempty"`
	EndedNote string     `json:"ended_note,omitempty"`
}

func offerView(row *ent.SellerOffer) (OfferView, error) {
	terms, err := decode[SellerTerms](row.Data)
	return OfferView{ID: row.ID, SubmissionID: row.SubmissionID, Version: row.Version, Terms: terms, State: row.State, ExpiresAt: row.ExpiresAt, AcceptedAt: row.AcceptedAt, ControlVerifiedAt: row.ControlVerifiedAt, CreatedAt: row.CreatedAt}, err
}

// offerEnd finds the decision that ended a proposal. A seller's decline, a staff
// withdrawal and a submission that moved on share the stored state "withdrawn";
// the event tells them apart.
func offerEnd(ctx context.Context, tx *ent.Tx, row *ent.SellerOffer) (string, *ent.SellerOfferEvent, error) {
	if row.State != "withdrawn" {
		return row.State, nil, nil
	}
	event, err := tx.SellerOfferEvent.Query().Where(sellerofferevent.OfferIDEQ(row.ID), sellerofferevent.ActionIn("offer_decline", "offer_withdraw", "offer_closed")).Order(ent.Desc(sellerofferevent.FieldVersion)).First(ctx)
	if ent.IsNotFound(err) {
		return row.State, nil, nil
	}
	if err != nil {
		return "", nil, err
	}
	switch event.Action {
	case "offer_decline":
		return "declined", event, nil
	case "offer_closed":
		// Its submission moved on; nobody decided on the proposal itself.
		return "closed", nil, nil
	}
	return row.State, event, nil
}

// endedOfferView is offerView with the end of a declined or withdrawn proposal.
func endedOfferView(ctx context.Context, tx *ent.Tx, row *ent.SellerOffer) (OfferView, error) {
	view, err := offerView(row)
	if err != nil {
		return view, err
	}
	state, event, err := offerEnd(ctx, tx, row)
	if err != nil {
		return view, err
	}
	view.State = state
	if event != nil {
		view.EndedAt, view.EndedNote = &event.CreatedAt, event.Note
	}
	return view, nil
}

// Product contains only material explicitly reviewed for public account resale.
type Product struct {
	HeroCount      *int                        `json:"hero_count,omitempty"`
	SkinCount      *int                        `json:"skin_count,omitempty"`
	SkinCollection *catalog.CosmeticCollection `json:"skin_collection,omitempty"`
	SellingPoint   string                      `json:"selling_point,omitempty"`
	Commission     *accountpricing.Buyer       `json:"commission,omitempty"`
	Title          string                      `json:"title"`
	Description    string                      `json:"description"`
	Region         string                      `json:"region"`
	Rank           string                      `json:"rank"`
	Attributes     []Attribute                 `json:"attributes"`
	MediaIDs       []string                    `json:"media_ids"`
	CoverMediaID   string                      `json:"cover_media_id,omitempty"`
	// ThumbnailID, PictureIDs and VideoID are the staff-built listing media
	// (account artwork and a listing video) for both origins. They are mutually
	// exclusive with the earlier MediaIDs/CoverMediaID gallery.
	ThumbnailID          string   `json:"thumbnail_id,omitempty"`
	PictureIDs           []string `json:"picture_ids,omitempty"`
	VideoID              string   `json:"video_id,omitempty"`
	Currency             string   `json:"currency"`
	AmountMinor          string   `json:"amount_minor"`
	SaleTerms            string   `json:"sale_terms"`
	TransferRequirements string   `json:"transfer_requirements"`
	DisputeTerms         string   `json:"dispute_terms"`
	AcknowledgementTerms string   `json:"acknowledgement_terms"`
	DisputeHours         int      `json:"dispute_hours"`
	DeliveryMinHours     int      `json:"delivery_min_hours"`
	DeliveryMaxHours     int      `json:"delivery_max_hours"`
}

// Attribute is an explicitly published account characteristic.
type Attribute struct {
	Label string `json:"label"`
	Value string `json:"value"`
}

func productIssues(v Product) []catalog.Issue {
	issues := []catalog.Issue{}
	add := func(field, message string) {
		issues = append(issues, catalog.Issue{Path: "product." + field, Message: message})
	}
	if v.HeroCount != nil && (*v.HeroCount < 0 || *v.HeroCount > 10000) {
		add("hero_count", "Enter a whole hero count from 0 to 10,000.")
	}
	if v.SkinCount != nil && (*v.SkinCount < 0 || *v.SkinCount > 10000) {
		add("skin_count", "Enter a whole skin total from 0 to 10,000.")
	}
	if v.SellingPoint != "" && !text(v.SellingPoint, 1, 180) {
		add("selling_point", "Use a short selling point of 1–180 characters.")
	}
	if v.SkinCollection != nil {
		for _, issue := range catalog.CosmeticCollectionIssues(*v.SkinCollection) {
			add("skin_collection"+issue.Path, issue.Message)
		}
		// The groups are a partial breakdown, so the total may exceed them but
		// can never be lower than the skins they name.
		named := 0
		for _, group := range v.SkinCollection.Groups {
			named += len(group.Names)
		}
		if v.SkinCount != nil && *v.SkinCount >= 0 && *v.SkinCount <= 10000 && *v.SkinCount < named {
			add("skin_count", fmt.Sprintf("Total can’t be lower than the %d skins named below.", named))
		}
	}
	for _, field := range []struct {
		key, value string
		min, max   int
	}{
		{"title", v.Title, 1, 120}, {"description", v.Description, 20, 4000}, {"region", v.Region, 1, 80}, {"rank", v.Rank, 1, 80},
		{"sale_terms", v.SaleTerms, 20, 2000}, {"transfer_requirements", v.TransferRequirements, 20, 2000}, {"dispute_terms", v.DisputeTerms, 20, 2000}, {"acknowledgement_terms", v.AcknowledgementTerms, 20, 2000},
	} {
		if !text(field.value, field.min, field.max) {
			add(field.key, "Complete this listing field within its stated length.")
		}
	}
	if !currencyCode.MatchString(v.Currency) {
		add("currency", "Choose the listing currency.")
	}
	if !minorAmount.MatchString(v.AmountMinor) {
		add("amount_minor", "Enter a valid listing price.")
	}
	if v.DisputeHours < 1 || v.DisputeHours > 720 {
		add("dispute_hours", "Enter 1–720 inspection hours.")
	}
	if v.DeliveryMinHours < 1 || v.DeliveryMaxHours < v.DeliveryMinHours || v.DeliveryMaxHours > 720 {
		add("delivery_max_hours", "Complete a valid delivery range of 1–720 hours.")
	}
	if len(v.Attributes) > 30 {
		add("attributes", "Keep at most 30 account characteristics.")
	}
	labels := map[string]bool{}
	for _, item := range v.Attributes {
		if !text(item.Label, 1, 80) || !text(item.Value, 1, 300) || labels[item.Label] {
			add("attributes", "Check characteristic names and values; names must be unique.")
			break
		}
		labels[item.Label] = true
	}
	if len(v.MediaIDs) > 8 {
		add("media_ids", "Choose at most eight reviewed images.")
	}
	media := map[string]bool{}
	for _, id := range v.MediaIDs {
		if !validID(id) || media[id] {
			add("media_ids", "Choose valid, distinct reviewed images.")
			break
		}
		media[id] = true
	}
	if v.CoverMediaID != "" && !media[v.CoverMediaID] {
		add("cover_media_id", "Choose a title image from the selected gallery.")
	}
	return append(issues, listingMediaIssues(v)...)
}

// listingMediaIssues checks the staff-built thumbnail, pictures and video. A
// listing without any media remains valid, as before.
func listingMediaIssues(v Product) []catalog.Issue {
	issues := []catalog.Issue{}
	add := func(field, message string) {
		issues = append(issues, catalog.Issue{Path: "product." + field, Message: message})
	}
	if v.ThumbnailID == "" && len(v.PictureIDs) == 0 && v.VideoID == "" {
		return issues
	}
	if len(v.MediaIDs) > 0 || v.CoverMediaID != "" {
		add("media_ids", "Remove the earlier gallery before adding listing media.")
	}
	if len(v.PictureIDs) > 4 {
		add("picture_ids", "Keep up to 4 pictures.")
	}
	seen := map[string]bool{}
	switch {
	case v.ThumbnailID == "":
		add("thumbnail_id", "Add a card picture.")
	case !validID(v.ThumbnailID):
		add("thumbnail_id", "Choose a valid uploaded thumbnail.")
	default:
		seen[v.ThumbnailID] = true
	}
	for _, id := range v.PictureIDs {
		if !validID(id) || seen[id] {
			add("picture_ids", "Choose valid pictures that differ from each other and the card picture.")
			break
		}
		seen[id] = true
	}
	if v.VideoID != "" && !validID(v.VideoID) {
		add("video_id", "Choose a valid uploaded video.")
	}
	return issues
}

// newMedia reports whether a product uses staff-built listing media.
func newMedia(v Product) bool {
	return v.ThumbnailID != "" || len(v.PictureIDs) > 0 || v.VideoID != ""
}
