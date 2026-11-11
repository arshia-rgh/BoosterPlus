package resale

import (
	"context"
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountreservation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/sellerdiscount"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/accountpricing"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/availabilityevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/notifications"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/paymentroutes"
)

// SellerReviewHours is reviewable time before an unanswered request expires;
// time while a buyer holds the account does not count.
const SellerReviewHours = 72

// SellerDiscountInput asks for a preview or a request of one seller discount.
type SellerDiscountInput struct {
	Percent int        `json:"percent"`
	EndsAt  *time.Time `json:"ends_at,omitempty"`
}

// SellerDiscountRequest carries the seller's explicit consent to exact figures.
type SellerDiscountRequest struct {
	RequestKey  string     `json:"request_key"`
	Percent     int        `json:"percent"`
	EndsAt      *time.Time `json:"ends_at,omitempty"`
	PreviewHash string     `json:"preview_hash"`
	Consent     bool       `json:"consent"`
}

// SellerDiscountChange confirms the observed version of a request.
type SellerDiscountChange struct {
	Version int    `json:"version"`
	Note    string `json:"note,omitempty"`
}

// SellerFiguresView is the now/if-approved comparison. Commission amounts are
// shown to the seller (their own) and PLAYORA's share to staff only.
type SellerFiguresView struct {
	BuyerTotalMinor string `json:"buyer_total_minor"`
	BaseMinor       string `json:"base_minor"`
	BuyerFeeMinor   string `json:"buyer_fee_minor"`
	SellerFeeMinor  string `json:"seller_fee_minor"`
	NetMinor        string `json:"net_minor"`
	NetAmount       string `json:"net_amount"`
	CommissionMinor string `json:"commission_minor,omitempty"`
}

// SellerDiscountPreview is the exact server calculation the seller consents to.
type SellerDiscountPreview struct {
	Current     *SellerFiguresView `json:"current,omitempty"`
	Percent     int                `json:"percent"`
	PercentOff  int                `json:"percent_off"`
	EndsAt      *time.Time         `json:"ends_at,omitempty"`
	Now         SellerFiguresView  `json:"now"`
	Approved    SellerFiguresView  `json:"if_approved"`
	Currency    string             `json:"currency"`
	Network     string             `json:"network"`
	AssetLabel  string             `json:"asset_label"`
	ConsentText string             `json:"consent_text"`
	PreviewHash string             `json:"preview_hash"`
}

// SellerDiscountView is one request with its derived state.
type SellerDiscountView struct {
	ID               string                `json:"id"`
	Version          int                   `json:"version"`
	ListingID        string                `json:"listing_id"`
	SubmissionID     string                `json:"submission_id,omitempty"`
	Title            string                `json:"title,omitempty"`
	Game             string                `json:"game,omitempty"`
	State            string                `json:"state"`
	View             string                `json:"view"`
	Percent          int                   `json:"percent"`
	EndsAt           *time.Time            `json:"ends_at,omitempty"`
	ExpiresAt        *time.Time            `json:"expires_at,omitempty"`
	ReservationState string                `json:"reservation_state"`
	DecisionNote     string                `json:"decision_note,omitempty"`
	ConsentedAt      time.Time             `json:"consented_at"`
	DecidedAt        *time.Time            `json:"decided_at,omitempty"`
	RemovedAt        *time.Time            `json:"removed_at,omitempty"`
	CreatedAt        time.Time             `json:"created_at"`
	Figures          SellerDiscountPreview `json:"figures"`
}

// SellerDiscountState is the seller panel summary for one listing.
type SellerDiscountState struct {
	Eligible     bool   `json:"eligible"`
	Reason       string `json:"reason,omitempty"`
	ListingID    string `json:"listing_id,omitempty"`
	ListingState string `json:"listing_state,omitempty"`
	BuyerTotal   string `json:"buyer_total_minor,omitempty"`
	BaseMinor    string `json:"base_minor,omitempty"`
	NetMinor     string `json:"net_minor,omitempty"`
	NetAmount    string `json:"net_amount,omitempty"`
	Currency     string `json:"currency,omitempty"`
	Network      string `json:"network,omitempty"`
	AssetLabel   string `json:"asset_label,omitempty"`
	// Original figures are present while a discount is live; the plain
	// fields then hold the live (discounted) price and payout.
	OriginalBuyerTotal string               `json:"original_buyer_total_minor,omitempty"`
	OriginalNetMinor   string               `json:"original_net_minor,omitempty"`
	OriginalNetAmount  string               `json:"original_net_amount,omitempty"`
	Live               *SellerDiscountView  `json:"live,omitempty"`
	Pending            *SellerDiscountView  `json:"pending,omitempty"`
	History            []SellerDiscountView `json:"history"`
}

// SellerDiscountQueue is the bounded staff review queue.
type SellerDiscountQueue struct {
	Items        []SellerDiscountView `json:"items"`
	PendingCount int                  `json:"pending_count"`
	Next         string               `json:"next"`
}

func usd(minor string) string {
	value, err := strconv.ParseInt(minor, 10, 64)
	if err != nil {
		return "USD " + minor
	}
	return fmt.Sprintf("USD %d.%02d", value/100, value%100)
}

