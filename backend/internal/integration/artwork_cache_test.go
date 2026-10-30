//go:build integration

package integration

import (
	"context"
	"log/slog"
	"net/http"
	"net/http/httptest"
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
	read := func(path, tag string) *httptest.ResponseRecorder {
		r := httptest.NewRequestWithContext(t.Context(), http.MethodGet, path, nil)
		r.Header.Set("If-None-Match", tag)
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		return w
	}
	first := read(value.Asset, "")
	if first.Code != http.StatusOK || first.Body.Len() == 0 {
		t.Fatal("public image", first.Code)
	}
	tag, reads := first.Header().Get("ETag"), objects.reads.Load()
	if tag == "" || reads != 1 {
		t.Fatal("missing verified bytes", reads)
	}
	reused := read(value.Asset, tag)
	if reused.Code != http.StatusNotModified || reused.Body.Len() != 0 || objects.reads.Load() != reads {
		t.Fatal("conditional bytes reread", reused.Code, objects.reads.Load())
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
	config.Asset = "/catalog-assets/game-mlbb-1536.jpg"
	saveArtworkGame(t, f, config, true)
	for _, validator := range []string{tag, "W/" + tag} {
		if hidden := read(value.Asset, validator); hidden.Code != http.StatusNotFound {
			t.Fatal("cached image survived removal", validator, hidden.Code)
		}
	}
	if private := read("/api/v1/admin/artwork/"+value.ID+"/wide", tag); private.Code != http.StatusUnauthorized && private.Code != http.StatusForbidden {
		t.Fatal("private cached bytes exposed", private.Code)
	}
}
