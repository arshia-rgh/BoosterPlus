//go:build integration

package integration

import (
	"context"
	"testing"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
)

func reviewedWalletRefund(t *testing.T, f *paymentFixture, proposal payments.TransferView, reason string) payments.TransferChange {
	t.Helper()
	return reviewedWalletRefundContext(t.Context(), t, f, proposal, reason)
}

func reviewedWalletRefundContext(ctx context.Context, t *testing.T, f *paymentFixture, proposal payments.TransferView, reason string) payments.TransferChange {
	t.Helper()
	review, err := f.store.RefundApprovalReview(ctx, f.base.admin, proposal.ID)
	if err != nil || !review.Eligible {
		t.Fatal("refund source review unavailable", review, err)
	}
	return payments.TransferChange{Version: review.Version, Reason: reason, RefundReviewToken: review.ReviewToken, RefundBeneficiaryID: review.Beneficiary.ID, RefundAmountMinor: review.AmountMinor, RefundCashMinor: review.CashMinor, RefundPromoMinor: review.PromoMinor}
}

func TestWalletLaterShopRefundIsReviewedCappedAndRetryable(t *testing.T) {
	ctx := t.Context()
	f := paymentDB(t)
	data, _, _ := shopPaymentOrder(t, f)
	payWalletOrderFixture(t, f, data.Order.ID, data.Contract.ID)
	store := shopStore(f.base)
	delivery, err := store.Delivery(ctx, f.base.admin, data.Order.ID, true)
	if err != nil {
		t.Fatal(err)
	}
	failed, err := store.ChangeDelivery(ctx, f.base.admin, data.Order.ID, "fail", shop.DeliveryChange{Version: delivery.Version, OrderVersion: delivery.OrderVersion, Note: "We could not deliver the requested item."})
	if err != nil {
		t.Fatal(err)
	}
	before, err := f.store.Wallet(ctx, f.base.buyer)
	if err != nil || before.AvailableMinor != "0" {
		t.Fatal("failure automatically refunded", err)
	}
	detail, err := f.base.store.Get(ctx, f.base.buyer, data.Order.ID, false)
	if err != nil || detail.Order.ShopResolution != "failed" || detail.Order.ShopFailureReason != failed.Note || detail.Order.ShopRefund == nil || detail.Order.ShopRefund.Status != "none" {
		t.Fatal("customer no-refund outcome missing", detail.Order, err)
	}
	review, err := f.store.ShopRefundReview(ctx, f.base.admin, data.Order.ID)
	if err != nil || !review.Eligible || review.Quote == nil || review.Quote.RemainingMinor != "1234" {
		t.Fatal("later refund unavailable", review, err)
	}
	input := payments.ShopRefundInput{RequestKey: uuid.NewString(), OrderVersion: review.OrderVersion, DeliveryVersion: review.DeliveryVersion, RemainingMinor: review.Quote.RemainingMinor, ReviewToken: review.Quote.ReviewToken, Reason: "Customer requested the remaining approved refund."}
	bad := input
	bad.ReviewToken = "stale"
	if _, err = f.store.RefundFailedShop(ctx, f.base.admin, data.Order.ID, bad); err == nil {
		t.Fatal("unreviewed token accepted")
	}
	if _, err = f.store.RefundFailedShop(ctx, f.base.buyer, data.Order.ID, input); err == nil {
		t.Fatal("customer issued own refund")
	}
	inputs := []payments.ShopRefundInput{input, input}
	inputs[1].RequestKey = uuid.NewString()
	type outcome struct {
		value payments.TransferView
		err   error
	}
	results := make(chan outcome, 2)
	for _, v := range inputs {
		go func(in payments.ShopRefundInput) {
			value, e := f.store.RefundFailedShop(ctx, f.base.admin, data.Order.ID, in)
			results <- outcome{value, e}
		}(v)
	}
	var paid payments.TransferView
	success := 0
	for range 2 {
		out := <-results
		if out.err == nil {
			paid = out.value
			success++
		}
	}
	if success != 1 || paid.WalletCredit == nil || paid.WalletCredit.AmountMinor != "1234" || paid.WalletCredit.EntryID == "" {
		t.Fatal("concurrent remaining refunds escaped cap", success, paid)
	}
	winning := input
	if paid.ID != input.RequestKey {
		winning = inputs[1]
	}
	replayed, err := f.store.RefundFailedShop(ctx, f.base.admin, data.Order.ID, winning)
	if err != nil || replayed.ID != paid.ID {
		t.Fatal("lost-response replay failed", err)
	}
	winning.Reason = "Changed reason must not replay the existing decision."
	if _, err = f.store.RefundFailedShop(ctx, f.base.admin, data.Order.ID, winning); err == nil {
		t.Fatal("changed replay accepted")
	}
	after, err := f.store.Wallet(ctx, f.base.buyer)
	if err != nil || after.AvailableMinor != "1234" {
		t.Fatal("refund credited incorrectly", err)
	}
	public, err := store.Delivery(ctx, f.base.buyer, data.Order.ID, false)
	if err != nil || public.State != "failed" || public.WalletRefund == nil || public.WalletRefund.CreditedMinor != "0" || public.WalletRefund.FinancialStatus != "full" || public.WalletRefund.TotalRefundedMinor != "1234" || public.WalletRefund.ReviewToken != "" || public.WalletRefund.LastRefundEntryID != paid.WalletCredit.EntryID {
		t.Fatal("later refund receipt/failure decision was rewritten", public.WalletRefund, err)
	}
	listing, err := f.base.store.List(ctx, f.base.buyer, false, "", "", "")
	if err != nil {
		t.Fatal(err)
	}
	for _, item := range listing.Orders {
		if item.ID == data.Order.ID && (item.ShopRefund == nil || item.ShopRefund.Status != "full" || item.ShopRefund.CashMinor != "1234") {
			t.Fatal("list did not show verified refund", item)
		}
	}
	review, err = f.store.ShopRefundReview(ctx, f.base.admin, data.Order.ID)
	if err != nil || review.Eligible || review.BlockedReason != "nothing_remaining" {
		t.Fatal("fully refunded order stayed refundable", review, err)
	}
}

