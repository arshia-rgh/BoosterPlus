package media

import (
	"encoding/binary"
	"errors"
	"io"
	"math"
)

// Bounded ISO-BMFF (MP4/MOV) validation (ENGINEERING_DESIGN §5). The walker reads
// box headers and small fixed-size payloads only; sample data is never parsed.
const (
	videoMaxDepth   = 8
	videoMaxBoxes   = 20000
	videoMaxMoov    = 32 << 20
	videoMaxEdits   = 256
	videoMaxSeconds = 600
	videoMaxPixels  = 8192
	// videoMaxFtyp bounds the ftyp payload for both the chunk-0 check and the
	// walker, so a file the fast check accepts is never refused for its ftyp size.
	videoMaxFtyp = 256
)

// Reject codes are persisted and shown to uploaders; scanner names never are.
const (
	rejectFormat    = "format"
	rejectTracks    = "tracks"
	rejectEncrypted = "encrypted"
	rejectDuration  = "duration"
	rejectIntegrity = "integrity"
	rejectScanner   = "rejected"
	rejectExpired   = "expired"
)

// Edit kinds: zero-fill a range, or write the "free" box type over a type field.
const (
	editZero = 0
	editFree = 1
)

type rejection struct{ code string }

func (rejection) Error() string { return "video rejected" }
func refuse(code string) error  { return rejection{code} }

// rejected reports a deterministic rejection code; other errors are transient.
func rejected(err error) (string, bool) {
	var r rejection
	if errors.As(err, &r) {
		return r.code, true
	}
	return "", false
}

// VideoFacts are the playback facts of a validated container. Zero means unknown.
type VideoFacts struct {
	Container  string
	DurationMS int64
	Width      int
	Height     int
	VideoCodec string
	AudioCodec string
}

var (
	videoBrands = map[string]bool{"isom": true, "iso2": true, "iso3": true, "iso4": true, "iso5": true, "iso6": true, "mp41": true, "mp42": true, "avc1": true, "qt  ": true, "M4V ": true, "M4VH": true, "M4VP": true, "MSNV": true, "dash": true}
	videoCodecs = map[string]bool{"avc1": true, "avc3": true, "hvc1": true, "hev1": true, "av01": true, "vp09": true}
	audioCodecs = map[string]bool{"mp4a": true, "Opus": true}
)

// ftypBrands checks a complete ftyp payload: an allowlisted major or compatible brand.
func ftypBrands(payload []byte) (major string, ok bool) {
	if len(payload) < 8 || len(payload)%4 != 0 {
		return "", false
	}
	major = string(payload[:4])
	ok = videoBrands[major]
	for i := 8; i < len(payload) && !ok; i += 4 {
		ok = videoBrands[string(payload[i:i+4])]
	}
	return major, ok
}

// videoHead is the chunk-0 fast format check, so a non-video is refused before
// hundreds of megabytes are uploaded. The full walker repeats it after upload.
func videoHead(data []byte) bool {
	if len(data) < 16 || string(data[4:8]) != "ftyp" {
		return false
	}
	size := int(binary.BigEndian.Uint32(data[:4]))
	if size < 16 || size-8 > videoMaxFtyp || size > len(data) {
		return false
	}
	_, ok := ftypBrands(data[8:size])
	return ok
}

type box struct {
	typ                 string
	start, payload, end int64
}

type trackInfo struct {
	handler, codec string
	width, height  uint32
}

type boxWalker struct {
	r                         io.ReaderAt
	size                      int64
	seller                    bool
	boxes                     int
	edits                     [][]int64
	facts                     VideoFacts
	scale, duration, fragment int64
	video, audio              bool
	scratch                   [videoMaxFtyp]byte
}

