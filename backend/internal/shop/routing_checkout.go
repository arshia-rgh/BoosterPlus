package shop

import (
	"context"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// QuoteCheckout routes an authenticated customer to the current immutable
// publication's quote flow. Each final method rechecks its authority before
// and after supplier reads; this classification grants no charging promise.
func (s *Store) QuoteCheckout(ctx context.Context, p *identity.Principal, slug, id, releaseID, quantity string) (SupplierQuoteView, error) {
	if !validID(id) || !validID(releaseID) || len(quantity) > 64 {
		return SupplierQuoteView{}, ErrInvalid
	}
	shared := false
	err := s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		if e := supplierCustomer(current); e != nil {
			return e
		}
		game, e := publicGame(ctx, tx.Client(), slug)
		if e != nil {
			return e
		}
		row, e := tx.ShopProduct.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.GameID != game.ID || row.State != "published" || row.CurrentRelease != releaseID {
			return ErrConflict
		}
		shared, e = checkoutBindingKind(ctx, tx, id, releaseID)
		return e
	})
	if err != nil {
		return SupplierQuoteView{}, err
	}
	if shared {
		return s.QuoteRouting(ctx, p, slug, id, releaseID, quantity)
	}
	return s.QuoteSupplier(ctx, p, slug, id, releaseID, quantity)
}

// ReserveCheckout reads private quote identities only after current customer
// authorization. It does not require the quote's publication to still be current
// just to choose a handler: the final handler preserves existing request replay
// and rechecks the current publication before creating any new obligation.
func (s *Store) ReserveCheckout(ctx context.Context, p *identity.Principal, slug, id string, input SupplierAcceptance) (DeliveryView, error) {
	if !validID(id) || !validID(input.QuoteID) {
		return DeliveryView{}, ErrInvalid
	}
	shared := false
	err := s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		if e := supplierCustomer(current); e != nil {
			return e
		}
		legacy, e := tx.SupplierQuote.Get(ctx, input.QuoteID)
		if e != nil && !ent.IsNotFound(e) {
			return e
		}
		routing, e := tx.SupplierRoutingQuote.Get(ctx, input.QuoteID)
		if e != nil && !ent.IsNotFound(e) {
			return e
		}
		if legacy == nil && routing == nil || legacy != nil && routing != nil {
			return ErrConflict
		}
		var releaseID string
		if routing != nil {
			if routing.UserID != current.User.ID || routing.ShopProductID != id {
				return ErrConflict
			}
			shared, releaseID = true, routing.ReleaseID
		} else {
			if legacy.UserID != current.User.ID || legacy.ShopProductID != id {
				return ErrConflict
			}
			releaseID = legacy.ReleaseID
		}
		boundShared, e := checkoutBindingKind(ctx, tx, id, releaseID)
		if e != nil {
			return e
		}
		if boundShared != shared {
			return ErrConflict
		}
		return nil
	})
	if err != nil {
		return DeliveryView{}, err
	}
	if shared {
		return s.ReserveRouting(ctx, p, slug, id, input)
	}
	return s.ReserveSupplier(ctx, p, slug, id, input)
}

// This helper only classifies the exact immutable release. Full requirements,
// source permissions, amount and recipient validation remain in final handlers.
func checkoutBindingKind(ctx context.Context, tx *ent.Tx, productID, releaseID string) (bool, error) {
	release, err := tx.ShopProductRelease.Get(ctx, releaseID)
	if err != nil {
		return false, err
	}
	if release.ProductID != productID {
		return false, ErrConflict
	}
	legacy, err := tx.SupplierBinding.Get(ctx, releaseID)
	if err != nil && !ent.IsNotFound(err) {
		return false, err
	}
	shared, err := tx.SupplierRoutingBinding.Get(ctx, releaseID)
	if err != nil && !ent.IsNotFound(err) {
		return false, err
	}
	if legacy == nil && shared == nil || legacy != nil && shared != nil {
		return false, ErrConflict
	}
	if shared != nil {
		if shared.ShopProductID != productID || shared.ReleaseID == nil || *shared.ReleaseID != releaseID || shared.Data == nil {
			return false, ErrConflict
		}
		return true, nil
	}
	if legacy.ShopProductID != productID || legacy.ReleaseID == nil || *legacy.ReleaseID != releaseID || legacy.Data == nil {
		return false, ErrConflict
	}
	return false, nil
}
