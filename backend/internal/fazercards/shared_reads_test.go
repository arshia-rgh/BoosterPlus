package fazercards

import (
	"context"
	"errors"
	"net/http"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func countingQuoteClient(t *testing.T, fail *atomic.Bool) (*Client, *atomic.Int32, *atomic.Int32) {
	t.Helper()
	var accounts, pages atomic.Int32
	client := accountFixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		if fail.Load() {
			w.WriteHeader(http.StatusTooManyRequests)
			return
		}
		switch r.URL.Path {
		case "/api/v2/me":
			accounts.Add(1)
			reply(t, w, accountBody)
		case "/api/v2/topups/offers":
			pages.Add(1)
			reply(t, w, topupQuoteBody)
		default:
			t.Error("unexpected read", r.URL.Path)
		}
	}, false)
	return client, &accounts, &pages
}

func TestBackgroundQuotesShareOneAccountAndCatalogRead(t *testing.T) {
	reviewed := reviewedQuoteFixture(t, topupQuoteBody, TopUp)
	var fail atomic.Bool
	client, accounts, pages := countingQuoteClient(t, &fail)
	now := time.Date(2026, time.October, 31, 6, 0, 0, 0, time.UTC)
	client.now = func() time.Time { return now }
	shared := suppliers.WithSharedObservation(t.Context())
	for range 5 {
		if quote, err := client.QuoteOffer(shared, reviewed, "86", "1"); err != nil || quote.TotalCost != "1.2345" {
			t.Fatal(err)
		}
	}
	// One account read and one catalog page for five products, instead of
	// fifteen reads.
	if accounts.Load() != 1 || pages.Load() != 1 {
		t.Fatal("background quotes did not share reads", accounts.Load(), pages.Load())
	}
	now = now.Add(sharedReadTTL)
	if _, err := client.QuoteOffer(shared, reviewed, "86", "1"); err != nil || accounts.Load() != 2 || pages.Load() != 2 {
		t.Fatal("expired shared read was reused", err, accounts.Load(), pages.Load())
	}
}

func TestCheckoutQuotesAlwaysReadFresh(t *testing.T) {
	reviewed := reviewedQuoteFixture(t, topupQuoteBody, TopUp)
	var fail atomic.Bool
	client, accounts, pages := countingQuoteClient(t, &fail)
	if _, err := client.QuoteOffer(suppliers.WithSharedObservation(t.Context()), reviewed, "86", "1"); err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if _, err := client.QuoteOffer(t.Context(), reviewed, "86", "1"); err != nil {
			t.Fatal(err)
		}
	}
	if accounts.Load() != 5 || pages.Load() != 3 {
		t.Fatal("checkout quote reused a background read", accounts.Load(), pages.Load())
	}
}

func TestFailedBackgroundReadsAreNotShared(t *testing.T) {
	reviewed := reviewedQuoteFixture(t, topupQuoteBody, TopUp)
	var fail atomic.Bool
	fail.Store(true)
	client, accounts, pages := countingQuoteClient(t, &fail)
	shared := suppliers.WithSharedObservation(t.Context())
	if _, err := client.QuoteOffer(shared, reviewed, "86", "1"); !errors.Is(err, ErrRateLimited) {
		t.Fatal("rate limit not reported", err)
	}
	fail.Store(false)
	if quote, err := client.QuoteOffer(shared, reviewed, "86", "1"); err != nil || quote.TotalCost != "1.2345" || accounts.Load() != 1 || pages.Load() != 1 {
		t.Fatal("a failed read was cached", err, accounts.Load(), pages.Load())
	}
}

func TestSharedPagesAreIndependentCopies(t *testing.T) {
	var fail atomic.Bool
	client, _, pages := countingQuoteClient(t, &fail)
	category := suppliers.DiscoveryCategory{Key: sourceKey(string(TopUp), "mlbb"), Family: string(TopUp), NativeID: "mlbb"}
	ctx := suppliers.WithSharedObservation(context.Background())
	first, err := client.quotePage(ctx, category)
	if err != nil || len(first) != 1 {
		t.Fatal(err)
	}
	first[0].Offers[0].Cost = "999"
	second, err := client.quotePage(ctx, category)
	if err != nil || pages.Load() != 1 || second[0].Offers[0].Cost != "1.2345" {
		t.Fatal("shared page was mutated or reread", err, pages.Load())
	}
}

func TestMissingProductIsUnavailableNotAFailedCheck(t *testing.T) {
	reviewed := reviewedQuoteFixture(t, topupQuoteBody, TopUp)
	body := `{"ok":true,"kind":"topup","category_id":"mlbb","name":"Mobile Legends","note":"Global excluding Indonesia","offers":[],"fields":[{"key":"player_id","label":"Player ID","type":"text"}]}`
	client := fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, body) })
	quote, err := client.QuoteOffer(t.Context(), reviewed, "86", "1")
	if !errors.Is(err, suppliers.ErrUnavailable) || quote.Connection != suppliers.FazerProduction || quote.MerchantID != client.MerchantID() || quote.Product.ID != reviewed.ID || quote.Offer.ID != "86" || quote.Offer.Available {
		t.Fatal("missing product was not reported as this exact offer being unavailable", quote, err)
	}
}

// Worker lanes run supplier jobs side by side (card #320); the shared read
// cache must stay race-free and give correct quotes under concurrent use. It
// does not coalesce simultaneous misses, so the read count is only bounded.
func TestConcurrentBackgroundQuotesAreRaceFree(t *testing.T) {
	reviewed := reviewedQuoteFixture(t, topupQuoteBody, TopUp)
	var fail atomic.Bool
	client, accounts, _ := countingQuoteClient(t, &fail)
	now := time.Date(2026, time.October, 31, 6, 0, 0, 0, time.UTC)
	client.now = func() time.Time { return now }
	shared := suppliers.WithSharedObservation(t.Context())
	var quotes sync.WaitGroup
	for range 8 {
		quotes.Go(func() {
			if quote, err := client.QuoteOffer(shared, reviewed, "86", "1"); err != nil || quote.TotalCost != "1.2345" {
				t.Error("concurrent quote", err)
			}
		})
	}
	quotes.Wait()
	if accounts.Load() < 1 || accounts.Load() > 8 {
		t.Fatal("unexpected account reads", accounts.Load())
	}
}
