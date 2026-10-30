package shop

import (
	"context"
	"encoding/json"
	"errors"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplieritem"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierofferlink"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierprice"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func prepareRoutingLinks(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct, previous *ent.SupplierRoutingBinding, input RoutingDraftInput) (preparedRouting, error) {
	out := preparedRouting{definition: suppliers.RoutingDefinition{Identity: input.Identity, Fields: input.Fields, MarkupBPS: suppliers.DefaultMarkupBPS, Candidates: []suppliers.RoutingCandidate{}}}
	var legacy *suppliers.ListingBinding
	switch {
	case previous != nil:
		out.definition.MarkupBPS, out.definition.OverrideMinor = previous.Data.MarkupBPS, previous.Data.OverrideMinor
	case row.SourcingMode == "legacy":
		binding, e := tx.SupplierBinding.Get(ctx, row.ID)
		if e != nil {
			return out, e
		}
		if binding.ShopProductID != row.ID || binding.ReleaseID != nil || binding.Data == nil {
			return out, ErrConflict
		}
		legacy = binding.Data
		out.definition.MarkupBPS, out.definition.OverrideMinor = legacy.MarkupBPS, legacy.OverrideMinor
	case row.SourcingMode != "manual":
		return out, ErrConflict
	}
	if input.Pricing != nil {
		out.definition.MarkupBPS, out.definition.OverrideMinor = input.Pricing.MarkupBPS, input.Pricing.OverrideMinor
	}
	foundLegacy := legacy == nil
	for _, source := range input.Sources {
		// Test and production catalogs never form one shared publication.
		if source.Connection.Testing() != input.Sources[0].Connection.Testing() {
			return out, ErrInvalid
		}
		mapping, e := reviewedRoutingSource(ctx, tx, row, source, input.Identity, input.Fields, out.definition.MarkupBPS, out.definition.OverrideMinor)
		if e != nil {
			return out, e
		}
		if legacy != nil && mapping.Binding.Connection == legacy.Connection && mapping.Binding.MerchantID == legacy.MerchantID && mapping.Binding.Product.ID == legacy.Product.ID && mapping.Binding.OfferID == legacy.OfferID {
			foundLegacy = true
		}
		link, e := routingLinkRecord(ctx, tx, row, source, mapping.Binding)
		if e != nil {
			return out, e
		}
		id, version := uuid.NewString(), 1
		if link != nil {
			id, version = link.ID, link.Version+1
		}
		candidate := suppliers.RoutingCandidate{LinkID: id, Revision: version, Preference: source.Preference, Mapping: mapping}
		out.links = append(out.links, preparedRoutingLink{row: link, candidate: candidate, revisionID: uuid.NewString()})
		out.definition.Candidates = append(out.definition.Candidates, candidate)
	}
	if !foundLegacy {
		return out, &Invalid{[]Issue{{"routing.sources", "Include and review the existing source before adding equivalent offers."}}}
	}
	if suppliers.ValidateRoutingDefinition(out.definition) != nil {
		return out, ErrInvalid
	}
	if suppliers.SingleSource(out.definition) != nil {
		return out, &Invalid{[]Issue{{"routing.sources", "Each product has one supplier offer. Keep one offer and remove the others."}}}
	}
	// A bounded snapshot is required even for internal callers; duplicating
	// large source descriptions across 16 candidates cannot exhaust storage.
	raw, e := json.Marshal(out.definition)
	if e != nil || len(raw) > 512<<10 {
		return out, ErrInvalid
	}
	if _, _, e = catalogRoutingPrice(out.definition); e != nil && !errors.Is(e, suppliers.ErrNoEligibleOffer) {
		return out, &Invalid{[]Issue{{"routing.pricing", "Set a price covering the highest available source cost."}}}
	}
	return out, nil
}

