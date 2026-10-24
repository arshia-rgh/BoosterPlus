package orders

import (
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
)

func TestRequestSaleLockKeepsOriginalDeadline(t *testing.T) {
	created := time.Date(2026, 10, 24, 12, 0, 0, 0, time.UTC)
	row := &ent.Order{CreatedAt: created}
	deadline := created.Add(30 * 24 * time.Hour)
	lock := &catalog.DiscountLock{Percent: 20, RecordedAt: created.Add(29 * 24 * time.Hour), Until: created.Add(59 * 24 * time.Hour)}
	bounded := requestSaleLock(row, lock, created.Add(29*24*time.Hour))
	if bounded == nil || !bounded.Until.Equal(deadline) || bounded.Percent != 20 {
		t.Fatalf("revision must preserve the original request deadline: %+v", bounded)
	}
	if !lock.Until.Equal(created.Add(59 * 24 * time.Hour)) {
		t.Fatal("bounding a read must not mutate the persisted historical estimate")
	}
	if requestSaleLock(row, lock, deadline) != nil {
		t.Fatal("the request lock must end at the original 30-day boundary")
	}
	shorter := &catalog.DiscountLock{Percent: 10, RecordedAt: created, Until: created.Add(24 * time.Hour)}
	if got := requestSaleLock(row, shorter, created); got == nil || !got.Until.Equal(shorter.Until) {
		t.Fatal("a shorter existing promise must not be extended")
	}
	if requestSaleLock(row, nil, created) != nil {
		t.Fatal("an absent request lock must remain absent")
	}
}