// assetLabel names a payout asset as sellers read it, e.g. "USDT on BNB Smart Chain (BEP20)".
func assetLabel(code string) string {
	if route, ok := paymentroutes.Find(code); ok {
		return route.Symbol + " on " + route.NetworkLabel
	}
	return strings.ToUpper(code)
}

func consentText(f discounts.SellerFigures) string {
	if f.Network == "wallet" && f.Currency == "usd" {
		return "I agree to sell this account for " + usd(f.Buyer.BaseMinor) + " (buyers pay " + usd(f.Buyer.TotalMinor) + ") and receive " + usd(f.Seller.NetMinor) + " in my PLAYORA wallet after commission if PLAYORA approves."
	}
	return "I agree to sell this account for " + usd(f.Buyer.BaseMinor) + " (buyers pay " + usd(f.Buyer.TotalMinor) + ") and receive " + usd(f.Seller.NetMinor) +
		" (" + f.Seller.NetAmount + " " + assetLabel(f.Currency) + ") after commission if PLAYORA approves."
}

// sellerListing finds the signed-in seller's consignment listing and accepted terms.
func sellerListing(ctx context.Context, tx *ent.Tx, sellerID, submissionID string) (*ent.AccountListing, *ent.SellerOffer, SellerTerms, error) {
	listing, err := tx.AccountListing.Query().Where(accountlisting.SubmissionIDEQ(submissionID), accountlisting.SellerIDEQ(sellerID), accountlisting.OriginEQ(accountlisting.OriginConsignment)).Only(ctx)
	if err != nil {
		return nil, nil, SellerTerms{}, err
	}
	return listingTerms(ctx, tx, listing)
}

func listingTerms(ctx context.Context, tx *ent.Tx, listing *ent.AccountListing) (*ent.AccountListing, *ent.SellerOffer, SellerTerms, error) {
	if listing.OfferID == nil || listing.Origin != accountlisting.OriginConsignment {
		return nil, nil, SellerTerms{}, ErrConflict
	}
	offer, err := tx.SellerOffer.Get(ctx, *listing.OfferID)
	if err != nil {
		return nil, nil, SellerTerms{}, err
	}
	terms, err := decode[SellerTerms](offer.Data)
	if err != nil {
		return nil, nil, SellerTerms{}, err
	}
	return listing, offer, terms, nil
}

// sellerFigures computes the exact consented amounts at the original
// agreement's conversion basis; no new exchange rate is ever used.
func sellerFigures(terms SellerTerms, percent int) (discounts.SellerFigures, error) {
	if terms.Model != "consignment" || terms.Commission == nil || !terms.Commission.Valid(terms.Amount) || percent < 1 || percent > discounts.SellerMaximum {
		return discounts.SellerFigures{}, ErrConflict
	}
	base, err := strconv.ParseInt(terms.Commission.BaseMinor, 10, 64)
	if err != nil {
		return discounts.SellerFigures{}, ErrConflict
	}
	original, err := accountpricing.BuyerPrice(terms.Commission.BaseMinor)
	if err != nil {
		return discounts.SellerFigures{}, ErrConflict
	}
	out := discounts.AccountApply(base, percent, 0, "")
	if !out.Saves() || out.Account == nil || mustMinor(out.Account.BaseMinor) < discounts.MinimumTotal {
		return discounts.SellerFigures{}, fieldIssue("percent", "This price is too low to discount.")
	}
	seller, err := accountpricing.SellerPrice(out.Account.BaseMinor, terms.Commission.Rate, terms.Commission.RateSource, terms.Commission.QuotedAt)
	if err != nil || !seller.Valid(seller.NetAmount) {
		return discounts.SellerFigures{}, ErrConflict
	}
	f := discounts.SellerFigures{OriginalBuyer: original, Buyer: *out.Account, OriginalSeller: *terms.Commission, Seller: seller, PercentOff: out.PercentOff, Currency: terms.Currency, Network: terms.Network}
	f.ConsentText = consentText(f)
	return f, nil
}

func fieldIssue(path, message string) error {
	return &catalog.Invalid{Issues: []catalog.Issue{{Path: path, Message: message}}}
}

func figuresView(buyer accountpricing.Buyer, seller accountpricing.Seller, staff bool) SellerFiguresView {
	view := SellerFiguresView{BuyerTotalMinor: buyer.TotalMinor, BaseMinor: buyer.BaseMinor, BuyerFeeMinor: buyer.FeeMinor, SellerFeeMinor: seller.FeeMinor, NetMinor: seller.NetMinor, NetAmount: seller.NetAmount}
	if staff {
		total, e1 := strconv.ParseInt(buyer.TotalMinor, 10, 64)
		net, e2 := strconv.ParseInt(seller.NetMinor, 10, 64)
		if e1 == nil && e2 == nil {
			view.CommissionMinor = strconv.FormatInt(total-net, 10)
		}
	}
	return view
}

