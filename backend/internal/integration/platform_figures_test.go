//go:build integration

package integration

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/paymentreceipt"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/platformstats"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/publicmetrics"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/sitecontent"
)

func TestPlatformFiguresCatalogScopeAndBindings(t *testing.T) {
	ctx := t.Context()
	f := orderDB(t)
	cfg := f.game.Configuration
	cfg.Discovery = &catalog.Discovery{Capabilities: catalog.Capabilities(cfg, false)}
	cfg.Discovery.Capabilities[2].State = "active"
	saveDiscovery(t, f, cfg)
	store := shopStore(f)
	for i, region := range []string{"Brazil", "GLOBAL", "Private draft region"} {
		value := shopDefinition()
		value.Title += " " + region
		value.Variants[0].Region = region
		product, err := store.Create(ctx, f.admin, f.game.ID, value)
		if err != nil {
			t.Fatal(err)
		}
		if i < 2 {
			if _, err = store.Change(ctx, f.admin, product.ID, product.Version, "publish"); err != nil {
				t.Fatal(err)
			}
		}
	}
	// One released account and one historical release for the very same listing.
	data := discoveryDocument(t, resaleProduct())
	listing, err := f.auth.client.AccountListing.Create().SetGameID(f.game.ID).SetGameName(cfg.Name).SetSlug(f.game.Slug).SetOrigin(accountlisting.OriginPlayora).SetDraft(data).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for i := 1; i <= 2; i++ {
		r, e := f.auth.client.AccountListingRelease.Create().SetListingID(listing.ID).SetVersion(i).SetData(data).SetCreatedBy(f.admin.User.ID).Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		if _, e = f.auth.client.AccountListing.UpdateOneID(listing.ID).SetCurrentRelease(r.ID).SetState("published").Save(ctx); e != nil {
			t.Fatal(e)
		}
	}
	now := time.Now().UTC()
	figures := platformstats.New(f.auth.client, store)
	out, err := figures.Read(ctx, f.game.Slug, now)
	if err != nil || out.GameID != f.game.ID || out.ReleaseID != f.game.CurrentRelease || out.OfferFloor != 5 || out.RegionFloor != 1 || !slices.Equal(out.RegionExamples, []string{"Brazil"}) || len(out.Services) != 3 || out.Support24 || out.Activity != nil {
		t.Fatal("incorrect game projection", out, err)
	}
	// Each active service states its own shelf: two shop products, one account.
	if out.ServiceFloors.Boost != 1 || out.ServiceFloors.Shop != 1 || out.ServiceFloors.Accounts != 1 {
		t.Fatal("incorrect service floors", out.ServiceFloors)
	}
	cfg.Discovery.Capabilities[2].State = "paused"
	cfg.Discovery.Capabilities[2].Reason = "Paused for fixture review."
	saveDiscovery(t, f, cfg)
	out, err = figures.Read(ctx, f.game.Slug, now)
	if err != nil || out.ReleaseID != f.game.CurrentRelease || out.OfferFloor != 1 || out.RegionFloor != 0 || len(out.RegionExamples) != 0 || slices.Contains(out.Services, "shop") || out.Support24 {
		t.Fatal("paused shop leaked", out, err)
	}
	if out.ServiceFloors.Shop != 0 || out.ServiceFloors.Accounts != 1 {
		t.Fatal("paused shop kept its floor", out.ServiceFloors)
	}
	if _, err = f.auth.client.Game.UpdateOneID(f.game.ID).SetPaused(true).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = figures.Read(ctx, f.game.Slug, now); !errors.Is(err, sql.ErrNoRows) {
		t.Fatal("paused game advertised", err)
	}
	if _, err = figures.Read(ctx, "missing-game", now); !errors.Is(err, sql.ErrNoRows) {
		t.Fatal("unknown game inherited global counts", err)
	}
	global, err := figures.Read(ctx, "", now)
	if err != nil || global.GameID != "" || global.OfferFloor != 0 || global.RegionFloor != 0 || len(global.Services) != 0 || global.Support24 || global.Activity != nil {
		t.Fatal("paused game or absent policy surfaced", global, err)
	}
	// Only approved terms may turn on support hours; writing a draft cannot.
	owner := privacyOwner(t, f)
	legal := sitecontent.New(f.auth.client, f.auth.service, func() time.Time { return now })
	coverage := map[string]any{"text": "These are synthetic terms for an isolated proof. Our support is available 24/7."}
	policy, err := legal.Save(ctx, owner, "legal", sitecontent.Input{Data: coverage})
	if err != nil {
		t.Fatal(err)
	}
	global, err = figures.Read(ctx, "", now)
	if err != nil || global.Support24 {
		t.Fatal("draft support policy disclosed", err)
	}
	_, err = legal.Save(ctx, owner, "legal", sitecontent.Input{Version: policy.Version, Label: "figures-support", Data: coverage, Publish: true})
	if err != nil {
		t.Fatal(err)
	}
	global, err = figures.Read(ctx, "", now)
	if err != nil || !global.Support24 {
		t.Fatal("published support policy missing", err)
	}
	// The same published site fact reaches an active game's projection.
	if _, err = f.auth.client.Game.UpdateOneID(f.game.ID).SetPaused(false).Save(ctx); err != nil {
		t.Fatal(err)
	}
	out, err = figures.Read(ctx, f.game.Slug, now)
	if err != nil || !out.Support24 || out.Activity != nil {
		t.Fatal("published support policy missing from the game", out, err)
	}
	if _, err = f.auth.client.Game.UpdateOneID(f.game.ID).SetPaused(true).Save(ctx); err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	figures.Register(f.auth.service)(mux)
	f.catalog.Register(mux)
	f.auth.service.Register(mux)
	w := httptest.NewRecorder()
	mux.ServeHTTP(w, httptest.NewRequestWithContext(ctx, "GET", "/api/v1/site/figures", nil))
	if w.Code != 200 || w.Header().Get("Cache-Control") != "no-store" || !strings.Contains(w.Body.String(), `"services":[]`) || !strings.Contains(w.Body.String(), `"region_examples":[]`) {
		t.Fatal(w.Code, w.Body.String())
	}
	if _, err = f.auth.client.Game.UpdateOneID(f.game.ID).SetPaused(false).Save(ctx); err != nil {
		t.Fatal(err)
	}
	w = httptest.NewRecorder()
	mux.ServeHTTP(w, httptest.NewRequestWithContext(ctx, "GET", "/api/v1/catalog/games/"+f.game.Slug+"/discovery?metrics=off", nil))
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"metrics":[]`) {
		t.Fatal("discovery opt-out", w.Code, w.Body.String())
	}
}

func TestPlatformFiguresActivityThresholds(t *testing.T) {
	ctx := t.Context()
	f := orderDB(t)
	f.auth.alerts.seeded = []string{"completed", "case"}
	now := time.Now().UTC().Truncate(time.Second)
	content := sitecontent.New(f.auth.client, f.auth.service, func() time.Time { return now })
	home := sitecontent.Home{Headline: "Fixture", Accent: "Catalog", Description: "Isolated public figures.", StartRank: "A", EndRank: "B", SceneDescription: "Approved fixture.", Artwork: "ascension", FAQs: []sitecontent.FAQ{}, Featured: []sitecontent.Featured{}, Metrics: &publicmetrics.Policy{WindowDays: 30, MinimumSample: 5, MaximumAgeSecs: 120}}
	draft, err := content.Save(ctx, f.admin, "home", sitecontent.Input{Data: discoveryDocument(t, home)})
	if err != nil {
		t.Fatal(err)
	}
	figures := platformstats.New(f.auth.client, shopStore(f))
	read := func() *platformstats.Activity {
		t.Helper()
		out, e := figures.Read(ctx, "", now)
		if e != nil {
			t.Fatal(e)
		}
		return out.Activity
	}
	add := func(kind order.Kind, userID, action string, when time.Time) *ent.Order {
		t.Helper()
		client := f.auth.client
		o, e := client.Order.Create().SetUserID(userID).SetGameID(f.game.ID).SetGameName("Fixture").SetSlug(f.game.Slug).SetService("fixture").SetKind(kind).SetRequestKey(uuid.NewString()).SetRequestHash(strings.Repeat("a", 64)).SetState(order.StateCompleted).SetAnswers(map[string]any{}).SetSnapshot(map[string]any{}).SetEstimate(map[string]any{}).SetTermsVersion("fixture").Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		contract, e := client.OrderContract.Create().SetOrderID(o.ID).SetActiveOrderID(o.ID).SetUserID(userID).SetGameID(f.game.ID).SetPaymentState(ordercontract.PaymentStateSettled).SetData(map[string]any{}).Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		o, e = client.Order.UpdateOneID(o.ID).SetCurrentContract(contract.ID).Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		receipt, e := client.PaymentReceipt.Create().SetRecordID(uuid.NewString()).SetAttemptID(uuid.NewString()).SetOrderID(o.ID).SetUserID(userID).SetCurrency("USD").SetNetwork("fixture").SetAmount("1").SetState("confirmed").SetObservationID(uuid.NewString()).SetCreatedAt(when).SetUpdatedAt(when).Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		_, e = client.PaymentAllocation.Create().SetOrderID(o.ID).SetReceiptID(receipt.ID).SetContractID(contract.ID).SetCurrency("USD").SetAmountMinor("100").SetCryptoAmount("1").SetCreatedAt(when).Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		for v := 1; v <= 2; v++ {
			_, e = client.OrderEvent.Create().SetOrderID(o.ID).SetVersion(v).SetAction(action).SetActorID(f.admin.User.ID).SetActorRole("admin").SetCreatedAt(when).Save(ctx)
			if e != nil {
				t.Fatal(e)
			}
		}
		return o
	}
	start := now.AddDate(0, 0, -30)
	for _, k := range []order.Kind{order.KindCustom, order.KindPackage, order.KindShop, order.KindAccount, order.KindShop} {
		action := "approve_completion"
		if k == order.KindAccount {
			action = "account_acknowledge"
		}
		add(k, f.buyer.User.ID, action, start)
	}
	if a := read(); a != nil {
		t.Fatal("draft policy authorized counts", a)
	}
	_, err = content.Save(ctx, f.admin, "home", sitecontent.Input{Version: draft.Version, Publish: true, Data: draft.Data, Label: "public-figures-fixture"})
	if err != nil {
		t.Fatal(err)
	}
	a := read()
	if a == nil || a.OrdersFloor != 5 || a.CustomersFloor != 0 || a.WindowDays != 30 || !a.StaleAt.Equal(now.Add(120*time.Second)) {
		t.Fatal("small buyer population or duplicate events", a)
	}
	// Four new buyers take both samples to their earned thresholds: nine orders, five buyers.
	for range 4 {
		add(order.KindCustom, uuid.NewString(), "approve_completion", start)
	}
	if a = read(); a == nil || a.OrdersFloor != 5 || a.CustomersFloor != 5 {
		t.Fatal("independent customer watermark", a)
	}
	// None of these may move the order watermark from 5+ to 10+.
	add(order.KindAccount, uuid.NewString(), "approve_completion", start)
	add(order.KindShop, uuid.NewString(), "approve_completion", now)
	add(order.KindShop, uuid.NewString(), "approve_completion", start.Add(-time.Second))
	disputed := add(order.KindCustom, uuid.NewString(), "approve_completion", start)
	_, err = f.auth.client.ServiceCase.Create().SetRequestHash(strings.Repeat("a", 64)).SetOrderID(disputed.ID).SetActiveOrderID(disputed.ID).SetUserID(disputed.UserID).SetKind("dispute").SetPolicy(map[string]any{}).SetPreviousState("completed").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	refunded := add(order.KindShop, uuid.NewString(), "approve_completion", start)
	_, err = f.auth.client.MoneyTransfer.Create().SetKind("refund").SetRequestHash(strings.Repeat("b", 64)).SetCaseID(uuid.NewString()).SetReceiptID(uuid.NewString()).SetOrderID(refunded.ID).SetUserID(refunded.UserID).SetAccount("fixture").SetCurrency("usdt").SetNetwork("tron").SetAmount("1").SetTerms("Isolated confirmed refund").SetRecipient(map[string]any{}).SetState("confirmed").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	reversed := add(order.KindPackage, uuid.NewString(), "approve_completion", start)
	_, err = f.auth.client.PaymentReceipt.Update().Where(paymentreceipt.OrderIDEQ(reversed.ID)).SetState("reversed").Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if a = read(); a == nil || a.OrdersFloor != 5 || a.CustomersFloor != 5 {
		t.Fatal("ineligible evidence counted", a)
	}
	raw, err := json.Marshal(a)
	if err != nil || strings.Contains(string(raw), f.buyer.User.ID) || strings.Contains(string(raw), "sample_size") {
		t.Fatal("raw evidence leaked", err)
	}
}
