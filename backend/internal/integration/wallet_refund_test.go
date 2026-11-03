//go:build integration

package integration

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/privacy"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

func TestWalletSellerCreditAndHistoricalConversion(t *testing.T) {
	for _, legacy := range []bool{false, true} {
		f := resaleAgreementDB(t, "buy_first", true, legacy)
		ctx := t.Context()
		raw, marshalErr := json.Marshal(map[string]string{"offer_id": f.offer.ID})
		if marshalErr != nil {
			t.Fatal(marshalErr)
		}
		if err := f.store.SellerObligationHandler()(ctx, jobs.Job{Payload: raw}); err != nil {
			t.Fatal(err)
		}
		seller := f.base.other
		rows, err := f.store.SellerPayouts(ctx, seller, f.offer.SubmissionID, false)
		if err != nil || len(rows) != 1 {
			t.Fatal("obligation", err)
		}
		row := rows[0]
		if legacy {
			propose := payments.ConversionProposal{Version: row.Version, AmountMinor: "1050", Terms: "We offer USD 10.50 for the original agreed crypto proceeds."}
			row, err = f.store.ProposeConversion(ctx, f.base.admin, row.ID, propose)
			if err != nil {
				t.Fatal("historical quote", err)
			}
			if _, err = f.store.ApproveSellerPayout(ctx, f.base.admin, row.ID, payments.TransferChange{Version: row.Version, Reason: "Approve staff-reviewed due proceeds."}); err == nil {
				t.Fatal("consent skipped")
			}
			accept := payments.ConversionAcceptance{Version: row.Version, QuoteVersion: row.WalletConversion.Version, AmountMinor: "1051", Accept: true}
			if _, err = f.store.AcceptConversion(ctx, seller, row.ID, accept); err == nil {
				t.Fatal("wrong amount accepted")
			}
			accept.AmountMinor = "1050"
			row, err = f.store.AcceptConversion(ctx, seller, row.ID, accept)
			if err != nil {
				t.Fatal(err)
			}
			export := privacy.New(f.base.auth.client, f.base.auth.service, func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) })
			authExport := privacy.ExportInput{Section: "wallet_conversions"}
			mine, exportErr := export.Export(ctx, seller, authExport)
			if exportErr != nil || len(mine.Records) != 1 || mine.Records[0]["amount_minor"] != "1050" || mine.Records[0]["accepted_at"] == nil || mine.Records[0]["proposed_by"] != nil {
				t.Fatal("beneficiary conversion export", mine, exportErr)
			}
			other, exportErr := export.Export(ctx, f.base.buyer, authExport)
			if exportErr != nil || len(other.Records) != 0 {
				t.Fatal("another customer's conversion leaked", other, exportErr)
			}

		}
		decision := payments.TransferChange{Version: row.Version, Reason: "Approve staff-reviewed due proceeds."}
		paid, err := f.store.ApproveSellerPayout(ctx, f.base.admin, row.ID, decision)
		if err != nil || paid.State != "confirmed" {
			t.Fatal("credit", err)
		}
		if _, err = f.store.ApproveSellerPayout(ctx, f.base.admin, row.ID, decision); err == nil {
			t.Fatal("reused approval")
		}
		w, err := f.store.Wallet(ctx, seller)
		want := "1057"
		if legacy {
			want = "1050"
		}
		if err != nil || w.AvailableMinor != want || len(w.Entries) != 1 {
			t.Fatal("seller balance", w, err)
		}
	}
}

func TestWalletManualShopFailRefundDecision(t *testing.T) {
	for _, refund := range []bool{false, true} {
		ctx := t.Context()
		f := paymentDB(t)
		data, _, _ := shopPaymentOrder(t, f)
		payWalletOrderFixture(t, f, data.Order.ID, data.Contract.ID)
		store := shopStore(f.base)
		delivery, err := store.Delivery(ctx, f.base.admin, data.Order.ID, true)
		if err != nil {
			t.Fatal(err)
		}
		input := shop.DeliveryChange{Version: delivery.Version, OrderVersion: delivery.OrderVersion, Note: "We could not deliver the ordered item.", Refund: refund}
		if refund {
			if delivery.WalletRefund == nil || delivery.WalletRefund.RemainingMinor != "1234" {
				t.Fatal("incorrect staff quote")
			}
			input.RefundMinor = "1233"
			if _, staleErr := store.ChangeDelivery(ctx, f.base.admin, data.Order.ID, "fail", input); staleErr == nil {
				t.Fatal("stale refund quote accepted")
			}
			input.RefundMinor = delivery.WalletRefund.RemainingMinor
			input.RefundToken = delivery.WalletRefund.ReviewToken
		}
		result, err := store.ChangeDelivery(ctx, f.base.admin, data.Order.ID, "fail", input)
		if err != nil || result.State != "failed" {
			t.Fatal(err)
		}
		if _, err = store.ChangeDelivery(ctx, f.base.admin, data.Order.ID, "fail", input); err == nil {
			t.Fatal("terminal decision replay")
		}
		w, err := f.store.Wallet(ctx, f.base.buyer)
		want := "0"
		if refund {
			want = "1234"
		}
		if err != nil || w.AvailableMinor != want || result.WalletRefund == nil || result.WalletRefund.CreditedMinor != want {
			t.Fatal("wrong balance or failure receipt", w, result.WalletRefund, err)
		}
		records, err := f.store.Transfers(ctx, f.base.buyer, data.Order.ID, false)
		if err != nil || refund != (len(records) == 1) {
			t.Fatal("refund history", err)
		}
	}
}

