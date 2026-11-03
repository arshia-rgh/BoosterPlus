package payments

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountreservation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/moneytransfer"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletrefund"
)

// SellerSettlementSummary contains only the beneficiary's financial outcome.
// Private evidence, buyer identities and staff reasoning never enter this view.
type SellerSettlementSummary struct {
	Required      bool       `json:"required"`
	DecisionID    string     `json:"decision_id"`
	Decision      string     `json:"decision"`
	OriginalMinor string     `json:"original_minor"`
	PayableMinor  string     `json:"payable_minor"`
	DecidedAt     *time.Time `json:"decided_at"`
}

// SellerSettlementDecision is immutable staff-only evidence for one review.
type SellerSettlementDecision struct {
	ID             string    `json:"id"`
	Decision       string    `json:"decision"`
	OriginalMinor  string    `json:"original_minor"`
	PayableMinor   string    `json:"payable_minor"`
	RefundedMinor  string    `json:"refunded_minor"`
	Reason         string    `json:"reason"`
	Basis          string    `json:"basis"`
	Evidence       string    `json:"evidence"`
	SellerResponse string    `json:"seller_response"`
	CreatedAt      time.Time `json:"created_at"`
	fingerprint    string
}

// SellerSettlementReview binds the exact current refund evidence and obligation.
type SellerSettlementReview struct {
	Beneficiary     *SettlementBeneficiary `json:"beneficiary,omitempty"`
	RefundedMinor   string                 `json:"refunded_minor"`
	TransferID      string                 `json:"transfer_id"`
	SellerOfferID   string                 `json:"seller_offer_id"`
	TransferVersion int                    `json:"transfer_version"`
	SellerSettlementSummary
	ReviewToken string                     `json:"review_token"`
	MayDecide   bool                       `json:"may_decide"`
	History     []SellerSettlementDecision `json:"history"`
	fingerprint string
}

// SettlementBeneficiary is added only inside the staff review boundary.
type SettlementBeneficiary struct {
	ID          string `json:"id"`
	DisplayName string `json:"display_name"`
}

func settlementBeneficiary(ctx context.Context, client *ent.Client, row *ent.MoneyTransfer, out *SellerSettlementReview) error {
	person, err := client.User.Get(ctx, row.UserID)
	if err != nil {
		return err
	}
	out.Beneficiary = &SettlementBeneficiary{ID: person.ID, DisplayName: person.DisplayName}
	return nil
}

// SellerSettlementInput binds a reviewed decision to the observed refund evidence.
type SellerSettlementInput struct {
	RequestKey     string `json:"request_key"`
	ReviewToken    string `json:"review_token"`
	Decision       string `json:"decision"`
	PayableMinor   string `json:"payable_minor"`
	Reason         string `json:"reason"`
	Basis          string `json:"basis"`
	Evidence       string `json:"evidence"`
	SellerResponse string `json:"seller_response"`
}

func settlementHash(parts ...string) string {
	sum := sha256.Sum256([]byte(strings.Join(parts, "|")))
	return hex.EncodeToString(sum[:])
}

func reviewedSellerAmount(ctx context.Context, client *ent.Client, row *ent.MoneyTransfer, input TransferChange, amount string) (string, error) {
	review, err := sellerSettlementReview(ctx, client, row)
	if err != nil {
		return "", err
	}
	if review != nil && review.Required {
		return "", ErrConflict
	}
	if review != nil && review.DecisionID != "" {
		if input.SettlementID != review.DecisionID || input.PayableMinor != review.PayableMinor {
			return "", ErrConflict
		}
		return review.PayableMinor, nil
	}
	if input.SettlementID != "" || input.PayableMinor != "" {
		return "", ErrConflict
	}
	return amount, nil
}

