//go:build integration

package integration

import (
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
)

// MEDIA211: public listing images carry a checksum validator and always
// revalidate, so a browser or shared edge can reuse bytes while withdrawal or
// a new release takes effect on the next request.
func TestListingImagesRevalidateAgainstCurrentPublication(t *testing.T) {
	f := resaleDB(t, "consignment")
	ctx := t.Context()
	admin := f.base.admin
	objects := videoObjects(t, f.base.auth.client)
	store := videoStore(f.base.auth, objects, &recordingScanner{})
	server := mediaServer(t, f.base.auth, store.Register)
	thumb, thumbData := listingArtwork(t, f, objects, "account", "ready")
	picture, _ := listingArtwork(t, f, objects, "account", "ready")
	product := resaleProduct()
	product.ThumbnailID, product.PictureIDs = thumb, []string{picture}
	var err error
	if f.listing, err = f.resale.ChangeListing(ctx, admin, f.listing.ID, "publish", resale.ListingInput{Version: f.listing.Version, Product: product, PublicReviewed: true}); err != nil {
		t.Fatal(err)
	}
	path := accountSlot(f.listing.ID, f.listing.ReleaseID, 0)
	get := func(path, validator string) httpResult {
		headers := map[string]string{}
		if validator != "" {
			headers["If-None-Match"] = validator
		}
		return anonymous(t, server, http.MethodGet, path, headers)
	}
	first := get(path, "")
	sum := sha256.Sum256(thumbData)
	tag := `"` + hex.EncodeToString(sum[:]) + `"`
	if first.status != http.StatusOK || string(first.body) != string(thumbData) || first.header.Get("ETag") != tag || first.header.Get("Cache-Control") != "public, max-age=0, must-revalidate" {
		t.Fatal("public listing image validator and cache policy", first.status, first.header)
	}
	// MEDIA211 follow-up: no Set-Cookie on public bytes or revalidations, so a
	// shared edge may keep them.
	if cookies := first.header.Values("Set-Cookie"); len(cookies) != 0 {
		t.Fatal("public listing image must not set cookies", cookies)
	}
	if head := anonymous(t, server, http.MethodHead, path, nil); head.status != http.StatusOK || len(head.header.Values("Set-Cookie")) != 0 {
		t.Fatal("public listing image HEAD", head.status, head.header.Values("Set-Cookie"))
	}
	for _, validator := range []string{tag, "W/" + tag} {
		if got := get(path, validator); got.status != http.StatusNotModified || len(got.body) != 0 || got.header.Get("ETag") != tag || len(got.header.Values("Set-Cookie")) != 0 {
			t.Fatal("unchanged listing image must revalidate cheaply", validator, got.status)
		}
	}
	if got := get(path, `"other"`); got.status != http.StatusOK || string(got.body) != string(thumbData) {
		t.Fatal("a different validator returns exact bytes", got.status)
	}
	stale := accountSlot(f.listing.ID, "00000000-0000-4000-8000-000000000000", 0)
	if got := get(stale, tag); got.status == http.StatusNotModified || got.status == http.StatusOK {
		t.Fatal("a validator for another release must not revalidate", got.status)
	}
	if f.listing, err = f.resale.ChangeListing(ctx, admin, f.listing.ID, "withdraw", resale.ListingInput{Version: f.listing.Version}); err != nil {
		t.Fatal(err)
	}
	for _, validator := range []string{"", tag, "W/" + tag} {
		if got := get(path, validator); got.status == http.StatusNotModified || got.status == http.StatusOK || got.header.Get("Cache-Control") != "no-store" {
			t.Fatal("a withdrawn listing image was revalidated or served", validator, got.status, got.header.Get("Cache-Control"))
		}
	}
}
