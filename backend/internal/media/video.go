package media

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"strconv"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountsubmission"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/mediavideo"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
)

// Video limits (ENGINEERING_DESIGN §9). Chunks are always Store.chunk bytes
// (media.MaxBytes in production) except the last.
const (
	MaxVideoBytes  = 256 << 20
	maxVideoChunks = 64
	sellerPending  = 2
	sellerBytes    = 1 << 30
	staffUnbound   = 4
	globalBytes    = 40 << 30
	videoGrant     = 15 * time.Minute
)

var (
	errQuota     = errors.New("media quota exceeded")
	errCapacity  = errors.New("media capacity exceeded")
	errBusy      = errors.New("media busy")
	errIntegrity = errors.New("video integrity failure")
	// chunkSlots bounds concurrent chunk bodies per process (about 24 MiB).
	chunkSlots = make(chan struct{}, 6)
	// streamSlots bounds cached chunk buffers of video responses (about 96 MiB).
	streamSlots = make(chan struct{}, 24)
)

// VideoIntent fixes purpose, size and every chunk checksum before any upload.
type VideoIntent struct {
	RequestKey   string   `json:"request_key"`
	Purpose      string   `json:"purpose"`
	SubmissionID string   `json:"submission_id,omitempty"`
	Size         int64    `json:"size"`
	ContentType  string   `json:"content_type"`
	Chunks       []string `json:"chunks"`
}

// VideoView excludes object keys, checksums and scan diagnostics. Missing lists
// unreceived chunk indexes and appears only while the upload is pending.
type VideoView struct {
	ID          string    `json:"id"`
	Purpose     string    `json:"purpose"`
	State       string    `json:"state"`
	Progress    int       `json:"progress"`
	Missing     []int     `json:"missing,omitempty"`
	RejectCode  string    `json:"reject_code"`
	Size        int64     `json:"size"`
	ContentType string    `json:"content_type"`
	Container   string    `json:"container"`
	DurationMS  int64     `json:"duration_ms"`
	Width       int       `json:"width"`
	Height      int       `json:"height"`
	VideoCodec  string    `json:"video_codec"`
	ExpiresAt   time.Time `json:"expires_at"`
}

func videoCap(admin bool) string {
	if admin {
		return "admin"
	}
	return "account"
}

func videoKey(namespace, id string, n int64) string {
	return fmt.Sprintf("video/%s/%s/%03d", namespace, id, n)
}

func canonicalID(value string) bool {
	id, err := uuid.Parse(value)
	return err == nil && id.String() == value
}

func videoProgress(row *ent.MediaVideo) int {
	switch {
	case row.State == mediavideo.StateReady:
		return 100
	case row.State != mediavideo.StateQueued || row.Size < 1 || row.ChunkCount < 1:
		return 0
	}
	switch row.Stage {
	case mediavideo.StageScan:
		return 5 + int(60*min(row.ScanOffset, row.Size)/row.Size)
	case mediavideo.StageClean:
		return 65 + 30*min(row.CleanedChunks, row.ChunkCount)/row.ChunkCount
	case mediavideo.StageFinish:
		return 95
	case mediavideo.StageValidate:
		return 0
	default:
		return 0
	}
}

func videoView(row *ent.MediaVideo, failed bool) VideoView {
	v := VideoView{row.ID, string(row.Purpose), string(row.State), videoProgress(row), nil, row.RejectCode, row.Size, row.DeclaredType, row.Container, row.DurationMs, row.Width, row.Height, row.VideoCodec, row.ExpiresAt}
	switch row.State {
	case mediavideo.StateQueued:
		v.State = "processing"
		if failed {
			v.State = "scan_failed"
		}
	case mediavideo.StatePending:
		v.Missing = []int{}
		for i, c := range row.Received {
			if c != '1' {
				v.Missing = append(v.Missing, i)
			}
		}
	case mediavideo.StateReady, mediavideo.StateRejected, mediavideo.StateDeleted:
	default:
	}
	return v
}

