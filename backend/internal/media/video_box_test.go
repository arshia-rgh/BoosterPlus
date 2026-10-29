package media

import (
	"bytes"
	"encoding/binary"
	"math"
	"testing"
)

// Synthetic ISO-BMFF builders. Fixtures are generated in code; no real camera
// files (or their metadata) are committed.
func bx(typ string, parts ...[]byte) []byte {
	payload := bytes.Join(parts, nil)
	size := 8 + len(payload)
	if size < 0 || size > math.MaxUint32 {
		panic("synthetic box exceeds 32-bit size")
	}
	out := make([]byte, 8, size)
	binary.BigEndian.PutUint32(out, uint32(size))
	copy(out[4:], typ)
	return append(out, payload...)
}

func largeBox(typ string, payload []byte) []byte {
	out := make([]byte, 16, 16+len(payload))
	binary.BigEndian.PutUint32(out, 1)
	copy(out[4:], typ)
	binary.BigEndian.PutUint64(out[8:], uint64(16+len(payload)))
	return append(out, payload...)
}

func ftypBox(major string, compatible ...string) []byte {
	payload := append([]byte(major), 0, 0, 2, 0)
	for _, b := range compatible {
		payload = append(payload, b...)
	}
	return bx("ftyp", payload)
}

// stampedPayload fills creation/modification times with a recognizable marker.
func stampedPayload(version byte, size int) []byte {
	p := make([]byte, size)
	p[0] = version
	stamps := 8
	if version == 1 {
		stamps = 16
	}
	for i := 4; i < 4+stamps; i++ {
		p[i] = 0xA5
	}
	return p
}

func mvhdBox(version byte, scale uint32, duration uint64) []byte {
	if version == 1 {
		p := stampedPayload(1, 112)
		binary.BigEndian.PutUint32(p[20:], scale)
		binary.BigEndian.PutUint64(p[24:], duration)
		return bx("mvhd", p)
	}
	if duration > math.MaxUint32 {
		panic("version 0 mvhd duration exceeds 32 bits")
	}
	p := stampedPayload(0, 100)
	binary.BigEndian.PutUint32(p[12:], scale)
	binary.BigEndian.PutUint32(p[16:], uint32(duration))
	return bx("mvhd", p)
}

func tkhdBox(version byte, width, height uint32) []byte {
	if version == 1 {
		p := stampedPayload(1, 96)
		binary.BigEndian.PutUint32(p[88:], width<<16)
		binary.BigEndian.PutUint32(p[92:], height<<16)
		return bx("tkhd", p)
	}
	p := stampedPayload(0, 84)
	binary.BigEndian.PutUint32(p[76:], width<<16)
	binary.BigEndian.PutUint32(p[80:], height<<16)
	return bx("tkhd", p)
}

func mdhdBox(version byte) []byte {
	if version == 1 {
		return bx("mdhd", stampedPayload(1, 36))
	}
	return bx("mdhd", stampedPayload(0, 24))
}

func hdlrBox(handler string) []byte {
	p := make([]byte, 25)
	copy(p[8:], handler)
	return bx("hdlr", p)
}

func stsdBox(codec string) []byte {
	p := []byte{0, 0, 0, 0, 0, 0, 0, 1}
	return bx("stsd", p, bx(codec, make([]byte, 8)))
}

func trakBox(version byte, handler, codec string, extra ...[]byte) []byte {
	minf := bx("minf", bx("vmhd", make([]byte, 12)), bx("stbl", stsdBox(codec), bx("stts", make([]byte, 8))))
	mdia := bx("mdia", mdhdBox(version), hdlrBox(handler), minf)
	return bx("trak", append([][]byte{tkhdBox(version, 1920, 1080), mdia}, extra...)...)
}

var gpsUdta = bx("udta", bx("©xyz", []byte("+35.6895+139.6917/")))

func sampleMovie(version byte, brand string, moovExtra ...[]byte) []byte {
	moov := bx("moov", append([][]byte{mvhdBox(version, 1000, 12500), trakBox(version, "vide", "avc1"), trakBox(version, "soun", "mp4a"), gpsUdta}, moovExtra...)...)
	return bytes.Join([][]byte{ftypBox(brand, "isom", "mp42"), moov, bx("mdat", bytes.Repeat([]byte{0x42}, 200))}, nil)
}

