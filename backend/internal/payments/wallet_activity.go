package payments

import (
	"context"
	"database/sql"
	"encoding/base64"
	"math/big"
	"strconv"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// WalletAfter is a recorded transaction result, never a sum of a recent page.
type WalletAfter struct {
	CashMinor  string `json:"cash_minor"`
	PromoMinor string `json:"promo_minor"`
	HeldMinor  string `json:"held_minor"`
}

// WalletSource links only to a role-appropriate original financial record.
type WalletSource struct {
	Kind  string `json:"kind"`
	ID    string `json:"id"`
	Title string `json:"title"`
	Href  string `json:"href"`
}

// WalletPerson is confined to authenticated administrative financial views.
type WalletPerson struct {
	ID          string `json:"id"`
	Portal      string `json:"portal"`
	DisplayName string `json:"display_name"`
	Email       string `json:"email"`
}

// WalletActivity is a complete cursor-paginated ledger view.
type WalletActivity struct {
	Entries []WalletEntry `json:"entries"`
	Next    string        `json:"next"`
}

type activityFilter struct{ User, Portal, Kind, After, Entry string }

type activityRow struct {
	entry                                              WalletEntry
	person                                             WalletPerson
	actor, reason, order, game, orderKind              string
	submission, sellerOffer, boosterOrder, boosterGame string
	topup, withdrawal, grant, grantMessage             string
	sellerGame, staffActor, staffName                  string
	orderNames, boosterNames                           activityNames
}

const activityColumns = "SELECT e.id,e.kind,e.reference_id,e.available_delta,e.held_delta,e.promo_delta,e.created_at,e.cash_after_minor,e.held_after_minor,e.promo_after_minor,COALESCE(e.actor_id,''),COALESCE(e.reason,''),u.id,u.portal,CASE WHEN u.staff_alias<>'' THEN u.staff_alias ELSE u.display_name END,u.email,COALESCE(o.id,''),COALESCE(o.game_name,''),COALESCE(o.kind,''),COALESCE(so.submission_id,''),COALESCE(so.id,''),COALESCE(b.order_id,''),COALESCE(bo.game_name,''),COALESCE(t.id,''),COALESCE(w.id,''),COALESCE(g.id,''),COALESCE(g.customer_message,''),COALESCE(o.service,''),COALESCE(o.package_key,''),COALESCE(o.variant_key,''),COALESCE(o.shop_snapshot,'{}'),COALESCE(o.account_snapshot,'{}'),COALESCE(o.snapshot,'{}'),COALESCE(bo.service,''),COALESCE(bo.snapshot,'{}'),COALESCE(sub.game_name,''),COALESCE(a.id,''),COALESCE(CASE WHEN a.staff_alias<>'' THEN a.staff_alias ELSE a.display_name END,'') FROM wallet_entries e JOIN users u ON u.id=e.user_id LEFT JOIN users a ON a.id=e.actor_id AND a.portal='admin' LEFT JOIN money_transfers lt ON e.kind IN ('legacy_refund','legacy_seller_payout') AND lt.id=e.reference_id AND lt.user_id=e.user_id LEFT JOIN orders o ON o.id=CASE WHEN e.kind='legacy_refund' THEN lt.order_id ELSE e.order_id END AND o.user_id=e.user_id LEFT JOIN seller_offers so ON ((e.kind='seller_proceeds' AND so.id=e.reference_id) OR(e.kind='legacy_seller_payout' AND so.id=lt.seller_offer_id)) AND so.seller_id=e.user_id LEFT JOIN account_submissions sub ON sub.id=so.submission_id AND sub.user_id=e.user_id LEFT JOIN booster_pay_assignments b ON e.kind='booster_earnings' AND b.id=e.reference_id AND b.booster_id=e.user_id LEFT JOIN orders bo ON bo.id=b.order_id LEFT JOIN wallet_topup_credits tc ON e.kind='topup' AND tc.record_id=e.reference_id LEFT JOIN payment_records tr ON e.kind='topup_takeback' AND tr.id=e.reference_id LEFT JOIN wallet_topups t ON e.kind IN ('topup','topup_takeback') AND t.id=COALESCE(tr.attempt_id,tc.topup_id,e.reference_id) AND t.user_id=e.user_id LEFT JOIN wallet_withdrawals w ON e.kind IN ('withdrawal_hold','withdrawal_release','withdrawal_completed') AND w.id=e.reference_id AND w.user_id=e.user_id LEFT JOIN wallet_grants g ON e.kind='grant' AND g.id=e.reference_id AND g.user_id=e.user_id"

func scanActivity(row scanner) (out activityRow, err error) {
	var cashAfter, heldAfter, promoAfter sql.NullInt64
	e := &out.entry
	err = row.Scan(&e.ID, &e.Kind, &e.ReferenceID, &e.CashDelta, &e.HeldDelta, &e.PromoDelta, &e.CreatedAt, &cashAfter, &heldAfter, &promoAfter, &out.actor, &out.reason, &out.person.ID, &out.person.Portal, &out.person.DisplayName, &out.person.Email, &out.order, &out.game, &out.orderKind, &out.submission, &out.sellerOffer, &out.boosterOrder, &out.boosterGame, &out.topup, &out.withdrawal, &out.grant, &out.grantMessage, &out.orderNames.service, &out.orderNames.packageKey, &out.orderNames.variantKey, &out.orderNames.shop, &out.orderNames.account, &out.orderNames.catalog, &out.boosterNames.service, &out.boosterNames.catalog, &out.sellerGame, &out.staffActor, &out.staffName)
	if err != nil {
		return out, err
	}
	e.AvailableDelta = e.CashDelta
	total := new(big.Int)
	for _, value := range []string{e.CashDelta, e.PromoDelta, e.HeldDelta} {
		n, ok := new(big.Int).SetString(value, 10)
		if !ok {
			return out, ErrConflict
		}
		total.Add(total, n)
	}
	e.AmountMinor = total.String()
	if cashAfter.Valid && heldAfter.Valid && promoAfter.Valid {
		e.BalanceAfter = &WalletAfter{CashMinor: strconv.FormatInt(cashAfter.Int64, 10), HeldMinor: strconv.FormatInt(heldAfter.Int64, 10), PromoMinor: strconv.FormatInt(promoAfter.Int64, 10)}
	}
	return out, nil
}

func (row activityRow) view(admin bool) WalletEntry {
	e := row.entry
	e.Source = WalletSource{Kind: "unknown", Title: "Historical wallet activity"}
	e.Description = "Recorded wallet movement."
	orderPrefix, sellerPrefix, walletPath := "/orders/", "/sell/", "/account/wallet"
	if row.person.Portal == "booster" {
		walletPath = "/booster/wallet"
	}
	if admin {
		e.Person, e.ActorID, e.Reason = &row.person, row.actor, row.reason
		// Only a staff account is named: a purchase or withdrawal request
		// records the wallet holder as its actor.
		e.ActorStaff, e.ActorName = row.staffActor != "", row.staffName
		orderPrefix, sellerPrefix = "/admin/orders/", "/admin/submissions/"
	}
	switch {
	case row.order != "" && (e.Kind == "purchase" || e.Kind == "refund" || e.Kind == "legacy_refund"):
		e.Source = WalletSource{Kind: "order", ID: row.order, Title: activityTitle(row.game, "Order", row.order, row.orderNames.purchase(row.orderKind)...), Href: orderPrefix + row.order}
		switch e.Kind {
		case "legacy_refund":
			e.Description = "Staff-approved historical refund credited in the USD amount you accepted."
		case "refund":
			e.Description = "Approved order refund restored to its original cash and spending-credit sources."
		default:
			e.Description = "Order paid from the reviewed cash and spending-credit amounts."
		}
	case row.submission != "":
		e.Source = WalletSource{Kind: "seller_offer", ID: row.sellerOffer, Title: activityTitle(row.sellerGame, "Submission", row.submission, "Account sale"), Href: sellerPrefix + row.submission}
		e.Description = "Staff-approved payment of your accepted seller obligation."
	case row.boosterOrder != "":
		href := "/booster/earnings/" + e.ReferenceID
		if admin {
			href = "/admin/finance/booster-earnings/" + e.ReferenceID
		}
		e.Source = WalletSource{Kind: "booster_earnings", ID: e.ReferenceID, Title: activityTitle(row.boosterGame, "Order", row.boosterOrder, append([]string{"Boost earnings"}, row.boosterNames.boost(false)...)...), Href: href}
		e.Description = "Agreed earnings released after a separate staff decision."
	case row.topup != "":
		href := walletPath + "?topup=" + row.topup
		if admin {
			href = "/admin/finance?view=deposits&topup=" + row.topup
		}
		e.Source = WalletSource{Kind: "topup", ID: row.topup, Title: "Confirmed wallet top-up", Href: href}
		e.Description = "Verified funding credited to available cash."
		if e.Kind == walletledger.KindTakeBack {
			e.Source.Title = "Refunded top-up"
			e.Description = "Refunded top-up taken back from available cash."
		}
	case row.withdrawal != "":
		href := walletPath + "?withdrawal=" + row.withdrawal
		if admin {
			href = "/admin/finance?view=withdrawals&portal=" + row.person.Portal + "&withdrawal=" + row.withdrawal
		}
		e.Source = WalletSource{Kind: "withdrawal", ID: row.withdrawal, Title: "Wallet withdrawal", Href: href}
		e.Description = map[string]string{"withdrawal_hold": "Cash reserved for your withdrawal; it cannot be spent while held.", "withdrawal_release": "Withdrawal failed; the held cash is available again.", "withdrawal_completed": "Staff recorded the completed transfer and consumed the existing hold."}[e.Kind]
	case row.grant != "":
		href := walletPath + "?grant=" + row.grant
		if admin {
			href = "/admin/finance/wallets/" + row.person.ID + "?grant=" + row.grant
		}
		e.Source = WalletSource{Kind: "grant", ID: row.grant, Title: row.grantMessage, Href: href}
		e.Description = "Restricted spending credit; it cannot be withdrawn."
	}
	return e
}

func cursorAfter(raw string) (time.Time, string, error) {
	if len(raw) > 180 {
		return time.Time{}, "", ErrInvalid
	}
	decoded, err := base64.RawURLEncoding.DecodeString(raw)
	if err != nil {
		return time.Time{}, "", ErrInvalid
	}
	parts := strings.Split(string(decoded), "|")
	if len(parts) != 2 || !validID(parts[1]) {
		return time.Time{}, "", ErrInvalid
	}
	at, err := time.Parse(time.RFC3339Nano, parts[0])
	if err != nil {
		return time.Time{}, "", ErrInvalid
	}
	return at, parts[1], nil
}

func activityQuery(filter activityFilter) (string, []any, error) {
	query := activityColumns + " WHERE u.portal IN ('customer','booster')"
	args := []any{}
	for _, part := range []struct{ value, column string }{{filter.User, "e.user_id"}, {filter.Entry, "e.id"}} {
		if part.value != "" {
			if !validID(part.value) {
				return "", nil, ErrInvalid
			}
			query += " AND " + part.column + "=?"
			args = append(args, part.value)
		}
	}
	if filter.Portal != "" {
		if filter.Portal != "customer" && filter.Portal != "booster" {
			return "", nil, ErrInvalid
		}
		query += " AND u.portal=?"
		args = append(args, filter.Portal)
	}
	if filter.Kind != "" {
		if !codePattern.MatchString(filter.Kind) {
			return "", nil, ErrInvalid
		}
		query += " AND e.kind=?"
		args = append(args, filter.Kind)
	}
	if filter.After != "" {
		at, id, err := cursorAfter(filter.After)
		if err != nil {
			return "", nil, err
		}
		query += " AND (e.created_at<? OR(e.created_at=? AND e.id<?))"
		args = append(args, at, at, id)
	}
	return query + " ORDER BY e.created_at DESC,e.id DESC LIMIT 51", args, nil
}

func walletActivity(ctx context.Context, db walletledger.DB, filter activityFilter, admin bool) (out WalletActivity, err error) {
	out.Entries = []WalletEntry{}
	query, args, err := activityQuery(filter)
	if err != nil {
		return out, err
	}
	rows, err := walletRows(ctx, db, query, args, scanActivity)
	if err != nil {
		return out, err
	}
	if len(rows) > 50 {
		last := rows[49].entry
		out.Next = base64.RawURLEncoding.EncodeToString([]byte(last.CreatedAt.Format(time.RFC3339Nano) + "|" + last.ID))
		rows = rows[:50]
	}
	for _, row := range rows {
		out.Entries = append(out.Entries, row.view(admin))
	}
	return out, nil
}
