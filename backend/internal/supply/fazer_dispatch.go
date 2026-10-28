package supply

import (
	"context"
	"encoding/json"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func (s *Purchaser) dispatchFazer(ctx context.Context, row *ent.SupplierPurchase, lease string) error {
	if s.fazer == nil || row.Product == nil {
		return s.beforeSendFailure(ctx, row.ID, lease, "binding_invalid")
	}
	quote, err := s.fazer.QuoteOffer(ctx, *row.Product, row.OfferID, suppliers.Decimal(row.Quantity))
	binding := suppliers.ListingBinding{Connection: suppliers.FazerProduction, MerchantID: row.MerchantID, Product: *row.Product, OfferID: row.OfferID}
	if err != nil || !validFreshQuote(quote, binding, suppliers.Decimal(row.Quantity)) {
		return s.beforeSendFailure(ctx, row.ID, lease, "product_review")
	}
	if !fazerCheckedCost(quote.TotalCost, row) {
		return s.beforeSendFailure(ctx, row.ID, lease, "price_review")
	}
	var prepared fazercards.PreparedCreate
	checkedAt := s.now()
	err = s.transaction(ctx, func(tx *ent.Tx) error {
		current, e := tx.SupplierPurchase.Get(ctx, row.ID)
		if e != nil {
			return e
		}
		if current.PostClaimed || current.State != "checking" || current.LeaseOwner != lease || current.LeaseUntil == nil || !current.LeaseUntil.After(s.now()) || s.now().Sub(checkedAt) > time.Minute {
			return ErrConflict
		}
		if e = s.purchaseConnection(ctx, tx, current, true); e != nil {
			return e
		}
		if e = paid(ctx, tx, current); e != nil {
			return e
		}
		input, e := request(current)
		if e != nil {
			return e
		}
		input.Values, e = s.inputs(ctx, tx, current, input.Offer.Fields)
		if e != nil {
			return e
		}
		defer clear(input.Values)
		prepared, e = s.saveFazerRequest(ctx, tx, current, input, quote.TotalCost)
		if e != nil {
			return e
		}
		entry, e := s.attempt(ctx, tx, current)
		if e != nil {
			return e
		}
		if _, e = tx.SupplierAttempt.UpdateOne(entry).SetState("sending").SetUpdatedAt(s.now()).Save(ctx); e != nil {
			return e
		}
		if _, e = tx.SupplierPurchase.UpdateOne(current).SetPostClaimed(true).SetState("sending").SetNextCheck(s.now().Add(purchaseLease)).AddVersion(1).SetUpdatedAt(s.now()).Save(ctx); e != nil {
			return e
		}
		return audit(ctx, tx, "", current.ID, "purchase_claimed", current.Version+1, s.now())
	})
	if err != nil {
		return err
	}
	// A possibly committed fence is never retried. Even a process crash before
	// this one POST leaves reconciliation, not replacement, as the next action.
	result, createErr := s.fazer.Create(ctx, prepared)
	return s.recordFazerCreation(ctx, row.ID, lease, result, createErr)
}

func (s *Purchaser) recordFazerCreation(ctx context.Context, id, lease string, result fazercards.CreateOutcome, createErr error) error {
	diagnostic := result.Diagnostic()
	defer clear(diagnostic)
	return s.transaction(ctx, func(tx *ent.Tx) error {
		row, err := tx.SupplierPurchase.Get(ctx, id)
		if err != nil {
			return err
		}
		if !row.PostClaimed || row.LeaseOwner != lease || row.ConnectionID != string(suppliers.FazerProduction) {
			return ErrConflict
		}
		native, request, err := s.loadFazerRequest(ctx, tx, row)
		if err != nil {
			return err
		}
		defer clear(request.Expected.Recipients)
		defer clear(request.Body)
		entry, err := s.attempt(ctx, tx, row)
		if err != nil {
			return err
		}
		state, issue := "unresolved", "create_uncertain"
		if createErr == nil && result.State == fazercards.CreationAccepted && result.Order.AccountPin == row.MerchantID && result.Order.IdempotencyKey == entry.ID && result.Order.ID != "" && result.Order.PublicID != "" {
			if _, err = tx.SupplierNativeAttempt.UpdateOne(native).SetProviderID(result.Order.ID).SetPublicID(result.Order.PublicID).SetUpdatedAt(s.now()).Save(ctx); err != nil {
				return err
			}
			state, issue = "pending", ""
		}
		update := tx.SupplierAttempt.UpdateOne(entry).SetState(state).SetHTTPStatus(result.HTTPStatus).SetDisposition("unknown").SetUpdatedAt(s.now())
		if len(diagnostic) > 0 && entry.ErrorSecretID == "" {
			secret, e := s.seal(ctx, tx, entry.ID, row.UserID, "supplier_error", json.RawMessage(diagnosticJSON(diagnostic)), s.now().Add(30*24*time.Hour))
			if e != nil {
				return e
			}
			update.SetErrorSecretID(secret)
		}
		if _, err = update.Save(ctx); err != nil {
			return err
		}
		delay := max(time.Minute, result.RetryAfter)
		if _, err = tx.SupplierPurchase.UpdateOne(row).SetState(state).SetIssue(issue).SetLeaseOwner("").ClearLeaseUntil().SetNextCheck(s.now().Add(delay)).AddVersion(1).SetUpdatedAt(s.now()).Save(ctx); err != nil {
			return err
		}
		return audit(ctx, tx, "", id, "purchase_response_recorded", row.Version+1, s.now())
	})
}
