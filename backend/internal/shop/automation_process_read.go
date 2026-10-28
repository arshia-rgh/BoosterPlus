package shop

import (
	"context"
	"slices"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierofferlink"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierprice"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierquote"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

type automationRead struct {
	row              *ent.ShopProduct
	registry         *ent.ShopAutomationProduct
	template         *ent.ShopProduct
	prepared         preparedRouting
	value            Definition
	allowed          []bool
	newProduct       bool
	unchanged        bool
	copyPrivateDraft bool
	oldShared        *suppliers.RoutingDefinition
	priceVersions    map[string]int
}

func (s *Store) automationRead(ctx context.Context, id string, version int, lease string, group automationGroup) (out automationRead, err error) {
	err = s.auth.SystemTransaction(ctx, func(tx *ent.Tx) error {
		rule, game, e := s.automationProcessFence(ctx, tx, id, version, lease)
		if e != nil {
			return e
		}
		if e = s.automationSourcesCurrent(ctx, tx, group); e != nil {
			return e
		}
		out.row, out.registry, e = automationExisting(ctx, tx, group)
		if e != nil {
			return e
		}
		if out.row == nil {
			family := automationTemplateFamily(group.mapping.Family)
			templateID := rule.Templates[family]
			if templateID == "" {
				return ErrInvalid
			}
			if e = s.automationTemplate(ctx, tx, id, family, templateID); e != nil {
				return e
			}
			out.template, e = tx.ShopProduct.Get(ctx, templateID)
			if e != nil {
				return e
			}
			release, readErr := tx.ShopProductRelease.Get(ctx, out.template.CurrentRelease)
			if readErr != nil {
				return readErr
			}
			out.value, e = definition(release.Data)
			if e != nil {
				return e
			}
			out.row = &ent.ShopProduct{ID: uuid.NewString(), GameID: id, GameName: game.Name, Version: 0, SourcingMode: "shared", State: "draft"}
			out.newProduct, out.copyPrivateDraft = true, true
			out.value.Title = group.mapping.Title + " · " + group.mapping.RegionLabel
			out.value.Description = automationDescription(group.mapping)
			out.value.AssetAlt = group.mapping.Title + " for Mobile Legends: Bang Bang"
		} else {
			if e = s.automationPublished(ctx, tx, group, &out); e != nil {
				return e
			}
		}
		out.prepared, out.priceVersions, e = automationPrepareLinks(ctx, tx, rule, group, out)
		if e != nil {
			return e
		}
		out.allowed, e = s.routingPermissions(ctx, tx, out.prepared.definition)
		if e != nil {
			return e
		}
		if !slices.Contains(out.allowed, true) {
			return suppliers.ErrNoEligibleOffer
		}
		out.unchanged = out.registry != nil && out.oldShared != nil && automationSameRouting(*out.oldShared, out.prepared.definition)
		return nil
	})
	return out, err
}

// Exact source ownership, rather than a similar display title, adopts a legacy
// listing. Conflicting prior listings remain exceptions rather than merged data.
func automationExisting(ctx context.Context, tx *ent.Tx, group automationGroup) (*ent.ShopProduct, *ent.ShopAutomationProduct, error) {
	registry, err := tx.ShopAutomationProduct.Get(ctx, group.digest)
	if err != nil && !ent.IsNotFound(err) {
		return nil, nil, err
	}
	owners := map[string]bool{}
	if registry != nil {
		if registry.GameID != group.mapping.Identity.GameID || registry.RuleID != registry.GameID {
			return nil, nil, ErrConflict
		}
		owners[registry.ShopProductID] = true
	}
	for _, source := range group.sources {
		conn := source.connection
		link, e := tx.SupplierOfferLink.Query().Where(supplierofferlink.ConnectionIDEQ(conn.ID), supplierofferlink.MerchantIDEQ(conn.MerchantID), supplierofferlink.ProductIDEQ(source.item.ProductID), supplierofferlink.OfferIDEQ(source.offerID)).Only(ctx)
		if e != nil && !ent.IsNotFound(e) {
			return nil, nil, e
		}
		if link != nil {
			owners[link.ShopProductID] = true
		}
		price, e := tx.SupplierPrice.Query().Where(supplierprice.ConnectionIDEQ(conn.ID), supplierprice.ProductIDEQ(source.item.ProductID), supplierprice.OfferIDEQ(source.offerID)).Only(ctx)
		if e != nil && !ent.IsNotFound(e) {
			return nil, nil, e
		}
		if price != nil && price.ShopProductID != nil {
			owners[*price.ShopProductID] = true
		}
	}
	if len(owners) > 1 {
		return nil, nil, ErrInvalid
	}
	for id := range owners {
		row, e := tx.ShopProduct.Get(ctx, id)
		return row, registry, e
	}
	return nil, registry, nil
}

func (s *Store) automationPublished(ctx context.Context, tx *ent.Tx, group automationGroup, out *automationRead) error {
	row := out.row
	if row.GameID != group.mapping.Identity.GameID || row.State != "published" || row.CurrentRelease == "" {
		return errSkipped // Staff pauses, archives and private drafts win.
	}
	if err := s.automationQuoteFence(ctx, tx, row); err != nil {
		return err
	}
	release, err := tx.ShopProductRelease.Get(ctx, row.CurrentRelease)
	if err != nil {
		return err
	}
	out.value, err = definition(release.Data)
	if err != nil || release.ProductID != row.ID || out.value.Supplier == nil {
		return ErrConflict
	}
	legacy, err := tx.SupplierBinding.Get(ctx, release.ID)
	if err != nil && !ent.IsNotFound(err) {
		return err
	}
	shared, err := tx.SupplierRoutingBinding.Get(ctx, release.ID)
	if err != nil && !ent.IsNotFound(err) {
		return err
	}
	if _, err = sourceForRelease(row, release, out.value, legacy, shared); err != nil {
		return err
	}
	var digest string
	if shared != nil {
		digest, err = suppliers.IdentityDigest(shared.Data.Identity)
		out.oldShared = shared.Data
	} else {
		mapping, e := suppliers.AutomaticMLBBMapping(legacy.Data.Connection, row.GameID, legacy.Data.Product, legacy.Data.OfferID)
		if e != nil {
			return e
		}
		digest, err = suppliers.IdentityDigest(mapping.Identity)
	}
	if err != nil || digest != group.digest {
		return ErrInvalid // A changed benefit/condition cannot silently adopt a SKU.
	}
	out.copyPrivateDraft, err = automationCleanPrivateDraft(ctx, tx, row, release, legacy, shared)
	return err
}

// Source configuration is a separate private draft from customer copy. Matching
// wording alone must never overwrite an unpublished staff price/source change.
func automationCleanPrivateDraft(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct, release *ent.ShopProductRelease, legacy *ent.SupplierBinding, shared *ent.SupplierRoutingBinding) (bool, error) {
	if !sameDocument(row.Draft, release.Data) {
		return false, nil
	}
	private, err := tx.SupplierRoutingBinding.Get(ctx, row.ID)
	if err != nil && !ent.IsNotFound(err) {
		return false, err
	}
	if shared != nil {
		return row.SourcingMode == "shared" && private != nil && private.ReleaseID == nil && private.ShopProductID == row.ID && private.Data != nil && automationSameRouting(*private.Data, *shared.Data), nil
	}
	if private != nil || row.SourcingMode == "shared" || legacy == nil {
		return false, nil
	}
	old, err := tx.SupplierBinding.Get(ctx, row.ID)
	if ent.IsNotFound(err) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return old.ReleaseID == nil && old.ShopProductID == row.ID && old.Data != nil && sameDocument(old.Data, legacy.Data), nil
}

func (s *Store) automationQuoteFence(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct) error {
	if err := s.routingPriceQuoteFence(ctx, tx, row.ID, row.CurrentRelease); err != nil {
		return err
	}
	exists, err := tx.SupplierQuote.Query().Where(supplierquote.ShopProductIDEQ(row.ID), supplierquote.ReleaseIDEQ(row.CurrentRelease), supplierquote.OrderIDIsNil(), supplierquote.ExpiresAtGT(s.now())).Exist(ctx)
	if err != nil {
		return err
	}
	if exists {
		return errSkipped
	}
	return nil
}

func automationPrepareLinks(ctx context.Context, tx *ent.Tx, rule *ent.ShopAutomationRule, group automationGroup, seen automationRead) (preparedRouting, map[string]int, error) {
	out := preparedRouting{definition: suppliers.RoutingDefinition{Identity: group.mapping.Identity, Fields: group.mapping.Fields, MarkupBPS: rule.MarkupBps, Candidates: []suppliers.RoutingCandidate{}}}
	prices := map[string]int{}
	if seen.oldShared != nil {
		out.definition.OverrideMinor = seen.oldShared.OverrideMinor
	} else if !seen.newProduct {
		binding, e := tx.SupplierBinding.Get(ctx, seen.row.CurrentRelease)
		if e != nil {
			return out, prices, e
		}
		out.definition.OverrideMinor = binding.Data.OverrideMinor
	}
	for _, source := range group.sources {
		price, e := tx.SupplierPrice.Query().Where(supplierprice.ConnectionIDEQ(source.connection.ID), supplierprice.ProductIDEQ(source.item.ProductID), supplierprice.OfferIDEQ(source.offerID)).Only(ctx)
		if e != nil && !ent.IsNotFound(e) {
			return out, prices, e
		}
		if price == nil {
			continue
		}
		prices[price.ID] = price.Version
		if seen.newProduct && price.OverrideMinor != "" {
			if out.definition.OverrideMinor != "" && out.definition.OverrideMinor != price.OverrideMinor {
				return out, prices, ErrInvalid
			}
			out.definition.OverrideMinor = price.OverrideMinor
		}
	}
	for _, source := range group.sources {
		conn := source.connection
		link, e := tx.SupplierOfferLink.Query().Where(supplierofferlink.ConnectionIDEQ(conn.ID), supplierofferlink.MerchantIDEQ(conn.MerchantID), supplierofferlink.ProductIDEQ(source.item.ProductID), supplierofferlink.OfferIDEQ(source.offerID)).Only(ctx)
		if e != nil && !ent.IsNotFound(e) {
			return out, prices, e
		}
		if link != nil && (link.ShopProductID != seen.row.ID || !validVersion(link.Version)) {
			return out, prices, ErrConflict
		}
		if link != nil && !link.Enabled {
			continue // A deliberate source pause never gets re-enabled by discovery.
		}
		mapping := suppliers.OfferMapping{Identity: group.mapping.Identity, Binding: suppliers.ListingBinding{Connection: suppliers.Connection(conn.ID), MerchantID: conn.MerchantID, ImportID: conn.CurrentImport, Product: source.mapping.Product, OfferID: source.offerID, MarkupBPS: rule.MarkupBps, OverrideMinor: out.definition.OverrideMinor}, Inputs: source.mapping.Inputs}
		id, revision := uuid.NewString(), 1
		if link != nil {
			id, revision = link.ID, link.Version+1
		}
		candidate := suppliers.RoutingCandidate{LinkID: id, Revision: revision, Mapping: mapping}
		if seen.oldShared != nil {
			for _, prior := range seen.oldShared.Candidates {
				if prior.LinkID == id {
					candidate.Preference = prior.Preference
				}
			}
		}
		out.links = append(out.links, preparedRoutingLink{row: link, candidate: candidate, revisionID: uuid.NewString()})
		out.definition.Candidates = append(out.definition.Candidates, candidate)
	}
	if suppliers.ValidateRoutingDefinition(out.definition) != nil {
		return out, prices, ErrInvalid
	}
	return out, prices, nil
}
