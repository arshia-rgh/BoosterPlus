package catalog

import (
	"encoding/json"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
)

// numericFixture is synthetic: the bands and prices are test values, not
// publisher ranges or PLAYORA prices (card #458).
func numericFixture() Configuration {
	c := fixture()
	s := &c.Services[0]
	s.Evaluator = "pricing-v1"
	s.Fields = append(s.Fields,
		Field{Key: "mmr_from", Label: "Current MMR", Type: "integer", Stage: "estimate", Required: true, Min: "0", Max: "5999", Step: "1"},
		Field{Key: "mmr_to", Label: "Target MMR", Type: "integer", Stage: "estimate", Required: true, Min: "1", Max: "6000", Step: "1"},
	)
	s.Rules = slices.DeleteFunc(s.Rules, func(r Rule) bool { return r.Kind == "progression" })
	c.Packages[0].Variants[0].ExcludedFields = append(c.Packages[0].Variants[0].ExcludedFields, "mmr_from", "mmr_to")
	s.Rules = append(s.Rules, Rule{Key: "mmr_up", Kind: "numeric_progression", Message: "Choose a target above your current MMR.", From: "mmr_from", To: "mmr_to"})
	s.Pricing = &PricePlan{Currency: "USD", BaseMinor: "0", MinimumMinor: "1", MaximumMinor: "999999", Rules: []PriceRule{
		{Key: "mmr", Label: "MMR climb", Kind: "numeric_bands", From: "mmr_from", To: "mmr_to", Bands: []NumberBand{{0, 2000, "1"}, {2000, 4000, "1.5"}, {4000, 6000, "2.125"}}},
	}, Cases: []PriceCase{{Key: "cross", Answers: numericAnswers("1900", "2100"), Outcome: "estimated", AmountMinor: "250"}}}
	return c
}

func numericAnswers(from, to string) Answers {
	a := answers()
	a["mmr_from"] = json.RawMessage(`"` + from + `"`)
	a["mmr_to"] = json.RawMessage(`"` + to + `"`)
	return a
}

func TestNumericBandPricing(t *testing.T) {
	t.Parallel()
	c := numericFixture()
	if issues := ValidateConfiguration(c, true); len(issues) > 0 {
		t.Fatal(issues)
	}
	now := time.Date(2026, 12, 8, 0, 0, 0, 0, time.UTC)
	release := Release{ID: "r", Version: 1, Configuration: c}
	for _, tc := range []struct {
		name, from, to, outcome, amount string
	}{
		{"inside one band", "100", "300", "estimated", "200"},
		{"lowest boundary", "0", "1", "estimated", "1"},
		{"ends exactly on a band edge", "1000", "2000", "estimated", "1000"},
		{"starts exactly on a band edge", "2000", "2001", "estimated", "2"}, // 1.5 rounds half up
		{"crosses one edge", "1900", "2100", "estimated", "250"},
		{"crosses every band", "0", "6000", "estimated", "9250"},
		{"exact fractions before rounding", "4000", "4001", "estimated", "2"}, // 2.125
		{"fractions sum exactly", "4000", "4004", "estimated", "9"},           // 8.5 half up
		{"highest boundary", "5999", "6000", "estimated", "2"},
	} {
		got := CalculateNew(release, "boost", numericAnswers(tc.from, tc.to), now)
		if got.Outcome != tc.outcome || got.AmountMinor != tc.amount {
			t.Errorf("%s: got %s %q, want %s %q (%v)", tc.name, got.Outcome, got.AmountMinor, tc.outcome, tc.amount, got.Issues)
		}
	}
	for _, tc := range []struct{ name, from, to string }{
		{"equal", "2000", "2000"},
		{"downward", "3000", "2000"},
		{"above field bound", "100", "6001"},
		{"below field bound", "-1", "100"},
		{"not whole", "10.5", "100"},
	} {
		if got := CalculateNew(release, "boost", numericAnswers(tc.from, tc.to), now); got.Outcome != "invalid" {
			t.Errorf("%s: got %s %q, want invalid", tc.name, got.Outcome, got.AmountMinor)
		}
	}
	// The evaluator refuses a span the bands do not cover even when field
	// bounds would allow it, rather than pricing part of it.
	plan := clone(c)
	plan.Services[0].Pricing.Rules[0].Bands = plan.Services[0].Pricing.Rules[0].Bands[:2]
	if got := CalculateNew(Release{Configuration: plan}, "boost", numericAnswers("3900", "4100"), now); got.Outcome != "manual_review" {
		t.Fatalf("uncovered span: %+v", got)
	}
	// A gap or overlap stored outside publication still never prices.
	for _, bands := range [][]NumberBand{{{0, 2000, "1"}, {2001, 6000, "1"}}, {{0, 2000, "1"}, {1999, 6000, "1"}}} {
		broken := clone(c)
		broken.Services[0].Pricing.Rules[0].Bands = bands
		if got := CalculateNew(Release{Configuration: broken}, "boost", numericAnswers("100", "300"), now); got.Outcome != "manual_review" {
			t.Fatalf("bands %v: %+v", bands, got)
		}
	}
}

