//go:build integration

package integration

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
)

// The storefront renders pages from one address. Its reads count under the
// visitor that it names, so one visitor's limit never closes a page for all
// (card #317).
func TestServerRenderedReadsCountPerVisitor(t *testing.T) {
	f := reviewDB(t)
	mux := http.NewServeMux()
	f.reviews.Register(mux)
	catalog.New(f.auth.client, f.auth.service).Register(mux)
	read := func(path, visitor string) int {
		r := httptest.NewRequestWithContext(t.Context(), http.MethodGet, path, nil)
		r.RemoteAddr = "172.18.0.5:41000"
		r.Header.Set("X-Booster-Proxy-Key", f.auth.cfg.ProxyKey)
		if visitor != "" {
			r.Header.Set("X-Booster-Client-Ip", visitor)
		}
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, r)
		return w.Code
	}
	reviews := "/api/v1/public/reviews/" + f.game.Slug
	discovery := "/api/v1/catalog/games/" + f.game.Slug + "/discovery?metrics=off"
	for _, page := range []struct {
		path     string
		limit    int
		visitors int
	}{{reviews, 600, 601}, {discovery, 60, 100}} {
		for n := range page.visitors {
			if code := read(page.path, fmt.Sprintf("198.18.%d.%d", n/250, n%250+1)); code != http.StatusOK {
				t.Fatal("visitor refused for others' reads", page.path, n, code)
			}
		}
		// One visitor still has a limit, and so have reads that name nobody.
		for _, visitor := range []string{"203.0.113.9", ""} {
			for n := range page.limit {
				if code := read(page.path, visitor); code != http.StatusOK {
					t.Fatal("refused below the limit", page.path, n, code)
				}
			}
			if code := read(page.path, visitor); code != http.StatusTooManyRequests {
				t.Fatal("limit lost", page.path, code)
			}
		}
		if code := read(page.path, "172.18.0.5"); code != http.StatusOK {
			t.Fatal("unnamed reads counted under the storefront's address", page.path, code)
		}
		if code := read(page.path, "203.0.113.10"); code != http.StatusOK {
			t.Fatal("next visitor refused", page.path, code)
		}
	}
}
