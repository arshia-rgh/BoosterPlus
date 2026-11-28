package catalog

import (
	"encoding/json"
	"strings"
	"testing"
)

func routeService(share ...string) (Configuration, ServiceDefinition) {
	c := Configuration{References: []Reference{{Key: "ranks", Kind: "rank", Options: []Option{{Key: "option_18", Label: "Legend II"}, {Key: "option_20", Label: "Mythic"}, {Key: "blank"}}}}}
	service := ServiceDefinition{
		Key: "boost", Name: "Custom rank boost",
		Fields: []Field{
			{Key: "from_rank", Label: "Starting rank", Type: "rank", Reference: "ranks", Stage: "estimate"},
			{Key: "from_units", Label: "Current stars", Type: "integer", Unit: "stars", Stage: "estimate"},
			{Key: "to_rank", Label: "Target rank", Type: "rank", Reference: "ranks", Stage: "estimate"},
			{Key: "to_units", Label: "Target stars", Type: "integer", Unit: "stars", Stage: "estimate"},
			{Key: "player_id", Label: "MLBB User ID", Type: "short_text", Stage: "fulfillment"},
		},
		Rules:       []Rule{{Kind: "disjoint", From: "a", To: "b"}, {Kind: "progression", From: "from_rank", To: "to_rank", FromUnits: "from_units", ToUnits: "to_units"}},
		Fulfillment: &FulfillmentPolicy{ShareFields: share},
	}
	return c, service
}

func routeAnswers() Answers {
	return Answers{
		"from_rank": json.RawMessage(`"option_18"`), "from_units": json.RawMessage(`"3"`),
		"to_rank": json.RawMessage(`"option_20"`), "to_units": json.RawMessage(`"0"`),
		"player_id": json.RawMessage(`"123456"`),
	}
}

func TestRankRouteUsesPublicLabelsAndSharedUnits(t *testing.T) {
	t.Parallel()
	c, service := routeService("from_rank", "from_units", "to_rank", "to_units", "player_id")
	route := RankRouteFor(c, service, routeAnswers())
	if route == nil {
		t.Fatal("no route")
	}
	want := RankRoute{From: RankEnd{Rank: "option_18", Label: "Legend II", Units: "3", UnitsDisplay: "3 stars"}, To: RankEnd{Rank: "option_20", Label: "Mythic", Units: "0", UnitsDisplay: "0 stars"}}
	if *route != want {
		t.Fatalf("got %+v", *route)
	}
	raw, err := json.Marshal(route)
	if err != nil {
		t.Fatal(err)
	}
	if string(raw) != `{"from":{"rank":"option_18","label":"Legend II","units":"3","units_display":"3 stars"},"to":{"rank":"option_20","label":"Mythic","units":"0","units_display":"0 stars"}}` {
		t.Fatalf("json %s", raw)
	}
}

func TestRankRouteFollowsTheReleaseSharePolicy(t *testing.T) {
	t.Parallel()
	// Units the release keeps private are left out; the route still shows ranks.
	c, service := routeService("from_rank", "to_rank")
	route := RankRouteFor(c, service, routeAnswers())
	if route == nil || route.From.Units != "" || route.To.UnitsDisplay != "" || route.From.Label != "Legend II" {
		t.Fatalf("private units leaked or route lost: %+v", route)
	}
	// A rank end the release does not share gives no route at all.
	c, service = routeService("from_rank", "from_units", "to_units")
	if route = RankRouteFor(c, service, routeAnswers()); route != nil {
		t.Fatalf("unshared target rank produced a route: %+v", route)
	}
	// No fulfillment policy shares nothing.
	c, service = routeService("from_rank", "to_rank")
	service.Fulfillment = nil
	if route = RankRouteFor(c, service, routeAnswers()); route != nil {
		t.Fatal("route without a fulfillment policy")
	}
}

