package media

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/mediavideo"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// chunkFile is a ReadSeeker/ReaderAt over a checksummed chunk set that never
// trusts storage: seeks do no I/O and every chunk is size- and SHA-256-verified
// before any of its bytes are returned. It caches at most keep chunks.
type chunkFile struct {
	ctx         context.Context
	objects     Objects
	id, space   string
	sums        []string
	size, chunk int64
	keep        int
	cache       []cachedChunk
	off         int64
	// renew runs before every Read; first runs once before the first fetch.
	renew func() error
	first func(context.Context) error
	err   error
}

type cachedChunk struct {
	index int64
	data  []byte
}

func (f *chunkFile) load(i int64) ([]byte, error) {
	for _, c := range f.cache {
		if c.index == i {
			return c.data, nil
		}
	}
	if i < 0 || i >= int64(len(f.sums)) {
		return nil, errIntegrity
	}
	if f.first != nil {
		check := f.first
		f.first = nil
		if err := check(f.ctx); err != nil {
			return nil, err
		}
	}
	data, err := f.objects.Get(f.ctx, videoKey(f.space, f.id, i))
	if err != nil {
		return nil, err
	}
	hash := sha256.Sum256(data)
	if int64(len(data)) != min(f.chunk, f.size-i*f.chunk) || hex.EncodeToString(hash[:]) != f.sums[i] {
		return nil, errIntegrity
	}
	if len(f.cache) >= max(f.keep, 1) {
		f.cache = append(f.cache[:0], f.cache[1:]...)
	}
	f.cache = append(f.cache, cachedChunk{i, data})
	return data, nil
}

func (f *chunkFile) fail(err error) error {
	if f.err == nil {
		f.err = err
	}
	return err
}

func (f *chunkFile) ReadAt(p []byte, off int64) (int, error) {
	if off < 0 {
		return 0, ErrInvalid
	}
	n := 0
	for n < len(p) {
		pos := off + int64(n)
		if pos >= f.size {
			return n, io.EOF
		}
		i := pos / f.chunk
		data, err := f.load(i)
		if err != nil {
			return n, f.fail(err)
		}
		n += copy(p[n:], data[pos-i*f.chunk:])
	}
	return n, nil
}

// Read returns at most the rest of one chunk, so long responses renew their
// write deadline at least once per chunk.
func (f *chunkFile) Read(p []byte) (int, error) {
	if f.renew != nil {
		if err := f.renew(); err != nil {
			return 0, f.fail(err)
		}
	}
	if f.off >= f.size {
		return 0, io.EOF
	}
	i := f.off / f.chunk
	data, err := f.load(i)
	if err != nil {
		return 0, f.fail(err)
	}
	n := copy(p, data[f.off-i*f.chunk:])
	f.off += int64(n)
	return n, nil
}

func (f *chunkFile) Seek(offset int64, whence int) (int64, error) {
	next := offset
	switch whence {
	case io.SeekStart:
	case io.SeekCurrent:
		next += f.off
	case io.SeekEnd:
		next += f.size
	default:
		return 0, ErrInvalid
	}
	if next < 0 {
		return 0, ErrInvalid
	}
	f.off = next
	return next, nil
}

// acquire waits a bounded time for a process-wide slot.
func acquire(ctx context.Context, slots chan struct{}, wait time.Duration) (func(), error) {
	timer := time.NewTimer(wait)
	defer timer.Stop()
	select {
	case slots <- struct{}{}:
		return func() { <-slots }, nil
	case <-timer.C:
		return nil, errBusy
	case <-ctx.Done():
		return nil, ctx.Err()
	}
}

// Public visibility follows current publication pointers only (mirrors
// artwork/visibility.go and the account image route): listing videos by the
// current release's video_id, news videos by a current article revision block.
const publicVideoReference = `SELECT 1 FROM account_listings l JOIN account_listing_releases r ON r.id=l.current_release AND r.listing_id=l.id
 WHERE ?='listing' AND l.state IN ('published','reserved','sold') AND JSON_UNQUOTE(JSON_EXTRACT(r.data,'$.video_id'))=?
 UNION ALL
 SELECT 1 FROM articles a JOIN article_revisions r ON r.id=a.current_revision AND r.article_id=a.id
 JOIN games g ON g.id=a.game_id JOIN catalog_releases c ON c.id=g.current_release AND c.game_id=g.id
 WHERE ?='news' AND a.state IN ('published','scheduled') AND a.published_at IS NOT NULL AND a.public_updated_at IS NOT NULL
 AND g.published=1 AND g.archived=0 AND g.paused=0
 AND JSON_CONTAINS(c.configuration,'{"service":"news","state":"active"}','$.discovery.capabilities')=1
 AND JSON_SEARCH(r.data,'one',?,NULL,'$.blocks[*].url') IS NOT NULL LIMIT 1`

