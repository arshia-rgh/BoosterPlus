package payments

import (
	"context"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/paymentallocation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/paymentattempt"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/paymentreceipt"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

func owned(ctx context.Context, client *ent.Client, p *identity.Principal, id string, admin bool) (*ent.Order, error) {
	capability := "account"
	if admin {
		capability = "admin"
	}
	if err := identity.Require(p, capability); err != nil {
		return nil, err
	}
	query := client.Order.Query().Where(order.IDEQ(id))
	if !admin {
		query.Where(order.UserIDEQ(p.User.ID))
	}
	return query.Only(ctx)
}

// History enforces ownership before returning any checkout URL or receipt.
func (s *Store) History(ctx context.Context, p *identity.Principal, id string, admin bool) (History, error) {
	result := History{ServerTime: s.instant(), Enabled: s.enabled, Attempts: []Attempt{}, Receipts: []Receipt{}}
	if _, err := owned(ctx, s.client, p, id, admin); err != nil {
		return result, err
	}
	var err error
	result.Policy, err = published(ctx, s.client)
	if err != nil {
		return result, err
	}
	attempts, err := s.client.PaymentAttempt.Query().Where(paymentattempt.OrderIDEQ(id)).Order(ent.Desc(paymentattempt.FieldCreatedAt), ent.Desc(paymentattempt.FieldID)).Limit(50).All(ctx)
	if err != nil {
		return result, err
	}
	for _, row := range attempts {
		view, e := attemptView(row)
		if e != nil {
			return result, e
		}
		// Preserve historic evidence without advertising previous payment instructions.
		view.CheckoutURL = ""
		if view.NativeCheckout {
			view.InstructionStatus = "closed"
		}
		result.Attempts = append(result.Attempts, view)
	}
	receipts, err := s.client.PaymentReceipt.Query().Where(paymentreceipt.OrderIDEQ(id)).Order(ent.Desc(paymentreceipt.FieldCreatedAt), ent.Desc(paymentreceipt.FieldID)).Limit(100).All(ctx)
	if err != nil {
		return result, err
	}
	for _, row := range receipts {
		view := Receipt{ID: row.ID, State: row.State, Currency: row.Currency, Network: row.Network, Amount: row.Amount, CreatedAt: row.CreatedAt}
		if row.Currency == "USD" && row.Network == "wallet" {
			funding := &PaidWalletFunding{EntryID: row.RecordID}
			if e := walletledger.One(ctx, s.client, "SELECT -available_delta,-promo_delta FROM wallet_entries WHERE id=? AND user_id=? AND order_id=? AND kind='purchase'", []any{row.RecordID, row.UserID, row.OrderID}, &funding.CashMinor, &funding.PromoMinor); e != nil {
				return result, e
			}
			view.WalletFunding = funding
		}
		allocation, e := s.client.PaymentAllocation.Query().Where(paymentallocation.ReceiptIDEQ(row.ID)).Only(ctx)
		if e != nil && !ent.IsNotFound(e) {
			return result, e
		}
		if allocation != nil {
			view.AllocatedCurrency = allocation.Currency
			view.AllocatedMinor = allocation.AmountMinor
		}
		if admin {
			view.RefundableAmount, e = refundableAmount(ctx, s.client, row)
			if e != nil {
				return result, e
			}
		}
		result.Receipts = append(result.Receipts, view)
	}
	return result, nil
}