// walkVideo validates a whole container and returns its facts and the metadata
// neutralization plan. Seller files neutralize non-audio/video tracks; staff
// (public) files reject them.
func walkVideo(r io.ReaderAt, size int64, seller bool) (VideoFacts, [][]int64, error) {
	w := &boxWalker{r: r, size: size, seller: seller, edits: [][]int64{}}
	if err := w.top(); err != nil {
		return VideoFacts{}, nil, err
	}
	return w.facts, w.edits, nil
}

// field reads the first n payload bytes of a box that must hold at least n.
func (w *boxWalker) field(b box, n int64) ([]byte, error) {
	if b.end-b.payload < n {
		return nil, refuse(rejectFormat)
	}
	return w.read(b.payload, n)
}

func (w *boxWalker) read(off, n int64) ([]byte, error) {
	if n < 0 || n > int64(len(w.scratch)) || off < 0 || off > w.size-n {
		return nil, refuse(rejectFormat)
	}
	p := w.scratch[:n]
	got, err := w.r.ReadAt(p, off)
	if int64(got) == n {
		return p, nil
	}
	if err == nil || errors.Is(err, io.EOF) || errors.Is(err, io.ErrUnexpectedEOF) {
		return nil, refuse(rejectFormat)
	}
	return nil, err
}

// next reads one box header inside [off, end). A zero size (extends to EOF) is
// only valid at the top level, where it is necessarily the last box.
func (w *boxWalker) next(off, end int64, top bool) (box, error) {
	w.boxes++
	if w.boxes > videoMaxBoxes || end-off < 8 {
		return box{}, refuse(rejectFormat)
	}
	head, err := w.read(off, 8)
	if err != nil {
		return box{}, err
	}
	size, typ, header := int64(binary.BigEndian.Uint32(head[:4])), string(head[4:8]), int64(8)
	switch size {
	case 1:
		if end-off < 16 {
			return box{}, refuse(rejectFormat)
		}
		large, e := w.read(off+8, 8)
		if e != nil {
			return box{}, e
		}
		size, header = count64(large), 16
	case 0:
		if !top {
			return box{}, refuse(rejectFormat)
		}
		size = end - off
	}
	if size < header || size > end-off {
		return box{}, refuse(rejectFormat)
	}
	return box{typ, off, off + header, off + size}, nil
}

func (w *boxWalker) edit(offset, length, kind int64) error {
	if length <= 0 {
		return nil
	}
	if len(w.edits) >= videoMaxEdits {
		return refuse(rejectFormat)
	}
	w.edits = append(w.edits, []int64{offset, length, kind})
	return nil
}

// neutralize keeps every offset: the type becomes "free" and the payload is
// zero-filled, so location/device bytes cannot be read back.
func (w *boxWalker) neutralize(b box) error {
	if err := w.edit(b.start+4, 4, editFree); err != nil {
		return err
	}
	return w.edit(b.payload, b.end-b.payload, editZero)
}

func (w *boxWalker) children(parent box, depth int, visit func(box) error) error {
	if depth > videoMaxDepth {
		return refuse(rejectFormat)
	}
	for off := parent.payload; off < parent.end; {
		b, err := w.next(off, parent.end, false)
		if err != nil {
			return err
		}
		if err = visit(b); err != nil {
			return err
		}
		off = b.end
	}
	return nil
}

func (w *boxWalker) top() error {
	moov := false
	for off := int64(0); off < w.size; {
		b, err := w.next(off, w.size, true)
		if err != nil {
			return err
		}
		switch {
		case off == 0:
			err = w.ftyp(b)
		case b.typ == "moov":
			if moov || b.end-b.start > videoMaxMoov {
				return refuse(rejectFormat)
			}
			moov = true
			err = w.moov(b)
		case b.typ == "mdat", b.typ == "moof", b.typ == "mfra", b.typ == "sidx", b.typ == "styp":
		// Editors "delete" metadata by retyping it to free/skip/wide, so padding
		// payloads are zero-filled like any other neutralized box.
		case b.typ == "uuid", b.typ == "meta", b.typ == "free", b.typ == "skip", b.typ == "wide":
			err = w.neutralize(b)
		default:
			return refuse(rejectFormat)
		}
		if err != nil {
			return err
		}
		off = b.end
	}
	if !moov {
		return refuse(rejectFormat)
	}
	if !w.video {
		return refuse(rejectTracks)
	}
	return w.durationFact()
}

