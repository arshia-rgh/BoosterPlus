package orders

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
)

func TestAcceptedListPriceUsesImmutablePositiveSaving(t *testing.T) {
	for _, coupon := range []bool{false, true} {
		price := Commercial{Currency: "USD", SubtotalMinor: "1001", AmountMinor: "1000"}
		if coupon {
			price.Discount = &catalog.Discount{AmountMinor: "1"}
		} else {
			price.PriceAdjustment = &discounts.Adjustment{OriginalMinor: "1001", AmountOffMinor: "1", PercentOff: 0}
		}
		view := acceptedListPrice(price)
		if view.OriginalMinor != "1001" || view.DiscountPercentOff == nil || *view.DiscountPercentOff != 0 {
			t.Fatalf("exact cent saving must survive the accepted list projection: %+v", view)
		}
		raw, err := json.Marshal(view)
		if err != nil || !strings.Contains(string(raw), `"discount_percent_off":0`) {
			t.Fatal("zero whole-percent must remain explicitly serialized", string(raw), err)
		}
		price.AmountMinor = "1001"
		if view = acceptedListPrice(price); view.OriginalMinor != "" || view.DiscountPercentOff != nil {
			t.Fatal("inconsistent or zero-saving history cannot advertise a discount")
		}
	}
	price := Commercial{Currency: "USD", SubtotalMinor: "1000", AmountMinor: "500", PriceAdjustment: &discounts.Adjustment{OriginalMinor: "1000", AmountOffMinor: "500"}, Discount: &catalog.Discount{AmountMinor: "500"}}
	if view := acceptedListPrice(price); view.OriginalMinor != "" || view.DiscountPercentOff != nil {
		t.Fatal("ambiguous stacked captures cannot advertise a discount")
	}
}
