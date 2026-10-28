package shop

import (
	"context"
	"encoding/json"
	"math/big"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierofferlink"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// RoutingSourceReview identifies an imported offer; it never accepts a supplied
// product body, merchant identity, cost or provider-native source identifiers.
type RoutingSourceReview struct {
	Connection        suppliers.Connection     `json:"connection"`
	ConnectionVersion int                      `json:"connection_version"`
	ImportID          string                   `json:"import_id"`
	ProductID         string                   `json:"product_id"`
	OfferID           string                   `json:"offer_id"`
	LinkID            string                   `json:"link_id"`
	LinkVersion       int                      `json:"link_version"`
	Preference        int                      `json:"preference"`
	ReviewedFields    []suppliers.Field        `json:"reviewed_fields"`
	Inputs            []suppliers.InputMapping `json:"inputs"`
}

// RoutingPricing changes only this product's future shared-source pricing.
// Nil Pricing preserves its saved setting or the first legacy binding's rule.
type RoutingPricing struct {
	MarkupBPS     int    `json:"markup_bps"`
	OverrideMinor string `json:"override_minor"`
}

// RoutingDraftInput is a complete reviewed candidate set. Omitted candidates
// leave this private draft; immutable publication/quote snapshots are untouched.
type RoutingDraftInput struct {
	Version  int                       `json:"version"`
	Identity suppliers.ProductIdentity `json:"identity"`
	Fields   []suppliers.Field         `json:"fields"`
	Sources  []RoutingSourceReview     `json:"sources"`
	Pricing  *RoutingPricing           `json:"pricing,omitempty"`
}

// RoutingDraftView is staff-only. Catalog pricing is a dated reference, never
// a fresh quote, a publication approval or permission to make a purchase.
type RoutingDraftView struct {
	ProductID          string                       `json:"product_id"`
	Version            int                          `json:"version"`
	Saved              bool                         `json:"saved"`
	Definition         *suppliers.RoutingDefinition `json:"definition"`
	CatalogAmountMinor string                       `json:"catalog_amount_minor"`
	CatalogHighestCost string                       `json:"catalog_highest_cost"`
	CatalogQuantity    string                       `json:"catalog_quantity"`
	Issues             []string                     `json:"issues"`
}

// RoutingDraft reads only private reviewed sourcing, using current staff access.
func (s *Store) RoutingDraft(ctx context.Context, p *identity.Principal, id string) (out RoutingDraftView, err error) {
	if !validID(id) {
		return out, ErrInvalid
	}
	err = s.auth.StaffTransaction(ctx, p, false, func(tx *ent.Tx, _ *identity.Principal) error {
		row, e := tx.ShopProduct.Get(ctx, id)
		if e != nil {
			return e
		}
		binding, e := tx.SupplierRoutingBinding.Get(ctx, id)
		if ent.IsNotFound(e) {
			out = RoutingDraftView{ProductID: id, Version: row.Version, Issues: []string{}}
			return nil
		}
		if e != nil {
			return e
		}
		if binding.ShopProductID != row.ID || binding.ReleaseID != nil || binding.Data == nil || suppliers.ValidateRoutingDefinition(*binding.Data) != nil {
			return ErrConflict
		}
		out = routingDraftView(row, *binding.Data)
		return nil
	})
	return out, err
}

// SaveRoutingDraft records reviewed mappings atomically without changing the
// public product, its source mode, authored draft, stock or any old binding.
// Publication/editor adoption is a separate operation: it must atomically copy
// this definition and canonical public fields after fresh supplier checks.
func (s *Store) SaveRoutingDraft(ctx context.Context, p *identity.Principal, id string, input RoutingDraftInput) (out RoutingDraftView, err error) {
	if !validID(id) || validateRoutingInput(input) != nil {
		return out, ErrInvalid
	}
	err = s.auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		row, e := tx.ShopProduct.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.Version != input.Version || row.State == "archived" || row.GameID != input.Identity.GameID {
			return ErrConflict
		}
		game, e := tx.Game.Get(ctx, row.GameID)
		if e != nil {
			return e
		}
		if game.Archived {
			return ErrConflict
		}
		previous, e := routingPrevious(ctx, tx, row)
		if e != nil {
			return e
		}
		prepared, e := prepareRoutingLinks(ctx, tx, row, previous, input)
		if e != nil {
			return e
		}
		value := prepared.definition
		// The identity is locked once explicitly reviewed. Changing the actual
		// product benefit/conditions needs a separate product, not silent merging.
		if previous != nil {
			a, oldErr := suppliers.IdentityDigest(previous.Data.Identity)
			b, newErr := suppliers.IdentityDigest(value.Identity)
			if oldErr != nil || newErr != nil {
				return ErrConflict
			}
			if a != b {
				return &Invalid{[]Issue{{"routing.identity", "These offers must match the product's reviewed identity and purchase conditions."}}}
			}
		}
		if e = persistRoutingLinks(ctx, tx, row, current, prepared, s.now()); e != nil {
			return e
		}
		if previous == nil {
			_, e = tx.SupplierRoutingBinding.Create().SetID(row.ID).SetShopProductID(row.ID).SetData(&value).SetCreatedAt(s.now()).Save(ctx)
		} else {
			_, e = tx.SupplierRoutingBinding.UpdateOne(previous).SetData(&value).Save(ctx)
		}
		if e != nil {
			return e
		}
		row, e = tx.ShopProduct.UpdateOne(row).AddVersion(1).SetUpdatedAt(s.now()).Save(ctx)
		if e != nil {
			return e
		}
		if e = event(ctx, tx, current, row, "routing_prepared", "", s.now()); e != nil {
			return e
		}
		out = routingDraftView(row, value)
		return nil
	})
	if ent.IsConstraintError(err) {
		return RoutingDraftView{}, ErrConflict
	}
	return out, err
}