func cleaned(t *testing.T, data []byte, edits [][]int64) []byte {
	t.Helper()
	out := bytes.Clone(data)
	applyEdits(out, 0, edits)
	return out
}

func TestVideoWalkerAcceptsSupportedContainers(t *testing.T) {
	t.Parallel()
	moovLast := bytes.Join([][]byte{ftypBox("isom"), bx("mdat", []byte("frames")), bx("moov", mvhdBox(0, 600, 600), trakBox(0, "vide", "hvc1"))}, nil)
	zeroLast := append(bytes.Join([][]byte{ftypBox("mp42"), bx("moov", mvhdBox(0, 600, 600), trakBox(0, "vide", "avc1"))}, nil), 0, 0, 0, 0, 'm', 'd', 'a', 't', 1, 2, 3)
	large := bytes.Join([][]byte{ftypBox("iso6"), bx("moov", mvhdBox(1, 90000, 90000), trakBox(1, "vide", "av01")), largeBox("mdat", []byte("large"))}, nil)
	fragmented := bytes.Join([][]byte{ftypBox("iso5", "dash"), bx("moov", mvhdBox(0, 1000, 0), trakBox(0, "vide", "avc3"), bx("mvex", bx("mehd", []byte{0, 0, 0, 0, 0, 0, 0x27, 0x10}), bx("trex", make([]byte, 24)))), bx("moof", make([]byte, 16)), bx("mdat", []byte("frag"))}, nil)
	for name, tc := range map[string]struct {
		data      []byte
		container string
		codec     string
		duration  int64
	}{
		"mp4":        {sampleMovie(0, "isom"), "mp4", "avc1", 12500},
		"mov":        {sampleMovie(0, "qt  "), "mov", "avc1", 12500},
		"version1":   {sampleMovie(1, "mp42"), "mp4", "avc1", 12500},
		"moov last":  {moovLast, "mp4", "hvc1", 1000},
		"size zero":  {zeroLast, "mp4", "avc1", 1000},
		"largesize":  {large, "mp4", "av01", 1000},
		"fragmented": {fragmented, "mp4", "avc3", 10000},
	} {
		facts, edits, err := walkVideo(bytes.NewReader(tc.data), int64(len(tc.data)), false)
		if err != nil || facts.Container != tc.container || facts.VideoCodec != tc.codec || facts.DurationMS != tc.duration || facts.Width != 1920 || facts.Height != 1080 {
			t.Fatalf("%s: unexpected facts %+v %v", name, facts, err)
		}
		clean := cleaned(t, tc.data, edits)
		again, plan, err := walkVideo(bytes.NewReader(clean), int64(len(clean)), false)
		if err != nil || again != facts || !bytes.Equal(cleaned(t, clean, plan), clean) {
			t.Fatalf("%s: clean output is not idempotent: %v", name, err)
		}
	}
}

