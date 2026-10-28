package suppliers

import (
	"encoding/json"
	"slices"
	"strings"
)

// AutomaticMapping is a proposed new catalog revision, never permission to
// rewrite a captured contract or send a purchase. Persist it under the owner's
// versioned automation rule and the product/review concurrency fences.
type AutomaticMapping struct {
	Identity    ProductIdentity `json:"identity"`
	Product     Product         `json:"product"`
	Fields      []Field         `json:"fields"`
	Inputs      []InputMapping  `json:"inputs"`
	Title       string          `json:"title"`
	Family      string          `json:"family"`
	RegionLabel string          `json:"region_label"`
}

// AutomaticMLBBMapping classifies only observed, explicitly supported MLBB
// categories. Similar names cannot merge games, regions, pass/code families or
// ambiguous bonuses. Availability and fresh cost remain separate checks.
func AutomaticMLBBMapping(connection Connection, gameID string, product Product, offerID string) (AutomaticMapping, error) {
	out := AutomaticMapping{}
	offer, ok := findOffer(product, offerID)
	if !ok || offer.CodeRequest || offer.GooglePrompt || offer.GameExit || product.InstructionAvailable {
		return out, ErrEvidence
	}
	if ValidateQuantity(offer.Quantity, offer.Quantity.Min) != nil || offer.SuggestedDelivery == "id" && (offer.Quantity.Kind != "one" || !Equal(offer.Quantity.Min, "1") || !Equal(offer.Quantity.Max, "1") || !Equal(offer.Quantity.Step, "1")) {
		return out, ErrEvidence
	}
	region, label, family, title, units, conditions, err := automaticMLBBIdentity(connection, product, offer)
	if err != nil {
		return out, err
	}
	clean, err := automaticMLBBProduct(connection, product, offer)
	if err != nil {
		return out, err
	}
	offer, _ = findOffer(clean, offerID)
	fields, inputs, err := AutomaticMLBBFields(offer)
	if err != nil {
		return out, err
	}
	delivery := "id"
	if offer.SuggestedDelivery == "code" {
		delivery = "code"
	}
	identity := ProductIdentity{GameID: gameID, Edition: "Mobile Legends: Bang Bang", Benefit: family, Units: units, Region: region, Delivery: delivery, Conditions: conditions}
	if _, err := IdentityDigest(identity); err != nil {
		return out, err
	}
	return AutomaticMapping{Identity: identity, Product: clean, Fields: fields, Inputs: inputs, Title: title, Family: family, RegionLabel: label}, nil
}

// AutomaticMLBBFields permits only known Player/Server identifiers. It retains
// native constraints in the mapping; canonical public fields are required text
// so leading zeroes are never coerced or lost. Actual input must satisfy the
// selected supplier's constraints as well as these public fields.
func AutomaticMLBBFields(offer Offer) ([]Field, []InputMapping, error) {
	if offer.CodeRequest || offer.GooglePrompt || offer.GameExit || len(offer.ReviewIssues) != 0 {
		return nil, nil, ErrEvidence
	}
	if offer.SuggestedDelivery == "code" {
		if len(offer.Fields) != 0 {
			return nil, nil, ErrEvidence
		}
		return []Field{}, []InputMapping{}, nil
	}
	if offer.SuggestedDelivery != "id" || len(offer.Fields) != 2 {
		return nil, nil, ErrEvidence
	}
	mapped := map[string]string{}
	for _, field := range offer.Fields {
		semantic := mlbbFieldSemantic(field.ID)
		label := mlbbFieldSemantic(field.Label)
		if semantic == "" || semantic != label || mapped[semantic] != "" || field.Secret || field.Transient || !field.Required || (field.Kind != "text" && field.Kind != "number") || validateMappedField(field) != nil {
			return nil, nil, ErrEvidence
		}
		mapped[semantic] = field.ID
	}
	fields := []Field{{ID: "player_id", Label: "Player ID", Kind: "text", Required: true, Options: []Option{}}, {ID: "server_id", Label: "Server ID", Kind: "text", Required: true, Options: []Option{}}}
	inputs := []InputMapping{{FieldID: "player_id", ProviderFieldID: mapped["player_id"]}, {FieldID: "server_id", ProviderFieldID: mapped["server_id"]}}
	if inputs[0].ProviderFieldID == "" || inputs[1].ProviderFieldID == "" {
		return nil, nil, ErrEvidence
	}
	return fields, inputs, nil
}

