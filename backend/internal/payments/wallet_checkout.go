package payments

import (
	"context"
	"errors"
	"fmt"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/paymentattempt"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resaleevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shopevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// Start settles one immutable commercial agreement from the customer's available wallet.
func (s *Store) Start(ctx context.Context, p *identity.Principal, id string, input StartInput) (Attempt, error) {
	if !input.Wallet || !input.AcceptPolicy || !validID(id) || !validID(input.ContractID) || !validID(input.PolicyID) {
		return Attempt{}, ErrInvalid
	}
	if !s.enabled {
		return Attempt{}, ErrUnavailable
	}
	var result Attempt
	err := s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		row, err := owned(ctx, tx.Client(), current, id, false)
		if err != nil {
			return err
		}
		if row.CurrentContract != input.ContractID {
			return ErrConflict
		}
		prior, err := tx.PaymentAttempt.Query().Where(paymentattempt.ContractIDEQ(input.ContractID)).Order(ent.Desc(paymentattempt.FieldCreatedAt)).First(ctx)
		if err != nil && !ent.IsNotFound(err) {
			return err
		}
		if prior != nil {
			if prior.Account != "playora:wallet" || prior.UserID != current.User.ID || prior.State != "settled" || prior.PolicyID != input.PolicyID {
				return ErrConflict
			}
			result, err = attemptView(prior)
			return err
		}
		contract, err := tx.OrderContract.Get(ctx, input.ContractID)
		if err != nil {
			return err
		}
		if contract.OrderID != id || contract.UserID != current.User.ID || contract.ActiveOrderID == nil || *contract.ActiveOrderID != id || row.State != order.StateAwaitingPayment || contract.PaymentState != ordercontract.PaymentStateUnissued {
			return ErrConflict
		}
		policy, err := published(ctx, tx.Client())
		if err != nil {
			return err
		}
		if policy == nil || policy.ID != input.PolicyID || !eligibleWalletPolicy(policy.Data) {
			return ErrConflict
		}
		commercial, err := decode[orders.Commercial](contract.Data)
		if err != nil {
			return err
		}
		now := s.instant()
		if !minorPattern.MatchString(commercial.AmountMinor) || commercial.Currency != "USD" || !commercial.ExpiresAt.After(now) {
			return ErrConflict
		}
		if err = resaleevents.Checkout(ctx, tx, row, commercial.ExpiresAt, now); err != nil {
			return err
		}
		if err = shopevents.Checkout(ctx, tx, row, commercial.ExpiresAt, now); err != nil {
			return err
		}
		if _, err = walletledger.Lock(ctx, tx, current.User.ID); err != nil {
			return err
		}
		funding, err := walletledger.Plan(ctx, tx, current.User.ID, walletCategory(row.Kind), commercial.AmountMinor)
		if err != nil {
			return err
		}
		if err = s.checkFundingToken(current.User.ID, id, contract.ID, policy.ID, commercial.ExpiresAt, funding, input.FundingToken); err != nil {
			return err
		}
		metadata := walletledger.Metadata{ActorID: current.User.ID, Context: map[string]string{"title": row.GameName + " · " + row.Service}}
		if err = walletledger.Pay(ctx, tx, current.User.ID, id, funding, metadata, now); err != nil {
			return err
		}
		var entryID string
		if err = walletledger.One(ctx, tx, "SELECT id FROM wallet_entries WHERE kind='purchase' AND reference_id=? AND user_id=?", []any{id, current.User.ID}, &entryID); err != nil {
			return err
		}
		policyDoc, err := document(policy.Data)
		if err != nil {
			return err
		}
		routeDoc, err := document(Route{Selection: "wallet", Label: "PLAYORA wallet", Code: "usd", Network: "wallet"})
		if err != nil {
			return err
		}
		attempt, err := tx.PaymentAttempt.Create().SetOrderID(id).SetContractID(contract.ID).SetUserID(current.User.ID).SetAccount("playora:wallet").SetPolicyID(policy.ID).SetPolicy(policyDoc).SetRoute(routeDoc).SetCurrency("USD").SetAmountMinor(commercial.AmountMinor).SetState("settled").SetCreatedAt(now).SetUpdatedAt(now).SetExpiresAt(commercial.ExpiresAt).Save(ctx)
		if err != nil {
			return err
		}
		cents, err := walletledger.Cents(commercial.AmountMinor)
		if err != nil {
			return err
		}
		receipt, err := tx.PaymentReceipt.Create().SetRecordID(entryID).SetObservationID("").SetAttemptID(attempt.ID).SetOrderID(id).SetUserID(current.User.ID).SetCurrency("USD").SetNetwork("wallet").SetAmount(fmt.Sprintf("%d.%02d", cents/100, cents%100)).SetState("confirmed").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
		if err != nil {
			return err
		}
		// Wallet debits carry an internal ledger reference and no cryptocurrency amount.
		issue, err := s.allocateOrder(ctx, tx, row, contract, attempt, receipt, "")
		if err != nil {
			return err
		}
		if issue != "" {
			return ErrConflict
		}
		if err = s.audit(ctx, tx, current, "wallet_order_paid", entryID); err != nil {
			return err
		}
		result, err = attemptView(attempt)
		return err
	})
	if errors.Is(err, shopevents.ErrConflict) || errors.Is(err, resaleevents.ErrConflict) {
		return Attempt{}, ErrConflict
	}
	return result, err
}