func TestVideoWalkerRejections(t *testing.T) {
	t.Parallel()
	valid := sampleMovie(0, "isom")
	tooLong := bytes.Join([][]byte{ftypBox("isom"), bx("moov", mvhdBox(0, 1000, 600001), trakBox(0, "vide", "avc1"))}, nil)
	overlap := bytes.Clone(valid)
	binary.BigEndian.PutUint32(overlap[len(ftypBox("isom", "isom", "mp42"))+8:], 1<<20) // mvhd larger than moov
	many := ftypBox("isom")
	for range videoMaxBoxes {
		many = append(many, bx("free")...)
	}
	for name, tc := range map[string]struct {
		data []byte
		code string
	}{
		"truncated":       {valid[:len(valid)-10], rejectFormat},
		"trailing":        {append(bytes.Clone(valid), 1, 2, 3), rejectFormat},
		"gap":             {append(bytes.Clone(valid), make([]byte, 7)...), rejectFormat},
		"overlap":         {overlap, rejectFormat},
		"unknown top":     {append(bytes.Clone(valid), bx("junk", []byte("x"))...), rejectFormat},
		"missing ftyp":    {valid[len(ftypBox("isom", "isom", "mp42")):], rejectFormat},
		"missing moov":    {bytes.Join([][]byte{ftypBox("isom"), bx("mdat", []byte("x"))}, nil), rejectFormat},
		"second moov":     {append(bytes.Clone(valid), bx("moov", mvhdBox(0, 1, 1))...), rejectFormat},
		"heif":            {bytes.Join([][]byte{ftypBox("heic", "mif1"), bx("meta", make([]byte, 8))}, nil), rejectFormat},
		"no video":        {bytes.Join([][]byte{ftypBox("isom"), bx("moov", mvhdBox(0, 1000, 1000), trakBox(0, "soun", "mp4a"))}, nil), rejectTracks},
		"encrypted track": {bytes.Join([][]byte{ftypBox("isom"), bx("moov", mvhdBox(0, 1000, 1000), trakBox(0, "vide", "encv"))}, nil), rejectEncrypted},
		"compressed moov": {bytes.Join([][]byte{ftypBox("qt  "), bx("moov", bx("cmov", make([]byte, 12)))}, nil), rejectEncrypted},
		"duration":        {tooLong, rejectDuration},
		"box bound":       {many, rejectFormat},
		"child size zero": {bytes.Join([][]byte{ftypBox("isom"), bx("moov", []byte{0, 0, 0, 0, 'f', 'r', 'e', 'e'})}, nil), rejectFormat},
	} {
		_, _, err := walkVideo(bytes.NewReader(tc.data), int64(len(tc.data)), true)
		if code, ok := rejected(err); !ok || code != tc.code {
			t.Fatalf("%s: got %v, want %s", name, err, tc.code)
		}
	}
	huge := bytes.Join([][]byte{ftypBox("isom"), bx("moov", mvhdBox(0, 1, 1), trakBox(0, "vide", "avc1"), bx("free", make([]byte, videoMaxMoov)))}, nil)
	_, _, err := walkVideo(bytes.NewReader(huge), int64(len(huge)), true)
	if code, _ := rejected(err); code != rejectFormat {
		t.Fatal("oversized moov accepted")
	}
}

func TestVideoNeutralizationPlan(t *testing.T) {
	t.Parallel()
	for _, version := range []byte{0, 1} {
		data := sampleMovie(version, "isom")
		_, edits, err := walkVideo(bytes.NewReader(data), int64(len(data)), false)
		if err != nil {
			t.Fatal(err)
		}
		clean := cleaned(t, data, edits)
		if len(clean) != len(data) || bytes.Contains(clean, []byte("+35.6895")) || bytes.Contains(clean, []byte("udta")) || bytes.Contains(clean, []byte{0xA5, 0xA5}) {
			t.Fatalf("version %d: metadata or timestamps survived", version)
		}
		if !bytes.Contains(clean, bx("free", make([]byte, len(gpsUdta)-8))) {
			t.Fatalf("version %d: udta was not turned into a zero-filled free box", version)
		}
		// Edits spanning chunk boundaries apply to their intersections.
		for _, size := range []int{1, 7, 37, 64, len(data)} {
			split := bytes.Clone(data)
			for base := 0; base < len(split); base += size {
				applyEdits(split[base:min(base+size, len(split))], int64(base), edits)
			}
			if !bytes.Equal(split, clean) {
				t.Fatalf("chunk size %d changed the clean output", size)
			}
		}
	}
	timecode := bytes.Join([][]byte{ftypBox("qt  "), bx("moov", mvhdBox(0, 600, 600), trakBox(0, "vide", "avc1"), trakBox(0, "tmcd", "tmcd", bx("udta", []byte("device-serial")))), bx("meta", []byte("top-level-location"))}, nil)
	_, _, err := walkVideo(bytes.NewReader(timecode), int64(len(timecode)), false)
	if code, _ := rejected(err); code != rejectTracks {
		t.Fatal("public video kept a metadata track")
	}
	_, edits, err := walkVideo(bytes.NewReader(timecode), int64(len(timecode)), true)
	if err != nil {
		t.Fatal(err)
	}
	clean := cleaned(t, timecode, edits)
	if bytes.Contains(clean, []byte("device-serial")) || bytes.Contains(clean, []byte("top-level-location")) || bytes.Contains(clean, []byte("tmcd")) {
		t.Fatal("seller metadata track was not neutralized")
	}
	if facts, _, err := walkVideo(bytes.NewReader(clean), int64(len(clean)), true); err != nil || facts.VideoCodec != "avc1" {
		t.Fatal("neutralized seller file no longer validates", err)
	}
}

