package media

import (
	"bytes"
	"os"
	"testing"
)

// testdata/sample-h264.mp4 is a 2 s, 320×180 H.264 file written by AVFoundation
// (frontend/tests/fixtures/media/generate-sample.swift): a real encoder layout,
// not a synthetic box builder.
func TestVideoWalkerAcceptsRealEncoderOutput(t *testing.T) {
	t.Parallel()
	data, err := os.ReadFile("testdata/sample-h264.mp4")
	if err != nil {
		t.Fatal(err)
	}
	if !videoHead(data) {
		t.Fatal("real H.264 file refused by the chunk-0 check")
	}
	facts, edits, err := walkVideo(bytes.NewReader(data), int64(len(data)), false)
	if err != nil {
		t.Fatal("real H.264 file refused for public use", err)
	}
	if facts.Container != "mp4" || facts.VideoCodec != "avc1" || facts.Width != 320 || facts.Height != 180 || facts.DurationMS != 2000 {
		t.Fatalf("unexpected facts %+v", facts)
	}
	clean := cleaned(t, data, edits)
	again, more, err := walkVideo(bytes.NewReader(clean), int64(len(clean)), false)
	if err != nil || again != facts || !bytes.Equal(cleaned(t, clean, more), clean) {
		t.Fatal("clean output does not re-validate idempotently", err)
	}
}
