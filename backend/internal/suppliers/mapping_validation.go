package suppliers

import (
	"encoding/json"
	"math/big"
	"regexp"

	"github.com/google/uuid"
)

// Descriptor validation runs before approval even when no customer value exists.
func validateMappedField(field Field) error {
	if !sourceID(field.ID) || !plain(field.Label, 1, 500) || field.Transient || len(field.Pattern) > 1000 || len(field.Options) > 200 {
		return ErrInvalid
	}
	switch field.Kind {
	case "text":
		if field.Min != nil || field.Max != nil || field.Step != nil || len(field.Options) != 0 {
			return ErrInvalid
		}
		if field.Pattern != "" {
			if _, err := regexp.Compile(field.Pattern); err != nil {
				return ErrInvalid
			}
		}
	case "number":
		if field.Pattern != "" || len(field.Options) != 0 {
			return ErrInvalid
		}
		minimum := new(big.Rat)
		for i, limit := range []*Decimal{field.Min, field.Max, field.Step} {
			if limit == nil {
				continue
			}
			value, err := limit.Rational()
			if err != nil || i == 1 && value.Cmp(minimum) < 0 {
				return ErrInvalid
			}
			if i == 0 {
				minimum = value
			}
		}
	case "select":
		if field.Pattern != "" || field.Min != nil || field.Max != nil || field.Step != nil || len(field.Options) == 0 {
			return ErrInvalid
		}
		seen := map[string]bool{}
		for _, option := range field.Options {
			if !plain(option.ID, 1, 500) || !plain(option.Label, 1, 500) || seen[option.ID] {
				return ErrInvalid
			}
			seen[option.ID] = true
		}
	default:
		return ErrInvalid
	}
	return nil
}

func validateCapturedPricing(value RoutingSnapshot) error {
	if value.CapturedAt.IsZero() || len(value.Observations) != len(value.Candidates) {
		return ErrEvidence
	}
	candidates := map[string]RoutingCandidate{}
	for _, candidate := range value.Candidates {
		candidates[candidate.LinkID] = candidate
	}
	for _, observation := range value.Observations {
		candidate, ok := candidates[observation.CandidateID]
		if !ok || candidate.Revision != observation.Revision || candidate.Preference != observation.Preference || !Equal(observation.Quantity, value.Quantity) {
			return ErrEvidence
		}
		delete(candidates, observation.CandidateID)
	}
	if len(candidates) != 0 {
		return ErrEvidence
	}
	override := value.OverrideMinor
	if override != "" {
		var err error
		override, err = Price("1", value.Quantity, 0, override)
		if err != nil {
			return err
		}
	}
	retail, highest, err := RetailForOffers(value.Observations, value.MarkupBPS, override, value.CapturedAt)
	if err != nil || retail != value.OriginalMinor || !Equal(highest, value.HighestCost) || !Equal(highest, value.MaximumCost) {
		return ErrEvidence
	}
	return validateRoutingDiscount(value)
}

// This validates captured arithmetic and attribution only. The authenticated
// quote transaction must additionally resolve the actual published discount.
func validateRoutingDiscount(value RoutingSnapshot) error {
	if value.AmountMinor == value.OriginalMinor {
		if len(value.Discount) != 0 {
			return ErrEvidence
		}
		return nil
	}
	raw, err := json.Marshal(value.Discount)
	if err != nil || len(raw) > 2048 {
		return ErrEvidence
	}
	var discount struct {
		Source          string `json:"source"`
		DiscountID      string `json:"discount_id"`
		DiscountVersion int    `json:"discount_version"`
		PercentOff      int    `json:"percent_off"`
		OriginalMinor   string `json:"original_minor"`
		AmountOffMinor  string `json:"amount_off_minor"`
		FloorReason     string `json:"floor_reason"`
	}
	for key := range value.Discount {
		switch key {
		case "source", "discount_id", "discount_version", "percent_off", "original_minor", "amount_off_minor", "floor_reason":
		default:
			return ErrEvidence
		}
	}
	if decode(raw, &discount) != nil || discount.Source != "staff" || discount.DiscountVersion < 1 || discount.OriginalMinor != value.OriginalMinor || !minorPattern.MatchString(discount.AmountOffMinor) {
		return ErrEvidence
	}
	id, idErr := uuid.Parse(discount.DiscountID)
	if idErr != nil || id == uuid.Nil || id.String() != discount.DiscountID || !plain(discount.FloorReason, 0, 80) {
		return ErrEvidence
	}
	original, okOriginal := new(big.Int).SetString(value.OriginalMinor, 10)
	final, okFinal := new(big.Int).SetString(value.AmountMinor, 10)
	saving, okSaving := new(big.Int).SetString(discount.AmountOffMinor, 10)
	if !okOriginal || !okFinal || !okSaving || new(big.Int).Sub(original, final).Cmp(saving) != 0 {
		return ErrEvidence
	}
	percent := new(big.Int).Quo(new(big.Int).Mul(saving, big.NewInt(100)), original)
	if percent.Cmp(big.NewInt(int64(discount.PercentOff))) != 0 || discount.PercentOff < 0 || discount.PercentOff > 90 {
		return ErrEvidence
	}
	return nil
}