func validateRoutingInput(input RoutingDraftInput) error {
	if !validVersion(input.Version) || len(input.Sources) < 1 || len(input.Sources) > 16 || len(input.Fields) > 64 {
		return ErrInvalid
	}
	if _, e := suppliers.IdentityDigest(input.Identity); e != nil {
		return ErrInvalid
	}
	if input.Pricing != nil && (input.Pricing.MarkupBPS < 0 || input.Pricing.MarkupBPS > 100000 || input.Pricing.OverrideMinor != "" && !amountPattern.MatchString(input.Pricing.OverrideMinor)) {
		return ErrInvalid
	}
	if input.Pricing != nil && input.Pricing.OverrideMinor != "" {
		amount, ok := new(big.Int).SetString(input.Pricing.OverrideMinor, 10)
		if !ok || amount.Sign() <= 0 {
			return ErrInvalid
		}
	}
	for _, source := range input.Sources {
		if !validID(source.ImportID) || !validVersion(source.ConnectionVersion) || !text(source.ProductID, 1, 240) || !text(source.OfferID, 1, 240) || source.LinkID != "" && !validID(source.LinkID) || source.LinkVersion < 0 || source.LinkVersion >= 2147483645 || source.Preference < 0 || source.Preference > 1000 || len(source.Inputs) > 64 || len(source.ReviewedFields) > 64 {
			return ErrInvalid
		}
		if source.Connection != suppliers.NexusProduction && source.Connection != suppliers.NexusSandbox && source.Connection != suppliers.FazerProduction {
			return ErrInvalid
		}
	}
	// Body limits are enforced here too for non-HTTP callers; fields/conditions
	// can otherwise multiply into a large duplicated immutable definition.
	raw, e := json.Marshal(input)
	if e != nil || len(raw) > 128<<10 {
		return ErrInvalid
	}
	return nil
}

func routingPrevious(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct) (*ent.SupplierRoutingBinding, error) {
	previous, e := tx.SupplierRoutingBinding.Get(ctx, row.ID)
	if ent.IsNotFound(e) {
		return nil, nil
	}
	if e != nil {
		return nil, e
	}
	if previous.ShopProductID != row.ID || previous.ReleaseID != nil || previous.Data == nil || suppliers.ValidateRoutingDefinition(*previous.Data) != nil {
		return nil, ErrConflict
	}
	return previous, nil
}

func routingDraftView(row *ent.ShopProduct, value suppliers.RoutingDefinition) RoutingDraftView {
	out := RoutingDraftView{ProductID: row.ID, Version: row.Version, Saved: true, Definition: &value, Issues: []string{"fresh_supplier_checks_required"}}
	amount, cost, e := catalogRoutingPrice(value)
	if e != nil {
		out.Issues = append(out.Issues, "catalog_price_unavailable")
		return out
	}
	rules, e := RoutingQuantity(value)
	if e != nil {
		out.Issues = append(out.Issues, "catalog_price_unavailable")
		return out
	}
	out.CatalogAmountMinor, out.CatalogHighestCost, out.CatalogQuantity = amount, string(cost), string(rules.Min)
	return out
}

