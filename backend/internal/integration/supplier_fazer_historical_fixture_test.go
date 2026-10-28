//go:build integration

package integration

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/secretbundle"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

// historicalFazerGiftCard seeds a previously accepted/claimed obligation in the
// disposable database. New gift-card selection and POST remain prohibited. A
// deployment must still reconcile historical work without exposing unqualified
// codes, even when its product family no longer has purchase capability.
func historicalFazerGiftCard(t *testing.T, f *routingPrepareFixture, native *nativeFazerFixture) *ent.SupplierPurchase {
	t.Helper()
	ctx, client, now := t.Context(), f.base.auth.client, f.base.now()
	plan := prepareRoutingPlan(t, f)
	fundRoutingPlan(t, f)
	candidate := f.definition.Candidates[1]
	binding := candidate.Mapping.Binding
	if binding.Connection != suppliers.FazerProduction || binding.Product.Source == nil || binding.Product.Source.Family != string(fazercards.GiftCard) || f.worker.CanPurchaseProduct(&binding) {
		t.Fatal("historical fixture must not grant new gift-card buying")
	}
	comparison, err := suppliers.CompareOffers(f.snapshot.Observations, now)
	if err != nil || comparison.Lowest.CandidateID != candidate.LinkID {
		t.Fatal("historical route evidence does not select the seeded source", err)
	}
	id := uuid.NewString()
	inputID := historicalFazerSecret(t, f, id, secretbundle.PurposeSupplierInput, map[string]string{}, now.Add(7*24*time.Hour))
	row, err := client.SupplierPurchase.Create().SetID(id).SetAttemptID(id).SetOrderID(plan.OrderID).SetContractID(plan.ContractID).SetUserID(plan.UserID).SetConnectionID(string(binding.Connection)).SetMerchantID(binding.MerchantID).SetProduct(&binding.Product).SetOfferID(binding.OfferID).SetQuantity(string(plan.Data.Quantity)).SetMaximumCost(string(plan.Data.MaximumCost)).SetAmountMinor(plan.Data.AmountMinor).SetInputSecretID(inputID).SetPostClaimed(true).SetState("pending").SetNextCheck(now).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = client.SupplierAttempt.Create().SetID(id).SetPurchaseID(id).SetConnectionID(row.ConnectionID).SetNumber(1).SetState("pending").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx); err != nil {
		t.Fatal(err)
	}
	expected, err := fazercards.Expectation(row.MerchantID, *row.Product, suppliers.PurchaseRequest{Reference: id, ProductID: row.Product.ID, Offer: row.Product.Offers[0], Quantity: plan.Data.Quantity, MaximumCost: plan.Data.MaximumCost, Values: map[string]string{}}, comparison.Lowest.TotalCost)
	if err != nil {
		t.Fatal(err)
	}
	prepared, err := fazercards.BuildCreateRequest(expected)
	if err != nil {
		t.Fatal(err)
	}
	request := struct {
		Version  int                         `json:"version"`
		Expected fazercards.OrderExpectation `json:"expected"`
		Path     string                      `json:"path"`
		Body     json.RawMessage             `json:"body"`
		Digest   string                      `json:"digest"`
	}{1, expected, prepared.RequestPath(), prepared.RequestBody(), prepared.Digest()}
	defer clear(request.Body)
	requestID := historicalFazerSecret(t, f, id, secretbundle.PurposeSupplierRequest, request, now.Add(30*24*time.Hour))
	if _, err = client.SupplierNativeAttempt.Create().SetID(id).SetPurchaseID(id).SetMerchantID(row.MerchantID).SetRequestSecretID(requestID).SetRequestDigest(prepared.Digest()).SetProviderID("9007199254740993").SetPublicID("ord-123").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx); err != nil {
		t.Fatal(err)
	}
	selection := &suppliers.RouteSelection{CandidateID: candidate.LinkID, Revision: candidate.Revision, Reason: "lowest_available_cost", Chosen: comparison.Lowest, Compared: f.snapshot.Observations}
	plan, err = client.SupplierRoutingPlan.UpdateOne(plan).SetState("selected").SetSelectedPurchaseID(id).SetSelection(selection).SetSelectedAt(now).Save(ctx)
	if err != nil || !supply.SelectedRoutingMatches(plan, row) {
		t.Fatal("historical attempt lost exact accepted route authority", err)
	}
	native.key = id
	return row
}

func historicalFazerSecret(t *testing.T, f *routingPrepareFixture, resourceID string, purpose secretbundle.Purpose, value any, expires time.Time) string {
	t.Helper()
	raw, err := json.Marshal(value)
	if err != nil {
		t.Fatal(err)
	}
	defer clear(raw)
	id := uuid.NewString()
	envelope, err := f.keys.Seal(id, vault.Scope{Purpose: string(purpose), ResourceID: resourceID, OwnerID: f.purchase.UserID}, raw)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.base.auth.client.SecretBundle.Create().SetID(id).SetPurpose(purpose).SetResourceID(resourceID).SetOwnerID(f.purchase.UserID).SetKeyVersion(envelope.KeyID).SetWrappedKey(envelope.WrappedKey).SetEncryptedPayload(envelope.Payload).SetRequestKey(uuid.NewString()).SetRequestHash("").SetExpiresAt(expires).SetCreatedAt(f.base.now()).SetUpdatedAt(f.base.now()).Save(t.Context()); err != nil {
		t.Fatal(err)
	}
	return id
}
