package shop

import (
	"context"
	"slices"
	"strings"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproductalias"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierofferlink"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierprice"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierquote"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

type automationRead struct {
	row              *ent.ShopProduct
	retired          []*ent.ShopProduct
	registry         *ent.ShopPublicIdentity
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
		out.row, out.retired, out.registry, e = automationExisting(ctx, tx, rule, group)
		if e != nil {
			return e
		}
		if e = s.automationMergeReady(ctx, tx, group, out.row, out.retired); e != nil {
			return e
		}
		if group.managed && len(out.retired) > 0 {
			return ErrInvalid // The Nexus job never merges listings; staff decide.
		}
		if group.managed && out.row == nil {
			return ErrInvalid // Nexus products are never created automatically.
		}
		if !group.managed && automationTemplateFamily(group.mapping.Family) == "" && len(out.retired) == 0 {
			// Families without an approved template (for example elite packs)
			// are never created or updated automatically; existing duplicate
			// listings of them are still merged into one.
			return ErrInvalid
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
		out.unchanged = len(out.retired) == 0 && out.oldShared != nil && automationSameRouting(*out.oldShared, out.prepared.definition)
		return nil
	})
	return out, err
}

// Exact source ownership, rather than a similar display title, adopts a legacy
// listing. Several listings owning sources of one public identity are
// duplicates: the deterministic survivor keeps the product and the others are
// retired into it (see automationMergeReady and retireDuplicates).
func automationExisting(ctx context.Context, tx *ent.Tx, rule *ent.ShopAutomationRule, group automationGroup) (*ent.ShopProduct, []*ent.ShopProduct, *ent.ShopPublicIdentity, error) {
	claim, err := tx.ShopPublicIdentity.Get(ctx, group.digest)
	if err != nil && !ent.IsNotFound(err) {
		return nil, nil, nil, err
	}
	owners := map[string]bool{}
	if claim != nil {
		if claim.GameID != group.mapping.Identity.GameID {
			return nil, nil, nil, ErrConflict
		}
		owners[claim.ShopProductID] = true
	}
	for _, source := range group.sources {
		conn := source.connection
		link, e := tx.SupplierOfferLink.Query().Where(supplierofferlink.ConnectionIDEQ(conn.ID), supplierofferlink.MerchantIDEQ(conn.MerchantID), supplierofferlink.ProductIDEQ(source.item.ProductID), supplierofferlink.OfferIDEQ(source.offerID)).Only(ctx)
		if e != nil && !ent.IsNotFound(e) {
			return nil, nil, nil, e
		}
		if link != nil {
			owners[link.ShopProductID] = true
		}
		price, e := tx.SupplierPrice.Query().Where(supplierprice.ConnectionIDEQ(conn.ID), supplierprice.ProductIDEQ(source.item.ProductID), supplierprice.OfferIDEQ(source.offerID)).Only(ctx)
		if e != nil && !ent.IsNotFound(e) {
			return nil, nil, nil, e
		}
		if price != nil && price.ShopProductID != nil {
			owners[*price.ShopProductID] = true
		}
	}
	// Active listings whose current release already sells this identity are
	// owners even when their own source is missing from the current import.
	listed, err := identityOwners(ctx, tx, group.mapping.Identity.GameID)
	if err != nil {
		return nil, nil, nil, err
	}
	// A supplier never sells one product twice: a listing selling a different
	// offer of a supplier in this group, or two listings selling different
	// offers of one supplier, make the equivalence ambiguous. Nothing is
	// merged, created or updated; staff review the exception.
	groupSources := automationSourceRefs(group)
	for i, owner := range listed[group.digest] {
		// One product has one provider: an active listing that does not sell
		// this exact offer (another provider's, or a different product of the
		// same provider) is never merged or replaced; staff review it.
		if !sharesOffer(groupSources, owner.Sources) {
			return nil, nil, nil, ErrInvalid
		}
		for _, other := range listed[group.digest][i+1:] {
			if suppliers.DistinctSupplierProducts(owner.Sources, other.Sources) {
				return nil, nil, nil, ErrInvalid
			}
		}
		owners[owner.ID] = true
	}
	if len(owners) > 16 {
		return nil, nil, nil, ErrInvalid
	}
	rows := make([]*ent.ShopProduct, 0, len(owners))
	for id := range owners {
		row, e := tx.ShopProduct.Get(ctx, id)
		if e != nil {
			return nil, nil, nil, e
		}
		// A claim, link or price can outlive a listing's provider (for
		// example a Nexus link left on a listing converted to FazerCards).
		// Only a listing whose current release sells this exact offer owns
		// it, so two providers' listings are never merged.
		if row.CurrentRelease != "" {
			sources, srcErr := releaseSources(ctx, tx, row)
			if srcErr != nil {
				return nil, nil, nil, srcErr
			}
			if !sharesOffer(groupSources, sources) {
				continue
			}
		}
		rows = append(rows, row)
	}
	if len(rows) == 0 {
		return nil, nil, claim, nil
	}
	survivor := automationSurvivor(rule, claim, rows)
	retired := make([]*ent.ShopProduct, 0, len(rows)-1)
	for _, row := range rows {
		if row.ID != survivor.ID {
			retired = append(retired, row)
		}
	}
	slices.SortFunc(retired, func(a, b *ent.ShopProduct) int { return strings.Compare(a.ID, b.ID) })
	return survivor, retired, claim, nil
}

