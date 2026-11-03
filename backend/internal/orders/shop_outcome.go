package orders

import (
	"context"
	"errors"
	"strconv"
	"strings"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
)

// Customer delivery states describe the outcome, never the delivery operator.
func shopOutcome(row *ent.Order, work *ent.ShopDelivery, summary *Summary) {
	if string(row.State) == "completed" {
		summary.ShopResolution = "completed"
		return
	}
	if work != nil && work.State == "failed" {
		summary.ShopResolution = "failed"
		summary.ShopFailureReason = work.CustomerMessage
		return
	}
	if string(row.State) == "queued" || string(row.State) == "in_progress" || string(row.State) == "on_hold" {
		summary.ShopResolution = "processing"
	}
}

// One bounded aggregate supplies list outcomes without one wallet read per row.
func shopRefundOutcomes(ctx context.Context, client *ent.Client, ids []string) (out map[string]*ShopFinancialOutcome, result error) {
	out = map[string]*ShopFinancialOutcome{}
	if len(ids) == 0 {
		return out, nil
	}
	if len(ids) > 50 {
		return nil, ErrConflict
	}
	args := make([]any, len(ids))
	for i, id := range ids {
		args[i] = id
	}
	query := "SELECT order_id,SUM(CASE WHEN kind='purchase' THEN -(available_delta+promo_delta) ELSE 0 END),SUM(CASE WHEN kind='refund' THEN available_delta ELSE 0 END),SUM(CASE WHEN kind='refund' THEN promo_delta ELSE 0 END) FROM wallet_entries WHERE order_id IN (" + strings.TrimSuffix(strings.Repeat("?,", len(ids)), ",") + ") AND kind IN ('purchase','refund') GROUP BY order_id"
	rows, err := client.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer func() { result = errors.Join(result, rows.Close()) }()
	for rows.Next() {
		var id string
		var paid, cash, promo int64
		if err = rows.Scan(&id, &paid, &cash, &promo); err != nil {
			return nil, err
		}
		if paid <= 0 {
			continue
		}
		if cash < 0 || promo < 0 || cash+promo > paid {
			return nil, ErrConflict
		}
		status := "none"
		if cash+promo == paid {
			status = "full"
		} else if cash+promo > 0 {
			status = "partial"
		}
		out[id] = &ShopFinancialOutcome{Status: status, RefundedMinor: strconv.FormatInt(cash+promo, 10), CashMinor: strconv.FormatInt(cash, 10), PromoMinor: strconv.FormatInt(promo, 10)}
	}
	return out, rows.Err()
}
