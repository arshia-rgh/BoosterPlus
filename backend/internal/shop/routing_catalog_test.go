package shop

import (
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func TestRoutingCatalogPricesMinimumQuantityWithoutInventingFloor(t *testing.T) {
	for _, test := range []struct {
		name, cost, minimum, maximum, step, override, amount string
	}{
		{"minimum multiple", "0.20", "10", "100", "1", "", "230"},
		{"minimum fixed unit", "0.20", "10", "100", "1", "25", "250"},
		{"below minimum", "0.20", "1", "100", "1", "", ""},
		{"fixed below cost", "0.20", "10", "100", "1", "19", ""},
		{"fractional", "3", "0.5", "10", "0.5", "500", "250"},
		{"fractional below minimum", "0.10", "0.5", "10", "0.5", "150", ""},
		{"empty intersection", "2", "2", "3", "4", "", ""},
	} {
		t.Run(test.name, func(t *testing.T) {
			value := routingDefinitionFixture()
			value.OverrideMinor = test.override
			for i := range value.Candidates {
				offer := &value.Candidates[i].Mapping.Binding.Product.Offers[0]
				offer.Cost = suppliers.Decimal(test.cost)
				offer.Quantity = suppliers.Quantity{Kind: "multiple", Min: suppliers.Decimal(test.minimum), Max: suppliers.Decimal(test.maximum), Step: suppliers.Decimal(test.step)}
			}
			amount, cost, err := catalogRoutingPrice(value)
			if test.amount == "" {
				if err == nil || amount != "" {
					t.Fatal("invalid total was accepted", amount, err)
				}
				return
			}
			if err != nil || amount != test.amount || string(cost) != test.cost {
				t.Fatal("incorrect minimum purchase reference", amount, cost, err)
			}
		})
	}
}