func sellerSettlementReview(ctx context.Context, client *ent.Client, row *ent.MoneyTransfer) (_ *SellerSettlementReview, err error) {
	if row.Kind != "seller_payout" || row.SellerOfferID == nil {
		return nil, nil
	}
	offer, err := client.SellerOffer.Get(ctx, *row.SellerOfferID)
	if err != nil {
		return nil, err
	}
	terms, _, err := resale.EffectiveTerms(ctx, client, offer)
	if err != nil {
		return nil, err
	}
	if terms.Model != "consignment" {
		return nil, nil
	}
	var original string
	valuation := "native-wallet"
	if walletrefund.IsWallet(row.Currency, row.Network) {
		original, err = walletrefund.Minor(row.Amount)
		if err != nil {
			return nil, err
		}
	} else {
		// An accepted historical asset obligation is not silently revalued.
		// A beneficiary-approved conversion supplies the exact USD basis for
		// the separate settlement review and ensuing wallet release.
		quote, _, e := suitableConversion(ctx, client, row)
		if e != nil {
			return nil, e
		}
		if quote == nil || quote.AcceptedAt == nil {
			return nil, nil
		}
		original = quote.AmountMinor
		valuation = "accepted-conversion:" + strconv.Itoa(quote.Version)
	}
	out := &SellerSettlementReview{TransferID: row.ID, SellerOfferID: offer.ID, TransferVersion: row.Version, RefundedMinor: "0", SellerSettlementSummary: SellerSettlementSummary{OriginalMinor: original, PayableMinor: original}, History: []SellerSettlementDecision{}}
	// Include previous paid reservations even if a refund released the listing.
	// Reviewing liability must remain possible after an order was cancelled.
	listings, err := client.AccountListing.Query().Where(accountlisting.OfferIDEQ(offer.ID)).Limit(101).All(ctx)
	if err != nil {
		return nil, err
	}
	if len(listings) > 100 {
		return nil, ErrConflict
	}
	listingIDs := make([]string, 0, len(listings))
	for _, v := range listings {
		listingIDs = append(listingIDs, v.ID)
	}
	parts := []string{"seller-refunds-v1", row.ID, row.Amount, row.Currency, row.Network, valuation, original}
	var refunded int64
	if len(listingIDs) > 0 {
		reservations, e := client.AccountReservation.Query().Where(accountreservation.ListingIDIn(listingIDs...)).Limit(1001).All(ctx)
		if e != nil {
			return nil, e
		}
		if len(reservations) > 1000 {
			return nil, ErrConflict
		}
		ids := make([]string, 0, len(reservations))
		for _, v := range reservations {
			ids = append(ids, v.OrderID)
		}
		if len(ids) > 0 {
			refunds, e := client.MoneyTransfer.Query().Where(moneytransfer.KindEQ("refund"), moneytransfer.OrderIDIn(ids...), moneytransfer.StateEQ("confirmed")).Order(ent.Asc(moneytransfer.FieldID)).Limit(1001).All(ctx)
			if e != nil {
				return nil, e
			}
			if len(refunds) > 1000 {
				return nil, ErrConflict
			}
			for _, v := range refunds {
				// Buyer obligations retain their original currency. A historical
				// external refund is evidence requiring review, never a guessed USD conversion.
				parts = append(parts, v.ID, strconv.Itoa(v.Version), v.Amount, v.Currency, v.Network)
				if walletrefund.IsWallet(v.Currency, v.Network) {
					minor, e := walletrefund.Minor(v.Amount)
					if e != nil {
						return nil, e
					}
					n, e := walletledger.Cents(minor)
					if e != nil {
						return nil, e
					}
					refunded += n
				}
			}
			out.Required = len(refunds) > 0 && row.State != "confirmed" && row.State != "cancelled"
		}
	}
	out.RefundedMinor = strconv.FormatInt(refunded, 10)
	out.fingerprint = settlementHash(parts...)
	rows, err := client.QueryContext(ctx, "SELECT id,decision,original_minor,payable_minor,refunded_minor,reason,basis,evidence,seller_response,created_at,refund_fingerprint FROM seller_wallet_settlements WHERE transfer_id=? ORDER BY transfer_version DESC,id DESC LIMIT 101", row.ID)
	if err != nil {
		return nil, err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	for rows.Next() {
		var d SellerSettlementDecision
		if err = rows.Scan(&d.ID, &d.Decision, &d.OriginalMinor, &d.PayableMinor, &d.RefundedMinor, &d.Reason, &d.Basis, &d.Evidence, &d.SellerResponse, &d.CreatedAt, &d.fingerprint); err != nil {
			return nil, err
		}
		out.History = append(out.History, d)
	}
	if err = rows.Err(); err != nil {
		return nil, err
	}
	if len(out.History) > 100 {
		return nil, ErrConflict
	}
	if len(out.History) > 0 {
		d := out.History[0]
		if d.fingerprint == out.fingerprint || row.State == "confirmed" || row.State == "cancelled" {
			out.Required = false
			out.DecisionID = d.ID
			out.Decision = d.Decision
			out.PayableMinor = d.PayableMinor
			out.DecidedAt = &d.CreatedAt
		}
	}
	out.MayDecide = out.Required && row.CurrentAttempt == "" && (row.State == "recipient_pending" || row.State == "verified")
	out.ReviewToken = settlementHash(out.fingerprint, strconv.Itoa(row.Version), out.DecisionID)
	return out, nil
}

// SellerSettlement returns current evidence only inside the staff boundary.
func (s *Store) SellerSettlement(ctx context.Context, p *identity.Principal, id string) (*SellerSettlementReview, error) {
	if !validID(id) {
		return nil, ErrInvalid
	}
	var out *SellerSettlementReview
	err := s.auth.AuthorizedTransaction(ctx, p, "admin", false, func(tx *ent.Tx, _ *identity.Principal) error {
		row, e := tx.MoneyTransfer.Get(ctx, id)
		if e != nil {
			return e
		}
		out, e = sellerSettlementReview(ctx, tx.Client(), row)
		if e == nil && out == nil {
			return ErrConflict
		}
		if e == nil {
			return settlementBeneficiary(ctx, tx.Client(), row, out)
		}
		return e
	})
	return out, err
}

// DecideSellerSettlement records an immutable review without releasing funds.
func (s *Store) DecideSellerSettlement(ctx context.Context, p *identity.Principal, id string, input SellerSettlementInput) (*SellerSettlementReview, error) {
	if !validID(id) || !validID(input.RequestKey) || input.ReviewToken == "" || !validText(input.Reason, 10, 2000) || !validText(input.Basis, 10, 2000) || !validText(input.Evidence, 10, 2000) || !validText(input.SellerResponse, 10, 2000) {
		return nil, ErrInvalid
	}
	var payable int64
	if input.Decision == "cancel" {
		if input.PayableMinor != "0" {
			return nil, ErrInvalid
		}
	} else {
		var e error
		payable, e = walletledger.Cents(input.PayableMinor)
		if e != nil || (input.Decision != "preserve" && input.Decision != "reduce") {
			return nil, ErrInvalid
		}
	}
	raw, e := json.Marshal(struct {
		ID    string
		Input SellerSettlementInput
	}{id, input})
	if e != nil {
		return nil, e
	}
	digest := s.auth.RequestDigest("seller-settlement", raw)
	var out *SellerSettlementReview
	err := s.auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		var oldHash, oldTransfer string
		e := walletledger.One(ctx, tx, "SELECT request_hash,transfer_id FROM seller_wallet_settlements WHERE actor_id=? AND request_key=?", []any{current.User.ID, input.RequestKey}, &oldHash, &oldTransfer)
		exists := e == nil
		if e != nil && !errors.Is(e, sql.ErrNoRows) {
			return e
		}
		if exists && (oldHash != digest || oldTransfer != id) {
			return ErrConflict
		}
		row, e := tx.MoneyTransfer.Get(ctx, id)
		if e != nil {
			return e
		}
		out, e = sellerSettlementReview(ctx, tx.Client(), row)
		if e != nil {
			return e
		}
		if out == nil {
			return ErrConflict
		}
		if exists {
			return settlementBeneficiary(ctx, tx.Client(), row, out)
		}
		if !out.MayDecide || out.ReviewToken != input.ReviewToken || row.Version >= maxVersion {
			return ErrConflict
		}
		original, e := walletledger.Cents(out.OriginalMinor)
		if e != nil {
			return e
		}
		if (input.Decision == "preserve" && payable != original) || (input.Decision == "reduce" && payable >= original) {
			return ErrInvalid
		}
		_, e = tx.ExecContext(ctx, "INSERT INTO seller_wallet_settlements(id,transfer_id,transfer_version,seller_offer_id,request_key,request_hash,refund_fingerprint,original_minor,payable_minor,refunded_minor,decision,reason,basis,evidence,seller_response,actor_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", uuid.NewString(), id, row.Version+1, out.SellerOfferID, input.RequestKey, digest, out.fingerprint, original, payable, out.RefundedMinor, input.Decision, input.Reason, input.Basis, input.Evidence, input.SellerResponse, current.User.ID, s.instant())
		if e != nil {
			return e
		}
		update := tx.MoneyTransfer.UpdateOne(row).AddVersion(1).SetUpdatedAt(s.instant())
		if input.Decision == "cancel" {
			update.SetState("cancelled")
		}
		row, e = update.Save(ctx)
		if e != nil {
			return e
		}
		if e = s.transferEvent(ctx, tx, current, row, "seller_settlement_reviewed"); e != nil {
			return e
		}
		out, e = sellerSettlementReview(ctx, tx.Client(), row)
		if e == nil {
			return settlementBeneficiary(ctx, tx.Client(), row, out)
		}
		return e
	})
	return out, err
}

func (s *Store) registerSellerSettlements(register func(string, func(http.ResponseWriter, *http.Request, *identity.Principal) error)) {
	register("GET /api/v1/admin/finance/seller-settlements/{id}", func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
		v, e := s.SellerSettlement(r.Context(), p, r.PathValue("id"))
		if e != nil {
			return e
		}
		return write(w, v)
	})
	register("POST /api/v1/admin/finance/seller-settlements/{id}", func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
		var in SellerSettlementInput
		if e := read(r, &in); e != nil {
			return e
		}
		v, e := s.DecideSellerSettlement(r.Context(), p, r.PathValue("id"), in)
		if e != nil {
			return e
		}
		return write(w, v)
	})
}
