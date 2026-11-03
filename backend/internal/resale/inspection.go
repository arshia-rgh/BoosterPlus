package resale

import (
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
)

// InspectionUntil honors the accepted inspection duration from the buyer's
// first acknowledgement. Existing longer deadlines and evidence are preserved;
// unacknowledged delivery does not start the inspection clock.
func InspectionUntil(purchase *ent.Order, delivery *ent.AccountDelivery) (*time.Time, error) {
	if delivery.AcknowledgedAt == nil {
		return nil, nil
	}
	snapshot, err := decode[PublicListing](purchase.AccountSnapshot)
	if err != nil {
		return nil, err
	}
	if snapshot.Product.DisputeHours < 1 || snapshot.Product.DisputeHours > 720 {
		return nil, ErrConflict
	}
	until := delivery.AcknowledgedAt.Add(time.Duration(snapshot.Product.DisputeHours) * time.Hour)
	if delivery.DisputeUntil != nil && delivery.DisputeUntil.After(until) {
		until = *delivery.DisputeUntil
	}
	return &until, nil
}
