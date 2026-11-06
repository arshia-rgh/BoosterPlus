package catalog

import (
	"encoding/json"
	"errors"
	"maps"
	"slices"
	"strings"
)

// FulfillmentPolicy pins the meaning of a mode selection in its catalog release.
// Missing policies keep historical catalogs readable but cannot grant game access.
type FulfillmentPolicy struct {
	Mode          string   `json:"mode"`
	Field         string   `json:"field"`
	AccountValue  string   `json:"account_value"`
	TogetherValue string   `json:"together_value"`
	SecretHours   int      `json:"secret_hours"`
	ShareFields   []string `json:"share_fields"`
}

// ErrFulfillmentPolicy prevents mode inference from field names or mutable drafts.
var ErrFulfillmentPolicy = errors.New("service fulfillment policy unavailable")

func validateFulfillment(service ServiceDefinition, refs map[string]Reference, path string, add func(string, string)) {
	p := service.Fulfillment
	if p == nil {
		return
	}
	path += ".fulfillment"
	if !slices.Contains([]string{"account", "together", "selection"}, p.Mode) {
		add(path, "Choose account, together or an explicit selection mapping.")
	}
	if (p.Mode == "account" || p.Mode == "selection") && (p.SecretHours < 1 || p.SecretHours > 720) {
		add(path, "Temporary game access must expire within 1–720 hours.")
	}
	if p.Mode == "together" && p.SecretHours != 0 {
		add(path, "Play together does not collect game credentials.")
	}
	if p.Mode != "selection" && (p.Field != "" || p.AccountValue != "" || p.TogetherValue != "") {
		add(path, "Fixed modes cannot also map a form selection.")
	}
	fields := fieldMap(service.Fields)
	if p.Mode == "selection" {
		f, ok := fields[p.Field]
		if !ok || (f.Type != "select" && f.Type != "radio") || !f.Required || f.VisibleWhen != nil || f.Stage == "fulfillment" {
			add(path, "Mode must use an always-visible required select/radio field collected before payment.")
		} else {
			options := optionsFor(f, refs)
			if len(options) != 2 || p.AccountValue == p.TogetherValue || !slices.ContainsFunc(options, func(o Option) bool { return o.Key == p.AccountValue }) || !slices.ContainsFunc(options, func(o Option) bool { return o.Key == p.TogetherValue }) {
				add(path, "Map the two distinct declared choices to account and together.")
			}
		}
	}
	if len(p.ShareFields) > 40 {
		add(path, "Share at most 40 named ordinary fields with assigned staff.")
	}
	seen := map[string]bool{}
	for _, key := range p.ShareFields {
		f, ok := fields[key]
		if !ok || seen[key] || f.Type == "attachment" {
			add(path, "Share unique existing ordinary fields; files use explicit proof sharing.")
		}
		seen[key] = true
	}
}

// FulfillmentMode resolves a validated immutable policy without interpreting labels.
func FulfillmentMode(service ServiceDefinition, answers Answers) (string, error) {
	p := service.Fulfillment
	if p == nil {
		return "", ErrFulfillmentPolicy
	}
	switch p.Mode {
	case "account", "together":
		return p.Mode, nil
	case "selection":
		var value string
		if err := json.Unmarshal(answers[p.Field], &value); err != nil {
			return "", ErrFulfillmentPolicy
		}
		if value == p.AccountValue && value != "" {
			return "account", nil
		}
		if value == p.TogetherValue && value != "" {
			return "together", nil
		}
	}
	return "", ErrFulfillmentPolicy
}

// ValidateFulfillmentDetails checks the details collected after payment against
// an immutable release. Only fulfillment-stage issues count: an earlier answer
// that a later rule would reject was accepted at purchase and can never be fixed
// by the customer, so it must not block work permanently.
func ValidateFulfillmentDetails(release Release, serviceKey, packageKey, variantKey string, answers Answers) Validation {
	var variant *Variant
	for _, pack := range release.Configuration.Packages {
		if pack.Key == packageKey {
			for _, v := range pack.Variants {
				if v.Key == variantKey {
					variant = &v
				}
			}
		}
	}
	validated := ValidateAnswers(release.Configuration, serviceKey, "fulfillment", answers, variant)
	index := slices.IndexFunc(release.Configuration.Services, func(s ServiceDefinition) bool { return s.Key == serviceKey })
	if index < 0 {
		return validated
	}
	service := release.Configuration.Services[index]
	later := map[string]bool{}
	for _, field := range service.Fields {
		later[field.Key] = field.Stage == "fulfillment"
	}
	all := validated.Issues
	validated.Issues = slices.DeleteFunc(slices.Clone(all), func(issue Issue) bool { return !later[issueField(issue)] })
	validated.Issues = append(validated.Issues, fulfillmentRuleIssues(service, later, all, validated.Issues)...)
	addDependentDetails(release.Configuration, service, later, variant, answers, all, &validated)
	return validated
}

