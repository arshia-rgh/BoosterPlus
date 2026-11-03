package reports

import (
	"context"
	"errors"
	"strconv"
	"strings"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/moneytransfer"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/paymentreceipt"
)

func (s *Store) receipts(ctx context.Context, tx *ent.Tx, q Query, b bounds, r *Report) error {
	r.Basis = "Receipts first recorded in [from, to), UTC; Exact order receipts in their recorded currency. Wallet receipts record a USD debit from the customer balance. No fiat conversion, net revenue or cross-currency total."
	r.Columns = []Column{{"id", "Receipt ID"}, {"created_at", "First recorded (UTC)"}, {"updated_at", "Evidence updated (UTC)"}, {"order_id", "Order ID"}, {"state", "Evidence state"}, {"currency", "Currency"}, {"network", "Network"}, {"amount", "Amount"}}
	query := tx.PaymentReceipt.Query().Where(paymentreceipt.CreatedAtGTE(b.from), paymentreceipt.CreatedAtLT(b.to)).Order(ent.Asc(paymentreceipt.FieldCreatedAt), ent.Asc(paymentreceipt.FieldID)).Limit(101)
	if q.State != "" {
		query.Where(paymentreceipt.StateEQ(q.State))
	}
	if q.Search != "" {
		query.Where(paymentreceipt.Or(paymentreceipt.IDEQ(q.Search), paymentreceipt.OrderIDEQ(q.Search), paymentreceipt.CurrencyEQ(q.Search)))
	}
	if q.After != "" {
		query.Where(paymentreceipt.Or(paymentreceipt.CreatedAtGT(b.afterTime), paymentreceipt.And(paymentreceipt.CreatedAtEQ(b.afterTime), paymentreceipt.IDGT(b.afterID))))
	}
	rows, e := query.Select(paymentreceipt.FieldID, paymentreceipt.FieldCreatedAt, paymentreceipt.FieldUpdatedAt, paymentreceipt.FieldOrderID, paymentreceipt.FieldState, paymentreceipt.FieldCurrency, paymentreceipt.FieldNetwork, paymentreceipt.FieldAmount).All(ctx)
	if e != nil {
		return e
	}
	if len(rows) > 100 {
		r.Next = s.cursor(q, rows[99].CreatedAt, rows[99].ID)
		rows = rows[:100]
	}
	for _, v := range rows {
		r.Rows = append(r.Rows, []string{v.ID, instant(v.CreatedAt), instant(v.UpdatedAt), v.OrderID, v.State, v.Currency, v.Network, v.Amount})
	}
	return nil
}
func (s *Store) transfers(ctx context.Context, tx *ent.Tx, q Query, b bounds, r *Report) error {
	r.Basis = "Obligations created in [from, to), UTC; current execution state. Original obligations remain unchanged by seller settlement reviews. Actual wallet cash and restricted-credit columns show recorded USD cents only; blank means no wallet credit recorded. Historical external transfers retain their recorded currency and route. Pending obligations are not paid expenses; no conversion or net revenue total."
	r.Columns = []Column{{"id", "Obligation ID"}, {"created_at", "Obligation created (UTC)"}, {"updated_at", "State updated (UTC)"}, {"order_id", "Order ID"}, {"state", "Execution state"}, {"currency", "Currency"}, {"network", "Network"}, {"amount", "Original obligation amount"}, {"wallet_cash_minor", "Actual wallet cash (USD cents)"}, {"wallet_promo_minor", "Actual restricted credit (USD cents)"}}
	kind := "refund"
	if q.Kind == "payouts" {
		kind = "seller_payout"
	}
	query := tx.MoneyTransfer.Query().Where(moneytransfer.KindEQ(kind), moneytransfer.CreatedAtGTE(b.from), moneytransfer.CreatedAtLT(b.to)).Order(ent.Asc(moneytransfer.FieldCreatedAt), ent.Asc(moneytransfer.FieldID)).Limit(101)
	if q.State != "" {
		query.Where(moneytransfer.StateEQ(q.State))
	}
	if q.Search != "" {
		query.Where(moneytransfer.Or(moneytransfer.IDEQ(q.Search), moneytransfer.OrderIDEQ(q.Search), moneytransfer.CurrencyEQ(q.Search)))
	}
	if q.After != "" {
		query.Where(moneytransfer.Or(moneytransfer.CreatedAtGT(b.afterTime), moneytransfer.And(moneytransfer.CreatedAtEQ(b.afterTime), moneytransfer.IDGT(b.afterID))))
	}
	rows, e := query.Select(moneytransfer.FieldID, moneytransfer.FieldUserID, moneytransfer.FieldSellerOfferID, moneytransfer.FieldCreatedAt, moneytransfer.FieldUpdatedAt, moneytransfer.FieldOrderID, moneytransfer.FieldState, moneytransfer.FieldCurrency, moneytransfer.FieldNetwork, moneytransfer.FieldAmount).All(ctx)
	if e != nil {
		return e
	}
	if len(rows) > 100 {
		r.Next = s.cursor(q, rows[99].CreatedAt, rows[99].ID)
		rows = rows[:100]
	}
	credits, e := transferCredits(ctx, tx, rows, kind)
	if e != nil {
		return e
	}
	for _, v := range rows {
		credit := credits[v.ID]
		r.Rows = append(r.Rows, []string{v.ID, instant(v.CreatedAt), instant(v.UpdatedAt), v.OrderID, v.State, v.Currency, v.Network, v.Amount, credit[0], credit[1]})
	}
	return nil
}

func transferCredits(ctx context.Context, tx *ent.Tx, rows []*ent.MoneyTransfer, kind string) (map[string][2]string, error) {
	out := map[string][2]string{}
	if len(rows) == 0 {
		return out, nil
	}
	refs := []any{}
	lookup := map[string]string{}
	for _, v := range rows {
		ref, entryKind := v.ID, "legacy_"+kind
		if strings.EqualFold(v.Currency, "USD") && v.Network == "wallet" {
			entryKind = kind
			if kind == "seller_payout" && v.SellerOfferID != nil {
				entryKind = "seller_proceeds"
				ref = *v.SellerOfferID
			}
		}
		refs = append(refs, ref)
		lookup[v.UserID+"/"+entryKind+"/"+ref] = v.ID
	}
	data, e := tx.QueryContext(ctx, "SELECT user_id,kind,reference_id,available_delta,promo_delta FROM wallet_entries WHERE reference_id IN ("+strings.TrimSuffix(strings.Repeat("?,", len(refs)), ",")+") AND kind IN ('refund','seller_proceeds','legacy_refund','legacy_seller_payout')", refs...)
	if e != nil {
		return nil, e
	}
	for data.Next() {
		var user, entryKind, ref string
		var cash, promo int64
		if e = data.Scan(&user, &entryKind, &ref, &cash, &promo); e != nil {
			return nil, errors.Join(e, data.Close())
		}
		if id := lookup[user+"/"+entryKind+"/"+ref]; id != "" {
			out[id] = [2]string{strconv.FormatInt(cash, 10), strconv.FormatInt(promo, 10)}
		}
	}
	return out, errors.Join(data.Err(), data.Close())
}
