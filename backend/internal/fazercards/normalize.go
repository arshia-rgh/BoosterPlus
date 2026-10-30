package fazercards

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"strconv"
	"strings"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// sourceKey cannot collide across provider families or delimiters in native IDs.
// Native values remain in private SourceEvidence and are checked before quoting.
func sourceKey(parts ...string) string {
	raw, err := json.Marshal(parts)
	if err != nil {
		return ""
	}
	digest := sha256.Sum256(raw)
	return "fzr:" + hex.EncodeToString(digest[:])
}

func sourceProduct(kind Kind, category Category, offerID, name string) suppliers.Product {
	icon := ""
	if category.ImageURL != nil {
		icon = *category.ImageURL
	}
	categoryKey := sourceKey(string(kind), category.ID)
	return suppliers.Product{ID: sourceKey(string(kind), category.ID, offerID), GameID: categoryKey, CategoryID: categoryKey, Name: name, Icon: icon, Description: category.Note, Kind: string(kind), Offers: []suppliers.Offer{}, ReviewIssues: []string{}, Source: &suppliers.SourceEvidence{Family: string(kind), CategoryID: category.ID, OfferID: offerID}}
}

// NormalizeTopUps retains every observed row. Unidentified or unsupported rows
// remain private review items; naming never establishes region or equivalence.
func NormalizeTopUps(value TopUpOffers) ([]suppliers.Product, error) {
	if value.Kind != TopUp || !validCategory(value.Category) || value.Offers == nil || value.Fields == nil || len(value.Offers) > 10000 || len(value.Fields) > 64 {
		return nil, ErrEvidence
	}
	fields, fieldIssues := normalizedFields(value.Fields)
	out := make([]suppliers.Product, 0, min(256, len(value.Offers)))
	bytes := 2
	seen := map[string]bool{}
	for i, source := range value.Offers {
		id := ""
		if source.ID != nil {
			id = *source.ID
			if !sourceID(id) || seen[id] {
				return nil, ErrEvidence
			}
			seen[id] = true
		}
		if !plain(source.Name, 1, 500) {
			return nil, ErrEvidence
		}
		product := sourceProduct(TopUp, value.Category, id, source.Name)
		product.Source.Fields = append([]json.RawMessage{}, value.Fields...)
		product.ReviewIssues = append(product.ReviewIssues, fieldIssues...)
		cost, err := source.Cost.Rational()
		if err != nil {
			return nil, ErrEvidence
		}
		if id == "" {
			product.ID = sourceKey(string(TopUp), value.ID, "unidentified", strconv.Itoa(i), source.Name)
			id = product.ID
			product.ReviewIssues = append(product.ReviewIssues, "source_identifier_missing")
		}
		// Eligibility must be reviewed explicitly; category names are not rules.
		product.ReviewIssues = append(product.ReviewIssues, "conditions_not_reviewed")
		product.Offers = []suppliers.Offer{{ID: id, Name: source.Name, Cost: source.Cost, Available: source.ID != nil && cost.Sign() > 0, SuggestedDelivery: "id", Fields: fields, Quantity: suppliers.Quantity{Kind: "one", Min: "1", Max: "1", Step: "1"}, Instruction: value.Note, ReviewIssues: append([]string{}, fieldIssues...)}}
		if err := appendNormalized(&out, product, &bytes); err != nil {
			return nil, err
		}
	}
	return out, nil
}

