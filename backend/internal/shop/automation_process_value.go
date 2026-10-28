package shop

import (
	"context"
	"slices"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func automationPublicValue(base Definition, source suppliers.RoutingDefinition, amount, regionLabel string) (Definition, error) {
	public, err := RoutingPublic(source)
	if err != nil {
		return Definition{}, err
	}
	base.Supplier, base.Recipient = public, []RecipientField{}
	base.Variants = []Variant{{Key: "supplier", Label: base.Title, Region: regionLabel, Platform: "Mobile Legends: Bang Bang", Server: "See product requirements", Currency: "USD", UnitAmountMinor: amount, MinQuantity: 1, MaxQuantity: 1, Enabled: true}}
	base.Policy.DeliveryMinHours, base.Policy.DeliveryMaxHours = 0, 0
	// The versioned, enabled rule supplies prospective review authority only
	// for strict matching and its already published artwork/terms templates.
	base.Reviewed = true
	if issues := validateCurrentPublication(base); len(issues) != 0 {
		return Definition{}, &Invalid{issues}
	}
	return base, nil
}

func automationDescription(mapping suppliers.AutomaticMapping) string {
	value := mapping.Title + " for Mobile Legends: Bang Bang. Region: " + mapping.RegionLabel + ". "
	if mapping.Identity.Delivery == "code" {
		value += "Instant digital code after confirmed payment. Follow the redemption instructions in your order."
	} else {
		value += "Instant top-up after confirmed payment. Enter your Player ID and Server ID accurately."
	}
	for _, condition := range mapping.Identity.Conditions {
		switch {
		case strings.HasPrefix(condition, "excluded-countries:"):
			value += " Not available for accounts in " + strings.ReplaceAll(strings.TrimPrefix(condition, "excluded-countries:"), ",", ", ") + "."
		case strings.HasPrefix(condition, "allowed-countries:"):
			value += " Supported account countries: " + strings.ReplaceAll(strings.TrimPrefix(condition, "allowed-countries:"), ",", ", ") + "."
		case strings.HasPrefix(condition, "policy-countries:"):
			countries := strings.ReplaceAll(strings.TrimPrefix(condition, "policy-countries:"), ",", ", ")
			if slices.Contains(mapping.Identity.Conditions, "country-policy:allow") {
				value += " Supported account countries: " + countries + "."
			} else if slices.Contains(mapping.Identity.Conditions, "country-policy:deny") {
				value += " Not available for accounts in " + countries + "."
			}
		case condition == "redemption:mlbb-in-game-shop":
			value += " Redeem this code in the Mobile Legends in-game shop."
		}
	}
	return value
}

// Catalog re-imports and price/availability observations do not manufacture a
// fresh publication every fifteen minutes. The dedicated price worker refreshes
// those facts. Any actual recipient or condition change still requires a new
// deterministic mapping and immutable release.
func automationSameRouting(a, b suppliers.RoutingDefinition) bool {
	if a.MarkupBPS != b.MarkupBPS || a.OverrideMinor != b.OverrideMinor || !sameDocument(a.Identity, b.Identity) || !sameDocument(a.Fields, b.Fields) || len(a.Candidates) != len(b.Candidates) {
		return false
	}
	for _, left := range a.Candidates {
		i := slices.IndexFunc(b.Candidates, func(right suppliers.RoutingCandidate) bool {
			x, y := left.Mapping.Binding, right.Mapping.Binding
			return x.Connection == y.Connection && x.MerchantID == y.MerchantID && x.Product.ID == y.Product.ID && x.OfferID == y.OfferID
		})
		if i < 0 || left.Preference != b.Candidates[i].Preference || !sameDocument(automationStableMapping(left.Mapping), automationStableMapping(b.Candidates[i].Mapping)) {
			return false
		}
	}
	return true
}

func automationStableMapping(value suppliers.OfferMapping) suppliers.OfferMapping {
	value.Binding.ImportID = ""
	value.Binding.Product.IsReleased = nil
	value.Binding.Product.Offers = slices.Clone(value.Binding.Product.Offers)
	for i := range value.Binding.Product.Offers {
		// Decimal rejects an empty string during JSON comparison. Use a valid
		// neutral value only in this detached comparison, never as a quote.
		value.Binding.Product.Offers[i].Cost = "0"
		value.Binding.Product.Offers[i].Available = false
	}
	return value
}

func automationPrivateBinding(ctx context.Context, tx *ent.Tx, productID string, value suppliers.RoutingDefinition, now time.Time) error {
	previous, err := tx.SupplierRoutingBinding.Get(ctx, productID)
	if err != nil && !ent.IsNotFound(err) {
		return err
	}
	if previous == nil {
		_, err = tx.SupplierRoutingBinding.Create().SetID(productID).SetShopProductID(productID).SetData(&value).SetCreatedAt(now).Save(ctx)
		return err
	}
	if previous.ReleaseID != nil || previous.ShopProductID != productID {
		return ErrConflict
	}
	_, err = tx.SupplierRoutingBinding.UpdateOne(previous).SetData(&value).Save(ctx)
	return err
}
