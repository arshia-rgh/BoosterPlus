package fazercards

import (
	"encoding/json"
	"slices"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// ReviewedProduct accepts explicit input semantics alongside the separate
// reviewed ProductIdentity. It cannot turn unsupported credential/quantity or
// unknown provider requirements into a purchasable offer by clearing a checkbox.
func ReviewedProduct(value suppliers.Product, fields []suppliers.Field) (suppliers.Product, error) {
	source := value.Source
	if source == nil || !sourceID(source.CategoryID) || !sourceID(source.OfferID) || value.ID != sourceKey(source.Family, source.CategoryID, source.OfferID) || len(value.Offers) != 1 || value.Offers[0].ID != source.OfferID {
		return suppliers.Product{}, ErrEvidence
	}
	for _, issue := range value.ReviewIssues {
		if issue != "conditions_not_reviewed" && issue != "input_semantics_need_review" {
			return suppliers.Product{}, ErrEvidence
		}
	}
	for _, issue := range value.Offers[0].ReviewIssues {
		if issue != "input_semantics_need_review" {
			return suppliers.Product{}, ErrEvidence
		}
	}
	switch source.Family {
	case string(GiftCard):
		if len(fields) != 0 || len(source.Fields) != 0 {
			return suppliers.Product{}, ErrEvidence
		}
	case string(TopUp):
		if len(fields) != len(source.Fields) || len(fields) > 64 {
			return suppliers.Product{}, ErrEvidence
		}
		seen := map[string]bool{}
		remaining := fields
		for _, raw := range source.Fields {
			if len(remaining) == 0 {
				return suppliers.Product{}, ErrEvidence
			}
			field := remaining[0]
			remaining = remaining[1:]
			if !reviewedInput(raw, field) || seen[field.ID] {
				return suppliers.Product{}, ErrEvidence
			}
			seen[field.ID] = true
		}
	default:
		return suppliers.Product{}, ErrEvidence
	}
	value.Offers = slices.Clone(value.Offers)
	value.Offers[0].Fields = slices.Clone(fields)
	value.Offers[0].ReviewIssues = []string{}
	value.ReviewIssues = []string{}
	return value, nil
}

func reviewedInput(raw json.RawMessage, field suppliers.Field) bool {
	var shape map[string]json.RawMessage
	var source struct {
		Key      string `json:"key"`
		Label    string `json:"label"`
		Type     string `json:"type"`
		Required *bool  `json:"required"`
	}
	if len(raw) > 16384 || suppliers.DecodeEvidenceJSON(raw, &shape) != nil || suppliers.DecodeEvidenceJSON(raw, &source) != nil {
		return false
	}
	for key := range shape {
		if key != "key" && key != "label" && key != "type" && key != "required" {
			return false
		}
	}
	// The current documented top-up contract accepts text fields. Missing
	// required metadata is reviewed conservatively as required, never optional.
	required := source.Required == nil || *source.Required
	return sourceID(field.ID) && field.ID == source.Key && field.Label == source.Label && field.Kind == "text" && source.Type == "text" && field.Required == required && !field.Secret && !field.Transient && field.Pattern == "" && field.Min == nil && field.Max == nil && field.Step == nil && len(field.Options) == 0
}
