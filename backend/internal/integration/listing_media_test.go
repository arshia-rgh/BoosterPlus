//go:build integration

package integration

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"slices"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/mediavideo"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/conversations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/httpapi"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
)

// listingArtwork records a staff artwork row of an exact purpose/state and
// stores its wide rendition in the given private object store.
func listingArtwork(t *testing.T, f *resaleFixture, objects media.Objects, purpose, state string) (string, []byte) {
	t.Helper()
	id := uuid.NewString()
	data := []byte("synthetic sanitized listing rendition " + id)
	sum := sha256.Sum256(data)
	variants := map[string]any{"wide": map[string]any{"width": 1600, "height": 1600, "size": len(data), "checksum": hex.EncodeToString(sum[:]), "content_type": "image/png"}}
	if _, err := f.base.auth.client.Artwork.Create().SetID(id).SetUserID(f.base.admin.User.ID).SetRequestHash(strings.Repeat("c", 64)).SetPurpose(purpose).SetState(state).SetWidth(1600).SetHeight(1600).SetFocusX(50).SetFocusY(50).SetVariants(variants).Save(t.Context()); err != nil {
		t.Fatal(err)
	}
	if err := objects.Put(t.Context(), "artwork/"+id+"/wide", data, "image/png"); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if err := objects.Delete(ctx, "artwork/"+id+"/wide"); err != nil {
			t.Error(err)
		}
	})
	return id, data
}

func accountSlot(listingID, releaseID string, slot int) string {
	return "/api/v1/accounts/" + listingID + "/images/" + strconv.Itoa(slot) + "?release=" + releaseID
}

