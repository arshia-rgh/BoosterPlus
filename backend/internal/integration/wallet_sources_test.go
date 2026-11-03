//go:build integration

package integration

import (
	"errors"
	"strings"
	"sync"
	"testing"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

func TestWalletRestrictedGrantPurchaseAndSourceRefund(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	grant := payments.WalletGrantInput{RequestKey: uuid.NewString(), AmountMinor: "1000", Categories: []string{"shop", "accounts"}, Reason: "Audited synthetic promotion.", CustomerMessage: "Account and shop promotion"}
	if _, err := f.store.GrantWallet(ctx, f.base.admin, f.base.buyer.User.ID, grant); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("non-owner grant", err)
	}
	owner := privacyOwner(t, f.base)
	if _, err := f.store.GrantWallet(ctx, owner, owner.User.ID, grant); !errors.Is(err, payments.ErrInvalid) {
		t.Fatal("administrator identity received grant", err)
	}
	first, err := f.store.GrantWallet(ctx, owner, f.base.buyer.User.ID, grant)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.GrantWallet(ctx, owner, f.base.other.User.ID, grant); !errors.Is(err, payments.ErrConflict) {
		t.Fatal("same owner request key credited a different recipient", err)
	}
	otherWallet, err := f.store.Wallet(ctx, f.base.other)
	if err != nil || otherWallet.PromoAvailableMinor != "0" {
		t.Fatal("changed-recipient replay moved credit", otherWallet, err)
	}
	boost := grant
	boost.RequestKey, boost.AmountMinor, boost.Categories = uuid.NewString(), "500", []string{"boosting"}
	if _, err = f.store.GrantWallet(ctx, owner, f.base.buyer.User.ID, boost); err != nil {
		t.Fatal(err)
	}
	if err = f.base.auth.service.SystemTransaction(ctx, func(tx *ent.Tx) error {
		return walletledger.Credit(ctx, tx, f.base.buyer.User.ID, "fixture", uuid.NewString(), "234", f.base.buyer.User.CreatedAt)
	}); err != nil {
		t.Fatal(err)
	}
	withdraw := payments.WalletWithdrawInput{RequestKey: uuid.NewString(), AmountMinor: "1000", SettingsVersion: 1, Currency: "usdtbsc", Network: "bsc", Address: "0x" + strings.Repeat("c", 40)}
	if _, err = f.store.RequestWithdrawal(ctx, f.base.buyer, withdraw); !errors.Is(err, walletledger.ErrInsufficient) {
		t.Fatal("restricted credit became withdrawable", err)
	}
	policy := publishWalletPolicy(t, f)
	detail, reservation, _ := shopPaymentOrder(t, f)
	preview, err := f.store.PreviewWalletFunding(ctx, f.base.buyer, detail.Order.ID, detail.Contract.ID)
	if err != nil || preview.CashMinor != "234" || preview.PromoMinor != "1000" || preview.EligiblePromo != "1000" {
		t.Fatal("wrong category or reviewed split", preview, err)
	}
	input := payments.StartInput{Wallet: true, ContractID: detail.Contract.ID, PolicyID: policy, AcceptPolicy: true, FundingToken: preview.FundingToken}
	if _, err = f.store.Start(ctx, f.base.buyer, detail.Order.ID, input); err != nil {
		t.Fatal(err)
	}
	// A later catalog edit must not rename the accepted purchase or its refunds.
	catalog := shopStore(f.base)
	draft, err := catalog.Draft(ctx, f.base.admin, reservation.ProductID)
	if err != nil {
		t.Fatal(err)
	}
	changed := shopDefinition()
	changed.Title, changed.Variants[0].Label = "Later catalog title", "Later variant label"
	if _, err = catalog.Save(ctx, f.base.admin, draft.ID, draft.Version, changed); err != nil {
		t.Fatal(err)
	}
	wallet, err := f.store.Wallet(ctx, f.base.buyer)
	if err != nil || wallet.AvailableMinor != "0" || wallet.PromoAvailableMinor != "500" || wallet.EligiblePromo["accounts"] != "0" || wallet.EligiblePromo["boosting"] != "500" {
		t.Fatal("shared category amount spent twice", wallet, err)
	}
	replay, err := f.store.GrantWallet(ctx, owner, f.base.buyer.User.ID, grant)
	if err != nil || replay.Grant.ID != first.Grant.ID || replay.Grant.RemainingMinor != "0" {
		t.Fatal("spent grant replay credited again", replay, err)
	}
	spent, err := f.store.GrantReceipt(ctx, f.base.buyer, "", first.Grant.ID, false)
	if err != nil || spent.RemainingMinor != "0" || spent.AmountMinor != "1000" || len(spent.Categories) != 2 || spent.CustomerMessage != grant.CustomerMessage {
		t.Fatal("spent grant lost its original receipt", spent, err)
	}
	if _, err = f.store.GrantReceipt(ctx, f.base.other, "", first.Grant.ID, false); !ent.IsNotFound(err) {
		t.Fatal("foreign grant receipt disclosed", err)
	}
	history, err := f.store.History(ctx, f.base.buyer, detail.Order.ID, false)
	if err != nil || len(history.Receipts) != 1 || history.Receipts[0].WalletFunding == nil || history.Receipts[0].WalletFunding.PromoMinor != "1000" {
		t.Fatal("immutable receipt lost source split", err)
	}
	serviceCase, err := f.store.OpenCase(ctx, f.base.buyer, detail.Order.ID, false, payments.CaseInput{RequestKey: uuid.NewString(), Kind: "cancellation", Note: "Review this isolated mixed-source order."})
	if err != nil {
		t.Fatal(err)
	}
	serviceCase, err = f.store.ChangeCase(ctx, f.base.admin, serviceCase.ID, "decide", true, payments.CaseChange{Version: serviceCase.Version, Outcome: "retain", Note: "Reviewed reimbursement with original-source restoration."})
	if err != nil {
		t.Fatal(err)
	}
	for i, amount := range []string{"3.33", "9.01"} {
		proposal, e := f.store.ProposeRefund(ctx, f.base.admin, serviceCase.ID, payments.RefundInput{RequestKey: uuid.NewString(), ReceiptID: history.Receipts[0].ID, Amount: amount, Terms: "Restore the reviewed amount to its original funding sources."})
		if e != nil {
			t.Fatal(e)
		}
		if _, e = f.store.ApproveRefund(ctx, f.base.admin, proposal.ID, reviewedWalletRefund(t, f, proposal, "Approve exact original-source restoration.")); e != nil {
			t.Fatal(e)
		}
		wallet, e = f.store.Wallet(ctx, f.base.buyer)
		if e != nil {
			t.Fatal(e)
		}
		if i == 0 && (wallet.AvailableMinor != "63" || wallet.PromoAvailableMinor != "770") {
			t.Fatal("partial refund did not preserve classes", wallet)
		}
	}
	if wallet.AvailableMinor != "234" || wallet.PromoAvailableMinor != "1500" || wallet.EligiblePromo["shop"] != "1000" || wallet.EligiblePromo["boosting"] != "500" {
		t.Fatal("full refund failed original grant restrictions", wallet)
	}
	staffWallet, err := f.store.InspectWallet(ctx, owner, f.base.buyer.User.ID)
	if err != nil {
		t.Fatal(err)
	}
	refunds := 0
	for _, entry := range staffWallet.Activity.Entries {
		if entry.Kind == "refund" {
			refunds++
			if entry.ActorID != f.base.admin.User.ID || entry.Reason != "Approve exact original-source restoration." || entry.Person == nil || entry.Person.ID != f.base.buyer.User.ID {
				t.Fatal("staff ledger lost immutable refund attribution", entry)
			}
		}
	}
	if refunds != 2 {
		t.Fatal("staff ledger omitted refund movements", refunds)
	}
	purchaseTitles, refundTitles := 0, 0
	wantTitle := "Synthetic shop game · Synthetic fixture item · Test variant · Order " + detail.Order.ID[:8]
	for _, entry := range wallet.Entries {
		if entry.ActorID != "" || entry.Reason != "" || entry.Person != nil || entry.BalanceAfter == nil {
			t.Fatal("customer ledger leaked staff context or omitted a recorded balance")
		}
		if entry.Kind == "purchase" || entry.Kind == "refund" {
			if entry.Source.Title != wantTitle {
				t.Fatal("accepted source title changed with the current catalog", entry.Source)
			}
			if entry.Kind == "purchase" {
				purchaseTitles++
			} else {
				refundTitles++
			}
			t.Logf("WALLET222_SOURCE_TITLE kind=%s title=%q href=%q", entry.Kind, entry.Source.Title, entry.Source.Href)
		}
	}
	if purchaseTitles != 1 || refundTitles != 2 {
		t.Fatal("original purchase and refund titles missing", purchaseTitles, refundTitles)
	}
}