func mlbbFieldSemantic(value string) string {
	value = strings.ToLower(strings.NewReplacer(" ", "", "_", "", "-", "").Replace(strings.TrimSpace(value)))
	switch value {
	case "playerid", "userid", "uid":
		return "player_id"
	case "server", "serverid", "zone", "zoneid":
		return "server_id"
	default:
		return ""
	}
}

// AutomaticMLBBFieldRefresh authorizes only a new recipient-schema revision.
// It cannot change provider identity, commercial conditions, benefits or region.
// Even safe aliases never mutate the caller's published or accepted snapshots.
func AutomaticMLBBFieldRefresh(previous, current Product, offerID string) bool {
	a, okA := findOffer(previous, offerID)
	b, okB := findOffer(current, offerID)
	if !okA || !okB || previous.GameID != "mlbb" || current.GameID != "mlbb" {
		return false
	}
	if _, _, err := AutomaticMLBBFields(a); err != nil {
		return false
	}
	if _, _, err := AutomaticMLBBFields(b); err != nil {
		return false
	}
	// Cosmetic-name tolerance in sameRequirements must not accidentally permit
	// a changed diamond count or conditional pass to hitchhike on a key rename.
	firstRegion, _, firstFamily, _, firstUnits, firstConditions, firstErr := automaticMLBBIdentity(NexusProduction, previous, a)
	nextRegion, _, nextFamily, _, nextUnits, nextConditions, nextErr := automaticMLBBIdentity(NexusProduction, current, b)
	if firstErr != nil || nextErr != nil || firstRegion != nextRegion || firstFamily != nextFamily || !Equal(firstUnits, nextUnits) || !slices.Equal(firstConditions, nextConditions) {
		return false
	}
	a.Fields, b.Fields = nil, nil
	return sameRequirements(previous, a, current, b)
}

func automaticMLBBProduct(connection Connection, product Product, offer Offer) (Product, error) {
	if connection != FazerProduction {
		if len(product.ReviewIssues) != 0 || len(offer.ReviewIssues) != 0 {
			return Product{}, ErrEvidence
		}
		return product, nil
	}
	for _, issue := range append(slices.Clone(product.ReviewIssues), offer.ReviewIssues...) {
		if issue != "conditions_not_reviewed" && issue != "input_semantics_need_review" {
			return Product{}, ErrEvidence
		}
	}
	if product.Source == nil || len(product.Offers) != 1 || len(product.Source.Fields) != len(offer.Fields) {
		return Product{}, ErrEvidence
	}
	clean := product
	clean.Offers = slices.Clone(product.Offers)
	clean.Offers[0].Fields = slices.Clone(offer.Fields)
	for i, raw := range product.Source.Fields {
		var source struct {
			Key      string `json:"key"`
			Label    string `json:"label"`
			Type     string `json:"type"`
			Required *bool  `json:"required"`
		}
		var members map[string]json.RawMessage
		if DecodeEvidenceJSON(raw, &source) != nil || DecodeEvidenceJSON(raw, &members) != nil || len(raw) > 16384 {
			return Product{}, ErrEvidence
		}
		for key := range members {
			if key != "key" && key != "label" && key != "type" && key != "required" {
				return Product{}, ErrEvidence
			}
		}
		field := clean.Offers[0].Fields[i]
		if field.ID != source.Key || field.Label != source.Label || field.Kind != source.Type || source.Type != "text" || field.Secret || field.Transient || field.Pattern != "" || field.Min != nil || field.Max != nil || field.Step != nil || len(field.Options) != 0 || source.Required != nil && !*source.Required {
			return Product{}, ErrEvidence
		}
		field.Required = true // Missing API metadata is conservatively required.
		clean.Offers[0].Fields[i] = field
	}
	clean.ReviewIssues, clean.Offers[0].ReviewIssues = []string{}, []string{}
	return clean, nil
}