// catalogRoutingPrice is deliberately not Observation evidence: imported prices
// may be stale and must never be stamped with the current time as fresh quotes.
func catalogRoutingPrice(value suppliers.RoutingDefinition) (string, suppliers.Decimal, error) {
	rules, err := RoutingQuantity(value)
	if err != nil {
		return "", "", err
	}
	units, err := rules.Min.Rational()
	if err != nil || suppliers.ValidateQuantity(rules, rules.Min) != nil {
		return "", "", ErrInvalid
	}
	var highest suppliers.Decimal
	var maximum *big.Rat
	for _, candidate := range value.Candidates {
		for _, offer := range candidate.Mapping.Binding.Product.Offers {
			if offer.ID != candidate.Mapping.Binding.OfferID || !offer.Available {
				continue
			}
			cost, e := offer.Cost.Rational()
			if e != nil || cost.Sign() <= 0 {
				return "", "", ErrInvalid
			}
			if maximum == nil || cost.Cmp(maximum) > 0 {
				maximum = cost
				highest = offer.Cost
			}
		}
	}
	if maximum == nil {
		return "", "", suppliers.ErrNoEligibleOffer
	}
	amount, e := suppliers.Price(highest, rules.Min, value.MarkupBPS, value.OverrideMinor)
	if e != nil {
		return "", "", e
	}
	cents, ok := new(big.Int).SetString(amount, 10)
	if !ok || new(big.Rat).SetFrac(cents, big.NewInt(100)).Cmp(new(big.Rat).Mul(maximum, units)) < 0 {
		return "", "", ErrInvalid
	}
	if cents.Cmp(big.NewInt(100)) < 0 {
		return "", "", ErrInvalid
	}
	return amount, highest, nil
}

type preparedRoutingLink struct {
	row        *ent.SupplierOfferLink
	candidate  suppliers.RoutingCandidate
	revisionID string
}
type preparedRouting struct {
	definition suppliers.RoutingDefinition
	links      []preparedRoutingLink
}

func persistRoutingLinks(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct, current *identity.Principal, prepared preparedRouting, now time.Time) error {
	digest, e := suppliers.IdentityDigest(prepared.definition.Identity)
	if e != nil {
		return e
	}
	all, e := tx.SupplierOfferLink.Query().Where(supplierofferlink.ShopProductIDEQ(row.ID)).Limit(257).All(ctx)
	if e != nil {
		return e
	}
	if len(all) > 256 {
		return ErrConflict
	}
	count := len(all)
	for _, link := range prepared.links {
		if link.row == nil {
			count++
		}
	}
	if count > 256 {
		return ErrConflict
	}
	kept := map[string]bool{}
	for _, link := range prepared.links {
		candidate, mapping := link.candidate, link.candidate.Mapping
		kept[candidate.LinkID] = true
		if link.row == nil {
			_, e = tx.SupplierOfferLink.Create().SetID(candidate.LinkID).SetShopProductID(row.ID).SetConnectionID(string(mapping.Binding.Connection)).SetMerchantID(mapping.Binding.MerchantID).SetProductID(mapping.Binding.Product.ID).SetOfferID(mapping.Binding.OfferID).SetVersion(candidate.Revision).SetCurrentRevision(link.revisionID).SetEnabled(true).SetCreatedBy(current.User.ID).SetUpdatedBy(current.User.ID).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
		} else {
			_, e = tx.SupplierOfferLink.UpdateOne(link.row).SetVersion(candidate.Revision).SetCurrentRevision(link.revisionID).SetEnabled(true).SetUpdatedBy(current.User.ID).SetUpdatedAt(now).Save(ctx)
		}
		if e != nil {
			return e
		}
		_, e = tx.SupplierOfferRevision.Create().SetID(link.revisionID).SetLinkID(candidate.LinkID).SetVersion(candidate.Revision).SetIdentityDigest(digest).SetData(&mapping).SetCreatedBy(current.User.ID).SetCreatedAt(now).Save(ctx)
		if e != nil {
			return e
		}
	}
	for _, link := range all {
		if kept[link.ID] || !link.Enabled {
			continue
		}
		if !validVersion(link.Version) {
			return ErrConflict
		}
		if _, e = tx.SupplierOfferLink.UpdateOne(link).SetEnabled(false).AddVersion(1).SetUpdatedBy(current.User.ID).SetUpdatedAt(now).Save(ctx); e != nil {
			return e
		}
	}
	return nil
}