func issueField(issue Issue) string {
	root, _, _ := strings.Cut(issue.Path, ".")
	return root
}

// fulfillmentRuleIssues keeps a broken rule that the customer can still fix. A
// rule reports on one answer, which may be an old one even though it also reads a
// later field, so the issue moves to that later field.
func fulfillmentRuleIssues(service ServiceDefinition, later map[string]bool, all, kept []Issue) []Issue {
	result := []Issue{}
	for _, rule := range service.Rules {
		involved := append([]string{rule.From, rule.To, rule.FromUnits, rule.ToUnits}, conditionFields(rule.When)...)
		at := slices.IndexFunc(involved, func(key string) bool { return later[key] })
		if at < 0 || later[ruleAnswerPath(rule)] {
			continue
		}
		field := involved[at]
		reported := slices.ContainsFunc(all, func(issue Issue) bool { return issue.Path == ruleAnswerPath(rule) && issue.Message == rule.Message })
		if reported && !slices.ContainsFunc(slices.Concat(kept, result), func(issue Issue) bool { return issue.Path == field }) {
			result = append(result, Issue{field, rule.Message})
		}
	}
	return result
}

// addDependentDetails stops a rejected old answer from hiding a later field. Its
// value was dropped, so a field shown by it reads as hidden and its issue would
// never appear, letting work start without it. Conditions are read again against
// the stored answers: a true one keeps the field required and what the customer
// supplies is kept, and a false one hides it, so an old answer never blocks for good.
func addDependentDetails(c Configuration, service ServiceDefinition, later map[string]bool, variant *Variant, answers Answers, all []Issue, validated *Validation) {
	failed := map[string]bool{}
	for _, issue := range all {
		if key := issueField(issue); !later[key] {
			failed[key] = true
		}
	}
	dependsOnFailed := func(condition *Condition) bool {
		return slices.ContainsFunc(conditionFields(condition), func(key string) bool { return failed[key] })
	}
	for changed := true; changed; {
		changed = false
		for _, field := range service.Fields {
			if !failed[field.Key] && (dependsOnFailed(field.VisibleWhen) || dependsOnFailed(field.RequiredWhen)) {
				failed[field.Key], changed = true, true
			}
		}
	}
	refs := map[string]Reference{}
	for _, ref := range c.References {
		refs[ref.Key] = ref
	}
	fields := fieldMap(service.Fields)
	stored := Answers{}
	maps.Copy(stored, answers)
	maps.Copy(stored, validated.Answers)
	for _, field := range service.Fields {
		if !later[field.Key] || (!dependsOnFailed(field.VisibleWhen) && !dependsOnFailed(field.RequiredWhen)) || !matches(field.VisibleWhen, stored, fields) {
			continue
		}
		if slices.ContainsFunc(validated.Issues, func(issue Issue) bool { return issueField(issue) == field.Key }) {
			continue
		}
		raw := answers[field.Key]
		if len(raw) == 0 || string(raw) == `""` {
			if field.Required || (field.RequiredWhen != nil && matches(field.RequiredWhen, stored, fields)) || (variant != nil && slices.Contains(variant.RequiredFields, field.Key)) {
				validated.Issues = append(validated.Issues, Issue{field.Key, "This field is required."})
			}
			continue
		}
		if message := validateValue(field, raw, refs); message != "" {
			validated.Issues = append(validated.Issues, Issue{field.Key, message})
			continue
		}
		validated.Answers[field.Key] = slices.Clone(raw)
	}
}

// FulfillmentFieldLabels names the fields behind issues without their values.
func FulfillmentFieldLabels(service ServiceDefinition, issues []Issue) []string {
	labels := []string{}
	for _, field := range service.Fields {
		if slices.ContainsFunc(issues, func(issue Issue) bool {
			root, _, _ := strings.Cut(issue.Path, ".")
			return root == field.Key
		}) {
			labels = append(labels, field.Label)
		}
	}
	return labels
}
