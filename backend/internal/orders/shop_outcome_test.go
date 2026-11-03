package orders

import (
	"reflect"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
)

func TestShopSuccessDoesNotRevealDeliveryOperator(t *testing.T) {
	row := &ent.Order{State: order.StateCompleted}
	var automated, manual Summary
	shopOutcome(row, nil, &automated)
	shopOutcome(row, &ent.ShopDelivery{State: "completed", Note: "private delivery arrangement", ProofMessageID: "private-proof", CustomerMessage: "old manual wording"}, &manual)
	if !reflect.DeepEqual(automated, manual) || manual.ShopResolution != "completed" {
		t.Fatal("completion origin leaked", automated, manual)
	}
	row.State = order.StateOnHold
	var failed Summary
	shopOutcome(row, &ent.ShopDelivery{State: "failed", Note: "internal supplier error", CustomerMessage: "We could not deliver this item."}, &failed)
	if failed.ShopResolution != "failed" || failed.ShopFailureReason != "We could not deliver this item." {
		t.Fatal("customer failure reason missing", failed)
	}
}