// DescribeVideo is the private lifecycle view of a video row, reporting
// scan_failed when its current processing job is exhausted.
func DescribeVideo(ctx context.Context, client *ent.Client, row *ent.MediaVideo) (VideoView, error) {
	failed := false
	if row.State == mediavideo.StateQueued {
		var err error
		if failed, err = videoFailed(ctx, client, row.JobKey); err != nil {
			return VideoView{}, err
		}
	}
	return videoView(row, failed), nil
}

type querier interface {
	QueryContext(context.Context, string, ...any) (*sql.Rows, error)
}

func videoFailed(ctx context.Context, q querier, key string) (failed bool, result error) {
	if key == "" {
		return false, nil
	}
	rows, err := q.QueryContext(ctx, "SELECT state FROM jobs WHERE kind='media.video' AND idempotency_key=?", key)
	if err != nil {
		return false, err
	}
	defer func() { result = errors.Join(result, rows.Close()) }()
	if rows.Next() {
		var state string
		if err = rows.Scan(&state); err != nil {
			return false, err
		}
		failed = state == "failed"
	}
	return failed, rows.Err()
}

// submitted hides seller files from administrators until first submission.
func submitted(ctx context.Context, client *ent.Client, id string) error {
	row, err := client.AccountSubmission.Get(ctx, id)
	if err != nil {
		return err
	}
	if row.State == accountsubmission.StateDraft {
		return &ent.NotFoundError{}
	}
	return nil
}

// readableVideo returns a non-deleted video the caller may view: sellers their
// own seller files; administrators every staff file and slot-bound seller files
// of submitted submissions.
func readableVideo(ctx context.Context, client *ent.Client, p *identity.Principal, id string, admin bool) (*ent.MediaVideo, error) {
	if err := identity.Require(p, videoCap(admin)); err != nil {
		return nil, err
	}
	if !canonicalID(id) {
		return nil, &ent.NotFoundError{}
	}
	row, err := client.MediaVideo.Query().Where(mediavideo.IDEQ(id), mediavideo.StateNEQ(mediavideo.StateDeleted)).Only(ctx)
	if err != nil {
		return nil, err
	}
	switch {
	case !admin:
		if row.Purpose != mediavideo.PurposeSeller || row.UserID != p.User.ID {
			return nil, &ent.NotFoundError{}
		}
	case row.Purpose == mediavideo.PurposeSeller:
		if row.SubmissionID == nil || row.BoundAt == nil {
			return nil, &ent.NotFoundError{}
		}
		if err = submitted(ctx, client, *row.SubmissionID); err != nil {
			return nil, err
		}
	default:
	}
	return row, nil
}

// uploadedVideo returns a video the caller uploaded through this portal.
func uploadedVideo(ctx context.Context, client *ent.Client, p *identity.Principal, id string, admin bool) (*ent.MediaVideo, error) {
	if !canonicalID(id) {
		return nil, &ent.NotFoundError{}
	}
	q := client.MediaVideo.Query().Where(mediavideo.IDEQ(id), mediavideo.UserIDEQ(p.User.ID), mediavideo.StateNEQ(mediavideo.StateDeleted))
	if admin {
		q.Where(mediavideo.PurposeIn(mediavideo.PurposeListing, mediavideo.PurposeNews))
	} else {
		q.Where(mediavideo.PurposeEQ(mediavideo.PurposeSeller))
	}
	return q.Only(ctx)
}

func lockSubmission(ctx context.Context, tx *ent.Tx, id, userID string) (result error) {
	rows, err := tx.QueryContext(ctx, "SELECT id FROM account_submissions WHERE id=? AND user_id=? FOR UPDATE", id, userID)
	if err != nil {
		return err
	}
	defer func() { result = errors.Join(result, rows.Close()) }()
	rows.Next() // Missing rows are reported by the following ownership read.
	return rows.Err()
}

func sumVideoBytes(ctx context.Context, tx *ent.Tx, query string, args ...any) (total int64, result error) {
	rows, err := tx.QueryContext(ctx, query, args...)
	if err != nil {
		return 0, err
	}
	defer func() { result = errors.Join(result, rows.Close()) }()
	if rows.Next() {
		if err = rows.Scan(&total); err != nil {
			return 0, err
		}
	}
	return total, rows.Err()
}