func TestWalletLaterShopRefundDefersToActiveCase(t *testing.T) {
	ctx := t.Context()
	f := paymentDB(t)
	data, _, _ := shopPaymentOrder(t, f)
	payWalletOrderFixture(t, f, data.Order.ID, data.Contract.ID)
	store := shopStore(f.base)
	delivery, err := store.Delivery(ctx, f.base.admin, data.Order.ID, true)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = store.ChangeDelivery(ctx, f.base.admin, data.Order.ID, "fail", shop.DeliveryChange{Version: delivery.Version, OrderVersion: delivery.OrderVersion, Note: "We could not complete the requested delivery."}); err != nil {
		t.Fatal(err)
	}
	review, err := f.store.ShopRefundReview(ctx, f.base.admin, data.Order.ID)
	if err != nil {
		t.Fatal(err)
	}
	input := payments.ShopRefundInput{RequestKey: uuid.NewString(), OrderVersion: review.OrderVersion, DeliveryVersion: review.DeliveryVersion, RemainingMinor: review.Quote.RemainingMinor, ReviewToken: review.Quote.ReviewToken, Reason: "Review the remaining customer refund."}
	record, err := f.store.OpenCase(ctx, f.base.buyer, data.Order.ID, false, payments.CaseInput{RequestKey: uuid.NewString(), Kind: "cancellation", Note: "Please review this failed paid shop order."})
	if err != nil {
		t.Fatal(err)
	}
	blocked, err := f.store.ShopRefundReview(ctx, f.base.admin, data.Order.ID)
	if err != nil || blocked.Eligible || blocked.ActiveCaseID != record.ID || blocked.BlockedReason != "active_service_case" {
		t.Fatal("active case bypassed", blocked, err)
	}
	if _, err = f.store.RefundFailedShop(ctx, f.base.admin, data.Order.ID, input); err == nil {
		t.Fatal("stale shortcut bypassed active case")
	}
}
