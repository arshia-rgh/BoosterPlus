//go:build integration && browsertest

package integration

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http/httptest"
	"os"

	"strings"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/artwork"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/availability"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/conversations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/httpapi"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/news"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/notifications"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/operations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/platformstats"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/privacy"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/reports"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/reviews"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/sitecontent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/submissions"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

// TestBrowserEnvironment runs only through the frontend gate, with a private temporary ready/stop directory.
// Fixtures never introduce authentication bypasses into the production server or API.
func TestBrowserEnvironment(t *testing.T) {
	directory := os.Getenv("BROWSER_TEST_DIRECTORY")
	if directory == "" {
		t.Fatal("BROWSER_TEST_DIRECTORY is required")
	}
	directoryRoot, rootErr := os.OpenRoot(directory)
	if rootErr != nil {
		t.Fatal(rootErr)
	}
	defer func() {
		if closeErr := directoryRoot.Close(); closeErr != nil {
			t.Error(closeErr)
		}
	}()
	f := authDB(t, nil)
	f.cfg.PublicOrigin = "http://127.0.0.1:4173"
	f.cfg.SMTPHost = "127.0.0.1"
	f.cfg.SMTPPort = 1025
	f.cfg.SMTPFrom = "test@boosterplus.test"
	f.cfg.SMTPPlaintext = true
	service, err := identity.New(f.client, f.cfg, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	sender, err := identity.NewSMTP(f.cfg)
	if err != nil {
		t.Fatal(err)
	}
	fixtures := map[string]string{}
	for _, project := range []string{"desktop", "mobile"} {
		for _, role := range []string{"operationsadmin", "reportsadmin", "newseditor", "shopmarketing", "shopbuyer", "shopworker", "shopadmin", "contentowner", "resaleseller", "resalebuyer", "payadmin", "paybuyer", "customer", "booster", "administrator", "owner", "target", "catalog", "mediaeditor", "orders", "orderadmin", "orderother", "supportadmin", "supportbuyer", "supportother", "workadmin", "workbuyer", "workbooster", "workother", "worksecond", "seller", "selleradmin", "sellerother", "languagebuyer", "staffowner", "staffcustomer", "withdrawadmin", "withdrawcustomer", "withdrawbooster"} {
			email := strings.ToLower(role + "-" + project + "-" + rand.Text() + "@example.test")
			accountRole := func() string {
				if role == "workbooster" || role == "worksecond" || role == "withdrawbooster" {
					return "booster"
				}
				if role == "operationsadmin" || role == "reportsadmin" || role == "newseditor" || role == "mediaeditor" || role == "shopmarketing" || role == "shopadmin" || role == "selleradmin" || role == "workadmin" || role == "catalog" || role == "orderadmin" || role == "supportadmin" || role == "withdrawadmin" {
					return "administrator"
				}
				if role == "shopworker" || role == "payadmin" || role == "contentowner" || role == "staffowner" {
					return "owner"
				}
				if role == "shopbuyer" || role == "resaleseller" || role == "resalebuyer" || role == "paybuyer" || role == "seller" || role == "sellerother" || role == "workbuyer" || role == "workother" || role == "target" || role == "orders" || role == "orderother" || role == "supportbuyer" || role == "supportother" || role == "languagebuyer" || role == "staffcustomer" || role == "withdrawcustomer" {
					return "customer"
				}
				return role
			}()
			portal := identity.PortalCustomer
			switch accountRole {
			case identity.RoleBooster:
				portal = identity.PortalBooster
			case identity.RoleAdmin, identity.RoleOwner:
				portal = identity.PortalAdmin
			}
			account, createErr := f.client.User.Create().SetPortal(string(portal)).SetEmail(email).SetEmailVerifiedAt(time.Now()).SetTermsVersion("test-v1").SetTermsAcceptedAt(time.Now()).SetRole(accountRole).Save(t.Context())
			if createErr != nil {
				t.Fatal(createErr)
			}
			fixtures[project+"_"+role] = email
			fixtures[project+"_"+role+"_id"] = account.ID
		}
	}
	objects := mediaObjects(t, f.client)
	files := media.New(f.client, service, objects, media.Clamd{Network: "tcp", Address: "127.0.0.1:13310"})
	seedBrowserMedia(t, f, files, fixtures)
	seedBrowserChat(t, f, fixtures)
	seedBrowserFulfillment(t, f, fixtures)
	seedBrowserDiscovery(t, f, fixtures)
	seedBrowserOperations(t, f, fixtures)
	seedBrowserPayments(t, f, fixtures)
	seedBrowserWithdrawals(t, f, fixtures)
	seedBrowserShop(t, f, fixtures)
	seedBrowserNews(t, f, fixtures)
	ring, ringErr := vault.NewKeyring("v1", map[string][]byte{"v1": vaultKey(t)})
	if ringErr != nil {
		t.Fatal(ringErr)
	}
	execution, executionErr := fulfillment.New(f.client, service, ring, nil)
	if executionErr != nil {
		t.Fatal(executionErr)
	}
	notices, noticeErr := notifications.New(f.client, service, f.cfg.PublicOrigin)
	if noticeErr != nil {
		t.Fatal(noticeErr)
	}
	alerts, alertErr := availability.New(f.client, service, f.cfg.PublicOrigin, nil)
	if alertErr != nil {
		t.Fatal(alertErr)
	}
	seedBrowserStaffPages(t, f, service, fixtures)
	art := artwork.New(f.client, service, objects, media.Clamd{Network: "tcp", Address: "127.0.0.1:13310"})
	finance := payments.New(f.client, service, &browserPaymentProvider{newPaymentProvider(t)}, "fixture:browser-fixture", true, nil).ConfigureOutgoing(&browserOutgoingProvider{outgoingFixture: &outgoingFixture{}}, true)
	shopStore := shop.New(f.client, service, nil)
	server := httptest.NewServer(httpapi.New(f.db.PingContext, slog.New(slog.DiscardHandler), false, news.New(f.client, service, nil).Register, resale.New(f.client, service, ring, nil).Register, shopStore.Register, platformstats.New(f.client, shopStore).Register(service), finance.Register, service.Register, catalog.New(f.client, service).Register, orders.New(f.client, service, nil).Register, conversations.NewWithVault(f.client, service, ring, nil).Register, notices.Register, files.Register, art.Register, execution.Register, submissions.New(f.client, service, nil).Register, reviews.New(f.client, service, nil).Register, operations.New(f.client, service, nil).Register, alerts.Register, reports.New(service, nil).Register, privacy.New(f.client, service, nil).Register, sitecontent.New(f.client, service, nil).Register))
	defer server.Close()
	work, cancel := context.WithCancel(t.Context())
	defer cancel()
	done := make(chan error, 1)
	go func() {
		done <- jobs.Run(work, jobs.New(f.db), map[string]jobs.Handler{"payments.payout": finance.RefundHandler(), "payments.seller_obligation": finance.SellerObligationHandler(), "payments.refund": finance.RefundHandler(), "payments.outgoing_reconcile": finance.OutgoingHandler(), "payments.invoice": finance.InvoiceHandler(), "payments.wallet_invoice": finance.WalletInvoiceHandler(), "payments.reconcile": finance.ReconcileHandler(), "availability.changed": alerts.ChangedHandler(), "availability.fanout": alerts.FanoutHandler(), "availability.email": alerts.EmailHandler(sender), "system.ping": func(context.Context, jobs.Job) error { return nil }, "identity.email": service.EmailHandler(sender), "activity.email": notices.EmailHandler(sender), "media.scan": files.ScanHandler(), "media.video": files.VideoHandler()}, slog.New(slog.DiscardHandler))
	}()
	defer func() {
		cancel()
		if workerErr := <-done; workerErr != nil {
			t.Error(workerErr)
		}
	}()
	data, err := json.Marshal(map[string]any{"api_origin": server.URL, "proxy_key": f.cfg.ProxyKey, "fixtures": fixtures})
	if err != nil {
		t.Fatal(err)
	}
	if err = directoryRoot.WriteFile("ready.json", data, 0600); err != nil {
		t.Fatal(err)
	}
	timeout := time.NewTimer(10 * time.Minute)
	defer timeout.Stop()
	tick := time.NewTicker(200 * time.Millisecond)
	defer tick.Stop()
	for {
		select {
		case <-timeout.C:
			t.Fatal("browser tests did not stop environment")
		case <-t.Context().Done():
			return
		case <-tick.C:
			if _, statErr := directoryRoot.Stat("stop"); statErr == nil {
				return
			} else if !errors.Is(statErr, os.ErrNotExist) {
				t.Fatal(statErr)
			}
		}
	}
}

// seedBrowserStaffPages prepares the staff pages journeys (card #573): each
// project's staff-pages customer gets one active availability subscription,
// on an unpublished fixture game, for the Alerts suppress journey, and the
// customer directory gets more than one page (50) of customers for its pager.
func seedBrowserStaffPages(t *testing.T, f *authFixture, service *identity.Service, fixtures map[string]string) {
	t.Helper()
	ctx := t.Context()
	for range 51 {
		if _, err := f.client.User.Create().SetPortal(string(identity.PortalCustomer)).SetEmail("directory-" + strings.ToLower(rand.Text()) + "@example.test").SetEmailVerifiedAt(time.Now()).SetTermsVersion("test-v1").SetTermsAcceptedAt(time.Now()).SetRole("customer").Save(ctx); err != nil {
			t.Fatal(err)
		}
	}
	for _, project := range []string{"desktop", "mobile"} {
		c := catalogConfig()
		c.Name = "Staff alerts fixture game"
		g, err := f.client.Game.Create().SetSlug("staff-alerts-" + project + "-" + strings.ToLower(rand.Text())).SetName(c.Name).SetConfiguration(fixtureDocument(t, c)).Save(ctx)
		if err != nil {
			t.Fatal(err)
		}
		target, err := f.client.AvailabilityTarget.Create().SetGameID(g.ID).SetSlug(g.Slug).SetPackageKey("staff-alerts").SetVariantKey("fixture").SetAvailable(false).SetCycle(0).Save(ctx)
		if err != nil {
			t.Fatal(err)
		}
		email := fixtures[project+"_staffcustomer"]
		if _, err = f.client.AvailabilitySubscription.Create().SetUserID(fixtures[project+"_staffcustomer_id"]).SetTargetID(target.ID).SetVersion(1).SetState("active").SetEmailFingerprint(service.RequestDigest("availability-email", []byte(email))).SetLastCycle(0).SetConsentVersion(availability.ConsentVersion).SetSuppressionReason("").Save(ctx); err != nil {
			t.Fatal(err)
		}
	}
}