func TestVideoHeadFastCheck(t *testing.T) {
	t.Parallel()
	if !videoHead(sampleMovie(0, "isom")) || !videoHead(sampleMovie(0, "qt  ")) {
		t.Fatal("supported brand refused")
	}
	for _, data := range [][]byte{nil, []byte("\x89PNG\r\n\x1a\n0000000000"), ftypBox("heic", "mif1"), bx("ftyp", make([]byte, 5000))} {
		if videoHead(append(bytes.Clone(data), make([]byte, 16)...)) {
			t.Fatal("non-video accepted by the chunk-0 check")
		}
	}
}

// An ftyp the fast check accepts is never refused by the walker for its size.
func TestVideoFtypLimitShared(t *testing.T) {
	t.Parallel()
	brands := append([]byte("isom\x00\x00\x02\x00"), bytes.Repeat([]byte("mp42"), (videoMaxFtyp-8)/4)...)
	edge := bytes.Join([][]byte{bx("ftyp", brands), sampleMovie(0, "isom")[len(ftypBox("isom", "isom", "mp42")):]}, nil)
	if !videoHead(edge) {
		t.Fatal("largest allowed ftyp refused by the chunk-0 check")
	}
	if _, _, err := walkVideo(bytes.NewReader(edge), int64(len(edge)), false); err != nil {
		t.Fatal("largest allowed ftyp refused by the walker", err)
	}
	over := bytes.Join([][]byte{bx("ftyp", append(brands, "mp42"...)), sampleMovie(0, "isom")[len(ftypBox("isom", "isom", "mp42")):]}, nil)
	if videoHead(over) {
		t.Fatal("oversized ftyp accepted by the chunk-0 check")
	}
}

// Metadata retyped to free/skip/wide is still zero-filled before publication.
func TestVideoPaddingBoxesZeroFilled(t *testing.T) {
	t.Parallel()
	secret := []byte("+35.6892+051.3890/ GPS secret")
	for _, typ := range []string{"free", "skip", "wide"} {
		data := append(sampleMovie(0, "isom"), bx(typ, secret)...)
		_, edits, err := walkVideo(bytes.NewReader(data), int64(len(data)), false)
		if err != nil {
			t.Fatal(typ, err)
		}
		clean := cleaned(t, data, edits)
		if bytes.Contains(clean, secret[:12]) || len(clean) != len(data) {
			t.Fatal(typ, "padding payload survived neutralization")
		}
		_, again, err := walkVideo(bytes.NewReader(clean), int64(len(clean)), false)
		if err != nil || !bytes.Equal(cleaned(t, clean, again), clean) {
			t.Fatal(typ, "neutralization is not idempotent", err)
		}
	}
}

func FuzzVideoBoxes(f *testing.F) {
	f.Add(sampleMovie(0, "isom"), true)
	f.Add(sampleMovie(1, "qt  "), false)
	f.Add(bytes.Join([][]byte{ftypBox("iso5", "dash"), bx("moov", mvhdBox(0, 1000, 0), trakBox(0, "vide", "avc3"), bx("mvex", bx("mehd", make([]byte, 8)))), bx("moof", nil)}, nil), true)
	f.Fuzz(func(t *testing.T, data []byte, seller bool) {
		facts, edits, err := walkVideo(bytes.NewReader(data), int64(len(data)), seller)
		if err != nil {
			return
		}
		if len(edits) > videoMaxEdits || facts.VideoCodec == "" {
			t.Fatal("accepted file escaped a bound")
		}
		clean := cleaned(t, data, edits)
		again, plan, err := walkVideo(bytes.NewReader(clean), int64(len(clean)), seller)
		if err != nil || again != facts || !bytes.Equal(cleaned(t, clean, plan), clean) {
			t.Fatal("neutralized output is not stable", err)
		}
	})
}