// publicVideo returns a ready staff video referenced by a current publication.
// Seller videos are never publicly reachable.
func (s *Store) publicVideo(ctx context.Context, id string) (_ *ent.MediaVideo, result error) {
	if !canonicalID(id) {
		return nil, &ent.NotFoundError{}
	}
	row, err := s.client.MediaVideo.Query().Where(mediavideo.IDEQ(id), mediavideo.StateEQ(mediavideo.StateReady), mediavideo.PurposeIn(mediavideo.PurposeListing, mediavideo.PurposeNews)).Only(ctx)
	if err != nil {
		return nil, err
	}
	rows, err := s.client.QueryContext(ctx, publicVideoReference, string(row.Purpose), id, string(row.Purpose), VideoPath(id))
	if err != nil {
		return nil, err
	}
	defer func() { result = errors.Join(result, rows.Close()) }()
	found := rows.Next()
	if err = rows.Err(); err != nil {
		return nil, err
	}
	if !found {
		return nil, &ent.NotFoundError{}
	}
	return row, nil
}

func videoFilename(row *ent.MediaVideo) string {
	name := "video"
	if row.Purpose == mediavideo.PurposeSeller {
		name = "seller-video"
	}
	if row.Container == "mov" {
		return name + ".mov"
	}
	return name + ".mp4"
}

// serveVideo streams verified clean chunks with http.ServeContent (200/206/304/
// 416, HEAD and If-Range). check runs again before the first chunk is read.
func (s *Store) serveVideo(w http.ResponseWriter, r *http.Request, row *ent.MediaVideo, contentType, disposition, filename, cache string, check func(context.Context) error) error {
	if row.State != mediavideo.StateReady || len(row.CleanChecksums) != row.ChunkCount || row.CleanManifest == "" {
		return ErrConflict
	}
	release, err := acquire(r.Context(), streamSlots, 3*time.Second)
	if err != nil {
		return err
	}
	defer release()
	// The 15 s server write timeout would silently truncate playback, so an
	// unsupported deadline renewal fails the request instead of being ignored.
	control := http.NewResponseController(w)
	renew := func() error { return control.SetWriteDeadline(time.Now().Add(30 * time.Second)) }
	if err = renew(); err != nil {
		return err
	}
	if strings.Contains(r.Header.Get("Range"), ",") {
		r.Header.Del("Range")
	}
	h := w.Header()
	h.Set("Content-Type", contentType)
	h.Set("X-Content-Type-Options", "nosniff")
	h.Set("Content-Security-Policy", "default-src 'none'; sandbox")
	h.Set("Cache-Control", cache)
	h.Set("ETag", `"`+row.CleanManifest+`"`)
	h.Set("Content-Disposition", disposition+`; filename="`+filename+`"`)
	file := &chunkFile{ctx: r.Context(), objects: s.objects, id: row.ID, space: "clean", sums: row.CleanChecksums, size: row.Size, chunk: s.chunk, keep: 1, renew: renew, first: check}
	http.ServeContent(w, r, "", time.Time{}, file)
	if errors.Is(file.err, errIntegrity) {
		s.logger.ErrorContext(r.Context(), "video integrity failure")
	}
	return nil
}

func decodeStrict(r *http.Request, value any) error {
	if kind := r.Header.Get("Content-Type"); kind != "application/json" && !strings.HasPrefix(kind, "application/json;") {
		return ErrInvalid
	}
	d := json.NewDecoder(r.Body)
	d.DisallowUnknownFields()
	if err := d.Decode(value); err != nil {
		return ErrInvalid
	}
	var extra any
	if err := d.Decode(&extra); !errors.Is(err, io.EOF) {
		return ErrInvalid
	}
	return nil
}

