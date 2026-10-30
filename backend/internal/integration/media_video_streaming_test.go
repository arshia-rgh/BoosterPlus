//go:build integration

package integration

import (
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/news"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
)

// MEDIA211 (owner decision: warn only): a public video far above the
// streaming advice, or of unreadable length, still publishes and plays; staff
// editors carry its size so they can warn before publication.
func TestHeavyPublicVideosPublishWithWarningsOnly(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	c := f.game.Configuration
	c.Discovery = &catalog.Discovery{}
	for _, service := range []string{"boost", "accounts", "shop", "news"} {
		c.Discovery.Capabilities = append(c.Discovery.Capabilities, catalog.CapabilityPolicy{Service: service, State: "active"})
	}
	saveArtworkGame(t, f, c, true)
	objects := videoObjects(t, f.auth.client)
	store := videoStore(f.auth, objects, &recordingScanner{})
	server := mediaServer(t, f.auth, store.Register)
	m := syntheticMovie(t, movieSpec{size: 2*testVideoChunk + 3})
	articles := articleStore(f)
	for name, duration := range map[string]int64{"heavy": 20, "unknown length": 0} {
		video := readyVideo(t, f.auth, store, f.admin, true, "news", "", m.data)
		executeSQL(t, f.auth.db, "UPDATE media_videos SET duration_ms=? WHERE id=?", duration, video.ID)
		d := articleDefinition()
		d.Slug = "synthetic-" + strings.ReplaceAll(name, " ", "-")
		d.Blocks = append(d.Blocks, videoBlock(video.ID))
		row, err := articles.Create(ctx, f.admin, f.game.ID, d)
		if err != nil {
			t.Fatal(name, err)
		}
		if _, err = articles.Change(ctx, f.admin, row.ID, "publish", news.Change{Version: row.Version, RevisionID: row.RevisionID}); err != nil {
			t.Fatal("a "+name+" video must publish with warnings only", err)
		}
		if got := anonymous(t, server, http.MethodGet, "/api/v1/videos/"+video.ID, map[string]string{"Range": "bytes=0-1"}); got.status != http.StatusPartialContent {
			t.Fatal("the published "+name+" video", got.status)
		}
	}
}

// MEDIA211: the staff listing summary carries the stored size for warnings,
// and a heavy listing video still publishes.
func TestListingVideoSummaryCarriesSizeAndHeavyVideoPublishes(t *testing.T) {
	f := resaleDB(t, "consignment")
	ctx := t.Context()
	admin := f.base.admin
	objects := videoObjects(t, f.base.auth.client)
	store := videoStore(f.base.auth, objects, &recordingScanner{})
	m := syntheticMovie(t, movieSpec{size: 3*testVideoChunk + 11})
	video := readyVideo(t, f.base.auth, store, admin, true, "listing", "", m.data)
	executeSQL(t, f.base.auth.db, "UPDATE media_videos SET duration_ms=20 WHERE id=?", video.ID)
	thumb, _ := listingArtwork(t, f, objects, "account", "ready")
	picture, _ := listingArtwork(t, f, objects, "account", "ready")
	product := resaleProduct()
	product.ThumbnailID, product.PictureIDs, product.VideoID = thumb, []string{picture}, video.ID
	var err error
	if f.listing, err = f.resale.ChangeListing(ctx, admin, f.listing.ID, "save", resale.ListingInput{Version: f.listing.Version, Product: product, PublicReviewed: true}); err != nil {
		t.Fatal(err)
	}
	if f.listing.Video == nil || f.listing.Video.Size != video.Size || f.listing.Video.DurationMS != 20 {
		t.Fatalf("staff video summary must carry size and length %+v", f.listing.Video)
	}
	if _, err = f.resale.ChangeListing(ctx, admin, f.listing.ID, "publish", resale.ListingInput{Version: f.listing.Version, Product: product, PublicReviewed: true}); err != nil {
		t.Fatal("a heavy listing video must publish with warnings only", err)
	}
}

