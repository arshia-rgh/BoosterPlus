package shop

import (
	"context"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopdelivery"
)

// TakesReviews reports whether the accepted product terms allow a review at all.
// Terms that can't be read allow none, so one such order can't fail a whole list.
func TakesReviews(row *ent.Order) bool {
	purchase, err := purchaseSnapshot(row)
	return err == nil && purchase.Product.Policy.ReviewEnabled
}

// CompletedReviewAllowed requires accepted product consent and reviewed delivery.
// The review service separately rechecks the current confirmed financial evidence.
func CompletedReviewAllowed(ctx context.Context, c *ent.Client, row *ent.Order) (bool, error) {
	if !TakesReviews(row) {
		return false, nil
	}
	return c.ShopDelivery.Query().Where(shopdelivery.OrderIDEQ(row.ID), shopdelivery.StateEQ("completed"), shopdelivery.ProofMessageIDNEQ("")).Exist(ctx)
}
