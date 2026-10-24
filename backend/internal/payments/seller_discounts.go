package payments

import (
	"context"
	"encoding/json"
	"errors"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/moneytransfer"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/sellerdiscount"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
)

// amendSellerPayout runs inside settlement after the listing is sold. A paid
// contract that captured an approved seller discount lowers the still
// uncommitted payout obligation to the seller-consented amount. Any other
// payout state is left unchanged and fails closed at eligibility for finance
// review; the buyer's settlement is never blocked.
func (s *Store) amendSellerPayout(ctx context.Context, tx *ent.Tx, purchase *ent.Order) error {
	if purchase.Kind != order.KindAccount || purchase.ListingID == "" {
		return nil
	}
	if _, err := tx.SellerDiscount.Update().Where(sellerdiscount.PendingListingIDEQ(purchase.ListingID)).SetState(discounts.SellerClosed).ClearPendingListingID().AddVersion(1).SetUpdatedAt(s.instant()).Save(ctx); err != nil {
		return err
	}
	listing, err := tx.AccountListing.Get(ctx, purchase.ListingID)
	if err != nil || listing.OfferID == nil {
		return err
	}
	offer, err := tx.SellerOffer.Get(ctx, *listing.OfferID)
	if err != nil {
		return err
	}
	terms, applied, err := resale.EffectiveTerms(ctx, tx.Client(), offer)
	if errors.Is(err, resale.ErrConflict) || errors.As(err, new(*json.SyntaxError)) || errors.As(err, new(*json.UnmarshalTypeError)) {
		// Inconsistent figures never block the buyer: the payout stays held at
		// eligibility (amount mismatch) for finance review.
		return s.audit(ctx, tx, nil, "seller_discount_payout_held", offer.ID)
	}
	if err != nil || applied == nil {
		return err
	}
	row, err := tx.MoneyTransfer.Query().Where(moneytransfer.SellerOfferIDEQ(offer.ID), moneytransfer.KindEQ("seller_payout")).Only(ctx)
	if ent.IsNotFound(err) {
		// The obligation job creates the record from the effective terms.
		return nil
	}
	if err != nil || row.Amount == terms.Amount {
		return err
	}
	if row.State != "recipient_pending" && row.State != "verified" || row.Currency != terms.Currency || row.Network != terms.Network {
		return s.audit(ctx, tx, nil, "seller_discount_payout_held", row.ID)
	}
	// Amount is immutable everywhere else; this is the one sanctioned,
	// version-fenced amendment, bound to the seller's consented figures.
	result, err := tx.ExecContext(ctx, "UPDATE money_transfers SET amount=?, version=version+1, updated_at=? WHERE id=? AND version=? AND state IN ('recipient_pending','verified')", terms.Amount, s.instant(), row.ID, row.Version)
	if err != nil {
		return err
	}
	if changed, countErr := result.RowsAffected(); countErr != nil || changed != 1 {
		return errors.Join(countErr, ErrConflict)
	}
	row, err = tx.MoneyTransfer.Get(ctx, row.ID)
	if err != nil {
		return err
	}
	if err = s.transferEvent(ctx, tx, nil, row, "amount_amended"); err != nil {
		return err
	}
	return s.audit(ctx, tx, nil, "seller_discount_settled", applied.ID)
}