func reviewedRoutingSource(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct, input RoutingSourceReview, identityValue suppliers.ProductIdentity, fields []suppliers.Field, markup int, override string) (suppliers.OfferMapping, error) {
	var mapping suppliers.OfferMapping
	conn, e := tx.SupplierConnection.Get(ctx, string(input.Connection))
	if e != nil {
		return mapping, e
	}
	if conn.Version != input.ConnectionVersion || conn.CurrentImport != input.ImportID || !suppliers.ValidMerchantIdentity(input.Connection, conn.MerchantID) {
		return mapping, ErrConflict
	}
	run, e := tx.SupplierImport.Get(ctx, input.ImportID)
	if e != nil {
		return mapping, e
	}
	if run.State != "complete" || run.ConnectionID != conn.ID || run.MerchantID != conn.MerchantID {
		return mapping, ErrConflict
	}
	item, e := tx.SupplierItem.Query().Where(supplieritem.ImportIDEQ(run.ID), supplieritem.ProductIDEQ(input.ProductID)).Only(ctx)
	if e != nil {
		return mapping, e
	}
	if item.ConnectionID != conn.ID || item.Data == nil || item.Data.ID != input.ProductID {
		return mapping, ErrConflict
	}
	product := *item.Data
	if input.Connection == suppliers.FazerProduction {
		product, e = fazercards.ReviewedProduct(product, input.ReviewedFields)
		if e != nil {
			return mapping, &Invalid{[]Issue{{"routing.sources", "Review the exact source input requirements; unsupported fields cannot be approved."}}}
		}
	} else if len(input.ReviewedFields) != 0 {
		return mapping, ErrInvalid
	}
	var offer suppliers.Offer
	for _, value := range product.Offers {
		if value.ID == input.OfferID {
			offer = value
		}
	}
	if offer.ID == "" || !supplierMethod(product, offer, identityValue.Delivery) {
		return mapping, ErrInvalid
	}
	// A legacy source may already belong to another private/public product even
	// before that product has opted into the new reviewed-link registry.
	price, e := tx.SupplierPrice.Query().Where(supplierprice.ConnectionIDEQ(conn.ID), supplierprice.ProductIDEQ(product.ID), supplierprice.OfferIDEQ(offer.ID)).Only(ctx)
	if e != nil && !ent.IsNotFound(e) {
		return mapping, e
	}
	if price != nil && price.ShopProductID != nil && *price.ShopProductID != row.ID {
		return mapping, ErrConflict
	}
	mapping = suppliers.OfferMapping{Identity: identityValue, Binding: suppliers.ListingBinding{Connection: input.Connection, MerchantID: conn.MerchantID, ImportID: run.ID, Product: product, OfferID: offer.ID, MarkupBPS: markup, OverrideMinor: override}, Inputs: input.Inputs}
	if suppliers.ValidateMapping(mapping, fields) != nil {
		return mapping, &Invalid{[]Issue{{"routing.fields", "Map each canonical field to exactly one compatible source field."}}}
	}
	return mapping, nil
}

func routingLinkRecord(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct, input RoutingSourceReview, binding suppliers.ListingBinding) (*ent.SupplierOfferLink, error) {
	link, e := tx.SupplierOfferLink.Query().Where(supplierofferlink.ConnectionIDEQ(string(binding.Connection)), supplierofferlink.MerchantIDEQ(binding.MerchantID), supplierofferlink.ProductIDEQ(binding.Product.ID), supplierofferlink.OfferIDEQ(binding.OfferID)).Only(ctx)
	if ent.IsNotFound(e) {
		if input.LinkID != "" || input.LinkVersion != 0 {
			return nil, ErrConflict
		}
		return nil, nil
	}
	if e != nil {
		return nil, e
	}
	if link.ShopProductID != row.ID || link.ID != input.LinkID || link.Version != input.LinkVersion || !validVersion(link.Version) {
		return nil, ErrConflict
	}
	revision, e := tx.SupplierOfferRevision.Get(ctx, link.CurrentRevision)
	if e != nil {
		return nil, e
	}
	if revision.LinkID != link.ID || revision.Version < 1 || revision.Version > link.Version || link.Enabled && revision.Version != link.Version || revision.Data == nil {
		return nil, ErrConflict
	}
	prior := revision.Data.Binding
	if string(prior.Connection) != link.ConnectionID || prior.MerchantID != link.MerchantID || prior.Product.ID != link.ProductID || prior.OfferID != link.OfferID {
		return nil, ErrConflict
	}
	digest, e := suppliers.IdentityDigest(revision.Data.Identity)
	if e != nil || digest != revision.IdentityDigest {
		return nil, ErrConflict
	}
	return link, nil
}
