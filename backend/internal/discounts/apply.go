package discounts

import (
	"strconv"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/accountpricing"
)

// maximumMinor matches the account and catalog twelve-digit amount bound.
const maximumMinor int64 = 999999999999

// Outcome is the exact result of applying one percentage to one line.
type Outcome struct {
	OriginalMinor int64
	FinalMinor    int64
	// AmountOffMinor is OriginalMinor - FinalMinor.
	AmountOffMinor int64
	// PercentOff is never overstated: floor(100 × saving / original).
	PercentOff  int
	FloorReason string
	// Account is the discounted buyer snapshot for account lines.
	Account *accountpricing.Buyer
}

// Saves reports whether the outcome actually lowers the price.
func (o Outcome) Saves() bool { return o.FinalMinor > 0 && o.FinalMinor < o.OriginalMinor }

// ParseMinor parses a positive whole minor-unit amount; ok is false for
// anything else, which callers treat as "no discount".
func ParseMinor(v string) (amount int64, ok bool) {
	n, err := strconv.ParseInt(v, 10, 64)
	return n, err == nil && n > 0
}

func ceilDiv(a, b int64) int64 { return (a + b - 1) / b }

func percentOff(original, final int64) int {
	if original <= 0 || final >= original {
		return 0
	}
	return int((original - final) * 100 / original)
}

// Apply rounds the saving up, in the customer's favour, so the advertised
// percent is always true, then clamps at the floor and the USD 1.00 minimum.
func Apply(original int64, percent int, floor int64, floorReason string) Outcome {
	return applyWithMinimum(original, percent, floor, floorReason, MinimumTotal)
}

// ShopApply has no fixed commercial minimum. Whole-cent rounding must retain
// a positive total and respect the 90% maximum reduction. Supplier cost floors
// still take precedence, including on sub-dollar orders.
func ShopApply(original int64, percent int, floor int64, floorReason string) Outcome {
	if original < 1 || original > maximumMinor {
		return Outcome{OriginalMinor: original, FinalMinor: original}
	}
	minimum := max(int64(1), ceilDiv(original*(100-OwnerMaximum), 100))
	return applyWithMinimum(original, percent, floor, floorReason, minimum)
}

func applyWithMinimum(original int64, percent int, floor int64, floorReason string, minimum int64) Outcome {
	none := Outcome{OriginalMinor: original, FinalMinor: original}
	if original <= minimum || original > maximumMinor || percent < 1 || percent > OwnerMaximum {
		return none
	}
	final := original - ceilDiv(original*int64(percent), 100)
	reason := ""
	if floor > final {
		final, reason = floor, floorReason
	}
	if final < minimum {
		final, reason = minimum, FloorMinimum
	}
	if final >= original {
		return none
	}
	return Outcome{OriginalMinor: original, FinalMinor: final, AmountOffMinor: original - final, PercentOff: percentOff(original, final), FloorReason: reason}
}

func buyerTotal(base int64) (int64, accountpricing.Buyer, bool) {
	price, err := accountpricing.BuyerPrice(strconv.FormatInt(base, 10))
	if err != nil {
		return 0, accountpricing.Buyer{}, false
	}
	total, err := strconv.ParseInt(price.TotalMinor, 10, 64)
	return total, price, err == nil
}

// AccountApply discounts the account base and charges the published 5% buyer
// commission on the discounted base, so the commission rule stays literally true.
// The new base is the largest whose buyer total does not exceed the target
// total; with a binding floor it is the smallest whose total reaches the floor.
func AccountApply(base int64, percent int, floor int64, floorReason string) Outcome {
	original, _, ok := buyerTotal(base)
	none := Outcome{OriginalMinor: original, FinalMinor: original}
	if !ok || original <= MinimumTotal || percent < 1 || percent > OwnerMaximum {
		return none
	}
	target := original - ceilDiv(original*int64(percent), 100)
	lower, reason := floor, floorReason
	if lower < MinimumTotal {
		lower, reason = MinimumTotal, FloorMinimum
	}
	clamped := target < lower
	if clamped {
		target = lower
	}
	// total(b) = b + round_half_up(5b/100) is nondecreasing and moves by one or
	// two cents per base cent, so a short walk from the estimate is exact.
	candidate := max(target*100/105, 1)
	for candidate > 1 {
		total, _, valid := buyerTotal(candidate)
		if valid && total <= target {
			break
		}
		candidate--
	}
	for {
		total, _, valid := buyerTotal(candidate + 1)
		if !valid || total > target {
			break
		}
		candidate++
	}
	if clamped {
		for {
			total, _, valid := buyerTotal(candidate)
			if !valid {
				return none
			}
			if total >= target {
				break
			}
			candidate++
		}
	}
	final, price, valid := buyerTotal(candidate)
	// With no base hitting the target exactly, the walk can land one cent under
	// the floor or minimum; step up to the smallest base that reaches it.
	for valid && final < lower {
		clamped = true
		candidate++
		final, price, valid = buyerTotal(candidate)
	}
	if !valid || final >= original || candidate >= base {
		return none
	}
	out := Outcome{OriginalMinor: original, FinalMinor: final, AmountOffMinor: original - final, PercentOff: percentOff(original, final), Account: &price}
	if clamped {
		out.FloorReason = reason
	}
	return out
}