// automationMergeReady only merges published duplicates with compatible
// pricing. Staff pauses, archives, drafts, conflicting fixed prices and item
// discount or featured-offer references stay review exceptions; open quotes
// defer the merge so no customer checkout is interrupted.
func (s *Store) automationMergeReady(ctx context.Context, tx *ent.Tx, group automationGroup, survivor *ent.ShopProduct, retired []*ent.ShopProduct) error {
	if len(retired) == 0 {
		return nil
	}
	overrides := map[string]bool{}
	for _, row := range append([]*ent.ShopProduct{survivor}, retired...) {
		if row.GameID != group.mapping.Identity.GameID || row.State != "published" || row.CurrentRelease == "" {
			return ErrInvalid
		}
		if merged, e := tx.ShopProductAlias.Query().Where(shopproductalias.IDEQ(row.ID)).Exist(ctx); e != nil || merged {
			if e != nil {
				return e
			}
			return ErrConflict
		}
		if e := s.automationQuoteFence(ctx, tx, row); e != nil {
			return e
		}
		override, e := automationReleaseOverride(ctx, tx, row)
		if e != nil {
			return e
		}
		overrides[override] = true
	}
	if len(overrides) != 1 {
		return ErrInvalid // Explicit fixed prices disagree: staff choose one first.
	}
	blocked, err := mergeBlocked(ctx, tx, survivor.GameID, retired)
	if err != nil {
		return err
	}
	if blocked {
		return ErrInvalid
	}
	return nil
}

func automationReleaseOverride(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct) (string, error) {
	shared, err := tx.SupplierRoutingBinding.Get(ctx, row.CurrentRelease)
	if err != nil && !ent.IsNotFound(err) {
		return "", err
	}
	if shared != nil && shared.Data != nil {
		return shared.Data.OverrideMinor, nil
	}
	legacy, err := tx.SupplierBinding.Get(ctx, row.CurrentRelease)
	if err != nil {
		return "", err
	}
	if legacy.Data == nil {
		return "", ErrConflict
	}
	return legacy.Data.OverrideMinor, nil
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
		digest, err = suppliers.PublicIdentityKey(shared.Data.Identity)
		out.oldShared = shared.Data
	} else {
		mapping, e := suppliers.AutomaticMLBBMapping(legacy.Data.Connection, row.GameID, legacy.Data.Product, legacy.Data.OfferID)
		if e != nil {
			return e
		}
		digest, err = suppliers.PublicIdentityKey(mapping.Identity)
	}
	// The listing keeps its product when it moves to this provider's offer
	// (a listing that linked several providers becomes single-provider).
	want, wantErr := suppliers.PublicIdentityKey(group.mapping.Identity)
	if err != nil || wantErr != nil || digest != want {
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
		// A listing that linked another provider becomes single-provider at
		// this provider's cost plus the default markup (owner, 30 October).
		if slices.ContainsFunc(seen.oldShared.Candidates, func(c suppliers.RoutingCandidate) bool {
			return string(c.Mapping.Binding.Connection) != group.sources[0].connection.ID
		}) {
			out.definition.OverrideMinor = ""
		}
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
		if link != nil && (link.ShopProductID != seen.row.ID && !automationRetiring(seen.retired, link.ShopProductID) || !validVersion(link.Version)) {
			return out, prices, ErrConflict
		}
		if link != nil && !link.Enabled {
			continue // A deliberate source pause never gets re-enabled by discovery.
		}
		// Each source keeps its own exact identity, including restrictions.
		mapping := suppliers.OfferMapping{Identity: source.mapping.Identity, Binding: suppliers.ListingBinding{Connection: suppliers.Connection(conn.ID), MerchantID: conn.MerchantID, ImportID: conn.CurrentImport, Product: source.mapping.Product, OfferID: source.offerID, MarkupBPS: rule.MarkupBps, OverrideMinor: out.definition.OverrideMinor}, Inputs: source.mapping.Inputs}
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
	if suppliers.ValidateRoutingDefinition(out.definition) != nil || suppliers.SingleSource(out.definition) != nil {
		return out, prices, ErrInvalid
	}
	return out, prices, nil
}

// releaseSources lists the exact offers a listing's current release sells.
func releaseSources(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct) ([]suppliers.SourceRef, error) {
	shared, err := tx.SupplierRoutingBinding.Get(ctx, row.CurrentRelease)
	if err != nil && !ent.IsNotFound(err) {
		return nil, err
	}
	if shared != nil && shared.Data != nil && shared.ShopProductID == row.ID {
		return suppliers.RoutingSources(*shared.Data), nil
	}
	legacy, err := tx.SupplierBinding.Get(ctx, row.CurrentRelease)
	if err != nil && !ent.IsNotFound(err) {
		return nil, err
	}
	if legacy != nil && legacy.Data != nil && legacy.ShopProductID == row.ID {
		return suppliers.ListingSources(*legacy.Data), nil
	}
	return nil, nil
}

func sharesOffer(a, b []suppliers.SourceRef) bool {
	return slices.ContainsFunc(a, func(x suppliers.SourceRef) bool { return slices.Contains(b, x) })
}

func automationSourceRefs(group automationGroup) []suppliers.SourceRef {
	out := make([]suppliers.SourceRef, 0, len(group.sources))
	for _, source := range group.sources {
		out = append(out, suppliers.SourceRef{Connection: suppliers.Connection(source.connection.ID), MerchantID: source.connection.MerchantID, ProductID: source.item.ProductID, OfferID: source.offerID})
	}
	return out
}

func automationRetiring(retired []*ent.ShopProduct, id string) bool {
	return slices.ContainsFunc(retired, func(row *ent.ShopProduct) bool { return row.ID == id })
}