// assertCookielessStream checks the MEDIA211 media-host form of a customer's
// private grant: it plays without cookies, and only for a live session whose
// ID it names with the stream-specific signature.
func assertCookielessStream(t *testing.T, f *authFixture, owner, second *portalClient, secondToken string, seller *identity.Principal, id, cookieGrant string) {
	t.Helper()
	httpServer := owner.server
	get := func(path string) int {
		return anonymous(t, httpServer, http.MethodGet, path, map[string]string{"Range": "bytes=0-1"}).status
	}
	grant := func(c *portalClient) string {
		result := c.json(http.MethodPost, "/api/v1/media/videos/"+id+"/preview", map[string]any{})
		if result.status != http.StatusOK {
			t.Fatal("grant", result.status)
		}
		return decodeJSON[map[string]string](t, result)["stream"]
	}
	download := owner.json(http.MethodPost, "/api/v1/media/videos/"+id+"/download", map[string]any{})
	if download.status != http.StatusOK || decodeJSON[map[string]string](t, download)["stream"] != "" {
		t.Fatal("downloads must stay cookie-bound (M211-E-10)", download.status)
	}
	stream := grant(owner)
	if !strings.HasPrefix(stream, "/api/v1/media/videos/"+id+"/stream?") || !strings.Contains(stream, "&sid="+url.QueryEscape(seller.Session.ID)) {
		t.Fatal("stream grant shape", stream)
	}
	if got := get(stream); got != http.StatusPartialContent {
		t.Fatal("cookieless owner stream", got)
	}
	// The cookie grant carries portal=, which the cookieless route rejects
	// outright; without it, the signature purpose alone must refuse it.
	replayed := strings.Replace(cookieGrant, "/content?", "/stream?", 1) + "&sid=" + url.QueryEscape(seller.Session.ID)
	if got := get(replayed); got != http.StatusBadRequest && got != http.StatusForbidden {
		t.Fatal("cookie grant replayed with its portal selector", got)
	}
	replayed = strings.Replace(replayed, "&portal=customer", "", 1)
	tampered := strings.Replace(stream, "disposition=inline", "disposition=attachment", 1)
	otherSession := f.principal(t, secondToken).Session.ID
	moved := strings.Replace(stream, "sid="+url.QueryEscape(seller.Session.ID), "sid="+url.QueryEscape(otherSession), 1)
	signedAt := func(expires int64) string {
		value := strconv.FormatInt(expires, 10)
		signature := f.service.RequestDigest("media-video-stream", []byte(seller.Session.ID+":"+id+":"+value+":inline"))
		return "/api/v1/media/videos/" + id + "/stream?expires=" + value + "&signature=" + url.QueryEscape(signature) + "&disposition=inline&sid=" + url.QueryEscape(seller.Session.ID)
	}
	for name, path := range map[string]string{
		"cookie signature replayed": replayed,
		"disposition tampered":      tampered,
		"another session named":     moved,
		"expired":                   signedAt(time.Now().Unix() - 1),
		"beyond 15 minutes":         signedAt(time.Now().Unix() + 16*60),
		"no session":                strings.Replace(stream, "&sid="+url.QueryEscape(seller.Session.ID), "", 1),
	} {
		if got := get(path); got != http.StatusForbidden {
			t.Fatal("cookieless stream accepted:", name, got)
		}
	}
	// Revoking the named session ends its stream at once.
	revocable := grant(second)
	if got := get(revocable); got != http.StatusPartialContent {
		t.Fatal("second session stream", got)
	}
	executeSQL(t, f.db, "UPDATE auth_sessions SET revoked_at=NOW(6) WHERE id=?", otherSession)
	if got := get(revocable); got != http.StatusForbidden {
		t.Fatal("a revoked session kept streaming", got)
	}
}