func TestNumericBandPublication(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct {
		name   string
		mutate func(*Configuration)
		path   string
	}{
		{"gap", func(c *Configuration) { c.Services[0].Pricing.Rules[0].Bands[1].From = 2001 }, "bands.1.from"},
		{"overlap", func(c *Configuration) { c.Services[0].Pricing.Rules[0].Bands[1].From = 1999 }, "bands.1.from"},
		{"empty band", func(c *Configuration) { c.Services[0].Pricing.Rules[0].Bands[0].To = 0 }, "bands.0.to"},
		{"negative start", func(c *Configuration) { c.Services[0].Pricing.Rules[0].Bands[0].From = -1 }, "bands.0.from"},
		{"no climb rule", func(c *Configuration) { c.Services[0].Rules = c.Services[0].Rules[:1] }, "rules.0.to"},
		{"above limit", func(c *Configuration) { c.Services[0].Pricing.Rules[0].Bands[2].To = 1000001 }, "bands.2.to"},
		{"negative price", func(c *Configuration) { c.Services[0].Pricing.Rules[0].Bands[0].PointMinor = "-1" }, "bands.0.point_minor"},
		{"inexact price", func(c *Configuration) { c.Services[0].Pricing.Rules[0].Bands[0].PointMinor = "1e3" }, "bands.0.point_minor"},
		{"no bands", func(c *Configuration) { c.Services[0].Pricing.Rules[0].Bands = nil }, "rules.0.bands"},
		{"misses field maximum", func(c *Configuration) { c.Services[0].Fields[len(c.Services[0].Fields)-1].Max = "6001" }, "rules.0.bands"},
		{"misses field minimum", func(c *Configuration) { c.Services[0].Pricing.Rules[0].Bands[0].From = 1 }, "rules.0.bands"},
		{"rank field", func(c *Configuration) { c.Services[0].Pricing.Rules[0].From = "from" }, "rules.0.from"},
		{"same field", func(c *Configuration) { c.Services[0].Pricing.Rules[0].To = "mmr_from" }, "rules.0.to"},
	} {
		c := numericFixture()
		tc.mutate(&c)
		issues := ValidateConfiguration(c, true)
		if !slices.ContainsFunc(issues, func(i Issue) bool { return strings.HasSuffix(i.Path, tc.path) }) {
			t.Errorf("%s: want an issue at %s, got %v", tc.name, tc.path, issues)
		}
	}
	c := numericFixture()
	c.Services[0].Pricing.Rules[0].Bands = make([]NumberBand, 301)
	if issues := ValidateConfiguration(c, false); !slices.ContainsFunc(issues, func(i Issue) bool { return i.Message == "Pricing structure exceeds supported bounds." }) {
		t.Fatalf("band count is unbounded on save: %v", issues)
	}
}

