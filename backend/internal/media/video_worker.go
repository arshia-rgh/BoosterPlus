package media

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/mediavideo"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
)

// Step budgets keep each media.video job short so a step never holds a worker
// lane long. Sign-in mail has its own lane; the worker runs one video step at
// a time (jobs.Serial) to bound memory.
const (
	videoStepTimeout = 45 * time.Second
	videoStepBudget  = 15 * time.Second
	scanWindowsStep  = 12
	cleanChunksStep  = 8
)

// VideoHandler runs one bounded, resumable step per job and enqueues the next
// step in the same transaction as its conditional progress update.
func (s *Store) VideoHandler() jobs.Handler {
	return func(ctx context.Context, job jobs.Job) error {
		var step videoStep
		if err := json.Unmarshal(job.Payload, &step); err != nil || !canonicalID(step.ID) {
			return ErrInvalid
		}
		row, err := s.client.MediaVideo.Get(ctx, step.ID)
		if ent.IsNotFound(err) {
			return nil
		}
		if err != nil {
			return err
		}
		if row.State != mediavideo.StateQueued || string(row.Stage) != step.Stage || stepProgress(row) != step.Progress {
			return nil // Stale: removed, already advanced or replaced by a retry.
		}
		if row.BoundAt == nil && !row.ExpiresAt.After(s.now()) {
			return s.rejectVideo(ctx, row, rejectExpired)
		}
		work, cancel := context.WithTimeout(ctx, videoStepTimeout)
		defer cancel()
		switch row.Stage {
		case mediavideo.StageValidate:
			err = s.validateStep(work, row)
		case mediavideo.StageScan:
			err = s.scanStep(work, row)
		case mediavideo.StageClean:
			err = s.cleanStep(work, row)
		case mediavideo.StageFinish:
			err = s.finishStep(work, row)
		default:
			return ErrInvalid
		}
		if code, ok := rejected(err); ok {
			return s.rejectVideo(ctx, row, code)
		}
		return err
	}
}

func stepProgress(row *ent.MediaVideo) int64 {
	switch row.Stage {
	case mediavideo.StageScan:
		return row.ScanOffset
	case mediavideo.StageClean:
		return int64(row.CleanedChunks)
	case mediavideo.StageValidate, mediavideo.StageFinish:
		return 0
	default:
		return 0
	}
}

// quarantine reads the uploaded chunks, verifying every declared checksum.
func (s *Store) quarantine(ctx context.Context, row *ent.MediaVideo) *chunkFile {
	return &chunkFile{ctx: ctx, objects: s.objects, id: row.ID, space: "quarantine", sums: row.ChunkChecksums, size: row.Size, chunk: s.chunk, keep: 2}
}

// integrity turns a quarantine checksum mismatch into a deterministic rejection.
func integrity(err error) error {
	if errors.Is(err, errIntegrity) {
		return refuse(rejectIntegrity)
	}
	return err
}

// advance persists progress only if the row is still at the step this job read,
// and enqueues the continuation in the same transaction.
func (s *Store) advance(ctx context.Context, row *ent.MediaVideo, update func(*ent.MediaVideoUpdate), stage mediavideo.Stage, progress int64) error {
	tx, err := s.client.Tx(ctx)
	if err != nil {
		return err
	}
	q := tx.MediaVideo.Update().Where(mediavideo.IDEQ(row.ID), mediavideo.StateEQ(mediavideo.StateQueued), mediavideo.StageEQ(row.Stage))
	switch row.Stage {
	case mediavideo.StageScan:
		q.Where(mediavideo.ScanOffsetEQ(row.ScanOffset))
	case mediavideo.StageClean:
		q.Where(mediavideo.CleanedChunksEQ(row.CleanedChunks))
	case mediavideo.StageValidate, mediavideo.StageFinish:
	default:
	}
	update(q)
	key := ""
	if stage != "" {
		key = stepKey(row.ID, stage, progress)
		q.SetStage(stage).SetJobKey(key)
	}
	count, err := q.SetUpdatedAt(s.now().UTC()).Save(ctx)
	if err != nil {
		return errors.Join(err, tx.Rollback())
	}
	if count != 1 {
		return tx.Rollback() // Stale: another step, a removal or the reaper won.
	}
	if key != "" {
		if err = enqueueStep(ctx, tx, row.ID, stage, progress); err != nil {
			return errors.Join(err, tx.Rollback())
		}
	}
	return tx.Commit()
}

func (s *Store) rejectVideo(ctx context.Context, row *ent.MediaVideo, code string) error {
	_, err := s.client.MediaVideo.Update().Where(mediavideo.IDEQ(row.ID), mediavideo.StateEQ(mediavideo.StateQueued)).SetState(mediavideo.StateRejected).SetRejectCode(code).SetUpdatedAt(s.now().UTC()).Save(ctx)
	return err
}

