//go:build integration && browsertest

package integration

import (
	"context"
	"math/big"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments/nowpayments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// Browser-only provider evidence exercises the real inbox, worker and SQL allocation path.
// Its callback secret is synthetic and has no relation to private merchant configuration.
type browserPaymentProvider struct{ *paymentProvider }

func (p *browserPaymentProvider) CreateInvoice(ctx context.Context, input nowpayments.InvoiceRequest) (nowpayments.Invoice, error) {
	invoice, err := p.paymentProvider.CreateInvoice(ctx, input)
	if err != nil {
		return invoice, err
	}
	minor, ok := new(big.Int).SetString(input.AmountMinor, 10)
	if !ok {
		return invoice, nowpayments.ErrInvalid
	}
	amount := nowpayments.Decimal(new(big.Rat).SetFrac(minor, big.NewInt(100)).FloatString(2))
	asset := input.PayCurrency
	if input.WalletTopup {
		asset = "usdttrc20"
	}
	p.set(nowpayments.Payment{ID: invoice.ID, InvoiceID: invoice.ID, AttemptID: input.AttemptID, Destination: &nowpayments.Destination{Address: "synthetic-browser-address-not-payable", Memo: "synthetic-memo", ExpiresAt: time.Now().Add(20 * time.Minute)}, Status: "waiting", PriceAmount: amount, PriceCurrency: "usd", PayAmount: "12.34000001", ActuallyPaid: "0", PayCurrency: asset, Network: "trx"})
	return invoice, nil
}

// Only the isolated browser provider changes its synthetic evidence in response
// to a signed fixture signal; production always reads the remote provider.
func (p *browserPaymentProvider) VerifyWebhook(body []byte, signature string) (nowpayments.Notice, error) {
	notice, err := p.paymentProvider.VerifyWebhook(body, signature)
	if err != nil {
		return notice, err
	}
	p.mu.Lock()
	defer p.mu.Unlock()
	if row, ok := p.rows[notice.PaymentID]; ok {
		row.Status = "finished"
		row.ActuallyPaid = row.PayAmount
		p.rows[notice.PaymentID] = row
	}
	return notice, nil
}
func (p *browserPaymentProvider) CreateInvoicePayment(_ context.Context, invoice, asset string) (string, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	row, ok := p.rows[invoice]
	if !ok || row.PayCurrency != asset {
		return "", nowpayments.ErrInvalid
	}
	return row.ID, nil
}
func seedBrowserPayments(t *testing.T, f *authFixture, fixtures map[string]string) {
	t.Helper()
	ctx := t.Context()
	for _, project := range []string{"desktop", "mobile"} {
		original, err := f.client.Order.Get(ctx, fixtures[project+"_work_solo"])
		if err != nil {
			t.Fatal(err)
		}
		originalContract, err := f.client.OrderContract.Get(ctx, original.CurrentContract)
		if err != nil {
			t.Fatal(err)
		}
		row, err := f.client.Order.Create().SetUserID(fixtures[project+"_paybuyer_id"]).SetGameID(original.GameID).SetGameName(original.GameName).SetSlug(original.Slug).SetService(original.Service).SetKind(order.KindPackage).SetPackageKey(original.PackageKey).SetVariantKey(original.VariantKey).SetRequestKey(uuid.NewString()).SetRequestHash(f.service.RequestDigest("fixture", []byte(uuid.NewString()))).SetState(order.StateAwaitingPayment).SetAnswers(original.Answers).SetSnapshot(original.Snapshot).SetEstimate(original.Estimate).SetTermsVersion("test-v1").SetCreatedAt(time.Now()).Save(ctx)
		if err != nil {
			t.Fatal(err)
		}
		contract, err := f.client.OrderContract.Create().SetOrderID(row.ID).SetActiveOrderID(row.ID).SetUserID(row.UserID).SetGameID(row.GameID).SetPackageKey(row.PackageKey).SetVariantKey(row.VariantKey).SetPaymentState(ordercontract.PaymentStateUnissued).SetData(originalContract.Data).Save(ctx)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = f.client.Order.UpdateOneID(row.ID).SetCurrentContract(contract.ID).Save(ctx); err != nil {
			t.Fatal(err)
		}
		fixtures[project+"_pay_order"] = row.ID
	}
}

// seedBrowserWithdrawals prepares the withdrawal journey (card #1025): a customer
// with USD 50.37 cash, and a booster whose approved work still waits for staff to
// release its USD 30.45. The journey does the release and the withdrawals itself.
func seedBrowserWithdrawals(t *testing.T, f *authFixture, fixtures map[string]string) {
	t.Helper()
	ctx, now := t.Context(), time.Now().UTC()
	for _, project := range []string{"desktop", "mobile"} {
		customer, staff := fixtures[project+"_withdrawcustomer_id"], fixtures[project+"_withdrawadmin_id"]
		if err := f.service.SystemTransaction(ctx, func(tx *ent.Tx) error {
			return walletledger.Credit(ctx, tx, customer, "fixture", uuid.NewString(), "5037", now)
		}); err != nil {
			t.Fatal(err)
		}
		work, err := f.client.Order.Get(ctx, fixtures[project+"_work_solo"])
		if err != nil {
			t.Fatal(err)
		}
		row, err := f.client.Order.Create().SetUserID(customer).SetGameID(work.GameID).SetGameName(work.GameName).SetSlug(work.Slug).SetService(work.Service).SetKind(work.Kind).SetPackageKey(work.PackageKey).SetVariantKey(work.VariantKey).SetRequestKey(uuid.NewString()).SetRequestHash(f.service.RequestDigest("fixture", []byte(uuid.NewString()))).SetState(order.StateCompleted).SetAnswers(work.Answers).SetSnapshot(work.Snapshot).SetEstimate(work.Estimate).SetTermsVersion("test-v1").SetCreatedAt(now).Save(ctx)
		if err != nil {
			t.Fatal(err)
		}
		pay, agreement := uuid.NewString(), uuid.NewString()
		if _, err = f.db.ExecContext(ctx, "INSERT INTO booster_pay_agreements(id,assignment_id,revision,state,net_minor,terms,reason,created_by,request_key,created_at,accepted_at,updated_at) VALUES (?,?,1,'accepted',3045,'Synthetic accepted pay terms.','Synthetic fixture',?,?,?,?,?)", agreement, pay, staff, uuid.NewString(), now, now, now); err != nil {
			t.Fatal(err)
		}
		if _, err = f.db.ExecContext(ctx, "INSERT INTO booster_pay_assignments(id,order_id,fulfillment_id,booster_id,current_order_id,current_agreement_id,work_approved_by,work_approved_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)", pay, row.ID, uuid.NewString(), fixtures[project+"_withdrawbooster_id"], row.ID, agreement, staff, now, now, now); err != nil {
			t.Fatal(err)
		}
		fixtures[project+"_withdraw_pay"] = pay
	}
}

// Browser fixture completes only after explicit owner verification through the real API.
// No runtime provider or environment switch can select this implementation.
type browserOutgoingProvider struct{ *outgoingFixture }

func (p *browserOutgoingProvider) VerifyPayout(ctx context.Context, batch, code string) error {
	if err := p.outgoingFixture.VerifyPayout(ctx, batch, code); err != nil {
		return err
	}
	p.status("finished")
	return nil
}