// registerVideos exposes chunked video upload, lifecycle, grants and streams.
// Chunk paths end in /bytes so existing 4 MiB body rules apply unchanged.
func (s *Store) registerVideos(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/v1/videos/{id}", s.auth.ProtectRate("", "video-read", 3600, time.Hour, problem(func(w http.ResponseWriter, r *http.Request, _ *identity.Principal) error {
		id := r.PathValue("id")
		row, err := s.publicVideo(r.Context(), id)
		if err != nil {
			return err
		}
		check := func(ctx context.Context) error {
			current, e := s.publicVideo(ctx, id)
			if e == nil && current.CleanManifest != row.CleanManifest {
				e = ErrConflict
			}
			return e
		}
		return s.serveVideo(w, r, row, "video/mp4", "inline", "video.mp4", "public, no-cache", check)
	})))
	// Cookieless customer stream for the separate media host: the signed URL
	// names its session, which must still be live and own the video. Cookies
	// never reach this route through the media host.
	mux.HandleFunc("GET /api/v1/media/videos/{id}/stream", s.auth.ProtectRate("", "media-video-stream", 3600, time.Hour, problem(func(w http.ResponseWriter, r *http.Request, _ *identity.Principal) error {
		id, q := r.PathValue("id"), r.URL.Query()
		p, err := s.auth.SessionPrincipal(r.Context(), q.Get("sid"), identity.PortalCustomer)
		if err != nil {
			return identity.ErrForbidden
		}
		disposition := q.Get("disposition")
		row, err := s.signedVideo(r.Context(), p, id, false, q.Get("expires"), q.Get("signature"), disposition, streamSignature)
		if err != nil {
			return err
		}
		check := func(ctx context.Context) error {
			current, e := s.auth.Recheck(ctx, p, videoCap(false))
			if e != nil {
				return e
			}
			live, e := readableVideo(ctx, s.client, current, id, false)
			if e == nil && (live.State != mediavideo.StateReady || live.CleanManifest != row.CleanManifest) {
				e = ErrConflict
			}
			return e
		}
		kind := "video/mp4"
		if disposition == "attachment" && row.Container == "mov" {
			kind = "video/quicktime"
		}
		w.Header().Set("Referrer-Policy", "no-referrer")
		return s.serveVideo(w, r, row, kind, disposition, videoFilename(row), "no-store", check)
	})))
	for _, admin := range []bool{false, true} {
		base := "/api/v1/media/videos"
		if admin {
			base = "/api/v1/admin/media/videos"
		}
		mux.HandleFunc("POST "+base, s.auth.ProtectRate(videoCap(admin), "media-video-intent", 20, time.Hour, problem(func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			var input VideoIntent
			if err := decodeStrict(r, &input); err != nil {
				return err
			}
			v, err := s.CreateVideo(r.Context(), p, admin, input)
			if err != nil {
				return err
			}
			return write(w, v)
		})))
		mux.HandleFunc("PUT "+base+"/{id}/chunks/{n}/bytes", s.auth.ProtectChunk(videoCap(admin), problem(func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			n, err := strconv.ParseInt(r.PathValue("n"), 10, 64)
			if err != nil || r.Header.Get("Content-Type") != "application/octet-stream" {
				return ErrInvalid
			}
			release, err := acquire(r.Context(), chunkSlots, 2*time.Second)
			if err != nil {
				return err
			}
			defer release()
			// Extend only this bounded chunk body; other routes keep short deadlines.
			control := http.NewResponseController(w)
			if err = control.SetReadDeadline(time.Now().Add(60 * time.Second)); err != nil && !errors.Is(err, http.ErrNotSupported) {
				return err
			}
			if err = control.SetWriteDeadline(time.Now().Add(70 * time.Second)); err != nil && !errors.Is(err, http.ErrNotSupported) {
				return err
			}
			data, err := io.ReadAll(io.LimitReader(r.Body, MaxBytes+1))
			if err != nil || len(data) > MaxBytes {
				return ErrInvalid
			}
			if err = s.PutChunk(r.Context(), p, r.PathValue("id"), admin, n, data); err != nil {
				return err
			}
			w.WriteHeader(http.StatusNoContent)
			return nil
		})))
		mux.HandleFunc("GET "+base+"/{id}/status", s.auth.Protect(videoCap(admin), problem(func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			v, err := s.VideoStatus(r.Context(), p, r.PathValue("id"), admin)
			if err != nil {
				return err
			}
			return write(w, v)
		})))
		mux.HandleFunc("POST "+base+"/{id}/{action}", s.auth.ProtectRate(videoCap(admin), "media-video-action", 120, time.Hour, problem(func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			id := r.PathValue("id")
			switch action := r.PathValue("action"); action {
			case "finalize":
				v, err := s.FinalizeVideo(r.Context(), p, id, admin)
				if err != nil {
					return err
				}
				return write(w, v)
			case "preview", "download":
				disposition := "inline"
				if action == "download" {
					disposition = "attachment"
				}
				grant, err := s.GrantVideo(r.Context(), p, id, admin, disposition)
				if err != nil {
					return err
				}
				return write(w, grant)
			case "retry":
				if err := s.RetryVideo(r.Context(), p, id, admin); err != nil {
					return err
				}
			case "remove":
				if err := s.RemoveVideo(r.Context(), p, id, admin); err != nil {
					return err
				}
			default:
				return ErrInvalid
			}
			w.WriteHeader(http.StatusNoContent)
			return nil
		})))
		mux.HandleFunc("GET "+base+"/{id}/content", s.auth.ProtectRate(videoCap(admin), "media-video-read", 3600, time.Hour, problem(func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			id, q := r.PathValue("id"), r.URL.Query()
			disposition := q.Get("disposition")
			row, err := s.grantedVideo(r.Context(), p, id, admin, q.Get("expires"), q.Get("signature"), disposition)
			if err != nil {
				return err
			}
			check := func(ctx context.Context) error {
				current, e := s.auth.Recheck(ctx, p, videoCap(admin))
				if e != nil {
					return e
				}
				live, e := readableVideo(ctx, s.client, current, id, admin)
				if e == nil && (live.State != mediavideo.StateReady || live.CleanManifest != row.CleanManifest) {
					e = ErrConflict
				}
				return e
			}
			kind := "video/mp4"
			if disposition == "attachment" && row.Container == "mov" {
				kind = "video/quicktime"
			}
			w.Header().Set("Referrer-Policy", "no-referrer")
			return s.serveVideo(w, r, row, kind, disposition, videoFilename(row), "no-store", check)
		})))
	}
}
