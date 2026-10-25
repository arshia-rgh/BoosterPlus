package identity

import (
	"bytes"
	"encoding/base64"
	"image/png"
	"net/url"
	"strings"
	"testing"
)

func TestEnrollmentQRHasCompleteQuietZone(t *testing.T) {
	for _, label := range []string{"PLAYORA Admin:staff@example.test", "PLAYORA Customer:" + strings.Repeat("a", 64) + "@" + strings.Repeat("b", 180) + ".test"} {
		t.Run(label[:12], func(t *testing.T) {
			uri := "otpauth://totp/" + url.PathEscape(label) + "?algorithm=SHA1&digits=6&period=30&secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"
			encoded, err := enrollmentQR(uri)
			if err != nil || !strings.HasPrefix(encoded, "data:image/png;base64,") || len(encoded) > 131072 {
				t.Fatal("private PNG generation failed", err)
			}
			raw, err := base64.StdEncoding.DecodeString(strings.TrimPrefix(encoded, "data:image/png;base64,"))
			if err != nil {
				t.Fatal(err)
			}
			picture, err := png.Decode(bytes.NewReader(raw))
			if err != nil {
				t.Fatal(err)
			}
			side := picture.Bounds().Dx()
			if side != picture.Bounds().Dy() || side < 100 {
				t.Fatal("invalid QR dimensions")
			}
			dark := false
			for y := range side {
				for x := range side {
					r, g, b, a := picture.At(x, y).RGBA()
					if a != 65535 || (r != 0 && r != 65535) || r != g || g != b {
						t.Fatal("QR contrast changed")
					}
					if x < 16 || y < 16 || x >= side-16 || y >= side-16 {
						if r != 65535 {
							t.Fatal("QR quiet zone missing")
						}
					} else if r == 0 {
						dark = true
					}
				}
			}
			if !dark {
				t.Fatal("empty QR")
			}
		})
	}
}
func TestEnrollmentQRBoundsWithoutEchoingInput(t *testing.T) {
	for _, input := range []string{"", strings.Repeat("private-marker", 1537)} {
		value, err := enrollmentQR(input)
		if err == nil || value != "" || strings.Contains(err.Error(), "private-marker") {
			t.Fatal("unbounded or exposed QR input")
		}
	}
}