func previewOf(f discounts.SellerFigures, percent int, ends *time.Time, hash string, staff bool) SellerDiscountPreview {
	return SellerDiscountPreview{Percent: percent, PercentOff: f.PercentOff, EndsAt: ends, Now: figuresView(f.OriginalBuyer, f.OriginalSeller, staff), Approved: figuresView(f.Buyer, f.Seller, staff),
		Currency: f.Currency, Network: f.Network, AssetLabel: assetLabel(f.Currency), ConsentText: f.ConsentText, PreviewHash: hash}
}

func (s *Store) sellerPreviewHash(listing *ent.AccountListing, offer *ent.SellerOffer, input SellerDiscountInput, f discounts.SellerFigures) (string, error) {
	f.PreviewHash = ""
	raw, err := json.Marshal(struct {
		Listing, Release, Offer string
		OfferVersion            int
		Input                   SellerDiscountInput
		Figures                 discounts.SellerFigures
	}{listing.ID, listing.CurrentRelease, offer.ID, offer.Version, input, f})
	if err != nil {
		return "", err
	}
	return s.auth.RequestDigest("seller-discount-preview", raw), nil
}

func (s *Store) validSellerInput(input *SellerDiscountInput) error {
	if input.Percent < 1 || input.Percent > discounts.SellerMaximum {
		return fieldIssue("percent", "Enter a whole number from 1 to 50.")
	}
	if input.EndsAt != nil {
		end := input.EndsAt.UTC().Truncate(time.Second)
		now := s.instant()
		if end.Before(now.Add(time.Hour)) || end.After(now.Add(30*24*time.Hour)) {
			return fieldIssue("ends_at", "Choose an end date between one hour and 30 days from now.")
		}
		input.EndsAt = &end
	}
	return nil
}

// PreviewSellerDiscount returns exact figures without creating a request.
func (s *Store) PreviewSellerDiscount(ctx context.Context, p *identity.Principal, submissionID string, input SellerDiscountInput) (out SellerDiscountPreview, err error) {
	if !validID(submissionID) {
		return out, ErrInvalid
	}
	if err = s.validSellerInput(&input); err != nil {
		return out, err
	}
	err = s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		listing, offer, terms, e := sellerListing(ctx, tx, current.User.ID, submissionID)
		if e != nil {
			return e
		}
		if listing.State != "published" || offer.State != "accepted" {
			return ErrConflict
		}
		f, e := sellerFigures(terms, input.Percent)
		if e != nil {
			return e
		}
		hash, e := s.sellerPreviewHash(listing, offer, input, f)
		if e != nil {
			return e
		}
		out = previewOf(f, input.Percent, input.EndsAt, hash, false)
		return nil
	})
	return out, err
}

// RequestSellerDiscount records consent to exact figures; it applies only after staff approval.
func (s *Store) RequestSellerDiscount(ctx context.Context, p *identity.Principal, submissionID string, input SellerDiscountRequest) (out SellerDiscountView, err error) {
	if !validID(submissionID) || !validID(input.RequestKey) || len(input.PreviewHash) > 128 {
		return out, ErrInvalid
	}
	if !input.Consent {
		return out, fieldIssue("consent", "Confirm the new price to continue.")
	}
	// Hash the same absolute instant and precision that preview/storage use;
	// timezone spelling cannot turn a successful retry into a new payload.
	if input.EndsAt != nil {
		end := input.EndsAt.UTC().Truncate(time.Second)
		input.EndsAt = &end
	}
	in := SellerDiscountInput{Percent: input.Percent, EndsAt: input.EndsAt}
	raw, err := json.Marshal(struct {
		Submission string
		Input      SellerDiscountRequest
	}{submissionID, input})
	if err != nil {
		return out, err
	}
	digest := s.auth.RequestDigest("seller-discount-request", raw)
	err = s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		if !current.Session.AuthenticatedAt.Add(identity.RecentTTL).After(s.instant()) {
			return identity.ErrRecent
		}
		old, e := tx.SellerDiscount.Query().Where(sellerdiscount.SellerIDEQ(current.User.ID), sellerdiscount.RequestKeyEQ(input.RequestKey)).Only(ctx)
		if e == nil {
			if old.RequestHash != digest {
				return ErrConflict
			}
			out, e = s.sellerDiscountView(ctx, tx, old, false)
			return e
		}
		if !ent.IsNotFound(e) {
			return e
		}
		// A successful request remains recoverable after its chosen end date.
		// Time-relative validation applies only to a genuinely new request.
		if e = s.validSellerInput(&in); e != nil {
			return e
		}
		listing, offer, terms, e := sellerListing(ctx, tx, current.User.ID, submissionID)
		if e != nil {
			return e
		}
		if listing.State != "published" || offer.State != "accepted" {
			return ErrConflict
		}
		f, e := sellerFigures(terms, in.Percent)
		if e != nil {
			return e
		}
		hash, e := s.sellerPreviewHash(listing, offer, in, f)
		if e != nil {
			return e
		}
		if hash != input.PreviewHash {
			return ErrConflict
		}
		if e = s.settleStale(ctx, tx, listing); e != nil {
			return e
		}
		f.PreviewHash = hash
		data, e := document(f)
		if e != nil {
			return e
		}
		now := s.instant()
		row, e := tx.SellerDiscount.Create().SetID(uuid.NewString()).SetListingID(listing.ID).SetOfferID(offer.ID).SetOfferVersion(offer.Version).SetReleaseID(listing.CurrentRelease).SetSellerID(current.User.ID).
			SetPercent(in.Percent).SetNillableEndsAt(in.EndsAt).SetState(discounts.SellerPending).SetPendingListingID(listing.ID).SetData(data).SetRequestKey(input.RequestKey).SetRequestHash(digest).
			SetConsentedAt(now).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
		if ent.IsConstraintError(e) {
			// One pending request per listing.
			return ErrConflict
		}
		if e != nil {
			return e
		}
		if e = s.sellerDiscountEvent(ctx, tx, current, offer, row, "discount_requested", "Discount request sent for review."); e != nil {
			return e
		}
		out, e = s.sellerDiscountView(ctx, tx, row, false)
		return e
	})
	return out, err
}

