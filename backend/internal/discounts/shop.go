package discounts

import (
	"context"
	"math/big"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierbinding"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingbinding"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// ShopTarget names a shop product for discount rules.
func ShopTarget(productID string) Target { return Target{Kind: KindShopProduct, ID: productID} }

// CostCents rounds a positive USD supplier cost up to whole cents, so a floor
// can never sell below cost.
func CostCents(cost suppliers.Decimal) (int64, bool) {
	value, err := cost.Rational()
	if err != nil || value.Sign() <= 0 {
		return 0, false
	}
	cents := new(big.Rat).Mul(value, big.NewRat(100, 1))
	whole, remainder := new(big.Int).QuoRem(cents.Num(), cents.Denom(), new(big.Int))
	if remainder.Sign() > 0 {
		whole.Add(whole, big.NewInt(1))
	}
	if !whole.IsInt64() || whole.Int64() > maximumMinor {
		return 0, false
	}
	return whole.Int64(), true
}

// Floor is the supplier cost floor of one published release.
type Floor struct {
	// Minor is the supplier cost at the published display quantity.
	Minor int64
	// Supplier is true for supplier-bound releases; manual products have no floor.
	Supplier bool
	// Unreadable marks a supplier release whose cost cannot be read. Such a
	// product is never discounted, so a guess can never undercut the cost.
	Unreadable bool
}

// Bound adds the floor to a line. ok is false when the line must not be
// discounted because its supplier cost is unknown.
func (f Floor) Bound(l Line) (line Line, ok bool) {
	if f.Unreadable {
		return l, false
	}
	if f.Supplier {
		l.Floor, l.FloorReason = f.Minor, FloorSupplierCost
	}
	return l, true
}

// SupplierFloor is the last known supplier cost of a supplier-bound release at
// its published display quantity. Manual products have no floor; a supplier
// product whose cost cannot be read is reported Unreadable so the caller
// shows the undiscounted price instead of guessing. Only read failures are
// returned as errors.
func SupplierFloor(ctx context.Context, client *ent.Client, releaseID string) (Floor, error) {
	floors, err := SupplierFloors(ctx, client, []string{releaseID})
	if err != nil {
		return Floor{}, err
	}
	return floors[releaseID], nil
}

// SupplierFloors reads the floors of many releases with bounded queries; releases
// absent from the result are manual products without a floor.
func SupplierFloors(ctx context.Context, client *ent.Client, releaseIDs []string) (map[string]Floor, error) {
	floors := make(map[string]Floor, len(releaseIDs))
	if len(releaseIDs) == 0 {
		return floors, nil
	}
	bindings, err := client.SupplierBinding.Query().Where(supplierbinding.IDIn(releaseIDs...)).All(ctx)
	if err != nil {
		return nil, err
	}
	for _, binding := range bindings {
		floors[binding.ID] = bindingFloor(binding)
	}
	shared, err := client.SupplierRoutingBinding.Query().Where(supplierroutingbinding.IDIn(releaseIDs...)).All(ctx)
	if err != nil {
		return nil, err
	}
	for _, binding := range shared {
		if floors[binding.ID].Supplier {
			floors[binding.ID] = Floor{Supplier: true, Unreadable: true}
		} else {
			floors[binding.ID] = RoutingSupplierFloor(binding)
		}
	}
	return floors, nil
}

func bindingFloor(binding *ent.SupplierBinding) Floor {
	unreadable := Floor{Supplier: true, Unreadable: true}
	if binding.Data == nil {
		return unreadable
	}
	for _, offer := range binding.Data.Product.Offers {
		if offer.ID != binding.Data.OfferID {
			continue
		}
		quantity := offer.Quantity.Min
		if offer.Quantity.Kind == "one" {
			quantity = "1"
		}
		total, totalErr := suppliers.Total(offer.Cost, quantity)
		if totalErr != nil {
			return unreadable
		}
		cents, ok := CostCents(total)
		if !ok {
			return unreadable
		}
		return Floor{Minor: cents, Supplier: true}
	}
	return unreadable
}
