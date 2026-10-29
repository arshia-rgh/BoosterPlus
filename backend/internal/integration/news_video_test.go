//go:build integration

package integration

import (
	"errors"
	"net/http"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/news"
)

func newsIssue(err error, path string) bool {
	var invalid *news.Invalid
	if !errors.As(err, &invalid) {
		return false
	}
	for _, issue := range invalid.Issues {
		if issue.Path == path {
			return true
		}
	}
	return false
}

func videoBlock(id string) news.Block {
	return news.Block{Kind: "video", URL: media.VideoPath(id), Alt: "Synthetic highlight clip", Source: "Original synthetic fixture recording.", Text: "Fixture caption"}
}

// MEDIA202 §15 scenario 8: article video blocks require a ready news video to
// publish; the public video route follows the current publication and the
// game's news availability.
func TestNewsVideoBlocksPublicationAndVisibility(t *testing.T) {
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
	processing, err := store.CreateVideo(ctx, f.admin, true, videoIntent(m.data, media.PurposeNews, ""))
	if err != nil {
		t.Fatal(err)
	}
	video := readyVideo(t, f.auth, store, f.admin, true, media.PurposeNews, "", m.data)
	listingVideo := readyVideo(t, f.auth, store, f.admin, true, media.PurposeListing, "", m.data)
	articles := articleStore(f)
	d := articleDefinition()
	d.Blocks = append(d.Blocks, videoBlock(processing.ID))
	row, err := articles.Create(ctx, f.admin, f.game.ID, d)
	if err != nil {
		t.Fatal("saving must accept a video that is still processing", err)
	}
	if saved, e := f.auth.client.MediaVideo.Get(ctx, processing.ID); e != nil || saved.BoundAt == nil {
		t.Fatal("saving must record the first reference", e)
	}
	if _, err = articles.Change(ctx, f.admin, row.ID, "publish", news.Change{Version: row.Version, RevisionID: row.RevisionID}); !newsIssue(err, "blocks.2.url") {
		t.Fatal("an unready video was published", err)
	}
	wrong := articleDefinition()
	wrong.Blocks = append(wrong.Blocks, videoBlock(listingVideo.ID))
	if _, err = articles.Save(ctx, f.admin, row.ID, row.Version, wrong); !newsIssue(err, "blocks.2.url") {
		t.Fatal("a listing video was saved into an article", err)
	}
	if unchanged, e := f.auth.client.MediaVideo.Get(ctx, listingVideo.ID); e != nil || unchanged.BoundAt != nil {
		t.Fatal("a refused save referenced the listing video", e)
	}
	many := articleDefinition()
	for range 5 {
		many.Blocks = append(many.Blocks, videoBlock(video.ID))
	}
	if _, err = articles.Save(ctx, f.admin, row.ID, row.Version, many); !newsIssue(err, "blocks.6") {
		t.Fatal("more than four video blocks were saved", err)
	}
	d.Blocks[2] = videoBlock(video.ID)
	if row, err = articles.Save(ctx, f.admin, row.ID, row.Version, d); err != nil {
		t.Fatal(err)
	}
	path := media.VideoPath(video.ID)
	served := func(want int, why string) {
		t.Helper()
		if got := anonymous(t, server, http.MethodGet, path, map[string]string{"Range": "bytes=0-1"}); got.status != want {
			t.Fatal(why, got.status)
		}
	}
	served(http.StatusNotFound, "a draft-only reference made the video public")
	if row, err = articles.Change(ctx, f.admin, row.ID, "publish", news.Change{Version: row.Version, RevisionID: row.RevisionID}); err != nil {
		t.Fatal(err)
	}
	clean := cleanVideo(t, objects, video)
	etag := `"` + video.CleanManifest + `"`
	publicGet := func(method string, headers map[string]string) httpResult {
		return anonymous(t, server, method, path, headers)
	}
	assertVideoHeaders(t, publicGet(http.MethodGet, nil), "video/mp4", `inline; filename="video.mp4"`, "public, no-cache", etag)
	assertRangeServing(t, publicGet, clean, etag)
	for _, id := range []string{processing.ID, listingVideo.ID} {
		if got := anonymous(t, server, http.MethodGet, media.VideoPath(id), nil); got.status != http.StatusNotFound {
			t.Fatal("an unpublished video was public", got.status)
		}
	}
	if row, err = articles.Change(ctx, f.admin, row.ID, "unpublish", news.Change{Version: row.Version}); err != nil {
		t.Fatal(err)
	}
	served(http.StatusNotFound, "an unpublished article still served its video")
	if _, err = articles.Change(ctx, f.admin, row.ID, "publish", news.Change{Version: row.Version, RevisionID: row.RevisionID}); err != nil {
		t.Fatal(err)
	}
	served(http.StatusPartialContent, "the republished article video")
	c.Discovery.Capabilities[3].State = "off"
	saveArtworkGame(t, f, c, true)
	served(http.StatusNotFound, "a video stayed public while the game's news was inactive")
}