func payWalletOrderFixture(t *testing.T, f *paymentFixture, orderID, contractID string) {
	t.Helper()
	ctx := t.Context()
	policy := f.policy.Data
	policy.Method = "wallet"
	cfg, err := f.store.SavePolicy(ctx, f.base.admin, payments.PolicyInput{Version: 2, Action: "publish", Data: policy})
	if err != nil {
		t.Fatal(err)
	}
	tx, err := f.base.auth.client.Tx(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if err = walletledger.Credit(ctx, tx, f.base.buyer.User.ID, "topup", uuid.NewString(), "1234", time.Now()); err != nil {
		t.Fatal(err)
	}
	if err = tx.Commit(); err != nil {
		t.Fatal(err)
	}
	preview, err := f.store.PreviewWalletFunding(ctx, f.base.buyer, orderID, contractID)
	if err != nil {
		t.Fatal(err)
	}
	_, err = f.store.Start(ctx, f.base.buyer, orderID, payments.StartInput{Wallet: true, ContractID: contractID, PolicyID: cfg.Published.ID, AcceptPolicy: true, FundingToken: preview.FundingToken})
	if err != nil {
		t.Fatal(err)
	}
}

func TestWalletCaseRefundReservesOnlyApprovedAmount(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	data, _, _ := shopPaymentOrder(t, f)
	payWalletOrderFixture(t, f, data.Order.ID, data.Contract.ID)
	record, err := f.store.OpenCase(ctx, f.base.buyer, data.Order.ID, false, payments.CaseInput{RequestKey: uuid.NewString(), Kind: "cancellation", Note: "Please review this paid shop order."})
	if err != nil {
		t.Fatal(err)
	}
	record, err = f.store.ChangeCase(ctx, f.base.admin, record.ID, "decide", true, payments.CaseChange{Version: record.Version, Outcome: "retain", Note: "We reviewed the order and approve a partial reimbursement."})
	if err != nil {
		t.Fatal(err)
	}
	history, err := f.store.History(ctx, f.base.admin, data.Order.ID, true)
	if err != nil || len(history.Receipts) != 1 {
		t.Fatal(err)
	}
	input := payments.RefundInput{RequestKey: uuid.NewString(), ReceiptID: history.Receipts[0].ID, Amount: "1.23", Terms: "Credit the reviewed partial amount to the buyer’s wallet."}
	proposal, err := f.store.ProposeRefund(ctx, f.base.admin, record.ID, input)
	if err != nil {
		t.Fatal(err)
	}
	before, err := f.store.Wallet(ctx, f.base.buyer)
	if err != nil || before.AvailableMinor != "0" {
		t.Fatal("proposal moved funds", err)
	}
	decision := reviewedWalletRefund(t, f, proposal, "Authorize precise approved amount.")
	paid, err := f.store.ApproveRefund(ctx, f.base.admin, proposal.ID, decision)
	if err != nil || paid.State != "confirmed" {
		t.Fatal(err)
	}
	if _, err = f.store.ApproveRefund(ctx, f.base.admin, proposal.ID, decision); err == nil {
		t.Fatal("repeated decision")
	}
	input.RequestKey = uuid.NewString()
	input.Amount = "11.12"
	if _, err = f.store.ProposeRefund(ctx, f.base.admin, record.ID, input); err == nil {
		t.Fatal("over-refund accepted")
	}
	after, err := f.store.Wallet(ctx, f.base.buyer)
	if err != nil || after.AvailableMinor != "123" {
		t.Fatal("wrong balance", after, err)
	}
	store := shopStore(f.base)
	view, err := store.Delivery(ctx, f.base.admin, data.Order.ID, true)
	if err != nil || view.WalletRefund == nil || view.WalletRefund.RemainingMinor != "1111" || view.WalletRefund.CreditedMinor != "0" {
		t.Fatal("case credit not reflected in shop quote", view.WalletRefund, err)
	}

}

func TestWalletSupplierFailureCreditsOnlyOnExplicitDecision(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	payWalletOrderFixture(t, f, id, purchase.ContractID)
	v, err := worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, id, 0)
	if err != nil || !v.Resolution.CanFail {
		t.Fatal(err)
	}
	input := supply.ResolutionInput{Version: v.Version, OrderVersion: v.Resolution.OrderVersion, RequestID: uuid.NewString(), Action: "fail", CustomerMessage: "We could not complete your delivery.", Note: "Reviewed the paid shop obligation.", Refund: true, RefundMinor: v.Resolution.WalletRefund.RemainingMinor, RefundToken: v.Resolution.WalletRefund.ReviewToken}
	if err = worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, input); err != nil {
		t.Fatal(err)
	}
	if err = worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, input); err != nil {
		t.Fatal("safe retry", err)
	}
	input.Refund = false
	if err = worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, input); err == nil {
		t.Fatal("changed decision replay accepted")
	}
	w, err := f.store.Wallet(ctx, f.base.buyer)
	if err != nil || w.AvailableMinor != "1234" || provider.calls.Load() != 0 {
		t.Fatal("refund duplicated or supplier called", w, err)
	}
}
