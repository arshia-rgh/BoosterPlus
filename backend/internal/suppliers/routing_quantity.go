package suppliers

import (
	"math/big"
	"strings"
)

// RoutingQuantity returns the exact intersection supported by every candidate.
// Quantity steps are anchored at zero, as in ValidateQuantity. A
// rational least common multiple therefore represents the intersection without
// inventing valid values between its steps. Empty or unrepresentable ranges are
// rejected; they require a separate reviewed product, never a guessed quantity.
func RoutingQuantity(value RoutingDefinition) (Quantity, error) {
	if ValidateRoutingDefinition(value) != nil {
		return Quantity{}, ErrInvalid
	}
	return routingQuantity(value)
}

type routingQuantityRange struct {
	minimum *big.Rat
	maximum *big.Rat // Zero is the supplier model's unbounded upper limit.
	step    *big.Rat // Zero permits any supported exact decimal in the interval.
}

func routingQuantity(value RoutingDefinition) (Quantity, error) {
	common := routingQuantityRange{new(big.Rat), new(big.Rat), new(big.Rat)}
	for _, candidate := range value.Candidates {
		rules, err := routingQuantityBounds(routingQuantityOffer(candidate).Quantity)
		if err != nil {
			return Quantity{}, err
		}
		if rules.minimum.Cmp(common.minimum) > 0 {
			common.minimum.Set(rules.minimum)
		}
		if rules.maximum.Sign() > 0 && (common.maximum.Sign() == 0 || rules.maximum.Cmp(common.maximum) < 0) {
			common.maximum.Set(rules.maximum)
		}
		if rules.step.Sign() > 0 {
			common.step = routingCommonStep(common.step, rules.step)
		}
	}
	bounded := common.maximum.Sign() > 0
	if common.step.Sign() > 0 {
		steps := new(big.Rat).Quo(common.minimum, common.step)
		whole, remainder := new(big.Int).QuoRem(steps.Num(), steps.Denom(), new(big.Int))
		if remainder.Sign() > 0 {
			whole.Add(whole, big.NewInt(1))
		}
		if whole.Sign() == 0 {
			whole.SetInt64(1) // Quantities are always strictly positive.
		}
		common.minimum.Mul(new(big.Rat).SetInt(whole), common.step)
		if bounded {
			steps.Quo(common.maximum, common.step)
			whole.Quo(steps.Num(), steps.Denom())
			common.maximum.Mul(new(big.Rat).SetInt(whole), common.step)
		}
	}
	// A continuous interval starting at zero has no positive minimum. The
	// customer form needs a valid default; staff must declare a positive bound.
	if common.minimum.Sign() <= 0 || bounded && common.maximum.Cmp(common.minimum) < 0 {
		return Quantity{}, ErrInvalid
	}
	if bounded && common.minimum.Cmp(common.maximum) == 0 && common.minimum.Cmp(big.NewRat(1, 1)) == 0 {
		return Quantity{Kind: "one", Min: "1", Max: "1", Step: "1"}, nil
	}
	minimum, e1 := routingExactDecimal(common.minimum)
	maximum, e2 := routingExactDecimal(common.maximum)
	step, e3 := routingExactDecimal(common.step)
	if e1 != nil || e2 != nil || e3 != nil {
		return Quantity{}, ErrInvalid
	}
	return Quantity{Kind: "multiple", Min: minimum, Max: maximum, Step: step}, nil
}

func routingQuantityBounds(value Quantity) (routingQuantityRange, error) {
	if value.Kind == "one" {
		return routingQuantityRange{big.NewRat(1, 1), big.NewRat(1, 1), big.NewRat(1, 1)}, nil
	}
	minimum, e1 := value.Min.Rational()
	maximum, e2 := value.Max.Rational()
	step, e3 := value.Step.Rational()
	if value.Kind != "multiple" || e1 != nil || e2 != nil || e3 != nil || maximum.Sign() > 0 && maximum.Cmp(minimum) < 0 {
		return routingQuantityRange{}, ErrInvalid
	}
	return routingQuantityRange{minimum, maximum, step}, nil
}

func routingCommonStep(left, right *big.Rat) *big.Rat {
	if left.Sign() == 0 {
		return new(big.Rat).Set(right)
	}
	// For reduced positive rationals a/b and c/d, their common multiple is
	// lcm(a,c)/gcd(b,d). At most sixteen bounded Decimal operands are accepted.
	numeratorGCD := new(big.Int).GCD(nil, nil, left.Num(), right.Num())
	numerator := new(big.Int).Quo(left.Num(), numeratorGCD)
	numerator.Mul(numerator, right.Num())
	denominator := new(big.Int).GCD(nil, nil, left.Denom(), right.Denom())
	return new(big.Rat).SetFrac(numerator, denominator)
}

func routingExactDecimal(value *big.Rat) (Decimal, error) {
	if value.Sign() == 0 {
		return "0", nil
	}
	// The public quantity contract uses plain decimals with at most 18 places;
	// never round a step or boundary into a different accepted quantity set.
	result := Decimal(strings.TrimRight(strings.TrimRight(value.FloatString(18), "0"), "."))
	parsed, err := result.Rational()
	if err != nil || parsed.Cmp(value) != 0 {
		return "", ErrInvalid
	}
	return result, nil
}

func routingQuantityOffer(candidate RoutingCandidate) Offer {
	for _, offer := range candidate.Mapping.Binding.Product.Offers {
		if offer.ID == candidate.Mapping.Binding.OfferID {
			return offer
		}
	}
	return Offer{} // ValidateRoutingDefinition rejects missing offers.
}
