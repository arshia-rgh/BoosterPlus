package media

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/mediavideo"
)

// windows mirrors scanStep's planning over a whole file.
func windows(size int64) [][2]int64 {
	out := [][2]int64{}
	for start := int64(0); ; start += scanStride {
		end := scanEnd(size, start)
		out = append(out, [2]int64{start, end})
		if end == size {
			return out
		}
	}
}

func TestScanWindowsCoverEveryByte(t *testing.T) {
	t.Parallel()
	if scanWindow != 4128768 || scanOverlap != 65536 || scanWindow > MaxBytes {
		t.Fatal("scan window exceeds the unchanged clamd stream limit")
	}
	for _, size := range []int64{1, scanOverlap, scanWindow - 1, scanWindow, scanWindow + 1, 3*scanStride + 5, MaxVideoBytes} {
		plan := windows(size)
		if plan[0][0] != 0 || plan[len(plan)-1][1] != size {
			t.Fatalf("size %d: file edges not covered", size)
		}
		for i, w := range plan {
			if w[1]-w[0] > scanWindow || w[1] <= w[0] {
				t.Fatalf("size %d: invalid window %v", size, w)
			}
			// Every pattern of up to 64 KiB crossing a stride boundary lies wholly
			// in the previous window, because consecutive windows overlap by 64 KiB.
			if i > 0 && plan[i-1][1]-w[0] != scanOverlap {
				t.Fatalf("size %d: windows %d/%d do not overlap by 64 KiB", size, i-1, i)
			}
		}
	}
}

func TestWorkerReadsOnlyVerifiedQuarantineChunks(t *testing.T) {
	t.Parallel()
	data := sampleMovie(1, "isom")
	const chunk = 37
	objects := &memoryObjects{}
	sums := []string{}
	for i := int64(0); i*chunk < int64(len(data)); i++ {
		part := data[i*chunk : min((i+1)*chunk, int64(len(data)))]
		hash := sha256.Sum256(part)
		sums = append(sums, hex.EncodeToString(hash[:]))
		if err := objects.Put(t.Context(), videoKey("quarantine", testVideoID, i), part, ""); err != nil {
			t.Fatal(err)
		}
	}
	store := &Store{objects: objects, chunk: chunk}
	row := &ent.MediaVideo{ID: testVideoID, Purpose: mediavideo.PurposeSeller, Size: int64(len(data)), ChunkCount: len(sums), ChunkChecksums: sums}
	facts, edits, err := walkVideo(store.quarantine(t.Context(), row), row.Size, true)
	want, plan, wantErr := walkVideo(bytes.NewReader(data), int64(len(data)), true)
	if err != nil || wantErr != nil || facts != want || len(edits) != len(plan) {
		t.Fatal("chunked validation differs from whole-file validation", err, wantErr)
	}
	// Clean chunks: each quarantine chunk gets the intersecting edits only.
	var clean []byte
	for i := int64(0); i < int64(row.ChunkCount); i++ {
		part, e := objects.Get(t.Context(), videoKey("quarantine", row.ID, i))
		if e != nil {
			t.Fatal(e)
		}
		applyEdits(part, i*chunk, edits)
		clean = append(clean, part...)
	}
	if !bytes.Equal(clean, cleaned(t, data, edits)) || bytes.Contains(clean, []byte("+35.6895")) {
		t.Fatal("per-chunk neutralization differs from whole-file neutralization")
	}
	if err = objects.Put(t.Context(), videoKey("quarantine", row.ID, 0), make([]byte, chunk), ""); err != nil {
		t.Fatal(err)
	}
	_, _, err = walkVideo(store.quarantine(t.Context(), row), row.Size, true)
	if code, _ := rejected(integrity(err)); code != rejectIntegrity {
		t.Fatal("tampered quarantine chunk was not an integrity rejection", err)
	}
}

func TestVideoStepKeysAndProgress(t *testing.T) {
	t.Parallel()
	if key := stepKey(testVideoID, mediavideo.StageScan, 4063232); key != "video:"+testVideoID+":scan:4063232" || len(key) > 160 {
		t.Fatal("unexpected job key", key)
	}
	row := &ent.MediaVideo{State: mediavideo.StateQueued, Stage: mediavideo.StageScan, Size: 100, ChunkCount: 4, ScanOffset: 50, CleanedChunks: 2}
	if stepProgress(row) != 50 || videoProgress(row) != 35 {
		t.Fatal("scan progress mismatch")
	}
	row.Stage = mediavideo.StageClean
	if stepProgress(row) != 2 || videoProgress(row) != 80 {
		t.Fatal("clean progress mismatch")
	}
	row.State = mediavideo.StateReady
	if videoProgress(row) != 100 {
		t.Fatal("ready progress mismatch")
	}
	pending := videoView(&ent.MediaVideo{State: mediavideo.StatePending, Received: "1010"}, false)
	if pending.State != "pending" || len(pending.Missing) != 2 || pending.Missing[0] != 1 || pending.Missing[1] != 3 {
		t.Fatal("missing chunks not reported", pending.Missing)
	}
	if videoView(&ent.MediaVideo{State: mediavideo.StateQueued}, true).State != "scan_failed" || videoView(&ent.MediaVideo{State: mediavideo.StateQueued}, false).State != "processing" {
		t.Fatal("queued state projection mismatch")
	}
}
