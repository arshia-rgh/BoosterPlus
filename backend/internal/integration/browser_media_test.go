//go:build integration && browsertest

package integration

import (
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"math"
	"os"
	"strconv"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/news"
)

// paddedMovie inserts a top-level free box after ftyp and shifts every stco
// entry, so the decodable fixture keeps its moov-after-mdat layout (like phone
// recordings) while spanning several production 4 MiB chunks.
// playbackPad places the mdat just before the first 4 MiB chunk boundary.
const playbackPad = media.MaxBytes - 64<<10

func paddedMovie(t *testing.T, sample []byte) []byte {
	t.Helper()
	const pad, shift = playbackPad, uint32(playbackPad)
	ftyp := int(binary.BigEndian.Uint32(sample))
	free := make([]byte, pad)
	binary.BigEndian.PutUint32(free, shift)
	copy(free[4:], "free")
	out := append(append(append([]byte{}, sample[:ftyp]...), free...), sample[ftyp:]...)
	shifted := 0
	var walk func(start, end int)
	walk = func(start, end int) {
		for off := start; off+8 <= end; {
			size := int(binary.BigEndian.Uint32(out[off:]))
			kind := string(out[off+4 : off+8])
			if size == 1 {
				size = 0
				for _, b := range out[off+8 : off+16] {
					if size > (math.MaxInt-int(b))/256 {
						t.Fatal("malformed playback fixture")
					}
					size = size*256 + int(b)
				}
			}
			if size < 8 || off+size > end {
				t.Fatal("malformed playback fixture")
			}
			switch kind {
			case "moov", "trak", "mdia", "minf", "stbl":
				walk(off+8, off+size)
			case "stco":
				count := int(binary.BigEndian.Uint32(out[off+12:]))
				for i := range count {
					at := off + 16 + 4*i
					binary.BigEndian.PutUint32(out[at:], binary.BigEndian.Uint32(out[at:])+shift)
				}
				shifted++
			case "co64":
				t.Fatal("playback fixture uses 32-bit chunk offsets")
			}
			off += size
		}
	}
	walk(0, len(out))
	if shifted == 0 {
		t.Fatal("playback fixture has no chunk offsets")
	}
	return out
}

func productionChunks(data []byte) ([][]byte, []string) {
	var chunks [][]byte
	var sums []string
	for start := 0; start < len(data); start += media.MaxBytes {
		chunk := data[start:min(len(data), start+media.MaxBytes)]
		sum := sha256.Sum256(chunk)
		chunks, sums = append(chunks, chunk), append(sums, hex.EncodeToString(sum[:]))
	}
	return chunks, sums
}