func (s *Store) validVideoIntent(admin bool, input VideoIntent) error {
	if !canonicalID(input.RequestKey) || input.Size < 1 || input.Size > MaxVideoBytes || (input.ContentType != "video/mp4" && input.ContentType != "video/quicktime") {
		return ErrInvalid
	}
	switch input.Purpose {
	case string(mediavideo.PurposeSeller):
		if admin {
			return identity.ErrForbidden
		}
		if !canonicalID(input.SubmissionID) {
			return ErrInvalid
		}
	case PurposeListing, PurposeNews:
		if !admin {
			return identity.ErrForbidden
		}
		if input.SubmissionID != "" {
			return ErrInvalid
		}
	default:
		return ErrInvalid
	}
	count := (input.Size + s.chunk - 1) / s.chunk
	if count > maxVideoChunks || int64(len(input.Chunks)) != count {
		return ErrInvalid
	}
	for _, sum := range input.Chunks {
		raw, err := hex.DecodeString(sum)
		if err != nil || len(raw) != sha256.Size || hex.EncodeToString(raw) != sum {
			return ErrInvalid
		}
	}
	return nil
}

// CreateVideo idempotently reserves quota and fixes every chunk checksum.
func (s *Store) CreateVideo(ctx context.Context, p *identity.Principal, admin bool, input VideoIntent) (VideoView, error) {
	if err := s.validVideoIntent(admin, input); err != nil {
		return VideoView{}, err
	}
	raw, err := json.Marshal(input)
	if err != nil {
		return VideoView{}, err
	}
	digest := s.auth.RequestDigest("media-video-intent", raw)
	seller := input.Purpose == string(mediavideo.PurposeSeller)
	var result VideoView
	err = s.auth.AuthorizedTransaction(ctx, p, videoCap(admin), false, func(tx *ent.Tx, current *identity.Principal) error {
		if seller {
			if e := lockSubmission(ctx, tx, input.SubmissionID, current.User.ID); e != nil {
				return e
			}
			sub, e := tx.AccountSubmission.Query().Where(accountsubmission.IDEQ(input.SubmissionID), accountsubmission.UserIDEQ(current.User.ID)).Only(ctx)
			if e != nil {
				return e
			}
			if sub.State != accountsubmission.StateDraft && sub.State != accountsubmission.StateNeedsInformation {
				return ErrConflict
			}
		}
		old, e := tx.MediaVideo.Query().Where(mediavideo.UserIDEQ(current.User.ID), mediavideo.RequestKeyEQ(input.RequestKey)).Only(ctx)
		if e == nil {
			if old.RequestHash != digest || old.State == mediavideo.StateDeleted {
				return ErrConflict
			}
			result, e = DescribeVideo(ctx, tx.Client(), old)
			return e
		}
		if !ent.IsNotFound(e) {
			return e
		}
		now := s.now().UTC()
		live := []mediavideo.State{mediavideo.StatePending, mediavideo.StateQueued, mediavideo.StateReady}
		unbound, e := tx.MediaVideo.Query().Where(mediavideo.UserIDEQ(current.User.ID), mediavideo.StateIn(live...), mediavideo.BoundAtIsNil(), mediavideo.ExpiresAtGT(now)).Count(ctx)
		if e != nil {
			return e
		}
		if seller {
			owned, sumErr := sumVideoBytes(ctx, tx, "SELECT COALESCE(SUM(size),0) FROM media_videos WHERE user_id=? AND state IN ('pending','queued','ready')", current.User.ID)
			if sumErr != nil {
				return sumErr
			}
			if unbound >= sellerPending || owned+input.Size > sellerBytes {
				return errQuota
			}
		} else if unbound >= staffUnbound {
			return errQuota
		}
		total, e := sumVideoBytes(ctx, tx, "SELECT COALESCE(SUM(size),0) FROM media_videos WHERE state IN ('pending','queued','ready')")
		if e != nil {
			return e
		}
		if total+input.Size > globalBytes {
			return errCapacity
		}
		ttl := 7 * 24 * time.Hour
		if seller {
			ttl = 24 * time.Hour
		}
		create := tx.MediaVideo.Create().SetUserID(current.User.ID).SetPurpose(mediavideo.Purpose(input.Purpose)).SetRequestKey(input.RequestKey).SetRequestHash(digest).SetDeclaredType(input.ContentType).SetSize(input.Size).SetChunkCount(len(input.Chunks)).SetChunkChecksums(input.Chunks).SetReceived(zeros(len(input.Chunks))).SetCleanChecksums([]string{}).SetExpiresAt(now.Add(ttl)).SetCreatedAt(now).SetUpdatedAt(now)
		if seller {
			create.SetSubmissionID(input.SubmissionID)
		}
		row, e := create.Save(ctx)
		if e != nil {
			return e
		}
		result = videoView(row, false)
		return audit(ctx, tx, current, row.ID, "media_video_intent", now)
	})
	return result, err
}

