package catalog

import (
	"encoding/json"
	"slices"
	"strings"
)

// RankEnd is one end of a rank route: the public rank option and, when the
// service asks for them, its units (stars or points) as the order recorded them.
type RankEnd struct {
	Rank         string `json:"rank"`
	Label        string `json:"label"`
	Units        string `json:"units,omitempty"`
	UnitsDisplay string `json:"units_display,omitempty"`
}

// RankRoute is the order's own climb, from its current rank to its goal.
type RankRoute struct {
	From RankEnd `json:"from"`
	To   RankEnd `json:"to"`
}

// RankRouteFor reads the first progression rule whose ends the order answered.
// It applies the release's own share policy: a rank or unit field the release
// does not share with fulfillment is never read, so a route exposes nothing a
// booster could not already see in the shared order details. A route needs both
// rank ends with public labels; missing or retired options give no route.
func RankRouteFor(c Configuration, service ServiceDefinition, answers Answers) *RankRoute {
	if service.Fulfillment == nil {
		return nil
	}
	return rankRoute(c, service, answers, func(key string) bool { return slices.Contains(service.Fulfillment.ShareFields, key) })
}

// PresetRankRoute is the climb of a package variant's preset answers. The
// public catalog already publishes those answers (the package page's ladder
// reads them), so no fulfillment share policy applies.
func PresetRankRoute(c Configuration, service ServiceDefinition, answers Answers) *RankRoute {
	return rankRoute(c, service, answers, func(string) bool { return true })
}

func rankRoute(c Configuration, service ServiceDefinition, answers Answers, allowed func(string) bool) *RankRoute {
	refs := map[string]Reference{}
	for _, ref := range c.References {
		refs[ref.Key] = ref
	}
	for _, rule := range service.Rules {
		if rule.Kind != "progression" {
			continue
		}
		from, fromOK := rankEnd(service, refs, answers, rule.From, rule.FromUnits, allowed)
		to, toOK := rankEnd(service, refs, answers, rule.To, rule.ToUnits, allowed)
		if fromOK && toOK {
			return &RankRoute{From: from, To: to}
		}
	}
	return nil
}

func sharedField(service ServiceDefinition, key string, allowed func(string) bool) (Field, bool) {
	if key == "" || !allowed(key) {
		return Field{}, false
	}
	i := slices.IndexFunc(service.Fields, func(f Field) bool { return f.Key == key })
	if i < 0 {
		return Field{}, false
	}
	return service.Fields[i], true
}

func rankEnd(service ServiceDefinition, refs map[string]Reference, answers Answers, key, unitsKey string, allowed func(string) bool) (RankEnd, bool) {
	field, ok := sharedField(service, key, allowed)
	if !ok || !slices.Contains([]string{"rank", "select", "radio"}, field.Type) {
		return RankEnd{}, false
	}
	var value string
	if json.Unmarshal(answers[key], &value) != nil || value == "" {
		return RankEnd{}, false
	}
	label := optionLabel(optionsFor(field, refs), value)
	if label == NotAvailable {
		return RankEnd{}, false
	}
	end := RankEnd{Rank: value, Label: label}
	units, ok := sharedField(service, unitsKey, allowed)
	if !ok || units.Type != "integer" {
		return end, true
	}
	// Validated integer answers are stored as decimal strings, as DisplayValue expects.
	raw := answers[unitsKey]
	var count string
	if json.Unmarshal(raw, &count) != nil || count == "" || len(count) > 6 || strings.Trim(count, "0123456789") != "" {
		return end, true
	}
	end.Units, end.UnitsDisplay = count, DisplayValue(units, raw, refs)
	return end, true
}
