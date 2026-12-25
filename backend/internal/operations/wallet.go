package operations

import (
	"context"
	"errors"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

func withdrawalOverviewValues(ctx context.Context, tx *ent.Tx) (values map[string]WithdrawalSummary, result error) {
	rows, err := tx.QueryContext(ctx, "SELECT u.portal,w.state,COUNT(*),SUM(w.amount_minor),MIN(w.created_at) FROM wallet_withdrawals w JOIN users u ON u.id=w.user_id WHERE w.state IN ('pending','processing') AND u.portal IN ('customer','booster') GROUP BY u.portal,w.state")
	if err != nil {
		return nil, err
	}
	defer func() { result = errors.Join(result, rows.Close()) }()
	values = map[string]WithdrawalSummary{}
	for rows.Next() {
		var v WithdrawalSummary
		if err = rows.Scan(&v.Portal, &v.State, &v.Count, &v.AmountMinor, &v.OldestAt); err != nil {
			return nil, err
		}
		values[v.Portal+"/"+v.State] = v
	}
	return values, rows.Err()
}

func walletOverview(ctx context.Context, tx *ent.Tx, out *Overview) error {
	values, err := withdrawalOverviewValues(ctx, tx)
	if err != nil {
		return err
	}
	for _, portal := range []string{"customer", "booster"} {
		for _, state := range []string{"pending", "processing"} {
			v, ok := values[portal+"/"+state]
			if !ok {
				v = WithdrawalSummary{Portal: portal, State: state, AmountMinor: "0"}
			}
			v.Href = "/admin/finance?view=withdrawals&portal=" + portal + "&state=" + state
			out.Withdrawals = append(out.Withdrawals, v)
		}
	}
	for _, portal := range []string{"customer", "booster"} {
		n := 0
		for _, v := range out.Withdrawals {
			if v.Portal == portal {
				n += v.Count
			}
		}
		label := "Customer withdrawals"
		if portal == "booster" {
			label = "Booster withdrawals"
		}
		out.Cards = append(out.Cards, Card{"withdrawals_" + portal, label, n, "Pending and claimed withdrawal requests with funds held; see the separate amounts and oldest requests below.", "/admin/finance?view=withdrawals&portal=" + portal})
	}
	var earnings int
	if err = walletledger.One(ctx, tx, "SELECT COUNT(*) FROM booster_pay_assignments a WHERE EXISTS(SELECT 1 FROM booster_pay_agreements g WHERE g.assignment_id=a.id AND g.state='accepted') AND NOT EXISTS(SELECT 1 FROM booster_pay_releases r WHERE r.assignment_id=a.id)", nil, &earnings); err != nil {
		return err
	}
	out.Cards = append(out.Cards, Card{"booster_earnings_pending", "Agreed booster earnings awaiting release", earnings, "Assignments with an accepted net amount awaiting a separate staff release; work or settlement review may still be required.", "/admin/finance?view=booster-earnings&state=unreleased"})
	var exceptions int
	if err = walletledger.One(ctx, tx, "SELECT COUNT(*) FROM wallet_topups t WHERE t.state IN ('uncertain','review','terms_review') OR "+walletledger.TopupMoneyWaiting, nil, &exceptions); err != nil {
		return err
	}
	out.Cards = append(out.Cards, Card{"wallet_topup_exceptions", "Wallet deposits requiring review", exceptions, "Deposits with uncertain creation or payment/settings evidence requiring staff review.", "/admin/finance?view=deposits"})
	return nil
}
