package shop

import (
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func routingPublicRecords(t *testing.T) (*ent.ShopProduct, *ent.ShopProductRelease, Definition, *ent.SupplierRoutingBinding) {
	t.Helper()
	reviewed := routingDefinitionFixture()
	releaseID := "00000000-0000-4000-8000-000000000100"
	row := &ent.ShopProduct{ID: "00000000-0000-4000-8000-000000000101", CurrentRelease: releaseID, GameID: reviewed.Identity.GameID, SourcingMode: "manual"}
	release := &ent.ShopProductRelease{ID: releaseID, ProductID: row.ID}
	public, err := RoutingPublic(reviewed)
	if err != nil {
		t.Fatal(err)
	}
	value := Definition{Supplier: public, Variants: []Variant{{Key: "supplier", Enabled: true, Currency: "USD", MinQuantity: 1, MaxQuantity: 1}}}
	shared := &ent.SupplierRoutingBinding{ID: releaseID, ShopProductID: row.ID, ReleaseID: &releaseID, Data: &reviewed}
	return row, release, value, shared
}

func TestRoutingPublishedSourceUsesExactReleaseNotDraftMode(t *testing.T) {
	row, release, value, shared := routingPublicRecords(t)
	for _, mode := range []string{"manual", "legacy", "shared"} {
		row.SourcingMode = mode
		source, err := sourceForRelease(row, release, value, nil, shared)
		if err != nil || source.shared != shared || source.legacy != nil {
			t.Fatal("editable mode reinterpreted publication", mode, err)
		}
	}
	value.Supplier = nil
	source, err := sourceForRelease(row, release, value, nil, nil)
	if err != nil || source.legacy != nil || source.shared != nil {
		t.Fatal("manual publication depends on draft mode", err)
	}
}

func TestRoutingPublishedSourceRejectsConflictingOrIncompleteEvidence(t *testing.T) {
	for _, name := range []string{"dual", "missing", "owner", "release", "game", "public fields", "manual binding", "extra variant"} {
		t.Run(name, func(t *testing.T) {
			row, release, value, shared := routingPublicRecords(t)
			var legacy *ent.SupplierBinding
			switch name {
			case "dual":
				legacy = &ent.SupplierBinding{ID: release.ID}
			case "missing":
				shared = nil
			case "owner":
				shared.ShopProductID = "other"
			case "release":
				other := "other"
				shared.ReleaseID = &other
			case "game":
				row.GameID = "other"
			case "public fields":
				value.Supplier.Method = "code"
			case "manual binding":
				value.Supplier = nil
			case "extra variant":
				value.Variants = append(value.Variants, value.Variants[0])
			}
			if _, err := sourceForRelease(row, release, value, legacy, shared); err == nil {
				t.Fatal("invalid published authority accepted")
			}
		})
	}
}

func TestRoutingPublishedFloorUsesHighestCostAtCommonQuantity(t *testing.T) {
	_, _, _, binding := routingPublicRecords(t)
	routingQuantities(binding.Data, suppliers.Quantity{Kind: "multiple", Min: "2", Max: "10", Step: "1"}, suppliers.Quantity{Kind: "multiple", Min: "3", Max: "10", Step: "1"})
	binding.Data.Candidates[0].Mapping.Binding.Product.Offers[0].Cost = "1"
	binding.Data.Candidates[1].Mapping.Binding.Product.Offers[0].Cost = "3.0001"
	floor := discounts.RoutingSupplierFloor(binding)
	if !floor.Supplier || floor.Unreadable || floor.Minor != 901 {
		t.Fatal("incorrect common-quantity cost floor", floor)
	}
	binding.Data.Candidates[1].Mapping.Binding.Product.Offers[0].Available = false
	floor = discounts.RoutingSupplierFloor(binding)
	if floor.Unreadable || floor.Minor != 300 {
		t.Fatal("unavailable source changed highest usable cost", floor)
	}
	binding.Data.Candidates[0].Mapping.Binding.Product.Offers[0].Available = false
	if !discounts.RoutingSupplierFloor(binding).Unreadable {
		t.Fatal("unavailable costs fabricated a floor")
	}
	binding.ReleaseID = nil
	if !discounts.RoutingSupplierFloor(binding).Unreadable {
		t.Fatal("private draft treated as publication floor")
	}
}

func TestRoutingPublishedFloorUsesCommonSteppedQuantity(t *testing.T) {
	_, _, _, binding := routingPublicRecords(t)
	routingQuantities(binding.Data, suppliers.Quantity{Kind: "multiple", Min: "2", Max: "12", Step: "2"}, suppliers.Quantity{Kind: "multiple", Min: "3", Max: "12", Step: "3"})
	binding.Data.Candidates[0].Mapping.Binding.Product.Offers[0].Cost = "1"
	binding.Data.Candidates[1].Mapping.Binding.Product.Offers[0].Cost = "3.0001"
	floor := discounts.RoutingSupplierFloor(binding)
	if !floor.Supplier || floor.Unreadable || floor.Minor != 1801 {
		t.Fatal("mixed steps did not price exact common minimum six", floor)
	}
	binding.Data.Candidates[0].Mapping.Binding.Product.Offers[0].Quantity.Max = "4"
	if !discounts.RoutingSupplierFloor(binding).Unreadable || !discounts.RoutingSupplierFloor(nil).Unreadable {
		t.Fatal("invalid common quantity or absent binding fabricated a floor")
	}
}
