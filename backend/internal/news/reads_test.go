package news

import (
	"errors"
	"testing"
	"time"
)

func TestPublicCursorRoundTripAndBounds(t *testing.T) {
	at := time.Date(2026, 12, 8, 9, 9, 49, 748875000, time.UTC)
	id := "0f8fad5b-d9cb-469f-a165-70867728950e"
	gotAt, gotID, err := cursor(continuation(at, id))
	if err != nil || !gotAt.Equal(at) || gotID != id {
		t.Fatal("round trip", gotAt, gotID, err)
	}
	// The old ID-only cursor and malformed values are refused, not read as page one.
	for _, bad := range []string{id, "invalid", continuation(at, "not-a-uuid"), "bm90IGEgdGltZQpmb28"} {
		if _, _, err := cursor(bad); !errors.Is(err, ErrInvalid) {
			t.Fatal("accepted", bad)
		}
	}
}