func zeros(n int) string {
	out := make([]byte, n)
	for i := range out {
		out[i] = '0'
	}
	return string(out)
}

// PutChunk stores one checksum-verified chunk in quarantine and marks it
// received. Identical re-uploads are accepted; nothing changes after finalize.
func (s *Store) PutChunk(ctx context.Context, p *identity.Principal, id string, admin bool, n int64, data []byte) error {
	current, err := s.auth.Recheck(ctx, p, videoCap(admin))
	if err != nil {
		return err
	}
	row, err := uploadedVideo(ctx, s.client, current, id, admin)
	if err != nil {
		return err
	}
	if row.State != mediavideo.StatePending || !row.ExpiresAt.After(s.now()) {
		return ErrConflict
	}
	if n < 0 || n >= int64(row.ChunkCount) {
		return ErrInvalid
	}
	hash := sha256.Sum256(data)
	if int64(len(data)) != min(s.chunk, row.Size-n*s.chunk) || subtle.ConstantTimeCompare([]byte(hex.EncodeToString(hash[:])), []byte(row.ChunkChecksums[n])) != 1 {
		return ErrInvalid
	}
	if n == 0 && !videoHead(data) {
		return refuse(rejectFormat)
	}
	if err = s.objects.Put(ctx, videoKey("quarantine", id, n), data, "application/octet-stream"); err != nil {
		return err
	}
	return s.auth.AuthorizedTransaction(ctx, p, videoCap(admin), false, func(tx *ent.Tx, live *identity.Principal) error {
		result, e := tx.ExecContext(ctx, "UPDATE media_videos SET received=INSERT(received,?+1,1,'1'), updated_at=? WHERE id=? AND user_id=? AND state='pending' AND expires_at>?", n, s.now().UTC(), id, live.User.ID, s.now().UTC())
		if e != nil {
			return e
		}
		count, e := result.RowsAffected()
		if e != nil {
			return e
		}
		if count != 1 {
			return ErrConflict
		}
		return nil
	})
}

// FinalizeVideo queues the bounded processing job once every chunk is received.
func (s *Store) FinalizeVideo(ctx context.Context, p *identity.Principal, id string, admin bool) (VideoView, error) {
	var result VideoView
	err := s.auth.AuthorizedTransaction(ctx, p, videoCap(admin), false, func(tx *ent.Tx, current *identity.Principal) error {
		row, e := uploadedVideo(ctx, tx.Client(), current, id, admin)
		if e != nil {
			return e
		}
		if row.State == mediavideo.StateQueued || row.State == mediavideo.StateReady {
			result, e = DescribeVideo(ctx, tx.Client(), row)
			return e
		}
		now := s.now().UTC()
		if row.State != mediavideo.StatePending || !row.ExpiresAt.After(now) || len(row.Received) != row.ChunkCount {
			return ErrConflict
		}
		for _, c := range row.Received {
			if c != '1' {
				return ErrConflict
			}
		}
		key := stepKey(id, mediavideo.StageValidate, 0)
		count, e := tx.MediaVideo.Update().Where(mediavideo.IDEQ(id), mediavideo.StateEQ(mediavideo.StatePending)).SetState(mediavideo.StateQueued).SetStage(mediavideo.StageValidate).SetScanOffset(0).SetCleanedChunks(0).SetCleanChecksums([]string{}).SetJobKey(key).SetUpdatedAt(now).Save(ctx)
		if e != nil {
			return e
		}
		if count != 1 {
			return ErrConflict
		}
		if e = enqueueStep(ctx, tx, id, mediavideo.StageValidate, 0); e != nil {
			return e
		}
		if row, e = tx.MediaVideo.Get(ctx, id); e != nil {
			return e
		}
		result = videoView(row, false)
		return audit(ctx, tx, current, id, "media_video_finalized", now)
	})
	return result, err
}

