package fulfillment

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
)

func namedRelease(share ...string) catalog.Release {
	return catalog.Release{Configuration: catalog.Configuration{
		References: []catalog.Reference{{Key: "ranks", Kind: "rank", Options: []catalog.Option{{Key: "option_18", Label: "Legend II"}, {Key: "option_20", Label: "Mythic"}}}},
		Services: []catalog.ServiceDefinition{{
			Key: "rank_boost", Name: "Custom rank boost",
			Fulfillment: &catalog.FulfillmentPolicy{Mode: "account", SecretHours: 24, ShareFields: share},
			Fields: []catalog.Field{
				{Key: "from_rank", Label: "Starting rank", Type: "rank", Reference: "ranks", Stage: "estimate"},
				{Key: "from_units", Label: "Current stars", Type: "integer", Unit: "stars", Stage: "estimate"},
				{Key: "to_rank", Label: "Target rank", Type: "rank", Reference: "ranks", Stage: "estimate"},
				{Key: "contact_note", Label: "Contact", Type: "short_text", Stage: "order"},
			},
			Rules: []catalog.Rule{{Kind: "progression", From: "from_rank", To: "to_rank", FromUnits: "from_units"}},
		}},
	}}
}

func namedOrder(t *testing.T, release catalog.Release) *ent.Order {
	t.Helper()
	snapshot, err := document(release)
	if err != nil {
		t.Fatal(err)
	}
	return &ent.Order{ID: "order-1", UserID: "customer-secret-id", GameName: "Mobile Legends", Slug: "mobile-legends", Service: "rank_boost", State: "in_progress", Snapshot: snapshot,
		Answers: map[string]any{"from_rank": "option_18", "from_units": "3", "to_rank": "option_20", "contact_note": "customer@example.test"}}
}

func TestAssignmentViewNamesTheServiceAndRoute(t *testing.T) {
	t.Parallel()
	row := namedOrder(t, namedRelease("from_rank", "from_units", "to_rank"))
	work := &ent.Fulfillment{OrderID: row.ID, AssignedID: "booster-1", Answers: map[string]any{}}
	target := &ent.User{ID: "booster-1", StaffAlias: "Ace", Role: "booster", MfaEnabled: true}
	for _, audience := range []string{"booster", "admin"} {
		view, err := projectView(row, work, target, nil, 0, audience)
		if err != nil {
			t.Fatal(err)
		}
		if view.ServiceName != "Custom rank boost" || view.Service != view.ServiceName {
			t.Fatalf("%s service name %q / %q", audience, view.ServiceName, view.Service)
		}
		want := catalog.RankRoute{From: catalog.RankEnd{Rank: "option_18", Label: "Legend II", Units: "3", UnitsDisplay: "3 stars"}, To: catalog.RankEnd{Rank: "option_20", Label: "Mythic"}}
		if view.RankRoute == nil || *view.RankRoute != want {
			t.Fatalf("%s route %+v", audience, view.RankRoute)
		}
		raw, err := json.Marshal(view)
		if err != nil {
			t.Fatal(err)
		}
		for _, private := range []string{"customer-secret-id", "customer@example.test", "customer_name", "customer_id"} {
			if strings.Contains(string(raw), private) {
				t.Fatalf("%s view leaks %q: %s", audience, private, raw)
			}
		}
		// The game key colours the game mark on Pro pages (card #567).
		if view.GameSlug != "mobile-legends" || !strings.Contains(string(raw), `"game_slug":"mobile-legends"`) {
			t.Fatalf("%s game slug %q: %s", audience, view.GameSlug, raw)
		}
		if !strings.Contains(string(raw), `"service_name":"Custom rank boost"`) || !strings.Contains(string(raw), `"rank_route":{"from":{"rank":"option_18","label":"Legend II","units":"3","units_display":"3 stars"},"to":{"rank":"option_20","label":"Mythic"}}`) {
			t.Fatalf("%s json %s", audience, raw)
		}
	}
}

func TestAssignmentRouteRespectsTheSharePolicyAndMissingData(t *testing.T) {
	t.Parallel()
	target := &ent.User{ID: "booster-1", Role: "booster", MfaEnabled: true}
	// The release shares no ranks: the list item gets the name but no route.
	row := namedOrder(t, namedRelease("contact_note"))
	work := &ent.Fulfillment{OrderID: row.ID, AssignedID: "booster-1", Answers: map[string]any{}}
	view, err := projectView(row, work, target, nil, 0, "booster")
	if err != nil || view.RankRoute != nil || view.ServiceName != "Custom rank boost" {
		t.Fatalf("unshared ranks produced a route: %+v %v", view.RankRoute, err)
	}
	raw, err := json.Marshal(view)
	if err != nil || strings.Contains(string(raw), "rank_route") {
		t.Fatalf("empty route serialized: %s %v", raw, err)
	}
	// An unanswered target gives no route.
	row = namedOrder(t, namedRelease("from_rank", "to_rank"))
	delete(row.Answers, "to_rank")
	if view, err = projectView(row, work, target, nil, 0, "booster"); err != nil || view.RankRoute != nil {
		t.Fatalf("partial route: %+v %v", view.RankRoute, err)
	}
}

