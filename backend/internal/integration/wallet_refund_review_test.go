//go:build integration

package integration

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

func TestWalletRefundReviewRejectsReorderedSourcesAndChangedReservations(t *testing.T) {
	ctx := t.Context()
	f := paymentDB(t)
	owner := privacyOwner(t, f.base)
	if _, err := f.store.GrantWallet(ctx, owner, f.base.buyer.User.ID, payments.WalletGrantInput{RequestKey: uuid.NewString(), AmountMinor: "1000", Categories: []string{"shop"}, Reason: "Synthetic exact-source refund regression."}); err != nil {
		t.Fatal(err)
	}
	if err := f.base.auth.service.SystemTransaction(ctx, func(tx *ent.Tx) error {
		return walletledger.Credit(ctx, tx, f.base.buyer.User.ID, "fixture", uuid.NewString(), "234", f.base.buyer.User.CreatedAt)
	}); err != nil {
		t.Fatal(err)
	}
	policy := publishWalletPolicy(t, f)
	detail, _, _ := shopPaymentOrder(t, f)
	funding, err := f.store.PreviewWalletFunding(ctx, f.base.buyer, detail.Order.ID, detail.Contract.ID)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.Start(ctx, f.base.buyer, detail.Order.ID, payments.StartInput{Wallet: true, ContractID: detail.Contract.ID, PolicyID: policy, AcceptPolicy: true, FundingToken: funding.FundingToken}); err != nil {
		t.Fatal(err)
	}
	history, err := f.store.History(ctx, f.base.buyer, detail.Order.ID, false)
	if err != nil || len(history.Receipts) != 1 {
		t.Fatal(err)
	}
	record, err := f.store.OpenCase(ctx, f.base.buyer, detail.Order.ID, false, payments.CaseInput{RequestKey: uuid.NewString(), Kind: "cancellation", Note: "Review synthetic partial restoration of original sources."})
	if err != nil {
		t.Fatal(err)
	}
	record, err = f.store.ChangeCase(ctx, f.base.admin, record.ID, "decide", true, payments.CaseChange{Version: record.Version, Outcome: "retain", Note: "Approved reviewed refund proposals with original-source restoration."})
	if err != nil {
		t.Fatal(err)
	}
	propose := func(amount string) payments.TransferView {
		t.Helper()
		v, e := f.store.ProposeRefund(ctx, f.base.admin, record.ID, payments.RefundInput{RequestKey: uuid.NewString(), ReceiptID: history.Receipts[0].ID, Amount: amount, Terms: "Restore this exact amount to its original funding sources."})
		if e != nil {
			t.Fatal(e)
		}
		return v
	}
	first, second := propose("0.01"), propose("0.05")
	firstReview := reviewedWalletRefund(t, f, first, "Review first partial refund before the other credit.")
	if firstReview.RefundCashMinor != "0" || firstReview.RefundPromoMinor != "1" {
		t.Fatal("unexpected first penny sources", firstReview)
	}
	if _, err = f.store.RefundApprovalReview(ctx, f.base.buyer, first.ID); err == nil {
		t.Fatal("staff source token exposed to customer")
	}
	public, err := f.store.Transfers(ctx, f.base.buyer, detail.Order.ID, false)
	if err != nil {
		t.Fatal(err)
	}
	raw, err := json.Marshal(public)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(raw), "review_token") {
		t.Fatal("customer transfer projection disclosed staff review token")
	}
	if _, err = f.store.ApproveRefund(ctx, f.base.admin, second.ID, reviewedWalletRefund(t, f, second, "Approve the five-cent refund before the first proposal.")); err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.ApproveRefund(ctx, f.base.admin, first.ID, firstReview); err == nil {
		t.Fatal("unchanged transfer version allowed stale cash/credit split")
	}
	newReview := reviewedWalletRefund(t, f, first, "Review the changed one-cent cash restoration.")
	if newReview.Version != first.Version || newReview.RefundCashMinor != "1" || newReview.RefundPromoMinor != "0" {
		t.Fatal("reordered penny quote did not reflect actual cumulative sources", newReview)
	}
	third := propose("0.01")
	if _, err = f.store.ApproveRefund(ctx, f.base.admin, first.ID, newReview); err == nil {
		t.Fatal("new reservation did not invalidate displayed review")
	}
	beforeCancel := reviewedWalletRefund(t, f, first, "Review the current refund reservation set.")
	if _, err = f.store.CancelRefund(ctx, owner, third.ID, payments.TransferChange{Version: third.Version, Reason: "Cancel this unused synthetic refund reservation."}); err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.ApproveRefund(ctx, f.base.admin, first.ID, beforeCancel); err == nil {
		t.Fatal("cancelled reservation did not invalidate displayed review")
	}
	current := reviewedWalletRefund(t, f, first, "Approve the exact refreshed original-source restoration.")
	wrong := current
	wrong.RefundBeneficiaryID = f.base.other.User.ID
	if _, err = f.store.ApproveRefund(ctx, f.base.admin, first.ID, wrong); err == nil {
		t.Fatal("different beneficiary accepted")
	}
	paid, err := f.store.ApproveRefund(ctx, f.base.admin, first.ID, current)
	if err != nil || paid.WalletCredit == nil || paid.WalletCredit.CashMinor != "1" || paid.WalletCredit.PromoMinor != "0" {
		t.Fatal("actual credit differs from reviewed sources", paid, err)
	}
	remaining := propose("12.28")
	if _, err = f.store.ApproveRefund(ctx, f.base.admin, remaining.ID, reviewedWalletRefund(t, f, remaining, "Restore the full remaining original funding amount.")); err != nil {
		t.Fatal(err)
	}
	wallet, err := f.store.Wallet(ctx, f.base.buyer)
	if err != nil || wallet.AvailableMinor != "234" || wallet.PromoAvailableMinor != "1000" || wallet.EligiblePromo["shop"] != "1000" {
		t.Fatal("reservation cancellation or reordered refunds changed original sources", wallet, err)
	}
}