func (w *boxWalker) ftyp(b box) error {
	n := b.end - b.payload
	if b.typ != "ftyp" || n > int64(len(w.scratch)) {
		return refuse(rejectFormat)
	}
	payload, err := w.read(b.payload, n)
	if err != nil {
		return err
	}
	major, ok := ftypBrands(payload)
	if !ok {
		return refuse(rejectFormat)
	}
	w.facts.Container = "mp4"
	if major == "qt  " {
		w.facts.Container = "mov"
	}
	return nil
}

// stamped zero-fills a version 0/1 full box's creation/modification times and
// returns its version and the first need0/need1 payload bytes.
func (w *boxWalker) stamped(b box, need0, need1 int64) ([]byte, byte, error) {
	head, err := w.field(b, 1)
	if err != nil {
		return nil, 0, err
	}
	version, need, stamps := head[0], need0, int64(8)
	switch version {
	case 0:
	case 1:
		need, stamps = need1, 16
	default:
		return nil, 0, refuse(rejectFormat)
	}
	if b.end-b.payload < need {
		return nil, 0, refuse(rejectFormat)
	}
	if err = w.edit(b.payload+4, stamps, editZero); err != nil {
		return nil, 0, err
	}
	data, err := w.read(b.payload, need)
	return data, version, err
}

func (w *boxWalker) moov(parent box) error {
	return w.children(parent, 1, func(b box) error {
		switch b.typ {
		case "mvhd":
			data, version, err := w.stamped(b, 20, 32)
			if err != nil {
				return err
			}
			if version == 0 {
				w.scale, w.duration = int64(binary.BigEndian.Uint32(data[12:16])), int64(binary.BigEndian.Uint32(data[16:20]))
				if w.duration == 0xFFFFFFFF {
					w.duration = 0 // All ones means unknown.
				}
			} else {
				w.scale, w.duration = int64(binary.BigEndian.Uint32(data[20:24])), count64(data[24:32])
				if binary.BigEndian.Uint64(data[24:32]) == ^uint64(0) {
					w.duration = 0
				}
			}
			return nil
		case "trak":
			return w.trak(b)
		case "mvex":
			return w.children(b, 2, func(c box) error {
				if c.typ != "mehd" {
					return nil
				}
				head, err := w.field(c, 1)
				if err != nil {
					return err
				}
				if head[0] == 1 {
					data, e := w.field(c, 12)
					if e == nil {
						w.fragment = count64(data[4:12])
					}
					return e
				}
				data, err := w.field(c, 8)
				if err == nil {
					w.fragment = int64(binary.BigEndian.Uint32(data[4:8]))
				}
				return err
			})
		case "iods":
			return nil
		case "cmov", "pssh":
			return refuse(rejectEncrypted)
		default:
			return w.neutralize(b)
		}
	})
}

func (w *boxWalker) trak(parent box) error {
	mark := len(w.edits)
	var t trackInfo
	err := w.children(parent, 2, func(b box) error {
		switch b.typ {
		case "tkhd":
			data, version, err := w.stamped(b, 84, 96)
			if err != nil {
				return err
			}
			at := 76
			if version == 1 {
				at = 88
			}
			t.width, t.height = binary.BigEndian.Uint32(data[at:at+4])>>16, binary.BigEndian.Uint32(data[at+4:at+8])>>16
			return nil
		case "edts", "tref":
			return nil
		case "mdia":
			return w.mdia(b, &t)
		default:
			return w.neutralize(b)
		}
	})
	if err != nil {
		return err
	}
	video, audio := t.handler == "vide" && videoCodecs[t.codec], t.handler == "soun" && audioCodecs[t.codec]
	switch {
	case t.codec == "encv" || t.codec == "enca":
		return refuse(rejectEncrypted)
	case !video && !audio:
		// Timecode, metadata and text tracks may carry location or device data.
		if !w.seller {
			return refuse(rejectTracks)
		}
		w.edits = w.edits[:mark]
		return w.neutralize(parent)
	case video && (t.width > videoMaxPixels || t.height > videoMaxPixels):
		return refuse(rejectFormat)
	case video && !w.video:
		w.video, w.facts.VideoCodec, w.facts.Width, w.facts.Height = true, t.codec, int(t.width), int(t.height)
	case audio && !w.audio:
		w.audio, w.facts.AudioCodec = true, t.codec
	}
	return nil
}