func TestNumericProgressionRule(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct {
		name   string
		mutate func(*Rule, []Field)
	}{
		{"rank fields", func(r *Rule, _ []Field) { r.From, r.To = "from", "to" }},
		{"same field", func(r *Rule, _ []Field) { r.To = r.From }},
		{"decimal field", func(r *Rule, _ []Field) { r.From = "rate" }},
		{"units set", func(r *Rule, _ []Field) { r.FromUnits = "start_units" }},
		{"different stages", func(_ *Rule, f []Field) { f[len(f)-1].Stage = "order" }},
	} {
		c := numericFixture()
		s := &c.Services[0]
		tc.mutate(&s.Rules[len(s.Rules)-1], s.Fields)
		if issues := ValidateConfiguration(c, true); !slices.ContainsFunc(issues, func(i Issue) bool { return strings.HasSuffix(i.Path, "rules.1") }) {
			t.Errorf("%s: accepted, issues %v", tc.name, issues)
		}
	}
	beside := numericFixture()
	beside.Services[0].Rules = append(beside.Services[0].Rules, fixture().Services[0].Rules[0])
	if issues := ValidateConfiguration(beside, true); !slices.ContainsFunc(issues, func(i Issue) bool { return strings.HasSuffix(i.Path, "rules.1") }) {
		t.Errorf("a number climb beside a rank climb was accepted: %v", issues)
	}
	twice := numericFixture()
	second := twice.Services[0].Rules[1]
	second.Key = "mmr_again"
	twice.Services[0].Rules = append(twice.Services[0].Rules, second)
	if issues := ValidateConfiguration(twice, true); !slices.ContainsFunc(issues, func(i Issue) bool { return strings.HasSuffix(i.Path, "rules.2") }) {
		t.Errorf("two number climbs in one service were accepted: %v", issues)
	}
	c := numericFixture()
	for _, tc := range []struct {
		from, to string
		ok       bool
	}{{"10", "11", true}, {"10", "10", false}, {"11", "10", false}} {
		issues := ValidateNewAnswers(c, "boost", "estimate", numericAnswers(tc.from, tc.to), nil).Issues
		failed := slices.ContainsFunc(issues, func(i Issue) bool {
			return i.Path == "mmr_to" && i.Message == "Choose a target above your current MMR."
		})
		if failed == tc.ok {
			t.Errorf("%s→%s: issues %v", tc.from, tc.to, issues)
		}
	}
	if group := displayGroup(c.Services[0].Fields[len(c.Services[0].Fields)-1], nil, progressionFields(c.Services[0])); group != GroupGoal {
		t.Fatalf("numeric climb shows in %q, not the goal", group)
	}
}

// A sale on a band price uses the ordinary discount arithmetic: the band kind
// adds no floor and no second discount.
func TestNumericBandSaleUsesExactSubtotal(t *testing.T) {
	t.Parallel()
	c := numericFixture()
	now := time.Date(2026, 12, 8, 0, 0, 0, 0, time.UTC)
	e := CalculateNew(Release{Configuration: c}, "boost", numericAnswers("1900", "2100"), now)
	subtotal, ok := e.SubtotalMinor()
	if !ok || subtotal != 250 {
		t.Fatalf("subtotal %d %v", subtotal, ok)
	}
	rule := discounts.Rule{ID: "d", Version: 1, Status: discounts.StatusActive, Definition: discounts.Definition{Percent: 20, Scope: discounts.ScopeItems}}
	e.ApplySale(&discounts.Result{Rule: rule, Outcome: rule.Evaluate(discounts.Line{Original: subtotal})})
	if e.OriginalMinor != "250" || e.AmountMinor != "200" {
		t.Fatalf("sale: %+v", e)
	}
}
