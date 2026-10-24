package catalog

import (
	"context"
	"strconv"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
)

// DiscountLockDays is how long a discount recorded with a custom request is
// honoured on staff quotes.
const DiscountLockDays = 30

// DiscountLock records the discount live when a custom request was submitted.
type DiscountLock struct {
	DiscountID string    `json:"discount_id"`
	Version    int       `json:"version"`
	Percent    int       `json:"percent"`
	RecordedAt time.Time `json:"recorded_at"`
	Until      time.Time `json:"until"`
}

// Valid reports whether the lock may still be honoured at now.
func (l *DiscountLock) Valid(now time.Time) bool { return l != nil && now.Before(l.Until) }

// ServiceSale is the public "N% off estimates" fact of one custom service.
type ServiceSale struct {
	PercentOff int        `json:"percent_off"`
	EndsAt     *time.Time `json:"ends_at,omitempty"`
}

// PublicGame adds server-computed discount prices to the published release.
// The release itself is immutable and never altered by a discount.
type PublicGame struct {
	Release
	Prices       map[string]discounts.PriceView `json:"prices"`
	ServiceSales map[string]ServiceSale         `json:"service_sales"`
}

// PackageTarget names a fixed package for discount rules.
func PackageTarget(gameID, pack string) discounts.Target {
	return discounts.Target{Kind: discounts.KindPackage, GameID: gameID, Key: pack}
}

// ServiceTarget names a custom-boost service for discount rules.
func ServiceTarget(gameID, service string) discounts.Target {
	return discounts.Target{Kind: discounts.KindBoostService, GameID: gameID, Key: service}
}

// VariantSale is the best discount for one published package variant.
func VariantSale(set *discounts.Set, gameID, pack string, variant Variant) (int64, *discounts.Result) {
	amount, err := strconv.ParseInt(variant.AmountMinor, 10, 64)
	if err != nil {
		return 0, nil
	}
	return amount, set.Best(discounts.Line{Target: PackageTarget(gameID, pack), Original: amount}, "")
}

// PublicView projects every package price and service sale of a release.
func PublicView(set *discounts.Set, release Release) PublicGame {
	out := PublicGame{Release: release, Prices: map[string]discounts.PriceView{}, ServiceSales: map[string]ServiceSale{}}
	if !Available(release.Configuration, release.Paused, "boost") {
		return out
	}
	for _, pack := range release.Configuration.Packages {
		for _, variant := range pack.Variants {
			amount, best := VariantSale(set, release.GameID, pack.Key, variant)
			if amount > 0 {
				out.Prices[pack.Key+"/"+variant.Key] = discounts.View(variant.Currency, amount, best)
			}
		}
	}
	for _, service := range release.Configuration.Services {
		if percent, rule := set.BestPercent(ServiceTarget(release.GameID, service.Key)); percent > 0 {
			out.ServiceSales[service.Key] = ServiceSale{PercentOff: percent, EndsAt: rule.PublicEnd()}
		}
	}
	return out
}

// SaleOutcome discounts an estimated custom price with the best live rule for
// its service, or with a still-valid lock when that is better. The estimate's
// exact subtotal is kept for coupon comparison.
func SaleOutcome(set *discounts.Set, gameID, service string, original int64, lock *DiscountLock) *discounts.Result {
	line := discounts.Line{Target: ServiceTarget(gameID, service), Original: original}
	best := set.Best(line, "")
	if lock.Valid(set.Now) {
		locked := discounts.Rule{ID: lock.DiscountID, Version: lock.Version, Status: discounts.StatusActive, Definition: discounts.Definition{Percent: lock.Percent, Scope: discounts.ScopeItems}}
		out := locked.Evaluate(line)
		if out.Saves() && (best == nil || out.FinalMinor < best.Outcome.FinalMinor) {
			best = &discounts.Result{Rule: locked, Outcome: out}
		}
	}
	return best
}

// ApplySale writes a sale into an estimate that has an exact subtotal.
func (e *Estimate) ApplySale(best *discounts.Result) {
	if best == nil || !best.Outcome.Saves() || e.exactSubtotal == nil || e.Outcome != "estimated" {
		return
	}
	original := rounded(e.exactSubtotal).String()
	if original != strconv.FormatInt(best.Outcome.OriginalMinor, 10) {
		return
	}
	e.OriginalMinor = original
	e.AmountMinor = strconv.FormatInt(best.Outcome.FinalMinor, 10)
	public := discounts.Discounted(e.Currency, best.Outcome, best.Rule.Token(), best.Rule.PublicEnd()).Discount
	e.Sale = public
	e.Lines = append(e.Lines, PriceLine{"discount", discounts.LineLabel(best.Outcome.PercentOff), "-" + strconv.FormatInt(best.Outcome.AmountOffMinor, 10)})
}

// SubtotalMinor exposes the exact pre-discount estimate in whole minor units.
func (e *Estimate) SubtotalMinor() (int64, bool) {
	if e.exactSubtotal == nil || e.Outcome != "estimated" {
		return 0, false
	}
	value, err := strconv.ParseInt(rounded(e.exactSubtotal).String(), 10, 64)
	return value, err == nil
}

// LockFor records the largest discount live for a custom service when a
// request is submitted, whether or not the service has an instant estimate.
func LockFor(set *discounts.Set, gameID, service string, now time.Time) *DiscountLock {
	percent, rule := set.BestPercent(ServiceTarget(gameID, service))
	if rule == nil || percent < 1 {
		return nil
	}
	return &DiscountLock{DiscountID: rule.ID, Version: rule.Version, Percent: percent, RecordedAt: now, Until: now.Add(DiscountLockDays * 24 * time.Hour)}
}

// estimateSale prices a public estimate with the best live service discount.
func (s *Store) estimateSale(ctx context.Context, release Release, service string, e *Estimate) error {
	original, ok := e.SubtotalMinor()
	if !ok {
		return nil
	}
	set, err := discounts.Load(ctx, s.client, time.Now())
	if err != nil {
		return err
	}
	e.ApplySale(SaleOutcome(set, release.GameID, service, original, nil))
	return nil
}

// accountPromotionPrice applies the listing's live discount to a featured account.
func accountPromotionPrice(ctx context.Context, client *ent.Client, set *discounts.Set, row *ent.AccountListing) (discounts.AccountPrice, error) {
	listing, err := discounts.ListingFacts(ctx, client, row)
	if err != nil {
		return discounts.AccountPrice{}, err
	}
	return set.Account(ctx, client, listing)
}
