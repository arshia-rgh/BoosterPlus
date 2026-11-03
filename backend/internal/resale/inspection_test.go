package resale

import (
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
)

func TestInspectionStartsAtAcknowledgementAndPreservesLongerHistoricalDeadline(t *testing.T) {
	ack := time.Date(2026, 11, 3, 12, 0, 0, 0, time.UTC)
	old := ack.Add(24 * time.Hour)
	purchase := &ent.Order{AccountSnapshot: map[string]any{"product": map[string]any{"dispute_hours": 168}}}
	delivery := &ent.AccountDelivery{DisputeUntil: &old}
	if until, err := InspectionUntil(purchase, delivery); err != nil || until != nil {
		t.Fatal("unacknowledged delivery started inspection", until, err)
	}
	delivery.AcknowledgedAt = &ack
	until, err := InspectionUntil(purchase, delivery)
	if err != nil || until == nil || !until.Equal(ack.Add(168*time.Hour)) {
		t.Fatal("late acknowledgement lost accepted inspection hours", until, err)
	}
	longer := ack.Add(240 * time.Hour)
	delivery.DisputeUntil = &longer
	until, err = InspectionUntil(purchase, delivery)
	if err != nil || until == nil || !until.Equal(longer) {
		t.Fatal("stored longer agreement was shortened", until, err)
	}
	purchase.AccountSnapshot = map[string]any{"product": map[string]any{"dispute_hours": 0}}
	if _, err = InspectionUntil(purchase, delivery); err == nil {
		t.Fatal("missing accepted hours invented")
	}
}
