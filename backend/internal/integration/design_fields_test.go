//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
)

// TestRedesignListFieldsRespectPortals covers the 15 November redesign fields:
// customer order titles, staff-only display names and booster service/route,
// each derived from existing data and visible only where its source already was.
func TestRedesignListFieldsRespectPortals(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	c := f.game.Configuration
	c.References = append(c.References, catalog.Reference{Key: "ranks", Label: "Ranks", Kind: "rank", Options: []catalog.Option{{Key: "option_18", Label: "Legend II", Units: 5}, {Key: "option_20", Label: "Mythic", Units: 5}}})
	c.Services[0].Fields = append(c.Services[0].Fields,
		catalog.Field{Key: "from_rank", Label: "Starting rank", Type: "rank", Stage: "estimate", Reference: "ranks"},
		catalog.Field{Key: "from_units", Label: "Current stars", Type: "integer", Unit: "stars", Stage: "estimate", Min: "0", Max: "5", Step: "1"},
		catalog.Field{Key: "to_rank", Label: "Target rank", Type: "rank", Stage: "estimate", Reference: "ranks"},
	)
	c.Services[0].Rules = append(c.Services[0].Rules, catalog.Rule{Key: "climb", Kind: "progression", Message: "Target must advance.", From: "from_rank", To: "to_rank", FromUnits: "from_units"})
	c.Services[0].Fulfillment.ShareFields = append(c.Services[0].Fulfillment.ShareFields, "from_rank", "from_units", "to_rank")
	c.Packages[0].Variants[0].PresetAnswers = &catalog.Answers{"from_rank": json.RawMessage(`"option_18"`), "from_units": json.RawMessage(`"3"`), "to_rank": json.RawMessage(`"option_20"`)}
	var err error
	if f.game, err = f.catalog.Mutate(ctx, f.admin, f.game.ID, "save", catalog.Change{Revision: f.game.Revision, Configuration: c}); err != nil {
		t.Fatal(err)
	}
	if f.game, err = f.catalog.Mutate(ctx, f.admin, f.game.ID, "publish", catalog.Change{Revision: f.game.Revision}); err != nil {
		t.Fatal(err)
	}
	if _, err = f.auth.client.User.UpdateOneID(f.buyer.User.ID).SetDisplayName("  Synthetic   Buyer ").Save(ctx); err != nil {
		t.Fatal(err)
	}
	request := f.create(t, "custom")
	paid := f.paid(t, "solo")
	assigned := f.assign(t, paid)

	// Customer list and detail: the product title, never staff references or names.
	customer, err := f.store.List(ctx, f.buyer, false, "", "", "")
	if err != nil || len(customer.Orders) != 2 {
		t.Fatal("customer list", err)
	}
	titles := map[string]string{}
	for _, item := range customer.Orders {
		titles[item.ID] = item.Title
	}
	if titles[request.Order.ID] != "Synthetic boost" || titles[paid.Order.ID] != "Synthetic package · Synthetic variant" {
		t.Fatalf("customer titles %v", titles)
	}
	raw, err := json.Marshal(customer)
	if err != nil {
		t.Fatal(err)
	}
	for _, private := range []string{"customer_name", "assigned_name", "Synthetic Buyer", "Synthetic booster", `"staff"`} {
		if strings.Contains(string(raw), private) {
			t.Fatalf("customer list exposes %q", private)
		}
	}
	detail, err := f.store.Get(ctx, f.buyer, paid.Order.ID, false)
	if err != nil || detail.Order.Title != "Synthetic package · Synthetic variant" || detail.Order.Staff != nil {
		t.Fatalf("customer detail title %q staff %v err %v", detail.Order.Title, detail.Order.Staff, err)
	}
	overview, err := f.store.AccountOverview(ctx, f.buyer)
	if err != nil {
		t.Fatal(err)
	}
	for _, item := range append(overview.Attention, overview.Active...) {
		if item.Title == "" || item.Staff != nil {
			t.Fatalf("overview item %+v", item)
		}
	}

	// Staff queue: normalized display names; unassigned work names nobody.
	staff, err := f.store.List(ctx, f.admin, true, "", "", "")
	if err != nil || len(staff.Orders) != 2 {
		t.Fatal("staff list", err)
	}
	for _, item := range staff.Orders {
		if item.Staff == nil || item.Staff.CustomerName != "Synthetic Buyer" || item.Title == "" {
			t.Fatalf("staff item %+v", item)
		}
		switch item.ID {
		case paid.Order.ID:
			if item.Staff.AssignedID != f.booster.User.ID || item.Staff.AssignedName != "Synthetic booster" {
				t.Fatalf("assigned name %+v", item.Staff)
			}
		case request.Order.ID:
			if item.Staff.AssignedID != "" || item.Staff.AssignedName != "" {
				t.Fatalf("unassigned request named someone %+v", item.Staff)
			}
		}
	}
	// A customer without a display name is left to the ID reference.
	if _, err = f.auth.client.User.UpdateOneID(f.buyer.User.ID).SetDisplayName("").Save(ctx); err != nil {
		t.Fatal(err)
	}
	if staff, err = f.store.List(ctx, f.admin, true, "", "", ""); err != nil || staff.Orders[0].Staff.CustomerName != "" || staff.Orders[0].Staff.CustomerID != f.buyer.User.ID {
		t.Fatal("missing name invented", err)
	}

	// Booster assignment and earnings lists: service name and route, no buyer identity.
	route := catalog.RankRoute{From: catalog.RankEnd{Rank: "option_18", Label: "Legend II", Units: "3", UnitsDisplay: "3 stars"}, To: catalog.RankEnd{Rank: "option_20", Label: "Mythic"}}
	// The paid order is a fixed package: its work is named from the order's own
	// snapshot (23 November), while service keeps the catalog service name.
	const packageName = "Synthetic package · Synthetic variant"
	if assigned.ServiceName != packageName || assigned.Service != "Synthetic boost" || assigned.RankRoute == nil || *assigned.RankRoute != route {
		t.Fatalf("admin assignment %q %+v", assigned.ServiceName, assigned.RankRoute)
	}
	work, err := f.work.List(ctx, f.booster, "booster", "")
	if err != nil || len(work.Items) != 1 {
		t.Fatal("booster list", err)
	}
	if item := work.Items[0]; item.ServiceName != packageName || item.Service != "Synthetic boost" || item.RankRoute == nil || *item.RankRoute != route {
		t.Fatalf("booster list item %q %+v", item.ServiceName, item.RankRoute)
	}
	earnings, err := f.work.EarningsList(ctx, f.booster, false, "", "", "", "")
	if err != nil || len(earnings.Earnings) != 1 {
		t.Fatal("earnings list", err)
	}
	if item := earnings.Earnings[0]; item.ServiceName != packageName || item.Service != "Synthetic boost" || item.RankRoute == nil || *item.RankRoute != route || item.BoosterName != "" {
		t.Fatalf("earnings item %+v", item)
	}
	adminEarnings, err := f.work.EarningsList(ctx, f.admin, true, "", "", "", "")
	if err != nil || len(adminEarnings.Earnings) != 1 || adminEarnings.Earnings[0].ServiceName != packageName {
		t.Fatalf("admin earnings %+v %v", adminEarnings, err)
	}
	for _, value := range []any{work, earnings} {
		raw, err = json.Marshal(value)
		if err != nil {
			t.Fatal(err)
		}
		for _, private := range []string{f.buyer.User.ID, f.buyer.User.Email, "customer_name", "ordinary customer note"} {
			if strings.Contains(string(raw), private) {
				t.Fatalf("booster view exposes %q: %s", private, raw)
			}
		}
	}
	// Another booster still sees none of this work.
	if other, listErr := f.work.List(ctx, f.second, "booster", ""); listErr != nil || len(other.Items) != 0 {
		t.Fatal("unassigned booster saw work", listErr)
	}
}