// SellerDiscounts returns the seller's discount state for one listing.
func (s *Store) SellerDiscounts(ctx context.Context, p *identity.Principal, submissionID string) (out SellerDiscountState, err error) {
	out.History = []SellerDiscountView{}
	if !validID(submissionID) {
		return out, ErrInvalid
	}
	err = s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		out = SellerDiscountState{History: []SellerDiscountView{}}
		parent, e := tx.AccountSubmission.Get(ctx, submissionID)
		if e != nil || parent.UserID != current.User.ID {
			return &ent.NotFoundError{}
		}
		listing, e := tx.AccountListing.Query().Where(accountlisting.SubmissionIDEQ(submissionID), accountlisting.SellerIDEQ(current.User.ID)).Only(ctx)
		if ent.IsNotFound(e) {
			out.Reason = "not_listed"
			return nil
		}
		if e != nil {
			return e
		}
		out.ListingID, out.ListingState = listing.ID, listing.State
		if listing.Origin != accountlisting.OriginConsignment {
			out.Reason = "playora_owned"
			return nil
		}
		_, offer, terms, e := listingTerms(ctx, tx, listing)
		if e != nil {
			return e
		}
		if terms.Commission != nil {
			buyer, buyerErr := accountpricing.BuyerPrice(terms.Commission.BaseMinor)
			if buyerErr == nil {
				out.BuyerTotal, out.BaseMinor = buyer.TotalMinor, buyer.BaseMinor
			}
			out.NetMinor, out.NetAmount = terms.Commission.NetMinor, terms.Commission.NetAmount
		}
		out.Currency, out.Network, out.AssetLabel = terms.Currency, terms.Network, assetLabel(terms.Currency)
		out.Eligible = listing.State == "published" && offer.State == "accepted" && terms.Commission != nil
		if !out.Eligible {
			out.Reason = "not_published"
			if terms.Commission == nil {
				out.Reason = "legacy_terms"
			}
		}
		rows, e := tx.SellerDiscount.Query().Where(sellerdiscount.ListingIDEQ(listing.ID)).Order(ent.Desc(sellerdiscount.FieldCreatedAt), ent.Desc(sellerdiscount.FieldID)).Limit(20).All(ctx)
		if e != nil {
			return e
		}
		active, e := tx.SellerDiscount.Query().Where(sellerdiscount.ListingIDEQ(listing.ID), sellerdiscount.Or(sellerdiscount.LiveListingIDEQ(listing.ID), sellerdiscount.PendingListingIDEQ(listing.ID))).All(ctx)
		if e != nil {
			return e
		}
		rows = append(active, rows...)
		seen := map[string]bool{}
		for _, row := range rows {
			if seen[row.ID] {
				continue
			}
			seen[row.ID] = true
			view, viewErr := s.sellerDiscountView(ctx, tx, row, false)
			if viewErr != nil {
				return viewErr
			}
			switch {
			case view.View == "live" && out.Live == nil:
				out.Live = &view
				live := view.Figures.Approved
				out.OriginalBuyerTotal, out.OriginalNetMinor, out.OriginalNetAmount = out.BuyerTotal, out.NetMinor, out.NetAmount
				out.BuyerTotal, out.BaseMinor, out.NetMinor, out.NetAmount = live.BuyerTotalMinor, live.BaseMinor, live.NetMinor, live.NetAmount
			case (view.View == "pending" || view.View == "on_hold") && out.Pending == nil:
				out.Pending = &view
			default:
				out.History = append(out.History, view)
			}
		}
		return nil
	})
	return out, err
}

