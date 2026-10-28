package shop

import (
	"context"
	"errors"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplieritem"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierofferlink"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierprice"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// RoutingSourceView is private staff evidence, without merchant identifiers,
// native request bodies, recipient values or provider credentials. Every read
// refreshes imported evidence; it never declares semantic equivalence.
type RoutingSourceView struct {
	Reference   RoutingSourceReview `json:"reference"`
	Name        string              `json:"name"`
	Game        string              `json:"game"`
	Platform    string              `json:"platform"`
	Description string              `json:"description"`
	Region      suppliers.Region    `json:"region"`
	Offer       suppliers.Offer     `json:"offer"`
	Issues      []string            `json:"issues"`
	Changed     bool                `json:"changed"`
	Blocked     bool                `json:"blocked"`
}

// RoutingCatalogView deliberately projects a binding instead of serializing
// ListingBinding/SourceEvidence, which are not HTTP contracts.
type RoutingCatalogView struct {
	ProductID          string                     `json:"product_id"`
	Version            int                        `json:"version"`
	GameID             string                     `json:"game_id"`
	Title              string                     `json:"title"`
	Mode               string                     `json:"mode"`
	Saved              bool                       `json:"saved"`
	Identity           *suppliers.ProductIdentity `json:"identity"`
	Fields             []suppliers.Field          `json:"fields"`
	Sources            []RoutingSourceView        `json:"sources"`
	Pricing            RoutingPricing             `json:"pricing"`
	CatalogQuantity    string                     `json:"catalog_quantity"`
	CatalogAmountMinor string                     `json:"catalog_amount_minor"`
	CatalogHighestCost string                     `json:"catalog_highest_cost"`
	Issues             []string                   `json:"issues"`
}

// RoutingCatalog returns private reviewed sources under current staff authority.
func (s *Store) RoutingCatalog(ctx context.Context, p *identity.Principal, id string) (out RoutingCatalogView, err error) {
	if !validID(id) {
		return out, ErrInvalid
	}
	err = s.auth.StaffTransaction(ctx, p, false, func(tx *ent.Tx, _ *identity.Principal) error {
		row, e := tx.ShopProduct.Get(ctx, id)
		if e != nil {
			return e
		}
		value, e := definition(row.Draft)
		if e != nil {
			return e
		}
		out = RoutingCatalogView{ProductID: id, Version: row.Version, GameID: row.GameID, Title: value.Title, Mode: row.SourcingMode, Fields: []suppliers.Field{}, Sources: []RoutingSourceView{}, Pricing: RoutingPricing{MarkupBPS: suppliers.DefaultMarkupBPS}, Issues: []string{}}
		previous, e := routingPrevious(ctx, tx, row)
		if e != nil {
			return e
		}
		if previous != nil {
			view := routingDraftView(row, *previous.Data)
			out.Saved, out.Identity, out.Fields = true, &previous.Data.Identity, previous.Data.Fields
			out.Pricing = RoutingPricing{MarkupBPS: previous.Data.MarkupBPS, OverrideMinor: previous.Data.OverrideMinor}
			out.CatalogQuantity, out.CatalogAmountMinor, out.CatalogHighestCost, out.Issues = view.CatalogQuantity, view.CatalogAmountMinor, view.CatalogHighestCost, view.Issues
			for _, candidate := range previous.Data.Candidates {
				binding := candidate.Mapping.Binding
				ref := RoutingSourceReview{Connection: binding.Connection, ImportID: binding.ImportID, ProductID: binding.Product.ID, OfferID: binding.OfferID, LinkID: candidate.LinkID, LinkVersion: candidate.Revision, Preference: candidate.Preference, Inputs: candidate.Mapping.Inputs}
				source, sourceErr := routingCurrentSource(ctx, tx, row.ID, ref)
				if sourceErr != nil {
					if !ent.IsNotFound(sourceErr) && !errors.Is(sourceErr, ErrConflict) {
						return sourceErr
					}
					source = routingSourceProjection(ref, binding.Product, routingDefinitionOffer(candidate))
					source.Blocked, source.Changed = true, true
					source.Issues = append(source.Issues, "current_import_unavailable")
				}
				out.Sources = append(out.Sources, source)
			}
		} else if row.SourcingMode == "legacy" {
			binding, e := tx.SupplierBinding.Get(ctx, id)
			if e != nil {
				return e
			}
			if binding.ShopProductID != id || binding.ReleaseID != nil || binding.Data == nil {
				return ErrConflict
			}
			b := binding.Data
			out.Pricing = RoutingPricing{MarkupBPS: b.MarkupBPS, OverrideMinor: b.OverrideMinor}
			source, e := routingCurrentSource(ctx, tx, id, RoutingSourceReview{Connection: b.Connection, ImportID: b.ImportID, ProductID: b.Product.ID, OfferID: b.OfferID})
			if e != nil {
				return e
			}
			out.Sources = append(out.Sources, source)
			out.Fields = source.Offer.Fields
		}
		return nil
	})
	return out, err
}

// RoutingSource resolves one imported offer without publishing or buying it.
func (s *Store) RoutingSource(ctx context.Context, p *identity.Principal, id string, input RoutingSourceReview) (out RoutingSourceView, err error) {
	if !validID(id) || !routingConnection(input.Connection) || !text(input.ProductID, 1, 240) || !text(input.OfferID, 1, 240) {
		return out, ErrInvalid
	}
	err = s.auth.StaffTransaction(ctx, p, false, func(tx *ent.Tx, _ *identity.Principal) error {
		row, e := tx.ShopProduct.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.State == "archived" {
			return ErrConflict
		}
		out, e = routingCurrentSource(ctx, tx, id, input)
		return e
	})
	return out, err
}

func routingConnection(value suppliers.Connection) bool {
	return value == suppliers.NexusSandbox || value == suppliers.NexusProduction || value == suppliers.FazerProduction
}

func routingCurrentSource(ctx context.Context, tx *ent.Tx, id string, ref RoutingSourceReview) (RoutingSourceView, error) {
	var out RoutingSourceView
	if !routingConnection(ref.Connection) {
		return out, ErrInvalid
	}
	connection, e := tx.SupplierConnection.Get(ctx, string(ref.Connection))
	if e != nil {
		return out, e
	}
	if !suppliers.ValidMerchantIdentity(ref.Connection, connection.MerchantID) || connection.CurrentImport == "" {
		return out, ErrConflict
	}
	imported, e := tx.SupplierImport.Get(ctx, connection.CurrentImport)
	if e != nil {
		return out, e
	}
	if imported.State != "complete" || imported.ConnectionID != connection.ID || imported.MerchantID != connection.MerchantID {
		return out, ErrConflict
	}
	item, e := tx.SupplierItem.Query().Where(supplieritem.ImportIDEQ(imported.ID), supplieritem.ProductIDEQ(ref.ProductID)).Only(ctx)
	if e != nil {
		return out, e
	}
	if item.ConnectionID != connection.ID || item.Data == nil || item.Data.ID != ref.ProductID {
		return out, ErrConflict
	}
	price, e := tx.SupplierPrice.Query().Where(supplierprice.ConnectionIDEQ(connection.ID), supplierprice.ProductIDEQ(ref.ProductID), supplierprice.OfferIDEQ(ref.OfferID)).Only(ctx)
	if e != nil && !ent.IsNotFound(e) {
		return out, e
	}
	if price != nil && price.ShopProductID != nil && *price.ShopProductID != id {
		return out, ErrConflict
	}
	link, e := tx.SupplierOfferLink.Query().Where(supplierofferlink.ConnectionIDEQ(connection.ID), supplierofferlink.MerchantIDEQ(connection.MerchantID), supplierofferlink.ProductIDEQ(ref.ProductID), supplierofferlink.OfferIDEQ(ref.OfferID)).Only(ctx)
	if e != nil && !ent.IsNotFound(e) {
		return out, e
	}
	if link != nil {
		if link.ShopProductID != id {
			return out, ErrConflict
		}
		ref.LinkID, ref.LinkVersion = link.ID, link.Version
	}
	for _, offer := range item.Data.Offers {
		if offer.ID != ref.OfferID {
			continue
		}
		changed := ref.ImportID != "" && ref.ImportID != imported.ID
		ref.ImportID, ref.ConnectionVersion = imported.ID, connection.Version
		ref.ReviewedFields = []suppliers.Field{}
		blocked := false
		if ref.Connection == suppliers.FazerProduction {
			fields, valid := routingFazerFields(*item.Data, offer)
			blocked = !valid
			if valid {
				offer.Fields, ref.ReviewedFields = fields, fields
			}
		}
		out = routingSourceProjection(ref, *item.Data, offer)
		out.Changed = changed
		out.Blocked = blocked
		if blocked {
			out.Issues = append(out.Issues, "unsupported_source_requirements")
		}
		return out, nil
	}
	return out, ErrConflict
}

// Missing required metadata is proposed conservatively for explicit staff
// confirmation. The adapter validates every native shape before we expose a
// reviewable form; this read never clears the original review findings.
func routingFazerFields(product suppliers.Product, offer suppliers.Offer) ([]suppliers.Field, bool) {
	fields := append([]suppliers.Field{}, offer.Fields...)
	if product.Source != nil && len(product.Source.Fields) == len(fields) {
		for i, raw := range product.Source.Fields {
			var shape struct {
				Required *bool `json:"required"`
			}
			if suppliers.DecodeEvidenceJSON(raw, &shape) != nil {
				return nil, false
			}
			if shape.Required == nil {
				fields[i].Required = true
			}
		}
	}
	_, err := fazercards.ReviewedProduct(product, fields)
	return fields, err == nil
}

func routingSourceProjection(ref RoutingSourceReview, product suppliers.Product, offer suppliers.Offer) RoutingSourceView {
	issues := append([]string{}, product.ReviewIssues...)
	issues = append(issues, offer.ReviewIssues...)
	return RoutingSourceView{Reference: ref, Name: product.Name, Game: product.GameID, Platform: product.Platform, Description: product.Description, Region: product.Region, Offer: offer, Issues: issues}
}