// TestAdminAlertsNameTheCustomer covers the 23 November alerts field: admin
// pages carry the normalized display name, never for other portals, and an
// empty or erased name leaves only the user_id reference.
func TestAdminAlertsNameTheCustomer(t *testing.T) {
	f := availabilityDB(t)
	ctx := t.Context()
	if _, err := f.auth.client.User.UpdateOneID(f.buyer.User.ID).SetDisplayName("  Alert \t Buyer ").Save(ctx); err != nil {
		t.Fatal(err)
	}
	f.subscribe(t)
	page, err := f.alerts.StaffList(ctx, f.admin, "", "", "")
	if err != nil || len(page.Subscriptions) != 1 || page.Subscriptions[0].CustomerName != "Alert Buyer" || page.Subscriptions[0].UserID != f.buyer.User.ID {
		t.Fatalf("admin alerts %+v %v", page, err)
	}
	raw, err := json.Marshal(page)
	if err != nil || !strings.Contains(string(raw), `"customer_name":"Alert Buyer"`) || strings.Contains(string(raw), f.buyer.User.Email) {
		t.Fatalf("admin alerts json %s %v", raw, err)
	}
	if _, err = f.alerts.StaffList(ctx, f.buyer, "", "", ""); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("customer read staff alerts", err)
	}
	// Erasure clears the name (the same user write as privacy erasure); the
	// page keeps the reference and invents nothing.
	if _, err = f.auth.client.User.UpdateOneID(f.buyer.User.ID).SetDisplayName("").SetStaffAlias("").SetEmail(f.buyer.User.ID + "@deleted.invalid").Save(ctx); err != nil {
		t.Fatal(err)
	}
	page, err = f.alerts.StaffList(ctx, f.admin, "", "", "")
	if err != nil || len(page.Subscriptions) != 1 || page.Subscriptions[0].CustomerName != "" || page.Subscriptions[0].UserID != f.buyer.User.ID {
		t.Fatalf("erased alerts %+v %v", page, err)
	}
	if raw, err = json.Marshal(page); err != nil || strings.Contains(string(raw), "customer_name") {
		t.Fatalf("erased name serialized %s %v", raw, err)
	}
}