// ChangeSellerDiscount lets a seller withdraw a pending request or remove a
// live discount. Removal restores the already-accepted price, so it needs no
// approval; a buyer who already reserved keeps the price they accepted.
func (s *Store) ChangeSellerDiscount(ctx context.Context, p *identity.Principal, id, action string, input SellerDiscountChange) (out SellerDiscountView, err error) {
	if !validID(id) || !version(input.Version) || action != "withdraw" && action != "remove" {
		return out, ErrInvalid
	}
	err = s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		row, e := tx.SellerDiscount.Get(ctx, id)
		if e != nil || row.SellerID != current.User.ID {
			return &ent.NotFoundError{}
		}
		if row.Version != input.Version {
			return ErrConflict
		}
		listing, e := tx.AccountListing.Get(ctx, row.ListingID)
		if e != nil {
			return e
		}
		_, offer, _, e := listingTerms(ctx, tx, listing)
		if e != nil {
			return e
		}
		now := s.instant()
		update := tx.SellerDiscount.UpdateOneID(row.ID).AddVersion(1).SetUpdatedAt(now)
		message := ""
		switch action {
		case "withdraw":
			if row.State != discounts.SellerPending {
				return ErrConflict
			}
			update.SetState(discounts.SellerWithdrawn).ClearPendingListingID()
			message = "Discount request withdrawn."
		case "remove":
			if !current.Session.AuthenticatedAt.Add(identity.RecentTTL).After(now) {
				return identity.ErrRecent
			}
			if !discounts.SellerRowLive(row, now) {
				return ErrConflict
			}
			update.SetState(discounts.SellerRemoved).ClearLiveListingID().SetRemovedAt(now)
			message = "Discount removed. Your agreed price applies again."
		}
		row, e = update.Save(ctx)
		if e != nil {
			return e
		}
		if e = s.sellerDiscountEvent(ctx, tx, current, offer, row, "discount_"+action, message); e != nil {
			return e
		}
		if action == "remove" {
			if e = s.priceChanged(ctx, tx, listing); e != nil {
				return e
			}
		}
		out, e = s.sellerDiscountView(ctx, tx, row, false)
		return e
	})
	return out, err
}

// SellerDiscountQueue lists requests for staff, pending first by age.
func (s *Store) SellerDiscountQueue(ctx context.Context, p *identity.Principal, state, after string) (out SellerDiscountQueue, err error) {
	out.Items = []SellerDiscountView{}
	if state == "" {
		state = discounts.SellerPending
	}
	switch state {
	case discounts.SellerPending, discounts.SellerApproved, discounts.SellerRejected, discounts.SellerWithdrawn, discounts.SellerRemoved, discounts.SellerClosed, discounts.SellerExpired:
	default:
		return out, ErrInvalid
	}
	if after != "" && !validID(after) {
		return out, ErrInvalid
	}
	err = s.auth.StaffTransaction(ctx, p, false, func(tx *ent.Tx, _ *identity.Principal) error {
		out = SellerDiscountQueue{Items: []SellerDiscountView{}}
		if e := s.refreshPendingDiscounts(ctx, tx); e != nil {
			return e
		}
		count, e := tx.SellerDiscount.Query().Where(sellerdiscount.StateEQ(discounts.SellerPending)).Count(ctx)
		if e != nil {
			return e
		}
		out.PendingCount = count
		q := tx.SellerDiscount.Query().Where(sellerdiscount.StateEQ(state)).Order(ent.Asc(sellerdiscount.FieldCreatedAt), ent.Asc(sellerdiscount.FieldID)).Limit(51)
		if after != "" {
			anchor, anchorErr := tx.SellerDiscount.Get(ctx, after)
			if anchorErr != nil {
				return ErrInvalid
			}
			q.Where(sellerdiscount.Or(sellerdiscount.CreatedAtGT(anchor.CreatedAt), sellerdiscount.And(sellerdiscount.CreatedAtEQ(anchor.CreatedAt), sellerdiscount.IDGT(anchor.ID))))
		}
		rows, e := q.All(ctx)
		if e != nil {
			return e
		}
		if len(rows) > 50 {
			out.Next = rows[49].ID
			rows = rows[:50]
		}
		for _, row := range rows {
			view, viewErr := s.sellerDiscountView(ctx, tx, row, true)
			if viewErr != nil {
				return viewErr
			}
			out.Items = append(out.Items, view)
		}
		return nil
	})
	return out, err
}

// SellerDiscountDetail is the staff review view of one request.
func (s *Store) SellerDiscountDetail(ctx context.Context, p *identity.Principal, id string) (out SellerDiscountView, err error) {
	if !validID(id) {
		return out, ErrInvalid
	}
	err = s.auth.StaffTransaction(ctx, p, false, func(tx *ent.Tx, _ *identity.Principal) error {
		row, e := tx.SellerDiscount.Get(ctx, id)
		if e != nil {
			return e
		}
		out, e = s.sellerDiscountView(ctx, tx, row, true)
		return e
	})
	return out, err
}

