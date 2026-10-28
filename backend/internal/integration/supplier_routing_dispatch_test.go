//go:build integration

package integration

import (
	"errors"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

func prepareRoutingPlan(t *testing.T, f *routingPrepareFixture) *ent.SupplierRoutingPlan {
	t.Helper()
	tx, err := f.begin(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	plan, err := f.prepare(t.Context(), tx)
	if err != nil {
		t.Fatal(errors.Join(err, tx.Rollback()))
	}
	if err = tx.Commit(); err != nil {
		t.Fatal(err)
	}
	return plan
}

// Seed already-confirmed synthetic evidence only in the disposable test DB.
// The route worker still verifies every allocation/contract field itself.
func fundRoutingPlan(t *testing.T, f *routingPrepareFixture) *ent.PaymentReceipt {
	t.Helper()
	ctx, client, now := t.Context(), f.base.auth.client, f.base.now()
	if _, err := client.Order.UpdateOneID(f.purchase.ID).SetState(order.StateQueued).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := client.OrderContract.UpdateOneID(f.contract.ID).SetPaymentState(ordercontract.PaymentStateSettled).Save(ctx); err != nil {
		t.Fatal(err)
	}
	receipt, err := client.PaymentReceipt.Create().SetRecordID(uuid.NewString()).SetAttemptID(uuid.NewString()).SetOrderID(f.purchase.ID).SetUserID(f.purchase.UserID).SetCurrency("usdt").SetNetwork("bsc").SetAmount("12.34").SetState("confirmed").SetObservationID(uuid.NewString()).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = client.PaymentAllocation.Create().SetReceiptID(receipt.ID).SetContractID(f.contract.ID).SetOrderID(f.purchase.ID).SetCurrency("USD").SetAmountMinor("1234").SetCryptoAmount("12.34").SetCreatedAt(now).Save(ctx); err != nil {
		t.Fatal(err)
	}
	return receipt
}

func TestSupplierRoutingDispatchPaidFenceAndPermanentSelection(t *testing.T) {
	f := newRoutingPrepareFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	plan := prepareRoutingPlan(t, f)
	if err := f.worker.RoutePaid(ctx, plan.ID); err == nil || f.reads.Load() != 0 {
		t.Fatal("unpaid plan reached supplier", err)
	}
	receipt := fundRoutingPlan(t, f)
	if _, err := client.PaymentReceipt.UpdateOne(receipt).SetState("review").Save(ctx); err != nil {
		t.Fatal(err)
	}
	if err := f.worker.RoutePaid(ctx, plan.ID); err == nil || f.reads.Load() != 0 {
		t.Fatal("unconfirmed receipt reached supplier", err)
	}
	if _, err := client.PaymentReceipt.UpdateOne(receipt).SetState("confirmed").Save(ctx); err != nil {
		t.Fatal(err)
	}
	// Checkout quote expiry does not revoke a subsequently paid accepted order.
	f.base.auth.clock.Add(300)
	var group sync.WaitGroup
	for range 4 {
		group.Go(func() {
			if err := f.worker.RoutePaid(ctx, plan.ID); err != nil && !errors.Is(err, supply.ErrConflict) {
				t.Error(err)
			}
		})
	}
	group.Wait()
	selected, err := client.SupplierRoutingPlan.Get(ctx, plan.ID)
	if err != nil || selected.SelectedPurchaseID == nil || selected.State != "selected" {
		t.Fatal("paid selection missing", err)
	}
	purchase, err := client.SupplierPurchase.Get(ctx, *selected.SelectedPurchaseID)
	if err != nil || !supply.SelectedRoutingMatches(selected, purchase) || purchase.ConnectionID != string(suppliers.NexusProduction) || purchase.MerchantID != f.provider.merchant || purchase.PostClaimed {
		t.Fatal("wrong selected evidence", err)
	}
	if n, e := client.SupplierPurchase.Query().Count(ctx); e != nil || n != 1 {
		t.Fatal("duplicate purchases", n, e)
	}
	if n, e := client.SupplierAttempt.Query().Count(ctx); e != nil || n != 1 {
		t.Fatal("duplicate attempts", n, e)
	}
	reads := f.reads.Load()
	f.provider.quoteErr = suppliers.ErrUnavailable
	if err = f.worker.RoutePaid(ctx, plan.ID); err != nil || f.reads.Load() != reads {
		t.Fatal("selected route compared again", err)
	}
	if f.provider.calls.Load() != 0 || f.fazer.calls.Load() != 0 {
		t.Fatal("selection submitted purchase")
	}
	secret, err := client.SecretBundle.Get(ctx, purchase.InputSecretID)
	if err != nil || secret.ResourceID != purchase.ID || secret.ID == plan.InputSecretID || strings.Contains(string(secret.EncryptedPayload), "synthetic-private-player") {
		t.Fatal("mapped recipient scope/encryption incorrect", err)
	}
	if !strings.Contains(routingPrepareJSON(t, selected.Selection), "lowest_available_cost") {
		t.Fatal("missing selection reason")
	}
	if strings.Contains(routingPrepareJSON(t, selected.Selection), "synthetic-private-player") {
		t.Fatal("private input leaked to selection evidence")
	}
}

func TestSupplierRoutingDispatchHoldsNeverCreateOrFallback(t *testing.T) {
	for _, mode := range []string{"over ceiling", "unknown source", "permission changed", "payment changed", "secret expired", "paused sources"} {
		t.Run(mode, func(t *testing.T) {
			f := newRoutingPrepareFixture(t)
			ctx, client := t.Context(), f.base.auth.client
			plan := prepareRoutingPlan(t, f)
			fundRoutingPlan(t, f)
			switch mode {
			case "over ceiling":
				f.provider.quote.TotalCost = "3.01"
			case "unknown source":
				f.provider.quoteErr = suppliers.ErrAmbiguous
			case "permission changed":
				f.provider.beforeQuote = func() {
					if _, err := client.SupplierConnection.UpdateOneID(string(suppliers.NexusProduction)).SetPurchasesEnabled(false).Save(ctx); err != nil {
						t.Error(err)
					}
				}
			case "payment changed":
				f.provider.beforeQuote = func() {
					if _, err := client.Order.UpdateOneID(f.purchase.ID).SetState(order.StateOnHold).Save(ctx); err != nil {
						t.Error(err)
					}
				}
			case "secret expired":
				f.base.auth.clock.Add(int64((8 * 24 * time.Hour) / time.Second))
			case "paused sources":
				if _, err := client.SupplierConnection.UpdateOneID(string(suppliers.NexusProduction)).SetPurchasesEnabled(false).Save(ctx); err != nil {
					t.Fatal(err)
				}
			}
			err := f.worker.RoutePaid(ctx, plan.ID)
			if mode == "payment changed" {
				if err == nil {
					t.Fatal("lost payment authority accepted")
				}
			} else if err != nil {
				t.Fatal(err)
			}
			row, e := client.SupplierRoutingPlan.Get(ctx, plan.ID)
			if e != nil || row.SelectedPurchaseID != nil || row.Selection != nil {
				t.Fatal("held plan selected", e)
			}
			if mode != "payment changed" && row.State != "held" {
				t.Fatal("missing review hold", row.State)
			}
			if n, e := client.SupplierPurchase.Query().Count(ctx); e != nil || n != 0 {
				t.Fatal("held plan made purchase", n, e)
			}
			if f.provider.calls.Load() != 0 || f.fazer.calls.Load() != 0 {
				t.Fatal("held plan submitted")
			}
		})
	}
}

func TestSupplierRoutingDispatchRecoversOnlyExpiredSelectionLease(t *testing.T) {
	f := newRoutingPrepareFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	plan := prepareRoutingPlan(t, f)
	fundRoutingPlan(t, f)
	if _, err := client.SupplierRoutingPlan.UpdateOneID(plan.ID).SetState("checking").SetLeaseOwner(uuid.NewString()).SetLeaseUntil(f.base.now().Add(time.Minute)).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if err := f.worker.RoutePaid(ctx, plan.ID); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("live lease stolen", err)
	}
	f.base.auth.clock.Add(61)
	if err := f.worker.RoutePaid(ctx, plan.ID); err != nil {
		t.Fatal(err)
	}
	selected, err := client.SupplierRoutingPlan.Get(ctx, plan.ID)
	if err != nil || selected.SelectedPurchaseID == nil {
		t.Fatal("expired selection lease not recovered", err)
	}
	// Tampered permanent selection must not be treated as another fresh chance.
	if _, err = client.SupplierRoutingPlan.UpdateOne(selected).SetSelectedPurchaseID(uuid.NewString()).Save(ctx); err != nil {
		t.Fatal(err)
	}
	reads := f.reads.Load()
	if err = f.worker.RoutePaid(ctx, plan.ID); err == nil || f.reads.Load() != reads {
		t.Fatal("corrupt selection retried", err)
	}
	if n, e := client.SupplierPurchase.Query().Count(ctx); e != nil || n != 1 {
		t.Fatal("selection changed", n, e)
	}
}