// TestFeaturedPlateFieldsComeFromPublishedData covers the 27 November plate
// fields: a package's climb from its published preset answers, and an account's
// published rank label and skin total from its current listing release.
func TestFeaturedPlateFieldsComeFromPublishedData(t *testing.T) {
	now := time.Now().UTC()
	window := func(p catalog.Promotion) catalog.Promotion {
		p.Enabled, p.StartsAt, p.EndsAt = true, now.Add(-time.Minute), now.Add(time.Hour)
		return p
	}
	t.Run("package", func(t *testing.T) {
		f := orderDB(t)
		c := f.game.Configuration
		c.References = append(c.References, catalog.Reference{Key: "ranks", Label: "Ranks", Kind: "rank", Options: []catalog.Option{{Key: "option_18", Label: "Legend II", Units: 5}, {Key: "option_20", Label: "Mythic", Units: 5}}})
		c.Services[0].Fields = append(c.Services[0].Fields,
			catalog.Field{Key: "from_rank", Label: "Starting rank", Type: "rank", Stage: "estimate", Reference: "ranks"},
			catalog.Field{Key: "from_units", Label: "Current stars", Type: "integer", Unit: "stars", Stage: "estimate", Min: "0", Max: "5", Step: "1"},
			catalog.Field{Key: "to_rank", Label: "Target rank", Type: "rank", Stage: "estimate", Reference: "ranks"},
		)
		c.Services[0].Rules = append(c.Services[0].Rules, catalog.Rule{Key: "climb", Kind: "progression", Message: "Target must advance.", From: "from_rank", To: "to_rank", FromUnits: "from_units"})
		c.Packages[0].Variants[0].PresetAnswers = &catalog.Answers{"from_rank": json.RawMessage(`"option_18"`), "from_units": json.RawMessage(`"3"`), "to_rank": json.RawMessage(`"option_20"`)}
		c.Discovery = &catalog.Discovery{Capabilities: catalog.Capabilities(c, false), Promotions: []catalog.Promotion{
			window(catalog.Promotion{Key: "climb", Title: "Featured climb", Target: "package", Package: c.Packages[0].Key, Variant: c.Packages[0].Variants[0].Key}),
		}}
		saveDiscovery(t, f, c)
		view, err := f.catalog.DiscoveryProjection(t.Context(), f.game.Slug, now)
		if err != nil || len(view.Promotions) != 1 {
			t.Fatalf("promotions %+v %v", view.Promotions, err)
		}
		climb := view.Promotions[0]
		route := catalog.RankRoute{From: catalog.RankEnd{Rank: "option_18", Label: "Legend II", Units: "3", UnitsDisplay: "3 stars"}, To: catalog.RankEnd{Rank: "option_20", Label: "Mythic"}}
		if climb.RankRoute == nil || *climb.RankRoute != route || climb.AccountRank != "" || climb.SkinCount != nil {
			t.Fatalf("package plate %+v", climb)
		}
		raw, err := json.Marshal(climb)
		if err != nil || !strings.Contains(string(raw), `"rank_route":{"from":{"rank":"option_18","label":"Legend II","units":"3","units_display":"3 stars"},"to":{"rank":"option_20","label":"Mythic"}}`) || strings.Contains(string(raw), "account_rank") {
			t.Fatalf("package json %s %v", raw, err)
		}
	})
	t.Run("account", func(t *testing.T) {
		f := resaleDB(t, "consignment")
		ctx := t.Context()
		product := resaleProduct()
		product.Rank = "  Mythical   Glory "
		skins := 42
		product.SkinCount = &skins
		listing, err := f.resale.ChangeListing(ctx, f.base.admin, f.listing.ID, "publish", resale.ListingInput{Version: f.listing.Version, Product: product, PublicReviewed: true})
		if err != nil {
			t.Fatal(err)
		}
		game := f.intake.orderFixture
		c := game.game.Configuration
		c.Discovery = &catalog.Discovery{Capabilities: catalog.Capabilities(c, false), Promotions: []catalog.Promotion{
			window(catalog.Promotion{Key: "account", Title: "Featured account", Target: "account", ListingID: listing.ID, ReleaseID: listing.ReleaseID}),
		}}
		saveDiscovery(t, game, c)
		view, err := game.catalog.DiscoveryProjection(ctx, game.game.Slug, now)
		if err != nil || len(view.Promotions) != 1 {
			t.Fatalf("promotions %+v %v", view.Promotions, err)
		}
		account := view.Promotions[0]
		if account.AccountRank != "Mythical Glory" || account.SkinCount == nil || *account.SkinCount != 42 || account.RankRoute != nil {
			t.Fatalf("account plate %+v", account)
		}
		// Public JSON carries the plate facts and nothing else from the listing.
		raw, err := json.Marshal(account)
		if err != nil || !strings.Contains(string(raw), `"account_rank":"Mythical Glory","skin_count":42`) {
			t.Fatalf("account json %s %v", raw, err)
		}
		for _, private := range []string{product.SaleTerms, product.TransferRequirements, product.Description, product.Region, f.base.buyer.User.Email} {
			if strings.Contains(string(raw), private) {
				t.Fatalf("promotion exposes %q", private)
			}
		}
		// A listing without a published total leaves skin_count out.
		product.SkinCount = nil
		if listing, err = f.resale.ChangeListing(ctx, f.base.admin, listing.ID, "publish", resale.ListingInput{Version: listing.Version, Product: product, PublicReviewed: true}); err != nil {
			t.Fatal(err)
		}
		c.Discovery.Promotions[0].ReleaseID = listing.ReleaseID
		saveDiscovery(t, game, c)
		if view, err = game.catalog.DiscoveryProjection(ctx, game.game.Slug, now); err != nil || len(view.Promotions) != 1 || view.Promotions[0].SkinCount != nil || view.Promotions[0].AccountRank != "Mythical Glory" {
			t.Fatalf("no-total account %+v %v", view.Promotions, err)
		}
	})
}
