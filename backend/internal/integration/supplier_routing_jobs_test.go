//go:build integration

package integration

import (
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

func TestSupplierRoutingWakeOnlyPaidUnselectedRecoverableWork(t *testing.T) {
	for _, mode := range []string{"unpaid", "paid", "held", "live lease", "expired lease", "selected", "paused", "runtime disabled", "not due"} {
		t.Run(mode, func(t *testing.T) {
			f := newRoutingPrepareFixture(t)
			ctx, client := t.Context(), f.base.auth.client
			plan := prepareRoutingPlan(t, f)
			if mode != "unpaid" {
				fundRoutingPlan(t, f)
			}
			update := client.SupplierRoutingPlan.UpdateOne(plan).SetNextCheck(f.base.now().Add(-time.Minute))
			switch mode {
			case "held":
				update.SetState("held")
			case "live lease":
				update.SetState("checking").SetLeaseOwner(uuid.NewString()).SetLeaseUntil(f.base.now().Add(time.Minute))
			case "expired lease":
				update.SetState("checking").SetLeaseOwner(uuid.NewString()).SetLeaseUntil(f.base.now().Add(-time.Second))
			case "selected":
				update.SetState("selected").SetSelectedPurchaseID(uuid.NewString())
			case "not due":
				update.SetNextCheck(f.base.now().Add(time.Minute))
			case "paused":
				if _, err := client.SupplierConnection.UpdateOneID(string(suppliers.NexusProduction)).SetPurchasesEnabled(false).Save(ctx); err != nil {
					t.Fatal(err)
				}
			case "runtime disabled":
				worker, err := supply.NewPurchaser(client, f.keys, []supply.PurchaseProvider{f.provider}, false, f.base.now)
				if err != nil {
					t.Fatal(err)
				}
				f.worker = worker
			}
			if _, err := update.Save(ctx); err != nil {
				t.Fatal(err)
			}
			if err := f.worker.WakeRouting(ctx); err != nil {
				t.Fatal(err)
			}
			var count int
			if err := f.base.auth.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM jobs WHERE kind='supplier.route'").Scan(&count); err != nil {
				t.Fatal(err)
			}
			want := 0
			if mode == "paid" || mode == "expired lease" {
				want = 1
			}
			if count != want || f.reads.Load() != 0 || f.provider.calls.Load() != 0 {
				t.Fatalf("wake scheduled %d jobs, want %d; it must perform no supplier reads/purchases", count, want)
			}
			if err := f.worker.WakeRouting(ctx); err != nil {
				t.Fatal(err)
			}
			if err := f.base.auth.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM jobs WHERE kind='supplier.route'").Scan(&count); err != nil || count != want {
				t.Fatal("maintenance replay duplicated work", err)
			}
		})
	}
}
