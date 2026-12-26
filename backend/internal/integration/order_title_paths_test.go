//go:build integration

package integration

import (
	"encoding/json"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"entgo.io/ent/dialect"
	entsql "entgo.io/ent/dialect/sql"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
)

// Card #1056: order lists and the account overview name boost and package
// orders from a few JSON paths, never from the whole catalog snapshot, and the
// names are the ones the whole snapshot gives.
func TestOrderListTitlesReadOnlySnapshotPaths(t *testing.T) {
	f := orderDB(t)
	f.auth.alerts.seeded = []string{"order", "quote"}
	ctx, db := t.Context(), f.auth.db
	release := `{"configuration":{"services":[{"key":"other","name":"Classic wins"},{"key":"boost","name":"Custom rank boost","pricing":{"large":"part"}}],` +
		`"packages":[{"key":"pack","name":"Legend to Mythic","service":"other","variants":[{"key":"standard","name":"Wrong service"}]},` +
		`{"key":"pack","name":" Legend  to\tMythic ","service":"boost","variants":[{"key":"standard","name":"Standard"},{"key":"same","name":"legend to mythic"}]}],"faqs":[{"q":"long"}]}}`
	cases := []struct {
		name, kind, service, pack, variant, snapshot, want string
	}{
		{"custom names its service", "custom", "boost", "", "", release, "Custom rank boost"},
		{"package and variant", "package", "boost", "pack", "standard", release, "Legend to Mythic · Standard"},
		{"variant repeating the package", "package", "boost", "pack", "same", release, "Legend to Mythic"},
		{"unknown variant keeps the package", "package", "boost", "pack", "gone", release, "Legend to Mythic"},
		{"missing package falls back to the service", "package", "boost", "gone", "", release, "Custom rank boost"},
		{"unknown service", "custom", "retired", "", "", release, ""},
		{"single service", "custom", "boost", "", "", `{"configuration":{"services":[{"key":"boost","name":"Only one"}]}}`, "Only one"},
		{"service without a name before the ordered one", "custom", "boost", "", "", `{"configuration":{"services":[{"key":"other"},{"key":"boost","name":"Still named"}]}}`, "Still named"},
		{"service that is not an object", "custom", "boost", "", "", `{"configuration":{"services":["text",{"key":"boost","name":"After text"}]}}`, "After text"},
		{"name that is not text", "custom", "boost", "", "", `{"configuration":{"services":[{"key":"boost","name":5}]}}`, ""},
		{"null name", "custom", "boost", "", "", `{"configuration":{"services":[{"key":"boost","name":null}]}}`, ""},
		{"services that are not a list", "custom", "boost", "", "", `{"configuration":{"services":{"key":"boost","name":"Object"}}}`, ""},
		{"empty services", "custom", "boost", "", "", `{"configuration":{"services":[]}}`, ""},
		{"no configuration", "custom", "boost", "", "", `{}`, ""},
	}
	ids := make([]string, len(cases))
	for i, c := range cases {
		ids[i] = f.create(t, "custom").Order.ID
		if _, err := db.ExecContext(ctx, "UPDATE orders SET kind=?, service=?, package_key=?, variant_key=?, snapshot=? WHERE id=?", c.kind, c.service, c.pack, c.variant, c.snapshot, ids[i]); err != nil {
			t.Fatal(err)
		}
		// Named orders are the newest, so the overview's five always show titles.
		later := i
		if c.want != "" {
			later += 100
		}
		if _, err := db.ExecContext(ctx, "UPDATE orders SET updated_at=DATE_ADD(updated_at, INTERVAL ? SECOND) WHERE id=?", later, ids[i]); err != nil {
			t.Fatal(err)
		}
	}

	// A store whose every SQL statement is inspected; arguments are never kept.
	var mu sync.Mutex
	var statements []string
	client := ent.NewClient(ent.Driver(entsql.OpenDB(dialect.MySQL, db)), ent.Debug(), ent.Log(func(args ...any) {
		if len(args) == 1 {
			if text, ok := args[0].(string); ok {
				if i := strings.Index(text, " args="); i >= 0 {
					text = text[:i]
				}
				mu.Lock()
				statements = append(statements, text)
				mu.Unlock()
			}
		}
	}))
	clock := func() time.Time { return time.Unix(f.auth.clock.Load(), 0) }
	auth, err := identity.New(client, f.auth.cfg, clock, nil)
	if err != nil {
		t.Fatal(err)
	}
	store := orders.New(client, auth, clock)

	check := func(label string, items []orders.Summary) {
		t.Helper()
		got := map[string]string{}
		for _, item := range items {
			got[item.ID] = item.Title
		}
		for i, c := range cases {
			title, listed := got[ids[i]]
			if !listed {
				continue // The overview shows at most five orders.
			}
			full, e := f.auth.client.Order.Get(ctx, ids[i])
			if e != nil {
				t.Fatal(e)
			}
			if title != c.want || title != orders.Title(full) {
				t.Fatalf("%s %q: title %q, want %q, whole snapshot gives %q", label, c.name, title, c.want, orders.Title(full))
			}
		}
	}
	customer, err := store.List(ctx, f.buyer, false, "", "", "")
	if err != nil || len(customer.Orders) != len(cases) {
		t.Fatal("customer list", len(customer.Orders), err)
	}
	check("customer list", customer.Orders)
	staff, err := store.List(ctx, f.admin, true, "", "", "")
	if err != nil || len(staff.Orders) < len(cases) {
		t.Fatal("staff list", len(staff.Orders), err)
	}
	check("staff list", staff.Orders)
	overview, err := store.AccountOverview(ctx, f.buyer)
	if err != nil || len(overview.Active) == 0 {
		t.Fatal("overview", len(overview.Active), err)
	}
	shown := slices.Concat(overview.Attention, overview.Active)
	for _, item := range shown {
		if item.Title == "" {
			t.Fatal("the overview shows an unnamed order; the newest orders are all named")
		}
	}
	check("overview", shown)

	mu.Lock()
	defer mu.Unlock()
	paths := 0
	for _, text := range statements {
		if strings.Contains(text, "(snapshot,") {
			paths++
		}
		rest := strings.NewReplacer("(snapshot,", "", "shop_snapshot", "", "account_snapshot", "").Replace(text)
		if strings.Contains(text, "'$')") || strings.Contains(text, "'$.configuration')") || strings.Contains(rest, "`orders`.`snapshot`") || (strings.Contains(rest, "orders") && strings.Contains(rest, "snapshot")) {
			t.Fatalf("a list read the whole order snapshot: %.300s", text)
		}
	}
	if paths == 0 {
		t.Fatal("no statement read the title paths; the inspection saw nothing")
	}
	raw, err := json.Marshal(customer)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(raw), "pricing") || strings.Contains(string(raw), "faqs") {
		t.Fatal("snapshot parts leaked into the list")
	}
}