// DecideSellerDiscount approves or rejects a pending request with recent verification.
func (s *Store) DecideSellerDiscount(ctx context.Context, p *identity.Principal, id, action string, input SellerDiscountChange) (out SellerDiscountView, err error) {
	if !validID(id) || !version(input.Version) || action != "approve" && action != "reject" {
		return out, ErrInvalid
	}
	note := strings.TrimSpace(input.Note)
	if action == "reject" && !text(note, 10, 300) || action == "approve" && !text(note, 0, 300) {
		return out, fieldIssue("note", "Add a reason for the seller (10–300 characters).")
	}
	closed := false
	err = s.auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		row, e := tx.SellerDiscount.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.Version != input.Version || row.State != discounts.SellerPending {
			return ErrConflict
		}
		listing, e := tx.AccountListing.Get(ctx, row.ListingID)
		if e != nil {
			return e
		}
		_, offer, _, e := listingTerms(ctx, tx, listing)
		if e != nil {
			return e
		}
		view, e := s.derivedView(ctx, tx, row, listing, offer)
		if e != nil {
			return e
		}
		now := s.instant()
		if view.state == discounts.SellerExpired || view.state == discounts.SellerClosed {
			if _, e = tx.SellerDiscount.UpdateOneID(row.ID).AddVersion(1).SetState(view.state).ClearPendingListingID().SetUpdatedAt(now).Save(ctx); e != nil {
				return e
			}
			closed = true
			return nil // Commit derived closure before reporting a stale action.
		}
		update := tx.SellerDiscount.UpdateOneID(row.ID).AddVersion(1).SetDecidedBy(current.User.ID).SetDecidedAt(now).SetDecisionNote(note).ClearPendingListingID().SetUpdatedAt(now)
		message := "PLAYORA did not approve your discount request. Your price is unchanged."
		if action == "approve" {
			if view.view == "on_hold" || listing.State != "published" {
				return ErrConflict
			}
			if row.EndsAt != nil && !row.EndsAt.After(now) {
				return ErrConflict
			}
			previous, prevErr := tx.SellerDiscount.Query().Where(sellerdiscount.LiveListingIDEQ(listing.ID)).Only(ctx)
			if prevErr != nil && !ent.IsNotFound(prevErr) {
				return prevErr
			}
			if previous != nil {
				if _, e = tx.SellerDiscount.UpdateOneID(previous.ID).AddVersion(1).SetState(discounts.SellerRemoved).ClearLiveListingID().SetRemovedAt(now).SetDecisionNote("Replaced by a newer approved discount.").SetUpdatedAt(now).Save(ctx); e != nil {
					return e
				}
			}
			update.SetState(discounts.SellerApproved).SetLiveListingID(listing.ID)
			message = "PLAYORA approved your discount. Buyers now see your lower price."
		} else {
			update.SetState(discounts.SellerRejected)
		}
		row, e = update.Save(ctx)
		if e != nil {
			return e
		}
		if e = s.sellerDiscountEvent(ctx, tx, current, offer, row, "discount_"+action+"d", message); e != nil {
			return e
		}
		if action == "approve" {
			if e = s.priceChanged(ctx, tx, listing); e != nil {
				return e
			}
		}
		out, e = s.sellerDiscountView(ctx, tx, row, true)
		return e
	})
	if err == nil && closed {
		return out, ErrConflict
	}
	return out, err
}

// priceChanged refreshes browse keys and availability after a price change.
func (s *Store) priceChanged(ctx context.Context, tx *ent.Tx, listing *ent.AccountListing) error {
	if err := discounts.ReprojectListing(ctx, tx, listing.ID, s.instant()); err != nil {
		return err
	}
	return availabilityevents.Changed(ctx, tx, listing.GameID)
}

// settleStale persists derived expiry/closure of an old pending request so a
// new one can take its place.
func (s *Store) settleStale(ctx context.Context, tx *ent.Tx, listing *ent.AccountListing) error {
	row, err := tx.SellerDiscount.Query().Where(sellerdiscount.PendingListingIDEQ(listing.ID)).Only(ctx)
	if ent.IsNotFound(err) {
		return nil
	}
	if err != nil {
		return err
	}
	_, offer, _, err := listingTerms(ctx, tx, listing)
	if err != nil {
		return err
	}
	view, err := s.derivedView(ctx, tx, row, listing, offer)
	if err != nil {
		return err
	}
	if view.state != discounts.SellerExpired && view.state != discounts.SellerClosed {
		return nil
	}
	_, err = tx.SellerDiscount.UpdateOneID(row.ID).AddVersion(1).SetState(view.state).ClearPendingListingID().SetUpdatedAt(s.instant()).Save(ctx)
	return err
}

type derived struct {
	state, view, reservation string
	expires                  *time.Time
}

// derivedView computes on-hold, expiry, closure, live and ended without a job.
func (s *Store) derivedView(ctx context.Context, tx *ent.Tx, row *ent.SellerDiscount, listing *ent.AccountListing, offer *ent.SellerOffer) (derived, error) {
	now := s.instant()
	out := derived{state: row.State, view: row.State, reservation: "none"}
	switch listing.State {
	case "reserved":
		out.reservation = "reserved"
	case "sold":
		out.reservation = "sold"
	}
	switch row.State {
	case discounts.SellerPending:
		if listing.State == "sold" || listing.State == "withdrawn" || listing.CurrentRelease != row.ReleaseID || offer.State != "accepted" || offer.Version != row.OfferVersion {
			out.state, out.view = discounts.SellerClosed, discounts.SellerClosed
			return out, nil
		}
		deadline, e := s.sellerReviewDeadline(ctx, tx, row, now)
		if e != nil {
			return out, e
		}
		out.expires = &deadline
		if !now.Before(deadline) || row.EndsAt != nil && !now.Before(*row.EndsAt) {
			out.state, out.view = discounts.SellerExpired, discounts.SellerExpired
		} else if listing.State == "reserved" {
			out.view = "on_hold"
			out.expires = nil // A paused clock has no fixed calendar deadline yet.
		}
	case discounts.SellerApproved:
		out.view = "live"
		if row.EndsAt != nil && !now.Before(*row.EndsAt) {
			out.view = "ended"
		}
	}
	return out, nil
}

