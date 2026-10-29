package media

import (
	"errors"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

func TestVideoIntentValidation(t *testing.T) {
	t.Parallel()
	store := &Store{chunk: MaxBytes}
	sum := strings.Repeat("a", 64)
	sums := func(n int) []string {
		out := make([]string, n)
		for i := range out {
			out[i] = sum
		}
		return out
	}
	seller := VideoIntent{RequestKey: testVideoID, Purpose: "seller", SubmissionID: "6f1d2a7c-3b4e-4c5d-8e9f-0a1b2c3d4e5f", Size: MaxBytes + 1, ContentType: "video/mp4", Chunks: sums(2)}
	staff := VideoIntent{RequestKey: testVideoID, Purpose: PurposeNews, Size: MaxVideoBytes, ContentType: "video/quicktime", Chunks: sums(64)}
	if err := store.validVideoIntent(false, seller); err != nil {
		t.Fatal("valid seller intent refused", err)
	}
	if err := store.validVideoIntent(true, staff); err != nil {
		t.Fatal("valid staff intent refused", err)
	}
	for name, tc := range map[string]struct {
		admin bool
		edit  func(*VideoIntent)
		want  error
	}{
		"too large":         {true, func(v *VideoIntent) { v.Size = MaxVideoBytes + 1; v.Chunks = sums(65) }, ErrInvalid},
		"empty":             {true, func(v *VideoIntent) { v.Size = 0; v.Chunks = nil }, ErrInvalid},
		"chunk count":       {true, func(v *VideoIntent) { v.Chunks = sums(63) }, ErrInvalid},
		"uppercase sum":     {true, func(v *VideoIntent) { v.Chunks[3] = strings.Repeat("A", 64) }, ErrInvalid},
		"short sum":         {true, func(v *VideoIntent) { v.Chunks[0] = "abc" }, ErrInvalid},
		"image type":        {true, func(v *VideoIntent) { v.ContentType = "image/png" }, ErrInvalid},
		"key not canonical": {true, func(v *VideoIntent) { v.RequestKey = strings.ToUpper(testVideoID) }, ErrInvalid},
		"staff submission":  {true, func(v *VideoIntent) { v.SubmissionID = testVideoID }, ErrInvalid},
		"unknown purpose":   {true, func(v *VideoIntent) { v.Purpose = "avatar" }, ErrInvalid},
		"staff seller":      {true, func(v *VideoIntent) { *v = seller }, identity.ErrForbidden},
		"customer staff":    {false, func(*VideoIntent) {}, identity.ErrForbidden},
		"seller without id": {false, func(v *VideoIntent) { *v = seller; v.SubmissionID = "" }, ErrInvalid},
	} {
		input := staff
		input.Chunks = sums(64)
		tc.edit(&input)
		if err := store.validVideoIntent(tc.admin, input); !errors.Is(err, tc.want) {
			t.Fatalf("%s: got %v, want %v", name, err, tc.want)
		}
	}
	small := &Store{chunk: 64 << 10}
	if err := small.validVideoIntent(true, VideoIntent{RequestKey: testVideoID, Purpose: PurposeListing, Size: 64<<10*64 + 1, ContentType: "video/mp4", Chunks: sums(65)}); !errors.Is(err, ErrInvalid) {
		t.Fatal("more than 64 chunks accepted with a test chunk size")
	}
}
