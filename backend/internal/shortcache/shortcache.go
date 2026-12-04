// Package shortcache lets one process answer a public, visitor-independent
// read from its last result for a short time. It is never for prices, stock,
// sessions or anything a decision is made on: every instance behind a load
// balancer keeps its own copy, so results may differ between them for ttl.
package shortcache

import (
	"context"
	"sync"
	"time"
)

// Cache keeps one value per key. A nil Cache always loads.
type Cache[T any] struct {
	ttl   time.Duration
	now   func() time.Time
	mu    sync.Mutex
	items map[string]item[T]
}

type item[T any] struct {
	at    time.Time
	value T
}

// New returns a cache whose values are served for ttl after they were loaded.
func New[T any](ttl time.Duration) *Cache[T] {
	return &Cache[T]{ttl: ttl, now: time.Now, items: map[string]item[T]{}}
}

// Get returns the kept value for key or loads it. Errors are never kept.
// Concurrent misses each load once; the last result wins. Callers must treat
// the value as read-only, and must only use keys from a bounded set.
func (c *Cache[T]) Get(ctx context.Context, key string, load func(context.Context) (T, error)) (T, error) {
	if c == nil {
		return load(ctx)
	}
	c.mu.Lock()
	kept, hit := c.items[key]
	c.mu.Unlock()
	if hit && c.now().Sub(kept.at) < c.ttl {
		return kept.value, nil
	}
	value, err := load(ctx)
	if err != nil {
		return value, err
	}
	c.mu.Lock()
	c.items[key] = item[T]{at: c.now(), value: value}
	c.mu.Unlock()
	return value, nil
}
