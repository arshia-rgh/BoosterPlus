//go:build integration && browsertest && loadseed

package integration

import (
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net"
	"os"
	"regexp"
	"testing"
	"time"

	"entgo.io/ent/dialect"
	entsql "entgo.io/ent/dialect/sql"
	"github.com/go-sql-driver/mysql"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
)

// TestLoadSeed fills an already migrated, loopback-only load-test database
// (loadtest/local/README.md) and writes the fixture file the k6 driver reads.
// It never runs in the commit gate: the loadseed tag is set only by that runbook.
func TestLoadSeed(t *testing.T) {
	dsn, out := os.Getenv("LOAD_DATABASE_DSN"), os.Getenv("LOAD_FIXTURE_FILE")
	key, keyErr := hex.DecodeString(os.Getenv("AUTH_KEY"))
	parsed, parseErr := mysql.ParseDSN(dsn)
	if parseErr != nil || keyErr != nil || out == "" {
		t.Fatal("LOAD_DATABASE_DSN, AUTH_KEY and LOAD_FIXTURE_FILE are required")
	}
	if host, _, hostErr := net.SplitHostPort(parsed.Addr); hostErr != nil || host != "127.0.0.1" || parsed.Addr == "127.0.0.1:14000" {
		t.Fatal("the load seed writes only to a dedicated loopback TiDB, never the shared test or a remote database")
	}
	ctx := t.Context()
	db, err := database.Open(ctx, dsn, "test")
	if err != nil {
		t.Fatal(err)
	}
	defer func() {
		if closeErr := db.Close(); closeErr != nil {
			t.Error(closeErr)
		}
	}()
	db.SetMaxOpenConns(16)
	client := ent.NewClient(ent.Driver(entsql.OpenDB(dialect.MySQL, db)))
	cfg := identity.Config{Key: key, ProxyKey: os.Getenv("PROXY_SHARED_KEY"), PublicOrigin: "http://127.0.0.1:5173", TermsVersion: "development-preview-v1", TermsURL: "http://127.0.0.1:5173/terms"}
	service, err := identity.New(client, cfg, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	count := func(name string, fallback int) int {
		var n int
		if _, scanErr := fmt.Sscan(os.Getenv(name), &n); scanErr != nil || n < 1 {
			return fallback
		}
		return n
	}
	now := time.Now().UTC()
	staff, err := client.User.Create().SetPortal(string(identity.PortalAdmin)).SetEmail("load-admin-" + uuid.NewString() + "@fixtures.invalid").SetRole(identity.RoleAdmin).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}

	// One active game carrying every service, plus placeholders like production.
	c := catalogConfig()
	c.Name = "Load game"
	c.Description = "Synthetic game for the local load test."
	c.FAQs = []catalog.FAQ{{Question: "Is this real?", Answer: "No. Synthetic local load-test content."}}
	c.Discovery = &catalog.Discovery{Capabilities: catalog.Capabilities(c, false)}
	for i := range c.Discovery.Capabilities {
		c.Discovery.Capabilities[i].State = "active"
	}
	publish := func(slug string, config catalog.Configuration) *ent.Game {
		row, e := client.Game.Create().SetSlug(slug).SetName(config.Name).SetConfiguration(fixtureDocument(t, config)).Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		release, e := client.CatalogRelease.Create().SetGameID(row.ID).SetVersion(1).SetConfiguration(fixtureDocument(t, config)).SetCreatedBy(staff.ID).Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		if _, e = client.Game.UpdateOneID(row.ID).SetCurrentRelease(release.ID).SetPublished(true).Save(ctx); e != nil {
			t.Fatal(e)
		}
		return row
	}
	suffix := uuid.NewString()[:8]
	game := publish("load-"+suffix, c)
	for i := range 5 {
		placeholder := catalogConfig()
		placeholder.Name = fmt.Sprintf("Load placeholder %d", i+1)
		placeholder.Discovery = &catalog.Discovery{Capabilities: catalog.Capabilities(placeholder, false)}
		publish(fmt.Sprintf("load-placeholder-%d-%s", i+1, suffix), placeholder)
	}

	definition := shopDefinition()
	definition.Asset = "/catalog-assets/game-placeholder.svg"
	variant := definition.Variants[0]
	products := []string{}
	for i := range count("LOAD_PRODUCTS", 200) {
		copyDefinition := definition
		copyDefinition.Title = fmt.Sprintf("Load item %03d", i+1)
		data := fixtureDocument(t, copyDefinition)
		product, e := client.ShopProduct.Create().SetSlug(fmt.Sprintf("load-item-%03d-%s", i+1, suffix)).SetGameID(game.ID).SetGameName(c.Name).SetTitle(copyDefinition.Title).SetDraft(data).SetState("published").Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		release, e := client.ShopProductRelease.Create().SetProductID(product.ID).SetVersion(1).SetData(data).Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		if _, e = client.ShopProduct.UpdateOne(product).SetCurrentRelease(release.ID).Save(ctx); e != nil {
			t.Fatal(e)
		}
		if _, e = client.ShopStock.Create().SetProductID(product.ID).SetReleaseID(release.ID).SetVariantKey(variant.Key).SetEnabled(true).SetLabel(variant.Label).SetRegion(variant.Region).SetPlatform(variant.Platform).SetServer(variant.Server).SetCurrency(variant.Currency).SetUnitAmountMinor(int64(500 + i*7)).SetMinQuantity(variant.MinQuantity).SetMaxQuantity(variant.MaxQuantity).SetTotal(100000).Save(ctx); e != nil {
			t.Fatal(e)
		}
		products = append(products, product.ID)
	}

	listings := []string{}
	for i := range count("LOAD_LISTINGS", 40) {
		product := resaleProduct()
		product.Commission = nil
		product.Title = fmt.Sprintf("Load account %02d", i+1)
		data := fixtureDocument(t, product)
		amount := int64(1000 + i*50)
		row, e := client.AccountListing.Create().SetOrigin(accountlisting.OriginPlayora).SetGameID(game.ID).SetGameName(c.Name).SetSlug(game.Slug).SetState("published").SetDraft(data).SetPublicTitle(product.Title).SetPublicRegion(product.Region).SetPublicRank(product.Rank).SetPublicCurrency("USD").SetPublicAmountMinor(amount).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		release, e := client.AccountListingRelease.Create().SetListingID(row.ID).SetVersion(1).SetData(data).SetCreatedBy(staff.ID).SetCreatedAt(now).Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		if _, e = client.AccountListing.UpdateOneID(row.ID).SetCurrentRelease(release.ID).Save(ctx); e != nil {
			t.Fatal(e)
		}
		listings = append(listings, row.ID)
	}

	articles := []string{}
	for i := range count("LOAD_ARTICLES", 30) {
		d := articleDefinition()
		d.Title = fmt.Sprintf("Load article %02d", i+1)
		d.Slug = fmt.Sprintf("load-article-%02d", i+1)
		d.Asset, d.AssetAlt, d.AssetSource = "/catalog-assets/game-placeholder.svg", "Synthetic editorial artwork", "Isolated fixture artwork."
		id := uuid.NewString()
		revision, e := client.ArticleRevision.Create().SetArticleID(id).SetVersion(1).SetData(fixtureDocument(t, d)).SetTitle(d.Title).SetSlug(d.Slug).SetKind(d.Kind).SetAuthor(d.Author).Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		if _, e = client.Article.Create().SetID(id).SetGameID(game.ID).SetState("published").SetDraftRevision(revision.ID).SetCurrentRevision(revision.ID).SetPublishedAt(now).SetPublicUpdatedAt(now).SetTitle(d.Title).SetKind(d.Kind).SetAuthor(d.Author).Save(ctx); e != nil {
			t.Fatal(e)
		}
		if _, e = client.ArticleSlug.Create().SetGameID(game.ID).SetSlug(d.Slug).SetArticleID(id).SetCreatedAt(now).Save(ctx); e != nil {
			t.Fatal(e)
		}
		articles = append(articles, d.Slug)
	}

	// Customers sign in through the real email challenge; only mail delivery is local.
	store := jobs.New(db)
	codes := regexp.MustCompile(`\b[0-9]{6}\b`)
	type customer struct {
		Token   string `json:"token"`
		Browser string `json:"browser"`
		IP      string `json:"ip"`
	}
	customers := []customer{}
	for i := range count("LOAD_CUSTOMERS", 300) {
		email := fmt.Sprintf("load-customer-%04d-%s@fixtures.invalid", i+1, suffix)
		if _, e := client.User.Create().SetPortal(string(identity.PortalCustomer)).SetEmail(email).SetEmailVerifiedAt(now).SetTermsVersion(cfg.TermsVersion).SetTermsAcceptedAt(now).SetRole(identity.RoleCustomer).Save(ctx); e != nil {
			t.Fatal(e)
		}
		entry := customer{Browser: uuid.NewString() + uuid.NewString(), IP: fmt.Sprintf("10.77.%d.%d", 1+i/250, 1+i%250)}
		challenge, e := service.RequestEmail(ctx, identity.EmailRequest{Portal: identity.PortalCustomer, Email: email, Purpose: "login", Browser: entry.Browser, IP: entry.IP, AcceptTerms: true})
		if e != nil {
			t.Fatal(e)
		}
		sender := &recordingSender{}
		for {
			job, claimErr := store.Claim(ctx)
			if claimErr != nil {
				t.Fatal(claimErr)
			}
			if job == nil {
				break
			}
			if e = service.EmailHandler(sender)(ctx, *job); e != nil {
				t.Fatal(e)
			}
			if e = store.Complete(ctx, job); e != nil {
				t.Fatal(e)
			}
		}
		if len(sender.messages) != 1 {
			t.Fatal("expected exactly one verification mail")
		}
		result, e := service.VerifyEmail(ctx, challenge, codes.FindString(sender.messages[0].Body), entry.Browser, entry.IP, nil, identity.PortalCustomer)
		if e != nil {
			t.Fatal(e)
		}
		entry.Token = result.Token
		customers = append(customers, entry)
	}

	raw, err := json.Marshal(map[string]any{"game": game.Slug, "products": products, "listings": listings, "articles": articles, "customers": customers})
	if err != nil {
		t.Fatal(err)
	}
	// #nosec G703 -- The operator of a local load run names the fixture file; this test is never part of a gate.
	if err = os.WriteFile(out, raw, 0o600); err != nil {
		t.Fatal(err)
	}
}
