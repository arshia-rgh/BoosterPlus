package platformstats

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/publicmetrics"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/sitecontent"
)

// Activity contains only independently qualified lower bounds.
type Activity struct {
	WindowDays     int       `json:"window_days"`
	StaleAt        time.Time `json:"stale_at"`
	OrdersFloor    int       `json:"orders_floor,omitempty"`
	CustomersFloor int       `json:"customers_floor,omitempty"`
}

// Read the policy and evidence in the same snapshot so an unpublished draft or
// reconfigured policy cannot authorize disclosure. Any failure suppresses the row.
func (s *Store) readActivity(ctx context.Context, now time.Time) (*Activity, error) {
	bounded, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	tx, err := s.client.BeginTx(bounded, &sql.TxOptions{Isolation: sql.LevelRepeatableRead})
	if err != nil {
		return nil, err
	}
	view, err := sitecontent.Published(bounded, tx.Client(), "home")
	var activity *Activity
	if err == nil && view.ReleaseID != "" {
		var raw []byte
		var policy *publicmetrics.Policy
		raw, err = json.Marshal(view.Data["metrics"])
		if err == nil {
			err = json.Unmarshal(raw, &policy)
		}
		if err == nil && policy != nil && policy.Valid() {
			activity, err = measureActivity(bounded, tx, *policy, now)
		}
	}
	if err != nil {
		return nil, errors.Join(err, tx.Rollback())
	}
	if err = tx.Commit(); err != nil {
		return nil, err
	}
	return activity, nil
}

func measureActivity(ctx context.Context, tx *ent.Tx, p publicmetrics.Policy, now time.Time) (result *Activity, err error) {
	rows, err := tx.QueryContext(ctx, `SELECT COUNT(DISTINCT o.id),COUNT(DISTINCT o.user_id)
 FROM orders o
 JOIN order_contracts c ON c.id=o.current_contract AND c.order_id=o.id AND c.active_order_id=o.id AND c.user_id=o.user_id AND c.payment_state='settled'
 JOIN payment_allocations a ON a.order_id=o.id AND a.contract_id=c.id
 JOIN payment_receipts r ON r.id=a.receipt_id AND r.order_id=o.id AND r.user_id=o.user_id AND r.state='confirmed'
 WHERE o.state='completed' AND o.kind IN ('custom','package','shop','account')
 AND EXISTS (SELECT 1 FROM order_events e WHERE e.order_id=o.id
     AND e.action=CASE WHEN o.kind='account' THEN 'account_acknowledge' ELSE 'approve_completion' END
     AND e.created_at>=? AND e.created_at<?)
 AND NOT EXISTS (SELECT 1 FROM service_cases sc WHERE sc.active_order_id=o.id)
 AND NOT EXISTS (SELECT 1 FROM money_transfers mt WHERE mt.order_id=o.id AND mt.kind='refund' AND mt.state='confirmed')`, now.AddDate(0, 0, -p.WindowDays), now)
	if err != nil {
		return nil, err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	var orders, customers int
	if rows.Next() {
		err = rows.Scan(&orders, &customers)
	} else {
		err = sql.ErrNoRows
	}
	if err = errors.Join(err, rows.Err()); err != nil {
		return nil, err
	}
	a := Activity{WindowDays: p.WindowDays, StaleAt: now.Add(time.Duration(p.MaximumAgeSecs) * time.Second)}
	if orders >= p.MinimumSample {
		a.OrdersFloor = floor(orders)
	}
	if customers >= p.MinimumSample {
		a.CustomersFloor = floor(customers)
	}
	if a.OrdersFloor == 0 && a.CustomersFloor == 0 {
		return nil, nil
	}
	return &a, nil
}