// MEDIA202 §15 scenario 7: staff-built listing media (thumbnail, pictures,
// video) for seller and PLAYORA listings, public projection and the public
// video route following current publication only.
func TestListingMediaPublicationProjectionAndPublicVideo(t *testing.T) {
	f := resaleDB(t, "consignment")
	ctx := t.Context()
	admin := f.base.admin
	objects := videoObjects(t, f.base.auth.client)
	store := videoStore(f.base.auth, objects, &recordingScanner{})
	server := mediaServer(t, f.base.auth, store.Register)
	m := syntheticMovie(t, movieSpec{size: 3*testVideoChunk + 11})
	processing, err := store.CreateVideo(ctx, admin, true, videoIntent(m.data, media.PurposeListing, ""))
	if err != nil {
		t.Fatal(err)
	}
	video := readyVideo(t, f.base.auth, store, admin, true, media.PurposeListing, "", m.data)
	newsVideo := readyVideo(t, f.base.auth, store, admin, true, media.PurposeNews, "", m.data)
	now := time.Now().UTC()
	sellerVideo, err := f.base.auth.client.MediaVideo.Create().SetUserID(f.base.other.User.ID).SetPurpose(mediavideo.PurposeSeller).SetSubmissionID(f.offer.SubmissionID).SetRequestKey(uuid.NewString()).SetRequestHash(strings.Repeat("d", 64)).SetDeclaredType("video/mp4").SetSize(video.Size).SetChunkCount(video.ChunkCount).SetChunkChecksums(video.ChunkChecksums).SetReceived(video.Received).SetState(mediavideo.StateReady).SetCleanChecksums(video.CleanChecksums).SetCleanManifest(video.CleanManifest).SetExpiresAt(now.Add(time.Hour)).SetBoundAt(now).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	thumb, thumbData := listingArtwork(t, f, objects, "account", "ready")
	first, firstData := listingArtwork(t, f, objects, "account", "ready")
	second, secondData := listingArtwork(t, f, objects, "account", "ready")
	productArt, _ := listingArtwork(t, f, objects, "product", "ready")
	unchecked, _ := listingArtwork(t, f, objects, "account", "pending")
	product := resaleProduct()
	product.ThumbnailID, product.PictureIDs, product.VideoID = thumb, []string{first, second}, processing.ID
	change := func(action string, p resale.Product) (resale.ListingView, error) {
		return f.resale.ChangeListing(ctx, admin, f.listing.ID, action, resale.ListingInput{Version: f.listing.Version, Product: p, PublicReviewed: true})
	}

	// Shape validation: exclusive with the earlier gallery, thumbnail rule, distinct pictures, caps.
	for name, tc := range map[string]struct {
		mutate func(*resale.Product)
		path   string
	}{
		"earlier gallery": {func(p *resale.Product) { p.MediaIDs = []string{uuid.NewString()} }, "product.media_ids"},
		"earlier cover":   {func(p *resale.Product) { p.CoverMediaID = uuid.NewString() }, "product.media_ids"},
		"five pictures": {func(p *resale.Product) {
			p.PictureIDs = []string{first, second, uuid.NewString(), uuid.NewString(), uuid.NewString()}
		}, "product.picture_ids"},
		"thumbnail repeated": {func(p *resale.Product) { p.PictureIDs = []string{thumb} }, "product.picture_ids"},
		"picture repeated":   {func(p *resale.Product) { p.PictureIDs = []string{first, first} }, "product.picture_ids"},
		"no thumbnail":       {func(p *resale.Product) { p.ThumbnailID = "" }, "product.thumbnail_id"},
		"video only":         {func(p *resale.Product) { p.ThumbnailID, p.PictureIDs = "", nil }, "product.thumbnail_id"},
		"video identifier":   {func(p *resale.Product) { p.VideoID = "video" }, "product.video_id"},
	} {
		candidate := product
		candidate.PictureIDs = slices.Clone(product.PictureIDs)
		tc.mutate(&candidate)
		if _, e := change("save", candidate); !mediaIssue(e, tc.path) {
			t.Fatal("invalid listing media saved:", name, e)
		}
	}
	wrongPurpose := product
	wrongPurpose.VideoID = newsVideo.ID
	if _, err = change("save", wrongPurpose); !errors.Is(err, media.ErrInvalid) {
		t.Fatal("a news video was saved on a listing", err)
	}
	// Saving accepts a video that is still processing and records its reference.
	if f.listing, err = change("save", product); err != nil {
		t.Fatal(err)
	}
	if f.listing.Video == nil || f.listing.Video.ID != processing.ID || f.listing.Video.State != "pending" {
		t.Fatalf("draft video state %+v", f.listing.Video)
	}
	if row, e := f.base.auth.client.MediaVideo.Get(ctx, processing.ID); e != nil || row.BoundAt == nil {
		t.Fatal("saving must record the first reference", e)
	}
	// Publication requires ready account artwork and a ready listing video.
	for name, mutate := range map[string]func(*resale.Product){
		"processing video":   func(*resale.Product) {},
		"news video":         func(p *resale.Product) { p.VideoID = newsVideo.ID },
		"seller video":       func(p *resale.Product) { p.VideoID = sellerVideo.ID },
		"missing video":      func(p *resale.Product) { p.VideoID = uuid.NewString() },
		"unchecked artwork":  func(p *resale.Product) { p.VideoID, p.ThumbnailID = video.ID, unchecked },
		"product artwork":    func(p *resale.Product) { p.VideoID, p.PictureIDs = video.ID, []string{productArt} },
		"seller media image": func(p *resale.Product) { p.VideoID, p.PictureIDs = video.ID, []string{uuid.NewString()} },
	} {
		candidate := product
		mutate(&candidate)
		if _, e := change("publish", candidate); !errors.Is(e, resale.ErrConflict) {
			t.Fatal("listing published with unready or foreign media:", name, e)
		}
	}
	if row, e := f.base.auth.client.MediaVideo.Get(ctx, newsVideo.ID); e != nil || row.BoundAt != nil {
		t.Fatal("a refused publication referenced another purpose's video", e)
	}
	product.VideoID = video.ID
	if f.listing, err = change("publish", product); err != nil {
		t.Fatal(err)
	}
	if row, e := f.base.auth.client.MediaVideo.Get(ctx, video.ID); e != nil || row.BoundAt == nil {
		t.Fatal("publication must record the video reference", e)
	}
	if f.listing.Video == nil || f.listing.Video.State != "ready" || f.listing.Video.VideoCodec != "avc1" {
		t.Fatalf("published draft video %+v", f.listing.Video)
	}
	release := f.listing.ReleaseID
	public, err := f.resale.Published(ctx, f.listing.ID)
	if err != nil {
		t.Fatal(err)
	}
	if want := []string{accountSlot(f.listing.ID, release, 0), accountSlot(f.listing.ID, release, 1), accountSlot(f.listing.ID, release, 2)}; !slices.Equal(public.Images, want) || !public.Thumbnail {
		t.Fatal("public images must start with the thumbnail", public.Images)
	}
	if public.Video == nil || public.Video.URL != media.VideoPath(video.ID) || public.Video.DurationMS != 12500 || public.Video.Width != 1920 || public.Video.Height != 1080 {
		t.Fatalf("public video %+v", public.Video)
	}
	if public.Product.ThumbnailID != "" || public.Product.PictureIDs != nil || public.Product.VideoID != "" || len(public.Product.MediaIDs) != 0 || public.Product.CoverMediaID != "" {
		t.Fatal("private media identifiers in the public product")
	}
	raw, err := json.Marshal(public)
	if err != nil {
		t.Fatal(err)
	}
	for _, private := range []string{thumb, first, second, `"thumbnail_id"`, `"picture_ids"`, `"video_id"`, f.offer.SubmissionID, f.base.other.User.ID} {
		if bytes.Contains(raw, []byte(private)) {
			t.Fatal("public listing leaked", private)
		}
	}
	if bytes.Count(raw, []byte(video.ID)) != 1 {
		t.Fatal("the video ID may appear only in its public URL")
	}
	items, _, err := f.resale.Browse(ctx, "", "", "", "", "")
	if err != nil {
		t.Fatal(err)
	}
	listed := false
	for _, item := range items {
		if item.ID == f.listing.ID {
			listed = true
			if item.Video == nil || item.Video.URL != media.VideoPath(video.ID) || !slices.Equal(item.Images, public.Images) || !item.Thumbnail {
				t.Fatal("list projection must carry the thumbnail-first images and the video URL")
			}
		}
	}
	if !listed {
		t.Fatal("published listing missing from browse")
	}
	for slot, want := range [][]byte{thumbData, firstData, secondData} {
		data, kind, e := store.ListingImageContent(ctx, f.listing.ID, slot, release)
		if e != nil || kind != "image/png" || !bytes.Equal(data, want) {
			t.Fatal("seller listing slot must serve staff artwork", slot, e)
		}
	}
	if _, _, err = store.ListingImageContent(ctx, f.listing.ID, 3, release); err == nil {
		t.Fatal("an unpublished slot was served")
	}

	path := media.VideoPath(video.ID)
	clean := cleanVideo(t, objects, video)
	etag := `"` + video.CleanManifest + `"`
	publicGet := func(method string, headers map[string]string) httpResult {
		return anonymous(t, server, method, path, headers)
	}
	assertVideoHeaders(t, publicGet(http.MethodGet, nil), "video/mp4", `inline; filename="video.mp4"`, "public, no-cache", etag)
	assertRangeServing(t, publicGet, clean, etag)
	served := func(want int, why string) {
		t.Helper()
		if got := publicGet(http.MethodGet, map[string]string{"Range": "bytes=0-1"}); got.status != want {
			t.Fatal(why, got.status)
		}
	}
	for _, id := range []string{sellerVideo.ID, newsVideo.ID, processing.ID, uuid.NewString()} {
		if got := anonymous(t, server, http.MethodGet, media.VideoPath(id), nil); got.status != http.StatusNotFound {
			t.Fatal("an unpublished or seller video was public", got.status)
		}
	}
	noVideo := product
	noVideo.VideoID = ""
	if f.listing, err = change("publish", noVideo); err != nil {
		t.Fatal(err)
	}
	served(http.StatusNotFound, "a newer release without the video still served it")
	if public, err = f.resale.Published(ctx, f.listing.ID); err != nil || public.Video != nil || len(public.Images) != 3 {
		t.Fatal("a release without a video must not project one", err)
	}
	if f.listing, err = change("publish", product); err != nil {
		t.Fatal(err)
	}
	served(http.StatusPartialContent, "the republished video")
	if f.listing, err = f.resale.ChangeListing(ctx, admin, f.listing.ID, "withdraw", resale.ListingInput{Version: f.listing.Version}); err != nil {
		t.Fatal(err)
	}
	served(http.StatusNotFound, "a withdrawn listing still served its video")
	if f.listing, err = change("publish", product); err != nil {
		t.Fatal(err)
	}
	served(http.StatusPartialContent, "the republished listing video")

	// PLAYORA inventory uses the same staff-built media rules and slot route.
	own, err := f.resale.CreatePlayoraListing(ctx, admin, playoraInput(f))
	if err != nil {
		t.Fatal(err)
	}
	ownThumb, ownData := listingArtwork(t, f, objects, "account", "ready")
	ownProduct := playoraProduct()
	ownProduct.ThumbnailID, ownProduct.VideoID = ownThumb, video.ID
	if own, err = f.resale.ChangeListing(ctx, admin, own.ID, "publish", resale.ListingInput{Version: own.Version, Product: ownProduct, PublicReviewed: true}); err != nil {
		t.Fatal(err)
	}
	ownPublic, err := f.resale.Published(ctx, own.ID)
	if err != nil || !slices.Equal(ownPublic.Images, []string{accountSlot(own.ID, own.ReleaseID, 0)}) || ownPublic.Video == nil {
		t.Fatal("PLAYORA listing media projection", err)
	}
	if data, _, e := store.ListingImageContent(ctx, own.ID, 0, own.ReleaseID); e != nil || !bytes.Equal(data, ownData) {
		t.Fatal("PLAYORA listing slot must serve its thumbnail", e)
	}
	if detail, e := f.resale.Listing(ctx, admin, own.ID); e != nil || len(detail.Blockers) != 0 {
		t.Fatal("a live PLAYORA listing with ready media has no blockers", e)
	}

	// Reserved and sold listings keep serving their current release's video.
	f.reserve(t)
	served(http.StatusPartialContent, "a reserved listing video")
	executeSQL(t, f.base.auth.db, "UPDATE account_listings SET state='sold' WHERE id=?", f.listing.ID)
	served(http.StatusPartialContent, "a sold listing video")
	// Even a current release that names a seller video never makes it public.
	executeSQL(t, f.base.auth.db, "UPDATE account_listing_releases SET data=JSON_SET(data,'$.video_id',?) WHERE id=?", sellerVideo.ID, f.listing.ReleaseID)
	if got := anonymous(t, server, http.MethodGet, media.VideoPath(sellerVideo.ID), nil); got.status != http.StatusNotFound {
		t.Fatal("a seller video was served through a listing reference", got.status)
	}
}

