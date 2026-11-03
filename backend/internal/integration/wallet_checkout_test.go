//go:build integration

package integration

import (
	"errors"
	"sync"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

func TestWalletShopCheckoutAtomicAndIdempotent(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	detail, reservation, stock := shopPaymentOrder(t, f)
	input := payments.StartInput{Wallet: true, ContractID: detail.Contract.ID, PolicyID: f.policy.ID, AcceptPolicy: true}
	if _, err := f.store.Start(ctx, f.base.buyer, detail.Order.ID, input); !errors.Is(err, payments.ErrConflict) {
		t.Fatal("an old direct agreement cannot authorize a debit", err)
	}
	policy := f.policy.Data
	policy.Method = "wallet"
	settings, err := f.store.SavePolicy(ctx, f.base.admin, payments.PolicyInput{Version: 2, Action: "publish", Data: policy})
	if err != nil {
		t.Fatal(err)
	}
	input.PolicyID = settings.Published.ID
	preview, err := f.store.PreviewWalletFunding(ctx, f.base.buyer, detail.Order.ID, detail.Contract.ID)
	if err != nil {
		t.Fatal(err)
	}
	if preview.ShortfallMinor != "1234" || preview.Sufficient {
		t.Fatal("unfunded quote did not preserve its exact shortfall", preview)
	}
	input.FundingToken = preview.FundingToken
	if _, err = f.store.Start(ctx, f.base.other, detail.Order.ID, input); !ent.IsNotFound(err) {
		t.Fatal("cross-customer purchase", err)
	}
	old := input
	old.Wallet = false
	if _, err = f.store.Start(ctx, f.base.buyer, detail.Order.ID, old); !errors.Is(err, payments.ErrInvalid) {
		t.Fatal("stale direct request charged", err)
	}
	if _, err = f.store.Start(ctx, f.base.buyer, detail.Order.ID, input); !errors.Is(err, walletledger.ErrInsufficient) {
		t.Fatal("unfunded checkout", err)
	}
	before, err := f.base.auth.client.ShopReservation.Get(ctx, reservation.ID)
	if err != nil || before.Version != reservation.Version || before.State != "reserved" {
		t.Fatal("failed debit changed reservation", err)
	}
	tx, err := f.base.auth.client.Tx(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if err = walletledger.Credit(ctx, tx, f.base.buyer.User.ID, "topup", "fixture", "1434", time.Now()); err != nil {
		t.Fatal(err)
	}
	if err = tx.Commit(); err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.Start(ctx, f.base.buyer, detail.Order.ID, input); !errors.Is(err, payments.ErrFundingChanged) {
		t.Fatal("a changed wallet must require a fresh funding review", err)
	}
	if err = f.base.auth.service.SystemTransaction(ctx, func(tx *ent.Tx) error {
		return walletledger.Freeze(ctx, tx, f.base.buyer.User.ID)
	}); err != nil {
		t.Fatal(err)
	}
	frozen, err := f.store.PreviewWalletFunding(ctx, f.base.buyer, detail.Order.ID, detail.Contract.ID)
	if err != nil || !frozen.Frozen || frozen.ShortfallMinor != "0" || frozen.Sufficient {
		t.Fatal("funding snapshot did not distinguish a freeze from a cash shortage", frozen, err)
	}
	// Only this synthetic fixture releases the hold so checkout can be tested.
	if _, err = f.base.auth.db.ExecContext(ctx, "UPDATE wallets SET frozen=FALSE,version=version+1 WHERE user_id=?", f.base.buyer.User.ID); err != nil {
		t.Fatal(err)
	}
	preview, err = f.store.PreviewWalletFunding(ctx, f.base.buyer, detail.Order.ID, detail.Contract.ID)
	if err != nil || preview.Frozen {
		t.Fatal("fresh funding snapshot retained a cleared synthetic freeze", preview, err)
	}
	if preview.ShortfallMinor != "0" || !preview.Sufficient {
		t.Fatal("funded quote has an inaccurate shortfall", preview)
	}
	input.FundingToken = preview.FundingToken
	var wg sync.WaitGroup
	results := make(chan payments.Attempt, 3)
	for range 3 {
		wg.Go(func() {
			a, e := f.store.Start(ctx, f.base.buyer, detail.Order.ID, input)
			if e != nil {
				t.Error(e)
				return
			}
			results <- a
		})
	}
	wg.Wait()
	close(results)
	id := ""
	for a := range results {
		if a.ID == "" || id != "" && a.ID != id || a.CheckoutURL != "" || a.Route.Selection != "wallet" || a.State != "settled" {
			t.Fatal("unexpected checkout", a)
		}
		id = a.ID
	}
	history, err := f.store.History(ctx, f.base.buyer, detail.Order.ID, false)
	if err != nil || len(history.Receipts) != 1 || history.Receipts[0].Network != "wallet" || history.Receipts[0].AllocatedMinor != "1234" || f.provider.calls != 0 {
		t.Fatal("wallet receipt", err)
	}
	var balance int64
	if err = walletledger.One(ctx, f.base.auth.client, "SELECT available_minor FROM wallets WHERE user_id=?", []any{f.base.buyer.User.ID}, &balance); err != nil || balance != 200 {
		t.Fatal(balance, err)
	}
	after, err := f.base.auth.client.ShopStock.Get(ctx, stock.ID)
	if err != nil || after.Committed != 1 || after.Reserved != 0 {
		t.Fatal("unit commitment", err)
	}
}
