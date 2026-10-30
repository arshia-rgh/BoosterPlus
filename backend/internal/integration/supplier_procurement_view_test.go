//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

func TestSupplierProcurementSelectedNativeCostEvidenceAndAuthorization(t *testing.T) {
	f, native := nativeFazerSetup(t)
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	view, err := f.worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, purchase.OrderID, 0)
	if err != nil || view.Procurement == nil {
		t.Fatal("staff procurement unavailable", err)
	}
	procurement := view.Procurement
	if view.Connection != string(suppliers.FazerProduction) || procurement.Stage != "selected" || procurement.OfferID != purchase.OfferID || procurement.SelectedAt == nil || procurement.CeilingUSD != "2" || procurement.ActualUSD != "" || procurement.VarianceUSD != "" {
		t.Fatal("unsubmitted procurement invented cost or lost selected source")
	}
	selectedAt := *procurement.SelectedAt
	native.amount = "20.000000000000000001"
	if err = f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	native.status = "completed"
	nativeAdvance(f)
	if err = f.worker.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	view, err = f.worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, purchase.OrderID, 0)
	if err != nil || view.Procurement == nil {
		t.Fatal(err)
	}
	procurement = view.Procurement
	if procurement.ActualUSD != native.amount || procurement.VarianceUSD != "18.000000000000000001" || procurement.CeilingUSD != "2" || procurement.SelectedAt == nil || !procurement.SelectedAt.Equal(selectedAt) {
		t.Fatal("private overrun lost exact decimals or changed selection")
	}
	row, err := client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.AmountMinor != "1234" || native.posts != 1 || f.provider.calls.Load() != 0 {
		t.Fatal("staff view changed accepted customer price or purchased again", err)
	}
	raw, err := json.Marshal(view)
	if err != nil {
		t.Fatal(err)
	}
	for _, private := range []string{"synthetic-private-player", "synthetic-shop", "api_key", "merchant_id", "account_pin", "request_secret_id", "encrypted_payload"} {
		if strings.Contains(string(raw), private) {
			t.Fatal("summary exposed private request or merchant evidence", private)
		}
	}
	for _, principal := range []*identity.Principal{nil, f.base.buyer, f.base.other} {
		denied, deniedErr := f.worker.StaffPurchase(ctx, f.base.auth.service, principal, purchase.OrderID, 0)
		if deniedErr == nil || denied.Procurement != nil || len(denied.Attempts) != 0 {
			t.Fatal("non-staff access returned private procurement", deniedErr)
		}
	}
	plan, err := client.SupplierRoutingPlan.Query().Where(supplierroutingplan.OrderIDEQ(purchase.OrderID)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = client.SupplierRoutingPlan.UpdateOne(plan).ClearSelectedAt().Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = f.worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, purchase.OrderID, 0); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("incomplete selected authority became a trusted summary", err)
	}
}

func TestSupplierProcurementUnselectedStatesNeverInventSourceOrCost(t *testing.T) {
	f := newRoutingPrepareFixture(t)
	plan := prepareRoutingPlan(t, f)
	ctx, client := t.Context(), f.base.auth.client
	for _, state := range []string{"awaiting_payment", "checking", "held", "cancelled"} {
		current, err := client.SupplierRoutingPlan.UpdateOneID(plan.ID).SetState(state).AddVersion(1).Save(ctx)
		if err != nil {
			t.Fatal(err)
		}
		view, err := f.worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, plan.OrderID, 0)
		if err != nil || view.Procurement == nil || view.State != state || view.Version != current.Version || view.Procurement.Stage != state {
			t.Fatal("unselected lifecycle unavailable to staff", state, err)
		}
		procurement := view.Procurement
		if view.Connection != "" || view.Attention.CreateClaimed || len(view.Attempts) != 0 || procurement.OfferID != "" || procurement.SelectedAt != nil || procurement.ActualUSD != "" || procurement.CeilingUSD != "" || procurement.VarianceUSD != "" {
			t.Fatal("unselected obligation invented procurement evidence", state)
		}
	}
	if _, err := f.worker.StaffPurchase(ctx, f.base.auth.service, f.base.buyer, plan.OrderID, 0); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("customer accessed private unselected plan", err)
	}
	if f.reads.Load() != 0 || f.provider.calls.Load() != 0 || f.fazer.calls.Load() != 0 {
		t.Fatal("staff read contacted a supplier")
	}
	if count, err := client.SupplierPurchase.Query().Count(ctx); err != nil || count != 0 {
		t.Fatal("staff read selected a purchase", count, err)
	}
}

func TestSupplierProcurementLegacyPrecisionAndUnknownSelectionTime(t *testing.T) {
	f := paymentDB(t)
	worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	ctx, client := t.Context(), f.base.auth.client
	for _, sample := range []struct{ actual, variance string }{
		{"", ""},
		{"1.000000000000000001", "-0.004999999999999999"},
		{"1.005", "0"},
		{"1.005000000000000001", "0.000000000000000001"},
	} {
		if _, err := client.SupplierPurchase.UpdateOneID(purchase.ID).SetActualCost(sample.actual).Save(ctx); err != nil {
			t.Fatal(err)
		}
		view, err := worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, id, 0)
		if err != nil || view.Procurement == nil {
			t.Fatal("legacy procurement unavailable", err)
		}
		procurement := view.Procurement
		if view.Connection != string(suppliers.NexusSandbox) || procurement.Stage != "selected" || procurement.SelectedAt != nil || procurement.OfferID != "50" || procurement.CeilingUSD != "1.005" || procurement.ActualUSD != sample.actual || procurement.VarianceUSD != sample.variance {
			t.Fatal("legacy summary invented selection time or rounded cost variance")
		}
	}
	if provider.calls.Load() != 0 {
		t.Fatal("summary read submitted legacy order")
	}
}