func (s *Store) sellerDiscountView(ctx context.Context, tx *ent.Tx, row *ent.SellerDiscount, staff bool) (SellerDiscountView, error) {
	listing, err := tx.AccountListing.Get(ctx, row.ListingID)
	if err != nil {
		return SellerDiscountView{}, err
	}
	offer, err := tx.SellerOffer.Get(ctx, row.OfferID)
	if err != nil {
		return SellerDiscountView{}, err
	}
	d, err := s.derivedView(ctx, tx, row, listing, offer)
	if err != nil {
		return SellerDiscountView{}, err
	}
	f, err := discounts.DecodeSeller(row.Data)
	if err != nil {
		return SellerDiscountView{}, err
	}
	view := SellerDiscountView{ID: row.ID, Version: row.Version, ListingID: row.ListingID, State: d.state, View: d.view, Percent: row.Percent, EndsAt: row.EndsAt, ExpiresAt: d.expires,
		ReservationState: d.reservation, DecisionNote: row.DecisionNote, ConsentedAt: row.ConsentedAt, DecidedAt: row.DecidedAt, RemovedAt: row.RemovedAt, CreatedAt: row.CreatedAt,
		Figures: previewOf(f, row.Percent, row.EndsAt, "", staff), Title: listing.PublicTitle, Game: listing.GameName}
	if staff {
		figures := figuresView(f.OriginalBuyer, f.OriginalSeller, true)
		live, liveErr := tx.SellerDiscount.Query().Where(sellerdiscount.LiveListingIDEQ(listing.ID), sellerdiscount.StateEQ(discounts.SellerApproved)).Only(ctx)
		if liveErr != nil && !ent.IsNotFound(liveErr) {
			return SellerDiscountView{}, liveErr
		}
		if live != nil && discounts.SellerRowLive(live, s.instant()) {
			active, decodeErr := discounts.DecodeSeller(live.Data)
			if decodeErr != nil {
				return SellerDiscountView{}, decodeErr
			}
			figures = figuresView(active.Buyer, active.Seller, true)
		}
		view.Figures.Current = &figures
		if listing.SubmissionID != nil {
			view.SubmissionID = *listing.SubmissionID
		}
	}
	return view, nil
}

// sellerDiscountEvent records submission history, notifies the seller of
// staff decisions through the existing seller notification, and audits.
func (s *Store) sellerDiscountEvent(ctx context.Context, tx *ent.Tx, p *identity.Principal, offer *ent.SellerOffer, row *ent.SellerDiscount, action, message string) error {
	role := "staff"
	if p.User.ID == offer.SellerID {
		role = "seller"
	}
	// The accepted offer row stays untouched: its terms remain the original
	// agreement, and the consented change lives in the seller discount row.
	if err := s.auditWith(ctx, tx, p, "seller_"+action, row.ID, map[string]string{"listing_id": row.ListingID, "percent": strconv.Itoa(row.Percent), "version": strconv.Itoa(row.Version)}); err != nil {
		return err
	}
	parent, err := tx.AccountSubmission.Get(ctx, offer.SubmissionID)
	if err != nil {
		return err
	}
	if !version(parent.Version) {
		return ErrConflict
	}
	parent, err = tx.AccountSubmission.UpdateOneID(parent.ID).AddVersion(1).SetCurrentNote(message).SetUpdatedAt(s.instant()).Save(ctx)
	if err != nil {
		return err
	}
	event, err := tx.SubmissionEvent.Create().SetSubmissionID(parent.ID).SetVersion(parent.Version).SetState(string(parent.State)).SetAction(action).SetMessage(message).SetActorRole(role).SetCreatedAt(s.instant()).Save(ctx)
	if err != nil {
		return err
	}
	if p.User.ID != parent.UserID {
		return notifications.Enqueue(ctx, tx, parent.UserID, parent.ID, event.ID, "submission_seller", s.instant())
	}
	return nil
}

