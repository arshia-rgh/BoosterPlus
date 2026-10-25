package identity

import (
	"bytes"
	"encoding/base64"
	"errors"
	"image"
	"image/color"
	"image/draw"
	"image/png"

	"github.com/boombuler/barcode"
	"github.com/boombuler/barcode/qr"
)

// enrollmentQR encodes the exact locally generated enrollment URI. The image
// leaves only in the authenticated no-store response, never a public QR URL.
func enrollmentQR(uri string) (string, error) {
	if len(uri) == 0 || len(uri) > 1536 {
		return "", errors.New("invalid authenticator image input")
	}
	code, err := qr.Encode(uri, qr.M, qr.Auto)
	if err != nil {
		return "", errors.New("authenticator image encoding failed")
	}
	const scale = 4
	modules := code.Bounds().Dx()
	scaled, err := barcode.Scale(code, modules*scale, modules*scale)
	if err != nil {
		return "", errors.New("authenticator image scaling failed")
	}
	// Preserve four complete white modules on every edge, including long labels.
	side := (modules + 8) * scale
	picture := image.NewRGBA(image.Rect(0, 0, side, side))
	draw.Draw(picture, picture.Bounds(), image.NewUniform(color.White), image.Point{}, draw.Src)
	draw.Draw(picture, image.Rect(4*scale, 4*scale, side-4*scale, side-4*scale), scaled, scaled.Bounds().Min, draw.Src)
	var encoded bytes.Buffer
	if err = png.Encode(&encoded, picture); err != nil {
		return "", errors.New("authenticator image serialization failed")
	}
	return "data:image/png;base64," + base64.StdEncoding.EncodeToString(encoded.Bytes()), nil
}
