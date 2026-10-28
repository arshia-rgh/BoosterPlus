package shop

import (
	"context"
	"encoding/json"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplieritem"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// RoutingAdoption explicitly names an already saved private reviewed binding.
// The product version fences changes to both authored copy and reviewed links.
// No replacement source data, native identifiers or prices are accepted here.
type RoutingAdoption struct {
	Version   int    `json:"version"`
	BindingID string `json:"binding_id"`
}

// AdoptRoutingDraft copies reviewed customer requirements into the private
// editor draft only. It never publishes, calls suppliers, alters existing
// releases/legacy bindings, creates stock or changes an accepted order.
// Shared publication and its fresh checks must be wired before exposing this
// action; the returned catalog price is an imported reference, not a quote.
func (s *Store) AdoptRoutingDraft(ctx context.Context, p *identity.Principal, id string, input RoutingAdoption) (out Draft, err error) {
	if !validID(id) || !validVersion(input.Version) || input.BindingID != id {
		return out, ErrInvalid
	}
	err = s.auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		row, e := tx.ShopProduct.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.Version != input.Version || row.State == "archived" || row.SourcingMode != "manual" && row.SourcingMode != "legacy" && row.SourcingMode != "shared" {
			return ErrConflict
		}
		game, e := tx.Game.Get(ctx, row.GameID)
		if e != nil {
			return e
		}
		if game.Archived {
			return ErrConflict
		}
		binding, e := routingPrevious(ctx, tx, row)
		if e != nil {
			return e
		}
		if binding == nil || binding.ID != input.BindingID || binding.Data.Identity.GameID != row.GameID {
			return ErrConflict
		}
		if e = routingAdoptionAuthority(ctx, tx, row.ID, *binding.Data); e != nil {
			return e
		}
		public, e := RoutingPublic(*binding.Data)
		if e != nil {
			return &Invalid{[]Issue{{"routing.sources", "Review compatible delivery fields and quantities for every linked offer."}}}
		}
		amount, _, e := catalogRoutingPrice(*binding.Data)
		if e != nil {
			return &Invalid{[]Issue{{"routing.pricing", "Refresh the private catalog and review a price covering current eligible costs and at least USD 1.00."}}}
		}
		value, e := definition(row.Draft)
		if e != nil {
			return e
		}
		// Authored copy, artwork, commercial terms and delivery hours stay intact.
		// Staff must explicitly review their compatibility before publication.
		value.Supplier, value.Recipient, value.Reviewed = public, []RecipientField{}, false
		value.Variants = []Variant{{Key: "supplier", Label: value.Title, Region: binding.Data.Identity.Region, Platform: "See product requirements", Server: "See product requirements", Currency: "USD", UnitAmountMinor: amount, MinQuantity: 1, MaxQuantity: 1, Enabled: true}}
		if issues := Validate(value, false); len(issues) > 0 {
			return &Invalid{issues}
		}
		data, e := document(value)
		if e != nil {
			return e
		}
		now := s.now()
		row, e = tx.ShopProduct.UpdateOne(row).SetSourcingMode("shared").SetDraft(data).AddVersion(1).SetUpdatedAt(now).Save(ctx)
		if e != nil {
			return e
		}
		if e = event(ctx, tx, current, row, "routing_adopted", "", now); e != nil {
			return e
		}
		out, e = draft(ctx, tx, row)
		return e
	})
	if ent.IsConstraintError(err) {
		return Draft{}, ErrConflict
	}
	return out, err
}

func routingAdoptionAuthority(ctx context.Context, tx *ent.Tx, productID string, value suppliers.RoutingDefinition) error {
	digest, err := suppliers.IdentityDigest(value.Identity)
	if err != nil {
		return ErrConflict
	}
	for _, candidate := range value.Candidates {
		link, readErr := tx.SupplierOfferLink.Get(ctx, candidate.LinkID)
		if readErr != nil {
			return readErr
		}
		source := candidate.Mapping.Binding
		if !link.Enabled || link.ShopProductID != productID || link.Version != candidate.Revision || link.ConnectionID != string(source.Connection) || link.MerchantID != source.MerchantID || link.ProductID != source.Product.ID || link.OfferID != source.OfferID {
			return ErrConflict
		}
		revision, readErr := tx.SupplierOfferRevision.Get(ctx, link.CurrentRevision)
		if readErr != nil {
			return readErr
		}
		if revision.LinkID != link.ID || revision.Version != candidate.Revision || revision.IdentityDigest != digest || revision.Data == nil || !routingAdoptionEqual(revision.Data, candidate.Mapping) {
			return ErrConflict
		}
		if err = routingAdoptionSource(ctx, tx, candidate); err != nil {
			return err
		}
	}
	return nil
}

func routingAdoptionSource(ctx context.Context, tx *ent.Tx, candidate suppliers.RoutingCandidate) error {
	source := candidate.Mapping.Binding
	connection, err := tx.SupplierConnection.Get(ctx, string(source.Connection))
	if err != nil {
		return err
	}
	if connection.MerchantID != source.MerchantID || connection.CurrentImport != source.ImportID {
		return ErrConflict
	}
	run, err := tx.SupplierImport.Get(ctx, source.ImportID)
	if err != nil {
		return err
	}
	if run.State != "complete" || run.ConnectionID != connection.ID || run.MerchantID != connection.MerchantID {
		return ErrConflict
	}
	item, err := tx.SupplierItem.Query().Where(supplieritem.ImportIDEQ(run.ID), supplieritem.ProductIDEQ(source.Product.ID)).Only(ctx)
	if err != nil {
		return err
	}
	if item.ConnectionID != connection.ID || item.Data == nil || item.ProductID != source.Product.ID || item.Data.ID != source.Product.ID {
		return ErrConflict
	}
	product := *item.Data
	if source.Connection == suppliers.FazerProduction {
		product, err = fazercards.ReviewedProduct(product, routingDefinitionOffer(candidate).Fields)
		if err != nil {
			return ErrConflict
		}
	}
	// This metadata is explicitly non-authoritative. All actual availability,
	// cost, input, native identity and requirement evidence remains exact.
	product.IsReleased, source.Product.IsReleased = nil, nil
	if !routingAdoptionEqual(product, source.Product) {
		return ErrConflict
	}
	return nil
}

func routingAdoptionEqual(left, right any) bool {
	a, e1 := json.Marshal(left)
	b, e2 := json.Marshal(right)
	return e1 == nil && e2 == nil && string(a) == string(b)
}