// EffectiveTerms returns the payout terms that apply to an accepted offer:
// the original agreement, or the seller-consented discounted figures when the
// listing sold under a contract that captured an approved seller discount.
// The accepted offer row itself is never rewritten.
func EffectiveTerms(ctx context.Context, tx *ent.Client, offer *ent.SellerOffer) (SellerTerms, *ent.SellerDiscount, error) {
	terms, err := decode[SellerTerms](offer.Data)
	if err != nil || terms.Model != "consignment" {
		return terms, nil, err
	}
	listing, err := tx.AccountListing.Query().Where(accountlisting.OfferIDEQ(offer.ID), accountlisting.StateEQ("sold")).Only(ctx)
	if ent.IsNotFound(err) {
		return terms, nil, nil
	}
	if err != nil {
		return terms, nil, err
	}
	reservation, err := tx.AccountReservation.Query().Where(accountreservation.ListingIDEQ(listing.ID), accountreservation.StateEQ("paid")).Only(ctx)
	if ent.IsNotFound(err) {
		return terms, nil, nil
	}
	if err != nil {
		return terms, nil, err
	}
	purchase, err := tx.Order.Get(ctx, reservation.OrderID)
	if err != nil {
		return terms, nil, err
	}
	contract, err := tx.OrderContract.Get(ctx, purchase.CurrentContract)
	if err != nil {
		return terms, nil, err
	}
	commercial, err := decode[orders.Commercial](contract.Data)
	if err != nil || commercial.PriceAdjustment == nil || commercial.PriceAdjustment.Source != "seller" {
		return terms, nil, err
	}
	adjustment := commercial.PriceAdjustment
	row, err := tx.SellerDiscount.Get(ctx, adjustment.DiscountID)
	if ent.IsNotFound(err) {
		return terms, nil, ErrConflict
	}
	if err != nil {
		return terms, nil, err
	}
	if row.ListingID != listing.ID || row.OfferID != offer.ID || row.OfferVersion != offer.Version || row.SellerID != offer.SellerID || row.State != discounts.SellerApproved && row.State != discounts.SellerRemoved {
		return terms, nil, ErrConflict
	}
	// A cosmetic republication can retain the approved monetary consent. Bind
	// the paid reservation to its captured listing release, not the older request.
	snapshot, err := decode[PublicListing](purchase.AccountSnapshot)
	if err != nil || snapshot.ID != listing.ID || snapshot.ReleaseID != reservation.ReleaseID || snapshot.Product.Commission == nil || commercial.AccountPrice == nil || *snapshot.Product.Commission != *commercial.AccountPrice || snapshot.Product.AmountMinor != commercial.SubtotalMinor {
		return terms, nil, ErrConflict
	}
	// Removal changes only lifecycle/version. The reservation keeps the
	// immediately preceding approved revision and its immutable figures.
	approvedVersion := row.Version
	if row.State == discounts.SellerRemoved {
		approvedVersion--
	}
	if adjustment.DiscountVersion != approvedVersion || approvedVersion < 2 || contract.OrderID != purchase.ID || contract.UserID != reservation.UserID || purchase.UserID != reservation.UserID || purchase.ListingID != listing.ID || contract.GameID != listing.GameID {
		return terms, nil, ErrConflict
	}
	figures, err := discounts.DecodeSeller(row.Data)
	if err != nil {
		return terms, nil, err
	}
	if !sellerFiguresMatchContract(terms, row.Percent, figures, commercial) {
		return terms, nil, ErrConflict
	}
	seller := figures.Seller
	terms.Commission, terms.Amount = &seller, seller.NetAmount
	return terms, row, nil
}

// sellerFiguresMatchContract independently derives the only permitted payout
// from the accepted agreement and binds it to the buyer's captured price. A
// self-consistent but altered seller rate/base is not seller consent.
func sellerFiguresMatchContract(terms SellerTerms, percent int, figures discounts.SellerFigures, commercial orders.Commercial) bool {
	want, err := sellerFigures(terms, percent)
	if err != nil || figures.OriginalBuyer != want.OriginalBuyer || figures.Buyer != want.Buyer || !sameSeller(figures.OriginalSeller, want.OriginalSeller) || !sameSeller(figures.Seller, want.Seller) || figures.PercentOff != want.PercentOff || figures.Currency != want.Currency || figures.Network != want.Network {
		return false
	}
	adjustment := commercial.PriceAdjustment
	if adjustment == nil || adjustment.Source != "seller" || commercial.Discount != nil || commercial.Currency != "USD" || commercial.SubtotalMinor != want.OriginalBuyer.TotalMinor || commercial.AmountMinor != want.Buyer.TotalMinor || commercial.AccountPrice == nil || *commercial.AccountPrice != want.OriginalBuyer || commercial.AccountDiscounted == nil || *commercial.AccountDiscounted != want.Buyer {
		return false
	}
	return adjustment.OriginalMinor == want.OriginalBuyer.TotalMinor && adjustment.AmountOffMinor == strconv.FormatInt(mustMinor(want.OriginalBuyer.TotalMinor)-mustMinor(want.Buyer.TotalMinor), 10) && adjustment.PercentOff == want.PercentOff
}

func sameSeller(a, b accountpricing.Seller) bool {
	return a.Version == b.Version && a.BaseMinor == b.BaseMinor && a.FeeMinor == b.FeeMinor && a.NetMinor == b.NetMinor && a.Rate == b.Rate && a.RateSource == b.RateSource && a.QuotedAt.Equal(b.QuotedAt) && a.NetAmount == b.NetAmount
}

func mustMinor(value string) int64 {
	amount, err := strconv.ParseInt(value, 10, 64)
	if err != nil {
		return 0
	}
	return amount
}