// VideoStatus is the resumable lifecycle view, rechecking live access.
func (s *Store) VideoStatus(ctx context.Context, p *identity.Principal, id string, admin bool) (VideoView, error) {
	current, err := s.auth.Recheck(ctx, p, videoCap(admin))
	if err != nil {
		return VideoView{}, err
	}
	row, err := readableVideo(ctx, s.client, current, id, admin)
	if err != nil {
		return VideoView{}, err
	}
	return DescribeVideo(ctx, s.client, row)
}

// RemoveVideo discards an unbound video immediately; the reaper purges objects.
// Sellers remove their own files; administrators any unbound staff file.
func (s *Store) RemoveVideo(ctx context.Context, p *identity.Principal, id string, admin bool) error {
	return s.auth.AuthorizedTransaction(ctx, p, videoCap(admin), admin, func(tx *ent.Tx, current *identity.Principal) error {
		row, err := readableVideo(ctx, tx.Client(), current, id, admin)
		if err != nil {
			return err
		}
		if admin && row.Purpose == mediavideo.PurposeSeller {
			return identity.ErrForbidden
		}
		if row.BoundAt != nil || row.CurrentSlot != nil {
			return ErrConflict
		}
		count, err := tx.MediaVideo.Update().Where(mediavideo.IDEQ(id), mediavideo.BoundAtIsNil(), mediavideo.CurrentSlotIsNil(), mediavideo.StateNEQ(mediavideo.StateDeleted)).SetState(mediavideo.StateDeleted).ClearPurgedAt().SetUpdatedAt(s.now().UTC()).Save(ctx)
		if err != nil {
			return err
		}
		if count != 1 {
			return ErrConflict
		}
		return audit(ctx, tx, current, id, "media_video_discarded", s.now().UTC())
	})
}

// RetryVideo restarts only an exhausted processing step; it resumes from the
// persisted stage and progress and never treats scanner errors as clean.
func (s *Store) RetryVideo(ctx context.Context, p *identity.Principal, id string, admin bool) error {
	return s.auth.AuthorizedTransaction(ctx, p, videoCap(admin), admin, func(tx *ent.Tx, current *identity.Principal) error {
		row, err := readableVideo(ctx, tx.Client(), current, id, admin)
		if err != nil {
			return err
		}
		if row.State != mediavideo.StateQueued || row.JobKey == "" || row.BoundAt == nil && !row.ExpiresAt.After(s.now()) {
			return ErrConflict
		}
		result, err := tx.ExecContext(ctx, "UPDATE jobs SET state='pending',attempts=0,retry_generation=retry_generation+1,owner=NULL,lease_until=NULL,last_error=NULL,available_at=UTC_TIMESTAMP(6) WHERE kind='media.video' AND idempotency_key=? AND state='failed' AND retry_generation<2147483646", row.JobKey)
		if err != nil {
			return err
		}
		count, err := result.RowsAffected()
		if err != nil {
			return err
		}
		if count != 1 {
			return ErrConflict
		}
		return audit(ctx, tx, current, id, "media_video_retry", s.now().UTC())
	})
}

func videoSignature(s *Store, session, id, expires, disposition string) string {
	return s.auth.RequestDigest("media-video-download", []byte(session+":"+id+":"+expires+":"+disposition))
}

// streamSignature binds a cookieless customer stream (MEDIA211 media host) to
// the session ID it carries. Its distinct purpose keeps cookie-bound grant
// URLs from being replayed on the cookieless route.
func streamSignature(s *Store, session, id, expires, disposition string) string {
	return s.auth.RequestDigest("media-video-stream", []byte(session+":"+id+":"+expires+":"+disposition))
}