// seedBrowserMedia uploads one real video per device project through the media
// store (production chunk size); the environment worker then validates, scans
// and cleans it. The article referencing it is published, so the public route
// becomes playable once processing finishes. It runs before other seeds because
// staff sign-in drains the email queue.
func seedBrowserMedia(t *testing.T, f *authFixture, files *media.Store, fixtures map[string]string) {
	t.Helper()
	ctx := t.Context()
	_, pending := f.staffLogin(t, "media-admin-"+uuid.NewString()+"@example.test", identity.RoleAdmin)
	_, _, _, admin := f.enrollToken(t, pending)
	sample, err := os.ReadFile("../media/testdata/playback-h264-aac.mp4")
	if err != nil {
		t.Fatal(err)
	}
	// The mdat starts just before the first chunk boundary and moov sits in the
	// last chunk, so playback must read across chunks and seek to the end.
	data := paddedMovie(t, sample)
	chunks, sums := productionChunks(data)
	for _, project := range []string{"desktop", "mobile"} {
		v, e := files.CreateVideo(ctx, admin, true, media.VideoIntent{RequestKey: uuid.NewString(), Purpose: "news", Size: int64(len(data)), ContentType: "video/mp4", Chunks: sums})
		if e != nil {
			t.Fatal("playback intent", e)
		}
		for n, chunk := range chunks {
			if e = files.PutChunk(ctx, admin, v.ID, true, int64(n), chunk); e != nil {
				t.Fatal("playback chunk", n, e)
			}
		}
		if _, e = files.FinalizeVideo(ctx, admin, v.ID, true); e != nil {
			t.Fatal("playback finalize", e)
		}
		c := catalogConfig()
		c.Name = "Playback fixture game"
		c.Discovery = &catalog.Discovery{Capabilities: catalog.Capabilities(c, false)}
		for i := range c.Discovery.Capabilities {
			if c.Discovery.Capabilities[i].Service == "news" {
				c.Discovery.Capabilities[i].State = "active"
			}
		}
		g, e := f.client.Game.Create().SetSlug("playback-" + project + "-" + uuid.NewString()).SetName(c.Name).SetConfiguration(fixtureDocument(t, c)).Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		release, e := f.client.CatalogRelease.Create().SetGameID(g.ID).SetVersion(1).SetConfiguration(fixtureDocument(t, c)).SetCreatedBy(admin.User.ID).Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		if _, e = f.client.Game.UpdateOne(g).SetPublished(true).SetCurrentRelease(release.ID).Save(ctx); e != nil {
			t.Fatal(e)
		}
		d := articleDefinition()
		d.Title, d.Slug = "Synthetic playback guide", "synthetic-playback-guide"
		d.Blocks = append(d.Blocks, news.Block{Kind: "video", URL: media.VideoPath(v.ID), Alt: "Synthetic moving bar", Source: "Isolated fixture video."})
		id, now := uuid.NewString(), time.Now().UTC()
		r, e := f.client.ArticleRevision.Create().SetArticleID(id).SetVersion(1).SetData(fixtureDocument(t, d)).SetTitle(d.Title).SetSlug(d.Slug).SetKind(d.Kind).SetAuthor(d.Author).Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		if _, e = f.client.Article.Create().SetID(id).SetGameID(g.ID).SetState("published").SetDraftRevision(r.ID).SetCurrentRevision(r.ID).SetPublishedAt(now).SetPublicUpdatedAt(now).SetTitle(d.Title).SetKind(d.Kind).SetAuthor(d.Author).Save(ctx); e != nil {
			t.Fatal(e)
		}
		if _, e = f.client.ArticleSlug.Create().SetGameID(g.ID).SetSlug(d.Slug).SetArticleID(id).SetCreatedAt(now).Save(ctx); e != nil {
			t.Fatal(e)
		}
		// A draft on the same game for the in-browser optimization journey.
		o := articleDefinition()
		o.Title, o.Slug = "Synthetic optimized clip", "synthetic-optimized-clip"
		draftID := uuid.NewString()
		draft, e := f.client.ArticleRevision.Create().SetArticleID(draftID).SetVersion(1).SetData(fixtureDocument(t, o)).SetTitle(o.Title).SetSlug(o.Slug).SetKind(o.Kind).SetAuthor(o.Author).Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		if _, e = f.client.Article.Create().SetID(draftID).SetGameID(g.ID).SetState("draft").SetDraftRevision(draft.ID).SetTitle(o.Title).SetKind(o.Kind).SetAuthor(o.Author).Save(ctx); e != nil {
			t.Fatal(e)
		}
		if _, e = f.client.ArticleEvent.Create().SetArticleID(draftID).SetVersion(1).SetAction("created").SetRevisionID(draft.ID).SetActorID(admin.User.ID).Save(ctx); e != nil {
			t.Fatal(e)
		}
		fixtures[project+"_optimize_article"] = draftID
		fixtures[project+"_optimize_slug"] = o.Slug
		fixtures[project+"_playback_game"] = g.Slug
		fixtures[project+"_playback_slug"] = d.Slug
		fixtures[project+"_playback_video"] = v.ID
		fixtures[project+"_playback_size"] = strconv.Itoa(len(data))
	}
}