// NormalizeGiftCards never combines delivered codes with direct account top-ups.
func NormalizeGiftCards(value GiftCards) ([]suppliers.Product, error) {
	if value.Kind != GiftCard || !validCategory(value.Category) || value.Offers == nil || len(value.Offers) > 10000 {
		return nil, ErrEvidence
	}
	out := make([]suppliers.Product, 0, min(256, len(value.Offers)))
	bytes := 2
	seen := map[string]bool{}
	for i, source := range value.Offers {
		if !plain(source.Name, 1, 500) || !validGiftCardBounds(source) {
			return nil, ErrEvidence
		}
		cost, err := source.Cost.Rational()
		if err != nil {
			return nil, ErrEvidence
		}
		id := ""
		if source.ID != nil {
			id = *source.ID
			if !sourceID(id) || seen[id] {
				return nil, ErrEvidence
			}
			seen[id] = true
		}
		product := sourceProduct(GiftCard, value.Category, id, source.Name)
		stock, minimum, upper := *source.Stock, *source.Minimum, *source.Maximum
		product.Source.Stock, product.Source.Minimum, product.Source.Maximum = &stock, &minimum, &upper
		if id == "" {
			product.ID = sourceKey(string(GiftCard), value.ID, "unidentified", strconv.Itoa(i), source.Name)
			id = product.ID
			product.ReviewIssues = append(product.ReviewIssues, "source_identifier_missing")
		}
		product.ReviewIssues = append(product.ReviewIssues, "conditions_not_reviewed")
		maximum := min(*source.Maximum, 100)
		if maximum == 0 {
			// Only the validated sold-out 0/1/0 shape reaches this branch.
			// Internal quantities stay well-formed, while Source preserves the
			// actual zero maximum and the offer remains unavailable.
			maximum = 1
			product.ReviewIssues = append(product.ReviewIssues, "source_out_of_stock")
		}
		available := source.ID != nil && cost.Sign() > 0 && maximum >= *source.Minimum && *source.Stock >= *source.Minimum
		if *source.Minimum > 100 {
			// Retain the actual catalog bounds for review, but never create a
			// quantity outside the documented order endpoint's 1..100 limit.
			maximum = *source.Maximum
			product.ReviewIssues = append(product.ReviewIssues, "quantity_not_supported")
		}
		product.Offers = []suppliers.Offer{{ID: id, Name: source.Name, Cost: source.Cost, Available: available, SuggestedDelivery: "code", Fields: []suppliers.Field{}, Quantity: suppliers.Quantity{Kind: "multiple", Min: suppliers.Decimal(strconv.Itoa(*source.Minimum)), Max: suppliers.Decimal(strconv.Itoa(maximum)), Step: "1"}, Instruction: value.Note, ReviewIssues: []string{}}}
		if err := appendNormalized(&out, product, &bytes); err != nil {
			return nil, err
		}
	}
	return out, nil
}

func appendNormalized(out *[]suppliers.Product, product suppliers.Product, size *int) error {
	// A supplier category's shared fields/instructions are repeated in each
	// stored product. Bound this expansion before accumulating a complete page.
	raw, err := json.Marshal(product)
	if err != nil || len(raw)+*size+1 > maxResponse {
		return ErrEvidence
	}
	*size += len(raw) + 1
	*out = append(*out, product)
	return nil
}

func normalizedFields(values []json.RawMessage) ([]suppliers.Field, []string) {
	fields, issues := []suppliers.Field{}, []string{}
	seen := map[string]bool{}
	for _, raw := range values {
		var item struct {
			Key      string `json:"key"`
			Label    string `json:"label"`
			Type     string `json:"type"`
			Required *bool  `json:"required"`
		}
		if len(raw) > 16384 || suppliers.DecodeEvidenceJSON(raw, &item) != nil || !sourceID(item.Key) || seen[item.Key] || !plain(item.Label, 1, 500) {
			issues = append(issues, "input_definition_invalid")
			continue
		}
		seen[item.Key] = true
		var original map[string]json.RawMessage
		if suppliers.DecodeEvidenceJSON(raw, &original) != nil {
			issues = append(issues, "input_definition_invalid")
			continue
		}
		unknown := false
		for key := range original {
			if key != "key" && key != "label" && key != "type" && key != "required" {
				unknown = true
			}
		}
		if unknown || item.Required == nil || item.Type != "text" {
			issues = append(issues, "input_semantics_need_review")
		}
		required := item.Required != nil && *item.Required
		secret := false
		for _, fragment := range []string{"password", "secret", "token", "cookie", "recovery", "code"} {
			secret = secret || strings.Contains(strings.ToLower(item.Key), fragment)
		}
		if secret {
			issues = append(issues, "credential_delivery_not_supported")
		}
		fields = append(fields, suppliers.Field{ID: item.Key, Label: item.Label, Kind: item.Type, Required: required, Secret: secret, Options: []suppliers.Option{}})
	}
	return fields, issues
}
