//go:build integration

package payments

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/paymentattempt"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments/nowpayments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resaleevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shopevents"
)

// SeedLegacyCheckout reconstructs an old invoice request for isolated migration and reconciliation scenarios.
func (s *Store) SeedLegacyCheckout(ctx context.Context, p *identity.Principal, id string, input StartInput) (Attempt, error) {
	if !validID(id) || !validID(input.ContractID) || !validID(input.PolicyID) || !input.AcceptPolicy {
		return Attempt{}, ErrInvalid
	}
	if s.provider == nil || !s.enabled || s.account == "" {
		return Attempt{}, ErrUnavailable
	}
	var result Attempt
	err := s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		row, err := owned(ctx, tx.Client(), current, id, false)
		if err != nil {
			return err
		}
		if row.State != order.StateAwaitingPayment || row.CurrentContract != input.ContractID {
			return ErrConflict
		}
		existing, err := tx.PaymentAttempt.Query().Where(paymentattempt.ActiveContractIDEQ(input.ContractID)).Only(ctx)
		if err != nil && !ent.IsNotFound(err) {
			return err
		}
		if existing != nil {
			if existing.PolicyID != input.PolicyID || !existing.ExpiresAt.After(s.instant()) {
				return ErrConflict
			}
			var e error
			result, e = attemptView(existing)
			return e
		}
		contract, err := tx.OrderContract.Get(ctx, input.ContractID)
		if err != nil {
			return err
		}
		if contract.OrderID != id || contract.UserID != current.User.ID || contract.PaymentState != ordercontract.PaymentStateUnissued {
			return ErrConflict
		}
		policy, err := published(ctx, tx.Client())
		if err != nil {
			return err
		}
		if policy == nil || policy.ID != input.PolicyID || validateCheckoutPolicy(policy.Data) != nil || validateRemedies(policy.Data.Remedies) != nil {
			return ErrConflict
		}
		commercial, err := decode[orders.Commercial](contract.Data)
		if err != nil {
			return err
		}
		if !minorPattern.MatchString(commercial.AmountMinor) || commercial.Currency != "USD" || !slices.Contains(policy.Data.Currencies, commercial.Currency) {
			return ErrConflict
		}
		policyDoc, err := document(policy.Data)
		if err != nil {
			return err
		}
		routeDoc, err := document(Route{Selection: "provider"})
		if err != nil {
			return err
		}
		now := s.instant()
		// New checkout uses the provider-hosted page; persisted native attempts
		// retain their original instructions and reconciliation behavior.
		native := false
		attempt, err := tx.PaymentAttempt.Create().SetPostClaimed(false).SetNativeCheckout(native).SetDepositClaimed(!native).SetOrderID(id).SetContractID(contract.ID).SetActiveContractID(contract.ID).SetUserID(current.User.ID).SetAccount(s.account).SetPolicyID(policy.ID).SetPolicy(policyDoc).SetRoute(routeDoc).SetCurrency(commercial.Currency).SetAmountMinor(commercial.AmountMinor).SetState("new").SetCreatedAt(now).SetUpdatedAt(now).SetExpiresAt(now.Add(time.Duration(policy.Data.WindowMinutes) * time.Minute)).Save(ctx)
		if err != nil {
			return err
		}
		if err = resaleevents.Checkout(ctx, tx, row, attempt.ExpiresAt, now); err != nil {
			return err
		}
		if err = shopevents.Checkout(ctx, tx, row, attempt.ExpiresAt, now); err != nil {
			if errors.Is(err, shopevents.ErrConflict) {
				return ErrConflict
			}
			return err
		}
		if _, err = tx.OrderContract.UpdateOneID(contract.ID).SetPaymentState(ordercontract.PaymentStateInvoicePending).Save(ctx); err != nil {
			return err
		}
		if err = enqueue(ctx, tx, "payments.invoice", "payments-invoice:"+attempt.ID, map[string]string{"attempt_id": attempt.ID}); err != nil {
			return err
		}
		if err = s.audit(ctx, tx, current, "checkout_requested", attempt.ID); err != nil {
			return err
		}
		result, err = attemptView(attempt)
		return err
	})
	return result, err
}

