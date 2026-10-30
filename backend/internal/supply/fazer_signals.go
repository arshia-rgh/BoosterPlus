package supply

import (
	"context"
	"encoding/json"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/suppliernativeattempt"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// Optional so native test readers and installations without a separate secret
// do not gain a callback route merely by supporting authenticated order GETs.
type fazerWebhookVerifier interface {
	WebhookConfigured() bool
	VerifyWebhook([]byte, []string) (fazercards.WebhookHint, error)
}

// RecordFazerSignal queues only a GET for an exact existing merchant/public-ID
// binding. A callback never supplies a missing purchase identity, changes any
// attempt/payment/fulfillment state, decrypts recipient data or triggers a POST.
func (s *Purchaser) RecordFazerSignal(ctx context.Context, raw []byte, signatures []string) error {
	verifier, ok := s.fazer.(fazerWebhookVerifier)
	if !ok || !verifier.WebhookConfigured() {
		return suppliers.ErrSignature
	}
	hint, err := verifier.VerifyWebhook(raw, signatures)
	if err != nil {
		return err
	}
	if hint.AccountPin != s.fazer.MerchantID() {
		return suppliers.ErrSignature
	}
	if !hint.Recognized {
		return nil
	}
	return s.transaction(ctx, func(tx *ent.Tx) error {
		native, e := tx.SupplierNativeAttempt.Query().Where(suppliernativeattempt.MerchantIDEQ(hint.AccountPin), suppliernativeattempt.PublicIDEQ(hint.PublicID)).Only(ctx)
		// Panel/manual purchases and a callback racing the create response are
		// deliberately ignored. Callbacks do not echo the idempotency key, so a
		// lost create response is never bound by similarity; staff resolve it.
		if ent.IsNotFound(e) {
			return nil
		}
		if e != nil {
			return e
		}
		row, e := tx.SupplierPurchase.Get(ctx, native.PurchaseID)
		if e != nil {
			return e
		}
		if row.ConnectionID != string(suppliers.FazerProduction) || row.MerchantID != hint.AccountPin || !row.PostClaimed || attemptID(row) != native.ID || native.ProviderID == nil || *native.ProviderID == "" || native.PublicID == nil || *native.PublicID != hint.PublicID {
			return ErrConflict
		}
		if row.Product == nil || row.Product.Source == nil || string(hint.Kind) != row.Product.Source.Family {
			return fazercards.ErrEvidence
		}
		entry, e := tx.SupplierAttempt.Get(ctx, native.ID)
		if e != nil {
			return e
		}
		if entry.PurchaseID != row.ID || entry.ConnectionID != row.ConnectionID || entry.ProviderID != nil && *entry.ProviderID != hint.PublicID || row.ProviderID != nil && *row.ProviderID != hint.PublicID {
			return ErrConflict
		}
		if e = s.purchaseConnection(ctx, tx, row, false); e != nil {
			return e
		}
		payload, e := json.Marshal(map[string]string{"purchase_id": row.ID, "attempt_id": native.ID, "provider_id": hint.PublicID})
		if e != nil {
			return e
		}
		_, e = jobs.EnqueueEntTx(ctx, tx, "supplier.reconcile", "fazer-hint:"+hint.AccountPin+":"+hint.Digest, payload)
		return e
	})
}