func (s *Store) validateStep(ctx context.Context, row *ent.MediaVideo) error {
	facts, edits, err := walkVideo(s.quarantine(ctx, row), row.Size, row.Purpose == mediavideo.PurposeSeller)
	if err != nil {
		return integrity(err)
	}
	return s.advance(ctx, row, func(q *ent.MediaVideoUpdate) {
		q.SetContainer(facts.Container).SetDurationMs(facts.DurationMS).SetWidth(facts.Width).SetHeight(facts.Height).SetVideoCodec(facts.VideoCodec).SetAudioCodec(facts.AudioCodec).SetEdits(edits).SetScanOffset(0)
	}, mediavideo.StageScan, 0)
}

// scanStep scans overlapping windows from the persisted offset. Every byte is
// scanned; any scanner error is transient and never treated as clean.
func (s *Store) scanStep(ctx context.Context, row *ent.MediaVideo) error {
	file, started := s.quarantine(ctx, row), time.Now()
	buffer := make([]byte, min(int64(scanWindow), row.Size))
	offset := row.ScanOffset
	for windows := 0; windows < scanWindowsStep && time.Since(started) < videoStepBudget; windows++ {
		end := scanEnd(row.Size, offset)
		if offset < 0 || end <= offset {
			return refuse(rejectFormat)
		}
		window := buffer[:end-offset]
		if _, err := file.ReadAt(window, offset); err != nil {
			return integrity(err)
		}
		if err := s.scanner.Scan(ctx, window); err != nil {
			if errors.Is(err, ErrInfected) || errors.Is(err, ErrInvalid) {
				return refuse(rejectScanner)
			}
			return err
		}
		if end == row.Size {
			return s.advance(ctx, row, func(q *ent.MediaVideoUpdate) { q.SetCleanedChunks(0).SetCleanChecksums([]string{}) }, mediavideo.StageClean, 0)
		}
		offset += scanStride
	}
	return s.advance(ctx, row, func(q *ent.MediaVideoUpdate) { q.SetScanOffset(offset) }, mediavideo.StageScan, offset)
}

// cleanStep writes neutralized chunks under the clean namespace and records
// their checksums; quarantine bytes are re-verified before every edit.
func (s *Store) cleanStep(ctx context.Context, row *ent.MediaVideo) error {
	if row.CleanedChunks > row.ChunkCount || len(row.CleanChecksums) < row.CleanedChunks {
		return refuse(rejectIntegrity)
	}
	sums, started := append([]string{}, row.CleanChecksums[:row.CleanedChunks]...), time.Now()
	for i := int64(row.CleanedChunks); i < int64(row.ChunkCount) && len(sums)-row.CleanedChunks < cleanChunksStep && time.Since(started) < videoStepBudget; i++ {
		data, err := s.objects.Get(ctx, videoKey("quarantine", row.ID, i))
		if err != nil {
			return err
		}
		hash := sha256.Sum256(data)
		if int64(len(data)) != min(s.chunk, row.Size-i*s.chunk) || hex.EncodeToString(hash[:]) != row.ChunkChecksums[i] {
			return refuse(rejectIntegrity)
		}
		applyEdits(data, i*s.chunk, row.Edits)
		hash = sha256.Sum256(data)
		if err = s.objects.Put(ctx, videoKey("clean", row.ID, i), data, "application/octet-stream"); err != nil {
			return err
		}
		sums = append(sums, hex.EncodeToString(hash[:]))
	}
	if len(sums) == row.ChunkCount {
		return s.advance(ctx, row, func(q *ent.MediaVideoUpdate) { q.SetCleanedChunks(len(sums)).SetCleanChecksums(sums) }, mediavideo.StageFinish, 0)
	}
	return s.advance(ctx, row, func(q *ent.MediaVideoUpdate) { q.SetCleanedChunks(len(sums)).SetCleanChecksums(sums) }, mediavideo.StageClean, int64(len(sums)))
}

// finishStep binds the clean manifest (the strong ETag), deletes quarantine
// before the row becomes ready, and enqueues nothing further.
func (s *Store) finishStep(ctx context.Context, row *ent.MediaVideo) error {
	if len(row.CleanChecksums) != row.ChunkCount {
		return refuse(rejectIntegrity)
	}
	manifest := sha256.Sum256([]byte(strings.Join(row.CleanChecksums, "")))
	for i := range int64(row.ChunkCount) {
		if err := s.objects.Delete(ctx, videoKey("quarantine", row.ID, i)); err != nil {
			return err
		}
	}
	return s.advance(ctx, row, func(q *ent.MediaVideoUpdate) {
		q.SetState(mediavideo.StateReady).SetCleanManifest(hex.EncodeToString(manifest[:]))
	}, "", 0)
}