func TestEarningsViewJSONCarriesNamesWithoutBuyerIdentity(t *testing.T) {
	t.Parallel()
	route := catalog.RankRouteFor(namedRelease("from_rank", "to_rank").Configuration, namedRelease("from_rank", "to_rank").Configuration.Services[0], catalog.Answers{"from_rank": json.RawMessage(`"option_18"`), "to_rank": json.RawMessage(`"option_20"`)})
	raw, err := json.Marshal(EarningsView{ID: "a", OrderID: "o", Service: "Custom rank boost", ServiceName: "Custom rank boost", RankRoute: route})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(raw), `"service_name":"Custom rank boost"`) || !strings.Contains(string(raw), `"rank_route":{"from":{"rank":"option_18","label":"Legend II"},"to":{"rank":"option_20","label":"Mythic"}}`) {
		t.Fatalf("json %s", raw)
	}
	if strings.Contains(string(raw), "customer") {
		t.Fatalf("earnings carry buyer fields: %s", raw)
	}
}

func TestWorkNameUsesThePackageFromTheSnapshot(t *testing.T) {
	t.Parallel()
	release := namedRelease("from_rank", "to_rank")
	release.Configuration.Packages = []catalog.Package{
		{Key: "legend_mythic", Name: " Legend  to Mythic ", Service: "rank_boost", Variants: []catalog.Variant{{Key: "standard", Name: "Standard"}, {Key: "same", Name: "legend to mythic"}}},
		{Key: "other_service", Name: "Wrong service", Service: "win_boost", Variants: []catalog.Variant{{Key: "standard", Name: "Standard"}}},
	}
	target := &ent.User{ID: "booster-1", Role: "booster", MfaEnabled: true}
	for _, tc := range []struct {
		kind, pack, variant, want string
	}{
		{"package", "legend_mythic", "standard", "Legend to Mythic · Standard"},
		{"package", "legend_mythic", "same", "Legend to Mythic"},      // no doubled name
		{"package", "legend_mythic", "gone", "Legend to Mythic"},      // unknown variant
		{"package", "other_service", "standard", "Custom rank boost"}, // package of another service
		{"package", "missing", "standard", "Custom rank boost"},       // package not in snapshot
		{"custom", "legend_mythic", "standard", "Custom rank boost"},  // custom keeps the service name
		{"", "", "", "Custom rank boost"},                             // unknown kind falls back
	} {
		row := namedOrder(t, release)
		row.Kind, row.PackageKey, row.VariantKey = order.Kind(tc.kind), tc.pack, tc.variant
		work := &ent.Fulfillment{OrderID: row.ID, AssignedID: "booster-1", Answers: map[string]any{}}
		view, err := projectView(row, work, target, nil, 0, "booster")
		if err != nil {
			t.Fatal(err)
		}
		if view.ServiceName != tc.want || view.Service != "Custom rank boost" || view.RankRoute == nil {
			t.Fatalf("%+v: service_name %q, service %q, route %+v", tc, view.ServiceName, view.Service, view.RankRoute)
		}
		if got := workName(row, release.Configuration.Services[0]); got != tc.want {
			t.Fatalf("%+v: workName %q", tc, got)
		}
	}
}

func TestWorkNameReadsOnlyTheOrderSnapshot(t *testing.T) {
	t.Parallel()
	release := namedRelease("from_rank", "to_rank")
	release.Configuration.Packages = []catalog.Package{{Key: "legend_mythic", Name: "Legend to Mythic", Service: "rank_boost", Variants: []catalog.Variant{{Key: "standard", Name: "Standard"}}}}
	row := namedOrder(t, release)
	row.Kind, row.PackageKey, row.VariantKey = order.KindPackage, "legend_mythic", "standard"
	// A later catalog rename is a different release; the service passed in from
	// it must not rename an order whose own snapshot names its package.
	renamed := release.Configuration.Services[0]
	renamed.Name = "Renamed service"
	if got := workName(row, renamed); got != "Legend to Mythic · Standard" {
		t.Fatalf("package name came from outside the snapshot: %q", got)
	}
}
