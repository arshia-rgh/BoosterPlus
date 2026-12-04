package shortcache

import (
	"context"
	"errors"
	"testing"
	"time"
)

func TestGet(t *testing.T) {
	now := time.Unix(0, 0)
	c := New[int](time.Minute)
	c.now = func() time.Time { return now }
	loads := 0
	load := func(context.Context) (int, error) { loads++; return loads, nil }
	ctx := t.Context()
	for _, step := range []struct {
		advance time.Duration
		want    int
	}{{0, 1}, {59 * time.Second, 1}, {time.Second, 2}} {
		now = now.Add(step.advance)
		if got, err := c.Get(ctx, "k", load); err != nil || got != step.want {
			t.Fatalf("after %v: got %d, %v; want %d", step.advance, got, err, step.want)
		}
	}
	if got, err := c.Get(ctx, "other", load); err != nil || got != 3 {
		t.Fatal("keys must not share a value")
	}
	failure := errors.New("down")
	if _, err := c.Get(ctx, "bad", func(context.Context) (int, error) { return 0, failure }); !errors.Is(err, failure) {
		t.Fatal("the load error must be returned")
	}
	if got, err := c.Get(ctx, "bad", load); err != nil || got != 4 {
		t.Fatal("an error must not be kept")
	}
	var none *Cache[int]
	if got, err := none.Get(ctx, "k", load); err != nil || got != 5 {
		t.Fatal("a nil cache must always load")
	}
}
