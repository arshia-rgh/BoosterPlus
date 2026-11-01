package catalog

import (
	"context"
	"errors"
	"fmt"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
)

// MaxCountLimit bounds a featured offer's purchase limit.
const MaxCountLimit = 10000

// Remaining bases say which real number a featured offer shows.
const (
	RemainingLimit     = "limit"
	RemainingInventory = "inventory"
)

// Purchase counts start from the item's own index and reach the allocation by
// its unique contract index, so an anonymous discovery read never scans all
// payments. Only settled agreements that are current on a paid, live order
// count; the allocation time (payment verified) must fall in the offer window.
const (
	packagePurchasesQuery = "SELECT COUNT(*) FROM order_contracts c" +
		" JOIN orders o ON o.id = c.order_id AND o.current_contract = c.id" +
		" JOIN payment_allocations a ON a.contract_id = c.id" +
		" WHERE c.game_id = ? AND c.package_key = ? AND c.variant_key = ? AND c.payment_state = 'settled'" +
		" AND o.game_id = ? AND o.kind = 'package' AND o.state IN ('queued', 'in_progress', 'on_hold', 'completed')" +
		" AND a.created_at >= ?"
	shopPurchasesQuery = "SELECT COUNT(*) FROM orders o" +
		" JOIN order_contracts c ON c.id = o.current_contract AND c.order_id = o.id" +
		" JOIN payment_allocations a ON a.contract_id = c.id" +
		" WHERE o.game_id = ? AND o.state IN ('queued', 'in_progress', 'on_hold', 'completed')" +
		" AND o.kind = 'shop' AND o.shop_product_id = ? AND o.variant_key = ?" +
		" AND c.game_id = ? AND c.payment_state = 'settled'" +
		" AND a.created_at >= ?"
)

// countLimitTarget reports whether a purchase limit can apply to a target.
// News has no purchases and an account listing is a single item.
func countLimitTarget(target string) bool {
	return target == "package" || target == "shop"
}

// FeaturedPurchasesQuery is the exact count statement for one limited
// promotion. Purchases are not attributed to the card: every paid purchase of
// the item counts, and a refund or reversal frees its slot.
func FeaturedPurchasesQuery(gameID string, p Promotion) (string, []any, error) {
	var query string
	var args []any
	switch p.Target {
	case "package":
		query, args = packagePurchasesQuery, []any{gameID, p.Package, p.Variant, gameID, p.StartsAt}
	case "shop":
		query, args = shopPurchasesQuery, []any{gameID, p.ProductID, p.Variant, gameID, p.StartsAt}
	default:
		return "", nil, fmt.Errorf("purchase limits do not apply to %q promotions", p.Target)
	}
	if !p.EndsAt.IsZero() {
		query += " AND a.created_at < ?"
		args = append(args, p.EndsAt)
	}
	return query, args, nil
}

func featuredPurchases(ctx context.Context, client *ent.Client, release Release, p Promotion) (count int, result error) {
	query, args, err := FeaturedPurchasesQuery(release.GameID, p)
	if err != nil {
		return 0, err
	}
	rows, err := client.QueryContext(ctx, query, args...)
	if err != nil {
		return 0, err
	}
	defer func() { result = errors.Join(result, rows.Close()) }()
	if !rows.Next() {
		return 0, errors.Join(errors.New("purchase count returned no row"), rows.Err())
	}
	if err = rows.Scan(&count); err != nil {
		return 0, err
	}
	return count, rows.Err()
}

// purchasesFromStock converts shop units to whole purchases of at least the
// minimum quantity; other targets already count purchases.
func purchasesFromStock(target string, units *int, minimum int) *int {
	if units == nil || target != "shop" || minimum <= 1 {
		return units
	}
	purchases := *units / minimum
	return &purchases
}

// featuredRemaining combines the purchase limit with real inventory. It
// returns the number to show (nil for none), its basis and whether the offer
// is still visible. inventory is nil when no inventory number is shown;
// it is already expressed in purchases.
func featuredRemaining(limit *int, counted int, inventory *int) (*int, string, bool) {
	if limit == nil {
		if inventory == nil {
			return nil, "", true
		}
		value := *inventory
		return &value, RemainingInventory, true
	}
	left := *limit - counted
	if left <= 0 {
		return nil, "", false
	}
	if inventory != nil && *inventory < left {
		value := *inventory
		return &value, RemainingInventory, true
	}
	return &left, RemainingLimit, true
}
