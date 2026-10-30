//go:build integration

package integration

import (
	"context"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/artwork"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/httpapi"
)

type countedArtworkObjects struct {
	memoryObjects
	reads atomic.Int64
}

func (o *countedArtworkObjects) Get(ctx context.Context, key string) ([]byte, error) {
	o.reads.Add(1)
	return o.memoryObjects.Get(ctx, key)
}

func TestArtworkConditionalReadRechecksPublicationWithoutObjectIO(t *testing.T) {
	f := orderDB(t)
	objects := &countedArtworkObjects{}
	store := artwork.New(f.auth.client, f.auth.service, objects, artworkScanFunc(func(context.Context, []byte) error { return nil }))
	value := uploadArtwork(t, f, store, "game")
	config := f.game.Configuration
	config.Asset, config.AssetAlt = value.Asset, "Synthetic test artwork"
	saveArtworkGame(t, f, config, true)
	handler := httpapi.New(f.auth.db.PingContext, slog.New(slog.DiscardHandler), false, f.auth.service.Register, store.Register)
	request := func(method, path, tag, cookie string) *httptest.ResponseRecorder {
		r := httptest.NewRequestWithContext(t.Context(), method, path, nil)
		r.Header.Set("If-None-Match", tag)
		if cookie != "" {
			r.Header.Set("Cookie", cookie)
		}
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		return w
	}
	read := func(path, tag string) *httptest.ResponseRecorder { return request(http.MethodGet, path, tag, "") }
	first := read(value.Asset, "")
	if first.Code != http.StatusOK || first.Body.Len() == 0 {
		t.Fatal("public image", first.Code)
	}
	// MEDIA211 follow-up: public bytes carry no cookie, so a shared edge may keep
	// them; other identity-protected routes still bind the browser.
	if cookies := first.Header().Values("Set-Cookie"); len(cookies) != 0 {
		t.Fatal("public artwork must not set cookies", cookies)
	}
	if session := read("/api/v1/auth/session", ""); !strings.Contains(strings.Join(session.Header().Values("Set-Cookie"), ";"), "-browser=") {
		t.Fatal("ordinary identity routes must still mint the browser binding", session.Code, session.Header().Values("Set-Cookie"))
	}
	tag, reads := first.Header().Get("ETag"), objects.reads.Load()
	if tag == "" || reads != 1 {
		t.Fatal("missing verified bytes", reads)
	}
	reused := read(value.Asset, tag)
	if reused.Code != http.StatusNotModified || reused.Body.Len() != 0 || objects.reads.Load() != reads || len(reused.Header().Values("Set-Cookie")) != 0 {
		t.Fatal("conditional bytes reread", reused.Code, objects.reads.Load(), reused.Header().Values("Set-Cookie"))
	}
	// MEDIA211: a shared edge may keep public artwork only if every use
	// revalidates here, so publication checks are never bypassed.
	if reused.Header().Get("Cache-Control") != "public, max-age=0, must-revalidate" {
		t.Fatal("public artwork must always revalidate", reused.Header().Get("Cache-Control"))
	}
	if weak := read(value.Asset, "W/"+tag); weak.Code != http.StatusNotModified || objects.reads.Load() != reads {
		t.Fatal("a weakened edge validator must still match", weak.Code)
	}
	if changed := read(value.Asset, `"other-image"`); changed.Code != http.StatusOK || objects.reads.Load() != reads+1 || changed.Body.String() != first.Body.String() {
		t.Fatal("different ETag did not return exact bytes", changed.Code)
	}
	// After the object-read accounting above: HEAD and a lapsed session stay
	// cookie-free too.
	if head := request(http.MethodHead, value.Asset, "", ""); head.Code != http.StatusOK || len(head.Header().Values("Set-Cookie")) != 0 {
		t.Fatal("public artwork HEAD", head.Code, head.Header().Values("Set-Cookie"))
	}
	// A lapsed session must not make a public response clear cookies (an edge
	// may keep or revalidate it for everyone).
	stale := "bp-customer-session=" + strings.Repeat("s", 64) + "; __Host-bp-customer-session=" + strings.Repeat("s", 64)
	if lapsed := request(http.MethodGet, value.Asset, "", stale); lapsed.Code != http.StatusOK || len(lapsed.Header().Values("Set-Cookie")) != 0 {
		t.Fatal("public artwork with a lapsed session", lapsed.Code, lapsed.Header().Values("Set-Cookie"))
	}
	config.Asset = "/catalog-assets/game-mlbb-1536.jpg"
	saveArtworkGame(t, f, config, true)
	for _, validator := range []string{tag, "W/" + tag} {
		if hidden := read(value.Asset, validator); hidden.Code != http.StatusNotFound || hidden.Header().Get("Cache-Control") != "no-store" {
			t.Fatal("cached image survived removal", validator, hidden.Code, hidden.Header().Get("Cache-Control"))
		}
	}
	if private := read("/api/v1/admin/artwork/"+value.ID+"/wide", tag); private.Code != http.StatusUnauthorized && private.Code != http.StatusForbidden {
		t.Fatal("private cached bytes exposed", private.Code)
	}
}