func (w *boxWalker) mdia(parent box, t *trackInfo) error {
	return w.children(parent, 3, func(b box) error {
		switch b.typ {
		case "mdhd":
			_, _, err := w.stamped(b, 12, 20)
			return err
		case "hdlr":
			data, err := w.field(b, 12)
			if err == nil {
				t.handler = string(data[8:12])
			}
			return err
		case "minf":
			return w.children(b, 4, func(c box) error {
				if c.typ != "stbl" {
					return nil
				}
				return w.children(c, 5, func(d box) error {
					if d.typ != "stsd" || t.codec != "" {
						return nil
					}
					return w.sampleEntry(d, t)
				})
			})
		default:
			return w.neutralize(b)
		}
	})
}

// sampleEntry reads only the first sample entry's fourcc (the codec).
func (w *boxWalker) sampleEntry(b box, t *trackInfo) error {
	data, err := w.field(b, 16)
	if err != nil {
		return err
	}
	w.boxes++
	size := int64(binary.BigEndian.Uint32(data[8:12]))
	if binary.BigEndian.Uint32(data[4:8]) == 0 || size < 8 || size > b.end-b.payload-8 {
		return refuse(rejectFormat)
	}
	t.codec = string(data[12:16])
	return nil
}

func (w *boxWalker) durationFact() error {
	duration := w.duration
	if duration == 0 {
		duration = w.fragment
	}
	if w.scale == 0 || duration == 0 {
		return nil
	}
	seconds, rest := duration/w.scale, duration%w.scale
	if seconds > videoMaxSeconds || seconds == videoMaxSeconds && rest > 0 {
		return refuse(rejectDuration)
	}
	w.facts.DurationMS = seconds*1000 + rest*1000/w.scale
	return nil
}

// count64 reads a 64-bit big-endian count; values beyond int64 saturate, which
// every size and duration bound then rejects.
func count64(b []byte) int64 {
	hi, lo := binary.BigEndian.Uint32(b[:4]), binary.BigEndian.Uint32(b[4:8])
	if hi >= 1<<31 {
		return math.MaxInt64
	}
	return int64(hi)<<32 | int64(lo)
}

// applyEdits applies the plan to one chunk starting at base; edits spanning
// chunk boundaries apply to their intersection.
func applyEdits(data []byte, base int64, edits [][]int64) {
	end := base + int64(len(data))
	for _, e := range edits {
		if len(e) != 3 || e[1] <= 0 {
			continue
		}
		lo, hi := max(e[0], base), min(e[0]+e[1], end)
		if lo >= hi {
			continue
		}
		part := data[lo-base : hi-base]
		if e[2] == editFree {
			copy(part, "free"[lo-e[0]:hi-e[0]])
		} else {
			clear(part)
		}
	}
}

// Scan windows overlap so every contiguous pattern up to 64 KiB lies wholly in
// one window, each within the unchanged clamd stream limits (§6).
const (
	scanWindow  = 4<<20 - 64<<10
	scanOverlap = 64 << 10
	scanStride  = scanWindow - scanOverlap
)

// scanEnd returns the end of the window starting at start.
func scanEnd(size, start int64) int64 { return min(size, start+scanWindow) }
