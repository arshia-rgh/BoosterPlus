package fazercards

import (
	"context"
	"encoding/json"
	"sync"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// sharedReadTTL bounds how long one account or catalog read may answer other
// products of the same background check. A full pass then makes about one
// read per category instead of three per product, which kept tripping the
// provider's rate limit (31 October 2026). Shared answers are at most this
// old; background evidence records the time of the check, not of the read.
const sharedReadTTL = time.Minute

const sharedReadEntries = 64

type sharedRead struct {
	at       time.Time
	account  *Account
	products []byte
}

// sharedReads caches only successful GET results, and only for callers that
// mark their context with suppliers.WithSharedObservation. Errors are never
// cached, so a failed read is retried by the next product.
type sharedReads struct {
	mu      sync.Mutex
	entries map[string]sharedRead
}

func (s *sharedReads) get(key string, now time.Time) (sharedRead, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	entry, ok := s.entries[key]
	if !ok || now.Sub(entry.at) >= sharedReadTTL || now.Before(entry.at) {
		return sharedRead{}, false
	}
	return entry, true
}

func (s *sharedReads) put(key string, entry sharedRead) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.entries == nil || len(s.entries) >= sharedReadEntries {
		s.entries = map[string]sharedRead{}
	}
	s.entries[key] = entry
}

// checkAccount reads the account for identity and purchase-authority checks,
// sharing a recent read within a background check. Identity and subscription
// are rechecked by the caller on every use.
func (c *Client) checkAccount(ctx context.Context) (Account, error) {
	if !suppliers.SharedObservation(ctx) {
		return c.Account(ctx)
	}
	if entry, ok := c.shared.get("account", c.now()); ok {
		return *entry.account, nil
	}
	account, err := c.Account(ctx)
	if err != nil {
		return Account{}, err
	}
	c.shared.put("account", sharedRead{at: c.now(), account: &account})
	return account, nil
}

// quotePage reads one exact category for a quote. A background check reuses
// a recent successful page; each caller gets its own decoded copy.
func (c *Client) quotePage(ctx context.Context, category suppliers.DiscoveryCategory) ([]suppliers.Product, error) {
	if !suppliers.SharedObservation(ctx) {
		return c.CatalogPage(ctx, category)
	}
	key := "page:" + category.Key
	if entry, ok := c.shared.get(key, c.now()); ok {
		var products []suppliers.Product
		if json.Unmarshal(entry.products, &products) == nil {
			return products, nil
		}
	}
	products, err := c.CatalogPage(ctx, category)
	if err != nil {
		return nil, err
	}
	if raw, e := json.Marshal(products); e == nil {
		c.shared.put(key, sharedRead{at: c.now(), products: raw})
	}
	return products, nil
}