func TestRankRouteNeedsBothAnsweredPublicRanks(t *testing.T) {
	t.Parallel()
	share := []string{"from_rank", "from_units", "to_rank", "to_units"}
	for _, scenario := range []struct {
		name   string
		change func(Answers, *ServiceDefinition)
		route  bool
	}{
		{"missing target", func(a Answers, _ *ServiceDefinition) { delete(a, "to_rank") }, false},
		{"empty start", func(a Answers, _ *ServiceDefinition) { a["from_rank"] = json.RawMessage(`""`) }, false},
		{"retired option", func(a Answers, _ *ServiceDefinition) { a["to_rank"] = json.RawMessage(`"option_99"`) }, false},
		{"unlabelled option", func(a Answers, _ *ServiceDefinition) { a["to_rank"] = json.RawMessage(`"blank"`) }, false},
		{"malformed rank", func(a Answers, _ *ServiceDefinition) { a["from_rank"] = json.RawMessage(`7`) }, false},
		{"no progression rule", func(_ Answers, s *ServiceDefinition) { s.Rules = s.Rules[:1] }, false},
		{"malformed units keep the ranks", func(a Answers, _ *ServiceDefinition) { a["from_units"] = json.RawMessage(`"3; drop"`) }, true},
		{"number units keep the ranks", func(a Answers, _ *ServiceDefinition) { a["from_units"] = json.RawMessage(`3`) }, true},
		{"no unit fields", func(_ Answers, s *ServiceDefinition) { s.Rules[1].FromUnits, s.Rules[1].ToUnits = "", "" }, true},
	} {
		t.Run(scenario.name, func(t *testing.T) {
			t.Parallel()
			c, service := routeService(share...)
			answers := routeAnswers()
			scenario.change(answers, &service)
			route := RankRouteFor(c, service, answers)
			if (route != nil) != scenario.route {
				t.Fatalf("route %+v", route)
			}
			if route != nil && route.From.Units != "" && route.From.Units != "3" {
				t.Fatalf("unvalidated units %+v", route.From)
			}
			if route != nil && scenario.name != "no unit fields" && route.To.Units != "0" {
				t.Fatalf("target units lost %+v", route.To)
			}
		})
	}
}

func TestPresetRankRouteReadsPublishedPresetAnswers(t *testing.T) {
	t.Parallel()
	// A package preset is public catalog data: no share policy, even none at all.
	c, service := routeService()
	service.Fulfillment = nil
	route := PresetRankRoute(c, service, routeAnswers())
	want := RankRoute{From: RankEnd{Rank: "option_18", Label: "Legend II", Units: "3", UnitsDisplay: "3 stars"}, To: RankEnd{Rank: "option_20", Label: "Mythic", Units: "0", UnitsDisplay: "0 stars"}}
	if route == nil || *route != want {
		t.Fatalf("got %+v", route)
	}
	if RankRouteFor(c, service, routeAnswers()) != nil {
		t.Fatal("fulfillment route ignored the missing share policy")
	}
	// Missing or unlabelled ends still give no route.
	answers := routeAnswers()
	answers["to_rank"] = json.RawMessage(`"blank"`)
	if PresetRankRoute(c, service, answers) != nil {
		t.Fatal("unlabelled preset rank made a route")
	}
	delete(answers, "to_rank")
	if PresetRankRoute(c, service, answers) != nil {
		t.Fatal("unanswered preset rank made a route")
	}
}

func TestAccountPlateReadsOnlyPublishedFacts(t *testing.T) {
	t.Parallel()
	rank, skins := accountPlate(map[string]any{"rank": "  Mythical   Glory ", "skin_count": float64(120), "description": "private-ish", "amount_minor": "9900"})
	if rank != "Mythical Glory" || skins == nil || *skins != 120 {
		t.Fatalf("got %q %v", rank, skins)
	}
	for _, bad := range []any{nil, "120", float64(-1), float64(10001), 12.5} {
		if _, skins = accountPlate(map[string]any{"rank": "Epic", "skin_count": bad}); skins != nil {
			t.Fatalf("skin_count %v accepted", bad)
		}
	}
	if rank, _ = accountPlate(map[string]any{"rank": 7}); rank != "" {
		t.Fatalf("non-string rank %q", rank)
	}
	if rank, _ = accountPlate(map[string]any{"rank": strings.Repeat("a", 81)}); rank != "" {
		t.Fatal("over-long rank kept")
	}
	if _, skins = accountPlate(map[string]any{"skin_count": float64(0)}); skins == nil || *skins != 0 {
		t.Fatal("an explicit zero total was dropped")
	}
}

func TestPromotionPlateFieldsAreOmittedWhenEmpty(t *testing.T) {
	t.Parallel()
	raw, err := json.Marshal(PromotionView{Key: "k", Target: "shop"})
	if err != nil {
		t.Fatal(err)
	}
	for _, field := range []string{"rank_route", "account_rank", "skin_count"} {
		if strings.Contains(string(raw), field) {
			t.Fatalf("%s serialized when empty: %s", field, raw)
		}
	}
}
