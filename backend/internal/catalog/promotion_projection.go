package catalog

import (
	"context"
	"math"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlistingrelease"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/coupon"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/couponclaim"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
)

// Promotions resolves only the current published game and reviewed targets.
// Quotes are anonymous, indicative and bounded; they never reserve inventory.
func promotionViews(ctx context.Context, client *ent.Client, release Release, now time.Time) ([]PromotionView, error) {
	result := []PromotionView{}
	if release.Paused || release.Configuration.Discovery == nil {
		return result, nil
	}
	set, err := discounts.Load(ctx, client, now)
	if err != nil {
		return result, err
	}
	for _, definition := range release.Configuration.Discovery.Promotions {
		if !definition.Enabled || now.Before(definition.StartsAt) || definition.expired(now) {
			continue
		}
		view, ok, readErr := promotionTarget(ctx, client, release, definition)
		if readErr != nil {
			return result, readErr
		}
		if !ok {
			continue
		}
		if definition.CountLimit != nil {
			counted, countErr := featuredPurchases(ctx, client, release, definition)
			if countErr != nil {
				return result, countErr
			}
			// Shop stock is in units; one purchase takes at least the minimum quantity.
			inventory := purchasesFromStock(view.Target, view.Remaining, view.Quantity)
			remaining, basis, visible := featuredRemaining(definition.CountLimit, counted, inventory)
			if !visible {
				continue
			}
			view.Remaining, view.RemainingBasis = remaining, basis
		} else if view.Remaining != nil {
			view.RemainingBasis = RemainingInventory
		}
		sale, readErr := promotionSale(ctx, client, set, release, definition, view)
		if readErr != nil {
			return result, readErr
		}
		if definition.CouponCode != "" {
			ok, readErr = promotionDiscount(ctx, client, release, definition, &view, now)
			if readErr != nil {
				return result, readErr
			}
			// A coupon offer stays listed while the automatic discount beats it;
			// the better price is shown and the code hint is dropped.
			if !ok && sale == nil {
				continue
			}
		}
		if sale != nil && sale.Discount != nil && (view.OriginalMinor == "" || sale.AmountMinor == view.AmountMinor || lowerMinor(sale.AmountMinor, view.AmountMinor)) {
			view.OriginalMinor, view.AmountMinor, view.Discount = sale.OriginalMinor, sale.AmountMinor, sale.Discount
			view.CouponCode, view.CouponVersion = "", 0
			if sale.Discount.EndsAt != nil && !view.EndsAt.IsZero() && sale.Discount.EndsAt.Before(view.EndsAt) {
				view.EndsAt = *sale.Discount.EndsAt
			}
		}
		result = append(result, view)
	}
	slices.SortStableFunc(result, func(a, b PromotionView) int { return b.Priority - a.Priority })
	return result, nil
}

func promotionTarget(ctx context.Context, client *ent.Client, release Release, p Promotion) (PromotionView, bool, error) {
	view := PromotionView{Key: p.Key, Title: p.Title, Description: p.Description,
		Target: p.Target, ReleaseID: release.ID, StartsAt: p.StartsAt, EndsAt: p.EndsAt,
		Priority: p.Priority, Indicative: true}
	switch p.Target {
	case "package":
		if !Available(release.Configuration, release.Paused, "boost") {
			return view, false, nil
		}
		for _, pack := range release.Configuration.Packages {
			if pack.Key != p.Package {
				continue
			}
			for _, variant := range pack.Variants {
				if variant.Key != p.Variant {
					continue
				}
				view.Service, view.Package, view.Variant = "boost", pack.Key, variant.Key
				if i := slices.IndexFunc(release.Configuration.Services, func(s ServiceDefinition) bool { return s.Key == pack.Service }); i >= 0 && variant.PresetAnswers != nil {
					view.RankRoute = PresetRankRoute(release.Configuration, release.Configuration.Services[i], *variant.PresetAnswers)
				}
				view.Currency, view.AmountMinor = variant.Currency, variant.AmountMinor
				if variant.Capacity != nil {
					count, err := client.OrderContract.Query().Where(ordercontract.GameIDEQ(release.GameID), ordercontract.PackageKeyEQ(pack.Key), ordercontract.VariantKeyEQ(variant.Key), ordercontract.CapacityHeldEQ(true)).Count(ctx)
					if err != nil {
						return view, false, err
					}
					remaining := *variant.Capacity - count
					if remaining <= 0 {
						return view, false, nil
					}
					if p.ShowQuantity {
						view.Remaining = &remaining
					}
				}
				return view, true, nil
			}
		}
	case "news":
		return articlePromotionTarget(ctx, client, release, p, view)
	case "shop":
		return shopPromotionTarget(ctx, client, release, p, view)
	case "account":
		if p.CouponCode != "" {
			return view, false, nil
		}
		if !Available(release.Configuration, release.Paused, "accounts") {
			return view, false, nil
		}
		row, err := client.AccountListing.Query().Where(accountlisting.IDEQ(p.ListingID), accountlisting.GameIDEQ(release.GameID), accountlisting.CurrentReleaseEQ(p.ReleaseID), accountlisting.StateEQ("published")).Select(accountlisting.FieldID, accountlisting.FieldCurrentRelease, accountlisting.FieldPublicCurrency, accountlisting.FieldPublicAmountMinor).Only(ctx)
		if ent.IsNotFound(err) {
			return view, false, nil
		}
		if err != nil {
			return view, false, err
		}
		view.Service, view.ListingID, view.ReleaseID = "accounts", row.ID, row.CurrentRelease
		view.Currency, view.AmountMinor = row.PublicCurrency, strconv.FormatInt(row.PublicAmountMinor, 10)
		facts, err := client.AccountListingRelease.Query().Where(accountlistingrelease.IDEQ(row.CurrentRelease), accountlistingrelease.ListingIDEQ(row.ID)).Select(accountlistingrelease.FieldData).Only(ctx)
		if err != nil {
			return view, false, err
		}
		view.AccountRank, view.SkinCount = accountPlate(facts.Data)
		if p.ShowQuantity {
			remaining := 1
			view.Remaining = &remaining
		}
		return view, true, nil
	}
	return view, false, nil
}