// LegacyInvoiceHandler exercises pre-wallet invoice recovery against the isolated fixture provider.
func (s *Store) LegacyInvoiceHandler() jobs.Handler {
	return func(ctx context.Context, job jobs.Job) error {
		var ref struct {
			AttemptID string `json:"attempt_id"`
		}
		if err := json.Unmarshal(job.Payload, &ref); err != nil || !validID(ref.AttemptID) {
			return ErrInvalid
		}
		return s.issueLegacy(ctx, ref.AttemptID)
	}
}
func (s *Store) issueLegacy(ctx context.Context, id string) error {
	if s.provider == nil || !s.enabled {
		return ErrUnavailable
	}
	var claimed *ent.PaymentAttempt
	err := s.fenced(ctx, func(tx *ent.Tx) error {
		row, e := tx.PaymentAttempt.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.Account != s.account {
			return ErrUnavailable
		}
		if row.State == "creating" {
			_, e = tx.PaymentAttempt.UpdateOneID(id).SetState("uncertain").SetIssue("invoice_uncertain").SetUpdatedAt(s.instant()).Save(ctx)
			return e
		}
		if row.State != "new" {
			return nil
		}
		if !row.ExpiresAt.After(s.instant()) {
			return s.retire(ctx, tx, row, "local_expiry")
		}
		claimed, e = tx.PaymentAttempt.UpdateOneID(id).SetState("creating").SetPostClaimed(true).SetUpdatedAt(s.instant()).Save(ctx)
		return e
	})
	if err != nil {
		return err
	}
	if claimed == nil {
		return s.prepareDeposit(ctx, id)
	}
	policy, err := decode[Policy](claimed.Policy)
	if err != nil {
		return err
	}
	route, err := decode[Route](claimed.Route)
	if err != nil {
		return err
	}
	if !providerSelection(claimed) && (route.Selection != "" || !codePattern.MatchString(route.Code) || !codePattern.MatchString(route.Network)) {
		return ErrInvalid
	}
	invoice, remoteErr := s.provider.CreateInvoice(ctx, nowpayments.InvoiceRequest{OrderID: claimed.OrderID, AttemptID: id, AmountMinor: claimed.AmountMinor, Currency: claimed.Currency, PayCurrency: route.Code, FixedRate: policy.RateMode == "fixed", FeePaidByUser: policy.FeeMode == "customer"})
	// The attempt remains claimed if persistence fails. Reconciliation, not a second POST, repairs it.
	saveErr := s.fenced(ctx, func(tx *ent.Tx) error {
		row, e := tx.PaymentAttempt.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.Account != s.account {
			return ErrConflict
		}
		if remoteErr != nil {
			if row.InvoiceID == nil && row.State == "creating" {
				_, e = tx.PaymentAttempt.UpdateOneID(id).SetState("uncertain").SetIssue("invoice_uncertain").SetUpdatedAt(s.instant()).Save(ctx)
			}
			return e
		}
		if row.InvoiceID != nil {
			if *row.InvoiceID != invoice.ID {
				return ErrConflict
			}
			// A verified observation may arrive before the invoice POST response.
			// Keep its financial decision, but do not discard a ready hosted link.
			if href := hostedLink(row, invoice.ID, s.instant()); href != "" {
				_, e = tx.PaymentAttempt.UpdateOneID(id).SetCheckoutURL(href).SetUpdatedAt(s.instant()).Save(ctx)
			}
			return e
		}
		if row.State != "creating" && row.State != "uncertain" {
			return nil
		}
		if row.ActiveContractID == nil || !row.ExpiresAt.After(s.instant()) {
			if _, e = tx.PaymentAttempt.UpdateOneID(id).SetInvoiceID(invoice.ID).Save(ctx); e != nil {
				return e
			}
			return s.retire(ctx, tx, row, "local_expiry")
		}
		checkoutURL := invoice.URL
		if row.NativeCheckout {
			checkoutURL = ""
		}
		_, e = tx.PaymentAttempt.UpdateOneID(id).SetInvoiceID(invoice.ID).SetCheckoutURL(checkoutURL).SetState("awaiting_payment").SetIssue("").SetUpdatedAt(s.instant()).Save(ctx)
		if e != nil {
			return e
		}
		_, e = tx.OrderContract.Update().Where(ordercontract.IDEQ(row.ContractID), ordercontract.PaymentStateEQ(ordercontract.PaymentStateInvoicePending)).SetPaymentState(ordercontract.PaymentStateAwaitingPayment).Save(ctx)
		return e
	})
	if saveErr != nil {
		return saveErr
	}
	// Ambiguity is a durable finance exception. A queue retry cannot issue another invoice.
	if remoteErr != nil && !errors.Is(remoteErr, nowpayments.ErrAmbiguous) {
		return remoteErr
	}
	return s.prepareDeposit(ctx, id)
}
func (s *Store) prepareDeposit(ctx context.Context, id string) error {
	provider, ok := s.provider.(InvoicePaymentProvider)
	if !ok || !s.enabled {
		return nil
	}
	var claimed *ent.PaymentAttempt
	err := s.fenced(ctx, func(tx *ent.Tx) error {
		row, e := tx.PaymentAttempt.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.Account != s.account {
			return ErrConflict
		}
		if row.NativeCheckout && row.DepositClaimed && row.DepositPaymentID == "" && row.State == "awaiting_payment" {
			_, e = tx.PaymentAttempt.UpdateOneID(id).SetState("uncertain").SetIssue("deposit_uncertain").SetUpdatedAt(s.instant()).Save(ctx)
			return e
		}
		if !row.NativeCheckout || row.DepositClaimed || row.InvoiceID == nil || row.ActiveContractID == nil || row.State != "awaiting_payment" || row.FundsDetectedAt != nil || !row.ExpiresAt.After(s.instant()) {
			return nil
		}
		claimed, e = tx.PaymentAttempt.UpdateOneID(id).SetDepositClaimed(true).SetUpdatedAt(s.instant()).Save(ctx)
		return e
	})
	if err != nil || claimed == nil {
		return err
	}
	route, err := decode[Route](claimed.Route)
	if err != nil {
		return err
	}
	paymentID, remoteErr := provider.CreateInvoicePayment(ctx, *claimed.InvoiceID, route.Code)
	if remoteErr == nil && !providerPattern.MatchString(paymentID) {
		remoteErr = nowpayments.ErrEvidence
	}
	saveErr := s.fenced(ctx, func(tx *ent.Tx) error {
		row, e := tx.PaymentAttempt.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.Account != s.account || row.InvoiceID == nil || *row.InvoiceID != *claimed.InvoiceID {
			return ErrConflict
		}
		if remoteErr != nil {
			if row.State == "awaiting_payment" && row.DepositPaymentID == "" {
				_, e = tx.PaymentAttempt.UpdateOneID(id).SetState("uncertain").SetIssue("deposit_uncertain").SetUpdatedAt(s.instant()).Save(ctx)
			}
			return e
		}
		if row.DepositPaymentID != "" && row.DepositPaymentID != paymentID {
			return ErrConflict
		}
		record, e := s.record(ctx, tx, paymentID)
		if e != nil {
			return e
		}
		if record.AttemptID != "" && record.AttemptID != id {
			return ErrConflict
		}
		if _, e = tx.PaymentRecord.UpdateOneID(record.ID).SetAttemptID(id).Save(ctx); e != nil {
			return e
		}
		if _, e = tx.PaymentAttempt.UpdateOneID(id).SetDepositPaymentID(paymentID).SetUpdatedAt(s.instant()).Save(ctx); e != nil {
			return e
		}
		return s.queueRead(ctx, tx, record)
	})
	if saveErr != nil {
		return saveErr
	}
	if remoteErr != nil && !errors.Is(remoteErr, nowpayments.ErrAmbiguous) {
		return remoteErr
	}
	return nil
}
