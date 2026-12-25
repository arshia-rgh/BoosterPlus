package orders_test

import (
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
)

func TestCustomerEventMasksInternalStepsAndOlderWording(t *testing.T) {
	t.Parallel()
	processing := "Your delivery is processing. You don’t need to pay or order again."
	review := "Your payment is confirmed. Our team is reviewing a delivery delay. You do not need to pay or order again."
	for _, c := range []struct {
		kind                          order.Kind
		action, message, role         string
		wantAction, wantMsg, wantRole string
	}{
		{order.KindShop, "shop_delivery_claim", "staff note", "administrator", "shop_delivery_processing", processing, "system"},
		{order.KindShop, "supplier_staff_claim_manual", "staff note", "administrator", "shop_delivery_processing", processing, "system"},
		{order.KindShop, "approve_completion", "staff wording", "administrator", "approve_completion", "Your delivery is complete.", "system"},
		{order.KindShop, "supplier_delivery_review", "old supplier wording", "system", "supplier_delivery_review", review, "system"},
		{order.KindCustom, "supplier_delivery_review", "old supplier wording", "system", "supplier_delivery_review", review, "system"},
		{order.KindShop, "supplier_delivery_review", "staff wrote this", "administrator", "supplier_delivery_review", "staff wrote this", "administrator"},
		{order.KindCustom, "shop_delivery_claim", "kept", "administrator", "shop_delivery_claim", "kept", "administrator"},
		{order.KindCustom, "approve_completion", "kept", "booster", "approve_completion", "kept", "booster"},
		{"", "shop_delivery_claim", "kept", "administrator", "shop_delivery_claim", "kept", "administrator"},
	} {
		action, message, role := orders.CustomerEvent(c.kind, c.action, c.message, c.role)
		if action != c.wantAction || message != c.wantMsg || role != c.wantRole {
			t.Fatalf("%s %s: got %q %q %q", c.kind, c.action, action, message, role)
		}
	}
}