// MEDIA202 §15 scenario 7 (legacy): seller and PLAYORA listings published with
// the earlier gallery keep identical public URLs, bytes and release JSON.
func TestLegacyListingMediaKeepsBytesAndURLs(t *testing.T) {
	f := resaleDB(t, "consignment")
	ctx := t.Context()
	objects := &memoryObjects{}
	files := media.New(f.base.auth.client, f.base.auth.service, objects, cleanScanner{})
	submission, err := f.intake.intake.Get(ctx, f.base.other, f.offer.SubmissionID, false)
	if err != nil {
		t.Fatal(err)
	}
	a := readyImage(t, f.base.auth, files, f.base.other, submission.ConversationID)
	b := readyImage(t, f.base.auth, files, f.base.other, submission.ConversationID)
	if _, err = supportStore(f.base).Send(ctx, f.base.other, submission.ConversationID, false, conversations.SendInput{RequestKey: uuid.NewString(), Body: "Synthetic screenshots cleared for public review.", Visibility: "public", Attachments: []string{a, b}}); err != nil {
		t.Fatal(err)
	}
	product := resaleProduct()
	product.MediaIDs, product.CoverMediaID = []string{a, b}, b
	if f.listing, err = f.resale.ChangeListing(ctx, f.base.admin, f.listing.ID, "publish", resale.ListingInput{Version: f.listing.Version, Product: product, PublicReviewed: true}); err != nil {
		t.Fatal(err)
	}
	art := accountArtwork(t, f, objects, "account")
	own := f.playoraListing(t, art)
	handler := httpapi.New(f.base.auth.db.PingContext, slog.New(slog.DiscardHandler), false, f.base.auth.service.Register, files.Register)
	for _, tc := range []struct {
		listing, release string
		images           []string
		stored           []string
	}{
		{f.listing.ID, f.listing.ReleaseID, []string{accountSlot(f.listing.ID, f.listing.ReleaseID, 1), accountSlot(f.listing.ID, f.listing.ReleaseID, 0)}, []string{"clean/" + a, "clean/" + b}},
		{own.ID, own.ReleaseID, []string{accountSlot(own.ID, own.ReleaseID, 0)}, []string{"artwork/" + art + "/wide"}},
	} {
		public, e := f.resale.Published(ctx, tc.listing)
		if e != nil || !slices.Equal(public.Images, tc.images) || public.Thumbnail || public.Video != nil {
			t.Fatal("legacy public images changed", public.Images, e)
		}
		raw, e := json.Marshal(public)
		if e != nil {
			t.Fatal(e)
		}
		for _, key := range []string{`"thumbnail"`, `"video"`, `"thumbnail_id"`, `"picture_ids"`, `"video_id"`} {
			if bytes.Contains(raw, []byte(key)) {
				t.Fatal("legacy public listing gained a new media field", key)
			}
		}
		var stored string
		if e = f.base.auth.db.QueryRowContext(ctx, "SELECT CAST(data AS CHAR) FROM account_listing_releases WHERE id=?", tc.release).Scan(&stored); e != nil {
			t.Fatal(e)
		}
		if !strings.Contains(stored, `"media_ids"`) || strings.Contains(stored, "thumbnail_id") || strings.Contains(stored, "picture_ids") || strings.Contains(stored, "video_id") {
			t.Fatal("legacy release JSON changed shape")
		}
		for slot, key := range tc.stored {
			want, getErr := objects.Get(ctx, key)
			if getErr != nil {
				t.Fatal(getErr)
			}
			data, kind, readErr := files.ListingImageContent(ctx, tc.listing, slot, tc.release)
			if readErr != nil || kind != "image/png" || !bytes.Equal(data, want) {
				t.Fatal("legacy listing bytes changed", slot, readErr)
			}
			request := httptest.NewRequestWithContext(ctx, http.MethodGet, accountSlot(tc.listing, tc.release, slot), nil)
			response := httptest.NewRecorder()
			handler.ServeHTTP(response, request)
			if response.Code != http.StatusOK || !bytes.Equal(response.Body.Bytes(), want) || response.Header().Get("Content-Type") != "image/png" || response.Header().Get("Content-Disposition") != `inline; filename="account-image"` || response.Header().Get("Content-Security-Policy") != "default-src 'none'; sandbox" {
				t.Fatal("legacy listing image route changed", response.Code)
			}
		}
	}
}