// accountPlate reads only the published rank label and the explicit public
// skin total from a listing release; a missing or malformed value is left out.
func accountPlate(data map[string]any) (string, *int) {
	rank := ""
	if text, ok := data["rank"].(string); ok {
		rank = strings.Join(strings.Fields(text), " ")
	}
	if len([]rune(rank)) > 80 {
		rank = ""
	}
	count, ok := data["skin_count"].(float64)
	if !ok || count < 0 || count > 10000 || count != math.Trunc(count) {
		return rank, nil
	}
	skins := int(count)
	return rank, &skins
}

func promotionDiscount(ctx context.Context, client *ent.Client, release Release, p Promotion, view *PromotionView, now time.Time) (bool, error) {
	row, err := client.Coupon.Query().Where(coupon.CodeEQ(p.CouponCode), coupon.VersionEQ(p.CouponVersion)).Only(ctx)
	if ent.IsNotFound(err) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	policy, err := couponDefinition(row.Definition)
	if err != nil {
		return false, err
	}
	category, service := "account_resale", ""
	if p.Target == "package" {
		category = "boosting"
		for _, pack := range release.Configuration.Packages {
			if pack.Key == p.Package {
				service = pack.Service
				break
			}
		}
	}
	subtotal, ok := decimal(view.AmountMinor)
	if !ok {
		return false, nil
	}
	total, ok := couponAmount(policy, subtotal, view.Currency, release.Slug, service, p.Package, category, now)
	if !ok {
		return false, nil
	}
	if policy.GlobalLimit > 0 {
		count, countErr := client.CouponClaim.Query().Where(couponclaim.CouponIDEQ(row.ID), couponclaim.StateIn(couponclaim.StateHeld, couponclaim.StateRedeemed)).Count(ctx)
		if countErr != nil {
			return false, countErr
		}
		if count >= policy.GlobalLimit {
			return false, nil
		}
	}
	view.OriginalMinor = view.AmountMinor
	view.AmountMinor = rounded(total).String()
	view.CouponCode, view.CouponVersion = p.CouponCode, p.CouponVersion
	if policy.EndsAt.Before(view.EndsAt) {
		view.EndsAt = policy.EndsAt
	}
	return true, nil
}

// promotionSale prices a featured target with its best automatic discount.
func promotionSale(ctx context.Context, client *ent.Client, set *discounts.Set, release Release, p Promotion, view PromotionView) (*discounts.PriceView, error) {
	amount, ok := discounts.ParseMinor(view.AmountMinor)
	if !ok {
		return nil, nil
	}
	var price discounts.PriceView
	switch p.Target {
	case "package":
		price = discounts.View(view.Currency, amount, set.Best(discounts.Line{Target: PackageTarget(release.GameID, view.Package), Original: amount}, ""))
	case "shop":
		if !set.Reaches(discounts.CategoryShop) {
			return nil, nil
		}
		floor, err := discounts.SupplierFloor(ctx, client, view.ReleaseID)
		if err != nil {
			return nil, err
		}
		// Both the featured price and supplier floor use the published minimum
		// quantity, including suppliers whose minimum is greater than one.
		line, bounded := floor.Bound(discounts.Line{Target: discounts.ShopTarget(view.ProductID), GameID: release.GameID, Original: amount})
		if !bounded {
			// An unreadable supplier cost never discounts below a guess.
			return nil, nil
		}
		price = discounts.View(view.Currency, amount, set.Best(line, ""))
	case "account":
		row, readErr := client.AccountListing.Get(ctx, view.ListingID)
		if readErr != nil {
			return nil, readErr
		}
		account, readErr := accountPromotionPrice(ctx, client, set, row)
		if readErr != nil {
			return nil, readErr
		}
		price = account.View
	default:
		return nil, nil
	}
	if price.Discount == nil {
		return nil, nil
	}
	return &price, nil
}

func lowerMinor(a, b string) bool {
	x, e1 := strconv.ParseInt(a, 10, 64)
	y, e2 := strconv.ParseInt(b, 10, 64)
	return e1 == nil && e2 == nil && x < y
}