// VideoGrant is a signed private video address. Stream, set only for inline
// customer grants, is the cookieless form for the separate media host.
type VideoGrant struct {
	URL    string `json:"url"`
	Stream string `json:"stream,omitempty"`
}

// GrantVideo signs a 15-minute, session- and disposition-bound URL for a ready
// video; every request still rechecks live access.
func (s *Store) GrantVideo(ctx context.Context, p *identity.Principal, id string, admin bool, disposition string) (VideoGrant, error) {
	if disposition != "inline" && disposition != "attachment" {
		return VideoGrant{}, ErrInvalid
	}
	current, err := s.auth.Recheck(ctx, p, videoCap(admin))
	if err != nil {
		return VideoGrant{}, err
	}
	row, err := readableVideo(ctx, s.client, current, id, admin)
	if err != nil {
		return VideoGrant{}, err
	}
	if row.State != mediavideo.StateReady {
		return VideoGrant{}, ErrConflict
	}
	expires := strconv.FormatInt(s.now().Add(videoGrant).Unix(), 10)
	if admin {
		return VideoGrant{URL: "/api/v1/admin/media/videos/" + id + "/content?expires=" + expires + "&signature=" + videoSignature(s, p.Session.ID, id, expires, disposition) + "&disposition=" + disposition}, nil
	}
	base := "/api/v1/media/videos/" + id
	grant := VideoGrant{URL: base + "/content?expires=" + expires + "&signature=" + videoSignature(s, p.Session.ID, id, expires, disposition) + "&disposition=" + disposition + "&portal=" + p.Session.Portal}
	// Only inline playback gets the cookieless form; downloads stay
	// cookie-bound on the portal host (M211-E-10).
	if disposition == "inline" {
		grant.Stream = base + "/stream?expires=" + expires + "&signature=" + streamSignature(s, p.Session.ID, id, expires, disposition) + "&disposition=" + disposition + "&sid=" + url.QueryEscape(p.Session.ID)
	}
	return grant, nil
}

// grantedVideo verifies a private grant and returns the live readable row.
func (s *Store) grantedVideo(ctx context.Context, p *identity.Principal, id string, admin bool, expires, signature, disposition string) (*ent.MediaVideo, error) {
	return s.signedVideo(ctx, p, id, admin, expires, signature, disposition, videoSignature)
}

// signedVideo checks expiry, disposition and the signer's binding, then the
// live session, role and readability.
func (s *Store) signedVideo(ctx context.Context, p *identity.Principal, id string, admin bool, expires, signature, disposition string, sign func(*Store, string, string, string, string) string) (*ent.MediaVideo, error) {
	if err := identity.Require(p, videoCap(admin)); err != nil {
		return nil, err
	}
	end, err := strconv.ParseInt(expires, 10, 64)
	now := s.now().Unix()
	if err != nil || end <= now || end > now+int64(videoGrant/time.Second) || (disposition != "inline" && disposition != "attachment") || subtle.ConstantTimeCompare([]byte(signature), []byte(sign(s, p.Session.ID, id, expires, disposition))) != 1 {
		return nil, identity.ErrForbidden
	}
	current, err := s.auth.Recheck(ctx, p, videoCap(admin))
	if err != nil {
		return nil, err
	}
	row, err := readableVideo(ctx, s.client, current, id, admin)
	if err != nil {
		return nil, err
	}
	if row.State != mediavideo.StateReady {
		return nil, ErrConflict
	}
	return row, nil
}

func stepKey(id string, stage mediavideo.Stage, progress int64) string {
	return "video:" + id + ":" + string(stage) + ":" + strconv.FormatInt(progress, 10)
}

type videoStep struct {
	ID       string `json:"video_id"`
	Stage    string `json:"stage"`
	Progress int64  `json:"progress"`
}

func enqueueStep(ctx context.Context, tx *ent.Tx, id string, stage mediavideo.Stage, progress int64) error {
	raw, err := json.Marshal(videoStep{id, string(stage), progress})
	if err != nil {
		return err
	}
	_, err = jobs.EnqueueEntTx(ctx, tx, "media.video", stepKey(id, stage, progress), raw)
	return err
}
