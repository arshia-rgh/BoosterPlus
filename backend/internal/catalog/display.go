package catalog

import (
	"encoding/json"
	"regexp"
	"slices"
	"strings"
)

// NotAvailable replaces a stored answer that cannot be resolved. Raw option
// keys and malformed documents never reach a person.
const NotAvailable = "Not available"

// Shared field groups, in the order the order details card shows them.
const (
	GroupGoal    = "goal"
	GroupPlayer  = "player"
	GroupOptions = "options"
	GroupNotes   = "notes"
)

// SharedField is one ordinary answer the release explicitly shares with staff.
type SharedField struct {
	Key     string          `json:"key"`
	Label   string          `json:"label"`
	Value   json.RawMessage `json:"value"`
	Display string          `json:"display"`
	Type    string          `json:"type"`
	Group   string          `json:"group"`
}

// SharedFields projects a service's shared answers against its immutable
// release, so a viewer without the catalog snapshot still reads public names.
func SharedFields(c Configuration, service ServiceDefinition, answers Answers) []SharedField {
	result := []SharedField{}
	if service.Fulfillment == nil {
		return result
	}
	refs := map[string]Reference{}
	for _, ref := range c.References {
		refs[ref.Key] = ref
	}
	goal := progressionFields(service)
	rank := map[string]int{}
	for _, field := range service.Fields {
		raw, ok := answers[field.Key]
		if !ok || !slices.Contains(service.Fulfillment.ShareFields, field.Key) {
			continue
		}
		group := displayGroup(field, refs, goal)
		kind := field.Type
		if IsWinRateField(field) {
			kind = "win_rate"
		}
		rank[field.Key] = displayRank(field, group)
		result = append(result, SharedField{field.Key, field.Label, raw, DisplayValue(field, raw, refs), kind, group})
	}
	slices.SortStableFunc(result, func(a, b SharedField) int { return rank[a.Key] - rank[b.Key] })
	return result
}

// DisplayValue returns what a person reads for a stored answer. An unanswered
// value is empty so optional rows can be hidden.
func DisplayValue(field Field, raw json.RawMessage, refs map[string]Reference) string {
	if len(raw) == 0 || string(raw) == "null" || string(raw) == `""` {
		return ""
	}
	if IsWinRateField(field) {
		var value string
		if json.Unmarshal(raw, &value) != nil {
			return NotAvailable
		}
		return formatWinRate(value)
	}
	options := optionsFor(field, refs)
	switch field.Type {
	case "select", "radio", "rank":
		var value string
		if json.Unmarshal(raw, &value) != nil {
			return NotAvailable
		}
		return optionLabel(options, value)
	case "multiselect":
		var values []string
		if json.Unmarshal(raw, &values) != nil {
			return NotAvailable
		}
		labels := make([]string, 0, len(values))
		for _, value := range values {
			labels = append(labels, optionLabel(options, value))
		}
		return strings.Join(labels, ", ")
	case "boolean":
		var value bool
		if json.Unmarshal(raw, &value) != nil {
			return NotAvailable
		}
		if value {
			return "Yes"
		}
		return "No"
	case "integer", "decimal":
		var value string
		if json.Unmarshal(raw, &value) != nil {
			return NotAvailable
		}
		if _, ok := decimal(value); !ok {
			return NotAvailable
		}
		return withUnit(value, field.Unit)
	case "short_text", "long_text":
		var value string
		if json.Unmarshal(raw, &value) != nil {
			return NotAvailable
		}
		return value
	case "cosmetics":
		var value CosmeticCollection
		if json.Unmarshal(raw, &value) != nil {
			return NotAvailable
		}
		groups := make([]string, 0, len(value.Groups))
		for _, group := range value.Groups {
			groups = append(groups, optionLabel(options, group.Category)+": "+strings.Join(append([]string{group.Count}, group.Names...), ", "))
		}
		return strings.Join(groups, "; ")
	case "attachment":
		return "Image attached"
	}
	return NotAvailable
}

func optionLabel(options []Option, key string) string {
	if i := slices.IndexFunc(options, func(o Option) bool { return o.Key == key }); i >= 0 && options[i].Label != "" {
		return options[i].Label
	}
	return NotAvailable
}

func withUnit(value, unit string) string {
	if unit == "" || unit == "%" {
		return value + unit
	}
	return value + " " + unit
}

func progressionFields(service ServiceDefinition) map[string]bool {
	fields := map[string]bool{}
	for _, rule := range service.Rules {
		if rule.Kind == "progression" || rule.Kind == "numeric_progression" {
			for _, key := range []string{rule.From, rule.To, rule.FromUnits, rule.ToUnits} {
				fields[key] = true
			}
		}
	}
	return fields
}

func displayGroup(field Field, refs map[string]Reference, goal map[string]bool) string {
	kind := refs[field.Reference].Kind
	switch {
	case field.Type == "rank" || goal[field.Key]:
		return GroupGoal
	case field.Type == "long_text":
		return GroupNotes
	case field.Stage == "fulfillment" || kind == "region" || kind == "server":
		return GroupPlayer
	}
	return GroupOptions
}

// displayRank keeps later-stage game IDs ahead of the rest of the player group.
func displayRank(field Field, group string) int {
	rank := slices.Index([]string{GroupGoal, GroupPlayer, GroupOptions, GroupNotes}, group) * 2
	if group == GroupPlayer && field.Stage != "fulfillment" {
		rank++
	}
	return rank
}

var (
	legacyWinRateWhole    = regexp.MustCompile(`^(0|[1-9][0-9]?|100)$`)
	legacyWinRateFraction = regexp.MustCompile(`^[0-9]{1,6}$`)
)

// legacyWinRate recognizes bare percentages in old accepted requests.
func legacyWinRate(value string) bool {
	parts := strings.Split(value, ".")
	if len(value) > 10 || len(parts) > 2 || !legacyWinRateWhole.MatchString(parts[0]) || (len(parts) == 2 && !legacyWinRateFraction.MatchString(parts[1])) {
		return false
	}
	number, ok := decimal(value)
	hundred, _ := decimal("100")
	return ok && number.Cmp(hundred) <= 0
}

// formatWinRate matches frontend/app/catalog/win-rate.ts for reviewed requests.
func formatWinRate(value string) string {
	switch {
	case value == "any":
		return "No win-rate preference"
	case value == "exact:100":
		return "Exactly 100%"
	case legacyWinRate(value):
		return value + "% (previous request)"
	case !validWinRate(value):
		return NotAvailable
	}
	parts := strings.Split(value, ":")
	switch parts[0] {
	case "range":
		return "Between " + parts[1] + "–" + parts[2] + "%"
	case "below":
		return "Below " + parts[1] + "%"
	case "above":
		return "Above " + parts[1] + "%"
	}
	return NotAvailable
}
