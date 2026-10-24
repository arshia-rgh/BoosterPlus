package orders

import (
	"context"
	"errors"
	"strconv"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
)

// automaticReplacesUnavailableCoupon is a business fallback, never permission
// to ignore failed coupon storage reads or unreadable persisted policy.
func automaticReplacesUnavailableCoupon(sale *discounts.Result, err error) bool {
	var unavailable *catalog.Invalid
	return sale != nil && sale.Outcome.Saves() && errors.As(err, &unavailable) && len(unavailable.Issues) == 1 && unavailable.Issues[0].Path == "coupon"
}

// saleBeatsCoupon decides between an automatic discount and a checked coupon:
// never both. The discount wins ties, so no coupon claim is consumed. It
// returns the captured adjustment and its total when the discount applies.
func saleBeatsCoupon(sale *discounts.Result, coupon *catalog.Discount, couponTotal string) (*discounts.Adjustment, string) {
	if sale == nil || !sale.Outcome.Saves() {
		return nil, ""
	}
	if coupon != nil {
		total, err := strconv.ParseInt(couponTotal, 10, 64)
		if err == nil && total < sale.Outcome.FinalMinor {
			return nil, ""
		}
	}
	return discounts.Capture(sale), strconv.FormatInt(sale.Outcome.FinalMinor, 10)
}

// adjustedResult is the sale only when it was captured.
func adjustedResult(sale *discounts.Result, adjustment *discounts.Adjustment) *discounts.Result {
	if adjustment == nil {
		return nil
	}
	return sale
}

// adjustmentLine is the contract breakdown line for a captured discount.
func adjustmentLine(a *discounts.Adjustment) catalog.PriceLine {
	return catalog.PriceLine{Key: "discount", Label: discounts.LineLabel(a.PercentOff), AmountMinor: "-" + a.AmountOffMinor}
}

// reviseSale keeps a still-valid request discount through a revision and
// replaces it only with a larger discount live now, within the original
// request's 30-day window. Editing never renews that promise.
func reviseSale(ctx context.Context, tx *ent.Tx, row *ent.Order, estimate *catalog.Estimate, lock *catalog.DiscountLock, now time.Time) error {
	original, priced := estimate.SubtotalMinor()
	set, err := discounts.Load(ctx, tx.Client(), now)
	if err != nil {
		return err
	}
	lock = requestSaleLock(row, lock, now)
	if priced {
		estimate.ApplySale(catalog.SaleOutcome(set, row.GameID, row.Service, original, lock))
	}
	if live := requestSaleLock(row, catalog.LockFor(set, row.GameID, row.Service, now), now); live != nil && (lock == nil || live.Percent > lock.Percent) {
		lock = live
	}
	estimate.DiscountLock = lock
	return nil
}

// requestSaleLock bounds both old and newly recorded locks by request creation.
// Copy before clamping so a historical estimate remains immutable.
func requestSaleLock(row *ent.Order, lock *catalog.DiscountLock, now time.Time) *catalog.DiscountLock {
	if lock == nil {
		return nil
	}
	bounded := *lock
	deadline := row.CreatedAt.Add(catalog.DiscountLockDays * 24 * time.Hour)
	if deadline.Before(bounded.Until) {
		bounded.Until = deadline
	}
	if !bounded.Valid(now) {
		return nil
	}
	return &bounded
}