func TestWalletGrantRaceNeverSilentlyUsesMoreCash(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	owner := privacyOwner(t, f.base)
	if _, err := f.store.GrantWallet(ctx, owner, f.base.buyer.User.ID, payments.WalletGrantInput{RequestKey: uuid.NewString(), AmountMinor: "1500", Categories: []string{"boosting"}, Reason: "Synthetic concurrent spending-credit review."}); err != nil {
		t.Fatal(err)
	}
	if err := f.base.auth.service.SystemTransaction(ctx, func(tx *ent.Tx) error {
		return walletledger.Credit(ctx, tx, f.base.buyer.User.ID, "fixture", uuid.NewString(), "2500", f.base.buyer.User.CreatedAt)
	}); err != nil {
		t.Fatal(err)
	}
	policy := publishWalletPolicy(t, f)
	first, second := f.base.create(t, "package"), f.base.create(t, "package")
	ids := []string{first.Order.ID, second.Order.ID}
	contracts := []string{first.Contract.ID, second.Contract.ID}
	inputs := make([]payments.StartInput, 2)
	for i := range ids {
		preview, err := f.store.PreviewWalletFunding(ctx, f.base.buyer, ids[i], contracts[i])
		if err != nil || preview.CashMinor != "0" || preview.PromoMinor != "1234" {
			t.Fatal(preview, err)
		}
		inputs[i] = payments.StartInput{Wallet: true, ContractID: contracts[i], PolicyID: policy, AcceptPolicy: true, FundingToken: preview.FundingToken}
	}
	var group sync.WaitGroup
	results := make(chan error, 2)
	for i := range ids {
		group.Go(func() { _, err := f.store.Start(ctx, f.base.buyer, ids[i], inputs[i]); results <- err })
	}
	group.Wait()
	close(results)
	success, changed := 0, 0
	for err := range results {
		switch {
		case err == nil:
			success++
		case errors.Is(err, payments.ErrFundingChanged):
			changed++
		default:
			t.Fatal(err)
		}
	}
	wallet, err := f.store.Wallet(ctx, f.base.buyer)
	if err != nil || success != 1 || changed != 1 || wallet.AvailableMinor != "2500" || wallet.PromoAvailableMinor != "266" {
		t.Fatal("a stale funding review used cash", success, changed, wallet, err)
	}
}
