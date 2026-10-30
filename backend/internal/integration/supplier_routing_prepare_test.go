//go:build integration

package integration

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

type routingPrepareFixture struct {
	base        *orderFixture
	worker      *supply.Purchaser
	provider    *purchaseProvider
	fazer       *purchaseProvider
	keys        *vault.Keyring
	quote       *ent.SupplierRoutingQuote
	purchase    *ent.Order
	contract    *ent.OrderContract
	definition  suppliers.RoutingDefinition
	snapshot    suppliers.RoutingSnapshot
	reads       atomic.Int32
	initialJobs int
}

// This fixture uses the normal SQL migration/auth/catalog fixture and a real
// accepted synthetic order. All supplier objects are in-memory test doubles;
// neither quote preparation nor this test can contact a supplier or spend.
func newRoutingPrepareFixture(t *testing.T) *routingPrepareFixture {
	return newRoutingPrepareFixtureSource(t, nil, "")
}

// fazerRestrictions are extra eligibility conditions on the FazerCards offer
// only; the public identity keeps just the conditions every offer shares.
func newRoutingPrepareFixtureSource(t *testing.T, fazerProduct *suppliers.Product, fazerMerchant string, fazerRestrictions ...string) *routingPrepareFixture {
	t.Helper()
	f := &routingPrepareFixture{base: orderDB(t)}
	ctx := t.Context()
	client := f.base.auth.client
	detail, _, _ := shopPaymentOrder(t, &paymentFixture{base: f.base})
	var err error
	f.purchase, err = client.Order.Get(ctx, detail.Order.ID)
	if err != nil {
		t.Fatal(err)
	}
	f.contract, err = client.OrderContract.Get(ctx, f.purchase.CurrentContract)
	if err != nil {
		t.Fatal(err)
	}
	product, err := client.ShopProduct.Get(ctx, f.purchase.ShopProductID)
	if err != nil {
		t.Fatal(err)
	}
	release, err := client.ShopProductRelease.Get(ctx, product.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = client.ExecContext(ctx, "UPDATE order_contracts SET data=JSON_SET(data,'$.revision',?) WHERE id=?", release.Version, f.contract.ID); err != nil {
		t.Fatal(err)
	}
	f.contract, err = client.OrderContract.Get(ctx, f.contract.ID)
	if err != nil {
		t.Fatal(err)
	}
	now := time.Unix(f.base.auth.clock.Load(), 0).UTC()
	identity := suppliers.ProductIdentity{GameID: f.base.game.ID, Edition: "synthetic-edition", Benefit: "diamonds", Units: "86", Region: "synthetic-region", Delivery: "id", Conditions: []string{"Synthetic ordinary purchase"}}
	f.definition = suppliers.RoutingDefinition{Identity: identity, Fields: []suppliers.Field{{ID: "player", Label: "Player ID", Kind: "text", Required: true}}, MarkupBPS: 1500, OverrideMinor: "1234"}
	codeDelivery := fazerProduct != nil && fazerProduct.Source != nil && fazerProduct.Source.Family == string(fazercards.GiftCard)
	if codeDelivery {
		identity.Delivery = "code"
		f.definition.Identity, f.definition.Fields = identity, []suppliers.Field{}
	}
	observations := []suppliers.Observation{}
	for i, connection := range []suppliers.Connection{suppliers.NexusProduction, suppliers.FazerProduction} {
		merchant, cost := "101", suppliers.Decimal("2")
		if connection == suppliers.FazerProduction {
			merchant, cost = strings.Repeat("a", 64), "3"
		}
		offer := suppliers.Offer{ID: "synthetic-offer", Cost: cost, Available: true, Quantity: suppliers.Quantity{Kind: "one", Min: "1", Max: "1", Step: "1"}, Fields: []suppliers.Field{{ID: "native_player", Label: "Native player", Kind: "text", Required: true, Pattern: "^[a-z-]{1,80}$"}}}
		if codeDelivery {
			offer.Fields, offer.SuggestedDelivery = []suppliers.Field{}, "code"
		}
		binding := suppliers.ListingBinding{Connection: connection, MerchantID: merchant, ImportID: uuid.NewString(), Product: suppliers.Product{ID: "synthetic-product", Kind: "topup", Offers: []suppliers.Offer{offer}}, OfferID: offer.ID, MarkupBPS: 1500, OverrideMinor: "1234"}
		if codeDelivery {
			binding.Product.Kind = "cdkey"
		}
		if connection == suppliers.FazerProduction && fazerProduct != nil {
			merchant = fazerMerchant
			offer = fazerProduct.Offers[0]
			cost = offer.Cost
			binding.MerchantID, binding.Product, binding.OfferID = merchant, *fazerProduct, offer.ID
		}
		offerIdentity := identity
		if connection == suppliers.FazerProduction && len(fazerRestrictions) != 0 {
			offerIdentity.Conditions = append(append([]string{}, identity.Conditions...), fazerRestrictions...)
		}
		candidate := suppliers.RoutingCandidate{LinkID: uuid.NewString(), Revision: i + 1, Preference: i, Mapping: suppliers.OfferMapping{Identity: offerIdentity, Binding: binding, Inputs: []suppliers.InputMapping{{FieldID: "player", ProviderFieldID: "native_player"}}}}
		if len(offer.Fields) == 0 {
			candidate.Mapping.Inputs = []suppliers.InputMapping{}
		} else if connection == suppliers.FazerProduction && fazerProduct != nil {
			candidate.Mapping.Inputs[0].ProviderFieldID = offer.Fields[0].ID
		}
		f.definition.Candidates = append(f.definition.Candidates, candidate)
		observations = append(observations, suppliers.Observation{CandidateID: candidate.LinkID, Revision: candidate.Revision, Preference: i, State: suppliers.ObservationAvailable, Quantity: "1", TotalCost: cost, ObservedAt: now, ExpiresAt: now.Add(time.Minute)})
		provider := &purchaseProvider{connection: connection, merchant: merchant, quote: suppliers.Quote{Connection: connection, MerchantID: merchant, Product: binding.Product, Offer: offer, Quantity: "1", TotalCost: cost}, beforeQuote: func() { f.reads.Add(1) }}
		if connection == suppliers.NexusProduction {
			f.provider = provider
		} else {
			f.fazer = provider
		}
		if _, err = client.SupplierConnection.Create().SetID(string(connection)).SetMerchantID(merchant).SetPurchasesEnabled(true).Save(ctx); err != nil {
			t.Fatal(err)
		}
	}
	f.snapshot = suppliers.RoutingSnapshot{Version: 1, Identity: identity, Fields: f.definition.Fields, Candidates: f.definition.Candidates, Quantity: "1", MaximumCost: "3", HighestCost: "3", AmountMinor: "1234", OriginalMinor: "1234", CapturedAt: now, Observations: observations, MarkupBPS: 1500, OverrideMinor: "1234"}
	if fazerProduct != nil {
		f.snapshot.MaximumCost, f.snapshot.HighestCost = "2", "2"
	}
	if err = suppliers.ValidateRoutingSnapshot(f.snapshot); err != nil {
		t.Fatal("invalid synthetic routing snapshot", err)
	}
	public, err := shop.RoutingPublic(f.definition)
	if err != nil {
		t.Fatal(err)
	}
	definition := shopDefinition()
	definition.Supplier, definition.Recipient = public, nil
	publicData := routingPrepareMap(t, definition)
	if _, err = client.ShopProduct.UpdateOne(product).SetSourcingMode("shared").SetDraft(publicData).Save(ctx); err != nil {
		t.Fatal(err)
	}
	// Publication rows are immutable through normal Ent mutations. This direct
	// fixture seed models the future atomic shared-publication operation only.
	publicJSON := routingPrepareJSON(t, publicData)
	if _, err = client.ExecContext(ctx, "UPDATE shop_product_releases SET data=? WHERE id=?", publicJSON, product.CurrentRelease); err != nil {
		t.Fatal(err)
	}
	if _, err = client.SupplierRoutingBinding.Create().SetID(product.CurrentRelease).SetReleaseID(product.CurrentRelease).SetShopProductID(product.ID).SetData(&f.definition).Save(ctx); err != nil {
		t.Fatal(err)
	}
	f.quote, err = client.SupplierRoutingQuote.Create().SetUserID(f.purchase.UserID).SetShopProductID(product.ID).SetReleaseID(product.CurrentRelease).SetData(&f.snapshot).SetExpiresAt(now.Add(time.Minute)).SetCreatedAt(now).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	orderSnapshot := routingPrepareMap(t, shop.Purchase{ProductID: product.ID, ReleaseID: product.CurrentRelease, Product: definition, Variant: definition.Variants[0], Quantity: 1, AmountMinor: "1234", SupplierQuantity: "1"})
	// Accepted snapshots are immutable in production. Seed this exact synthetic
	// accepted order without exposing a mutation method in the application ORM.
	_, err = client.ExecContext(ctx, "UPDATE orders SET shop_snapshot=? WHERE id=?", routingPrepareJSON(t, orderSnapshot), f.purchase.ID)
	if err != nil {
		t.Fatal(err)
	}
	f.purchase, err = client.Order.Get(ctx, f.purchase.ID)
	if err != nil {
		t.Fatal(err)
	}
	f.keys, err = vault.NewKeyring("fixture", map[string][]byte{"fixture": []byte(strings.Repeat("k", 32))})
	if err != nil {
		t.Fatal(err)
	}
	f.worker, err = supply.NewPurchaser(client, f.keys, []supply.PurchaseProvider{f.provider}, true, func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) })
	if err != nil {
		t.Fatal(err)
	}
	if err = f.worker.AddReadOnlyQuotes(f.fazer); err != nil {
		t.Fatal(err)
	}
	if err = f.base.auth.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM jobs").Scan(&f.initialJobs); err != nil {
		t.Fatal(err)
	}
	return f
}

func routingPrepareJSON(t *testing.T, value any) string {
	t.Helper()
	raw, err := json.Marshal(value)
	if err != nil {
		t.Fatal(err)
	}
	return string(raw)
}

func routingPrepareMap(t *testing.T, value any) map[string]any {
	t.Helper()
	var result map[string]any
	if err := json.Unmarshal([]byte(routingPrepareJSON(t, value)), &result); err != nil {
		t.Fatal(err)
	}
	return result
}

func (f *routingPrepareFixture) begin(ctx context.Context) (*ent.Tx, error) {
	tx, err := f.base.auth.client.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelReadCommitted})
	if err != nil {
		return nil, err
	}
	// PrepareRoutingInTransaction deliberately requires the same serialized
	// caller transaction as authenticated checkout; it does not start its own.
	if _, err = tx.ExecContext(ctx, "UPDATE auth_controls SET version=version+1 WHERE id=1"); err != nil {
		return nil, errors.Join(err, tx.Rollback())
	}
	return tx, nil
}

func (f *routingPrepareFixture) prepare(ctx context.Context, tx *ent.Tx) (*ent.SupplierRoutingPlan, error) {
	values := map[string]string{"player": "synthetic-private-player"}
	if len(f.definition.Fields) == 0 {
		values = map[string]string{}
	}
	return f.worker.PrepareRoutingInTransaction(ctx, tx, f.purchase.ID, f.quote.ID, values)
}

func (f *routingPrepareFixture) unchanged(ctx context.Context, t *testing.T) {
	t.Helper()
	client := f.base.auth.client
	if count, err := client.SupplierRoutingPlan.Query().Count(ctx); err != nil || count != 0 {
		t.Fatal("failed transaction retained routing plans", count, err)
	}
	if count, err := client.SupplierPurchase.Query().Count(ctx); err != nil || count != 0 {
		t.Fatal("preparation created a selected purchase", count, err)
	}
	if count, err := client.SecretBundle.Query().Count(ctx); err != nil || count != 0 {
		t.Fatal("failed transaction retained encrypted orphan input", count, err)
	}
	quote, err := client.SupplierRoutingQuote.Get(ctx, f.quote.ID)
	if err != nil || quote.OrderID != nil {
		t.Fatal("failed transaction consumed quote", err)
	}
	if f.provider.calls.Load() != 0 || f.fazer.calls.Load() != 0 || f.reads.Load() != 0 {
		t.Fatal("transaction contacted a supplier")
	}
}

func TestSupplierRoutingPrepareEncryptsUnselectedObligation(t *testing.T) {
	f := newRoutingPrepareFixture(t)
	ctx := t.Context()
	tx, err := f.begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	plan, err := f.prepare(ctx, tx)
	if err != nil {
		t.Fatal(errors.Join(err, tx.Rollback()))
	}
	if err = tx.Commit(); err != nil {
		t.Fatal(err)
	}
	plan, err = f.base.auth.client.SupplierRoutingPlan.Get(ctx, plan.ID)
	if err != nil || plan.State != "awaiting_payment" || plan.SelectedPurchaseID != nil || plan.Selection != nil || plan.SelectedAt != nil || plan.OrderID != f.purchase.ID || plan.ContractID != f.contract.ID || plan.UserID != f.purchase.UserID || plan.QuoteID != f.quote.ID {
		t.Fatal("plan lost exact obligation or selected prematurely", err)
	}
	secret, err := f.base.auth.client.SecretBundle.Get(ctx, plan.InputSecretID)
	if err != nil || secret.ResourceID != plan.ID || secret.OwnerID != f.purchase.UserID || string(secret.Purpose) != "supplier_input" || !secret.ExpiresAt.Equal(time.Unix(f.base.auth.clock.Load(), 0).Add(7*24*time.Hour)) {
		t.Fatal("input envelope scope or retention incorrect", err)
	}
	envelope := vault.Envelope{KeyID: secret.KeyVersion, WrappedKey: secret.WrappedKey, Payload: secret.EncryptedPayload}
	plain, err := f.keys.Open(secret.ID, vault.Scope{Purpose: "supplier_input", ResourceID: plan.ID, OwnerID: f.purchase.UserID}, envelope)
	if err != nil {
		t.Fatal(err)
	}
	defer clear(plain)
	var inputs map[string]string
	if err = json.Unmarshal(plain, &inputs); err != nil || inputs["player"] != "synthetic-private-player" || len(inputs) != 1 {
		t.Fatal("canonical inputs changed", err)
	}
	clear(inputs)
	if leaked, openErr := f.keys.Open(secret.ID, vault.Scope{Purpose: "supplier_input", ResourceID: plan.ID, OwnerID: f.base.other.User.ID}, envelope); openErr == nil {
		clear(leaked)
		t.Fatal("another owner opened input envelope")
	}
	if strings.Contains(routingPrepareJSON(t, plan), "synthetic-private-player") || strings.Contains(string(secret.EncryptedPayload), "synthetic-private-player") || strings.Contains(routingPrepareJSON(t, f.purchase), "synthetic-private-player") {
		t.Fatal("canonical recipient persisted as plaintext")
	}
	quote, err := f.base.auth.client.SupplierRoutingQuote.Get(ctx, f.quote.ID)
	if err != nil || quote.OrderID == nil || *quote.OrderID != f.purchase.ID {
		t.Fatal("quote was not consumed atomically", err)
	}
	count, err := f.base.auth.client.SupplierPurchase.Query().Count(ctx)
	if err != nil || count != 0 || f.provider.calls.Load() != 0 || f.fazer.calls.Load() != 0 || f.reads.Load() != 0 {
		t.Fatal("prepare performed selection or supplier work", err)
	}
	var jobs int
	if err = f.base.auth.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM jobs").Scan(&jobs); err != nil || jobs != f.initialJobs {
		t.Fatal("unpaid routing plan enqueued work", jobs, err)
	}
	tx, err = f.begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.prepare(ctx, tx); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("consumed quote reused", errors.Join(err, tx.Rollback()))
	}
	if err = tx.Rollback(); err != nil {
		t.Fatal(err)
	}
}

func TestSupplierRoutingPrepareRejectsChangedOrderContractAndQuote(t *testing.T) {
	f := newRoutingPrepareFixture(t)
	ctx := t.Context()
	for _, test := range []struct {
		name, statement string
		args            []any
	}{
		{"order state", "UPDATE orders SET state='queued' WHERE id=?", []any{f.purchase.ID}},
		{"wrong kind", "UPDATE orders SET kind='custom' WHERE id=?", []any{f.purchase.ID}},
		{"inactive contract", "UPDATE order_contracts SET active_order_id=NULL WHERE id=?", []any{f.contract.ID}},
		{"contract order", "UPDATE order_contracts SET order_id=? WHERE id=?", []any{uuid.NewString(), f.contract.ID}},
		{"contract owner", "UPDATE order_contracts SET user_id=? WHERE id=?", []any{f.base.other.User.ID, f.contract.ID}},
		{"contract game", "UPDATE order_contracts SET game_id=? WHERE id=?", []any{uuid.NewString(), f.contract.ID}},
		{"payment already issued", "UPDATE order_contracts SET payment_state='settled' WHERE id=?", []any{f.contract.ID}},
		{"amount changed", "UPDATE order_contracts SET data=JSON_SET(data,'$.amount_minor','1235') WHERE id=?", []any{f.contract.ID}},
		{"currency changed", "UPDATE order_contracts SET data=JSON_SET(data,'$.currency','EUR') WHERE id=?", []any{f.contract.ID}},
		{"subtotal changed", "UPDATE order_contracts SET data=JSON_SET(data,'$.subtotal_minor','1300') WHERE id=?", []any{f.contract.ID}},
		{"contract revision changed", "UPDATE order_contracts SET data=JSON_SET(data,'$.revision',999) WHERE id=?", []any{f.contract.ID}},
		{"contract expired", "UPDATE order_contracts SET data=JSON_SET(data,'$.expires_at',?) WHERE id=?", []any{time.Unix(f.base.auth.clock.Load(), 0).UTC().Format(time.RFC3339), f.contract.ID}},
		{"contract adjustment changed", "UPDATE order_contracts SET data=JSON_SET(data,'$.price_adjustment',JSON_OBJECT('source','unexpected')) WHERE id=?", []any{f.contract.ID}},
		{"quote owner", "UPDATE supplier_routing_quotes SET user_id=? WHERE id=?", []any{f.base.other.User.ID, f.quote.ID}},
		{"quote product", "UPDATE supplier_routing_quotes SET shop_product_id=? WHERE id=?", []any{uuid.NewString(), f.quote.ID}},
		{"quote release", "UPDATE supplier_routing_quotes SET release_id=? WHERE id=?", []any{uuid.NewString(), f.quote.ID}},
		{"quote already used", "UPDATE supplier_routing_quotes SET order_id=? WHERE id=?", []any{uuid.NewString(), f.quote.ID}},
		{"quote expired", "UPDATE supplier_routing_quotes SET expires_at=? WHERE id=?", []any{time.Unix(f.base.auth.clock.Load(), 0), f.quote.ID}},
		{"quote duration widened", "UPDATE supplier_routing_quotes SET expires_at=? WHERE id=?", []any{time.Unix(f.base.auth.clock.Load(), 0).Add(3 * time.Minute), f.quote.ID}},
		{"quote discount changed", "UPDATE supplier_routing_quotes SET discount=JSON_OBJECT('source','unexpected') WHERE id=?", []any{f.quote.ID}},
		{"snapshot product", "UPDATE orders SET shop_snapshot=JSON_SET(shop_snapshot,'$.product_id',?) WHERE id=?", []any{uuid.NewString(), f.purchase.ID}},
		{"snapshot release", "UPDATE orders SET shop_snapshot=JSON_SET(shop_snapshot,'$.release_id',?) WHERE id=?", []any{uuid.NewString(), f.purchase.ID}},
		{"snapshot multiplier", "UPDATE orders SET shop_snapshot=JSON_SET(shop_snapshot,'$.quantity',2) WHERE id=?", []any{f.purchase.ID}},
		{"snapshot amount", "UPDATE orders SET shop_snapshot=JSON_SET(shop_snapshot,'$.amount_minor','1235') WHERE id=?", []any{f.purchase.ID}},
		{"snapshot supplier quantity", "UPDATE orders SET shop_snapshot=JSON_SET(shop_snapshot,'$.supplier_quantity','2') WHERE id=?", []any{f.purchase.ID}},
		{"snapshot payable substitute", "UPDATE orders SET shop_snapshot=JSON_SET(shop_snapshot,'$.payable_minor','1200') WHERE id=?", []any{f.purchase.ID}},
	} {
		t.Run(test.name, func(t *testing.T) {
			tx, err := f.begin(ctx)
			if err != nil {
				t.Fatal(err)
			}
			if _, err = tx.ExecContext(ctx, test.statement, test.args...); err != nil {
				t.Fatal(errors.Join(err, tx.Rollback()))
			}
			if _, err = f.prepare(ctx, tx); err == nil {
				t.Fatal("changed accepted evidence was used", tx.Rollback())
			}
			if err = tx.Rollback(); err != nil {
				t.Fatal(err)
			}
			f.unchanged(ctx, t)
		})
	}
}

func TestSupplierRoutingPrepareRequiresCurrentPublishedAuthority(t *testing.T) {
	f := newRoutingPrepareFixture(t)
	ctx := t.Context()
	for _, test := range []struct {
		name, statement string
		args            []any
	}{
		{"product paused", "UPDATE shop_products SET state='paused' WHERE id=?", []any{f.purchase.ShopProductID}},
		{"release superseded", "UPDATE shop_products SET current_release=? WHERE id=?", []any{uuid.NewString(), f.purchase.ShopProductID}},
		{"release wrong owner", "UPDATE shop_product_releases SET product_id=? WHERE id=?", []any{uuid.NewString(), f.quote.ReleaseID}},
		{"release missing", "DELETE FROM shop_product_releases WHERE id=?", []any{f.quote.ReleaseID}},
		{"product wrong game", "UPDATE shop_products SET game_id=? WHERE id=?", []any{uuid.NewString(), f.purchase.ShopProductID}},
		{"binding wrong product", "UPDATE supplier_routing_bindings SET shop_product_id=? WHERE id=?", []any{uuid.NewString(), f.quote.ReleaseID}},
		{"private binding", "UPDATE supplier_routing_bindings SET release_id=NULL WHERE id=?", []any{f.quote.ReleaseID}},
		{"binding changed", "UPDATE supplier_routing_bindings SET data=JSON_SET(data,'$.markup_bps',1600) WHERE id=?", []any{f.quote.ReleaseID}},
		{"source paused", "UPDATE supplier_connections SET purchases_enabled=FALSE WHERE id=?", []any{string(suppliers.NexusProduction)}},
		{"source merchant changed", "UPDATE supplier_connections SET merchant_id='102' WHERE id=?", []any{string(suppliers.NexusProduction)}},
	} {
		t.Run(test.name, func(t *testing.T) {
			tx, err := f.begin(ctx)
			if err != nil {
				t.Fatal(err)
			}
			if _, err = tx.ExecContext(ctx, test.statement, test.args...); err != nil {
				t.Fatal(errors.Join(err, tx.Rollback()))
			}
			if _, err = f.prepare(ctx, tx); err == nil {
				t.Fatal("current authority was bypassed", tx.Rollback())
			}
			if err = tx.Rollback(); err != nil {
				t.Fatal(err)
			}
			f.unchanged(ctx, t)
		})
	}
}

func TestSupplierRoutingPrepareUsesReleaseBindingInsteadOfDraftMode(t *testing.T) {
	f := newRoutingPrepareFixture(t)
	ctx := t.Context()
	for _, mode := range []string{"manual", "legacy"} {
		t.Run(mode, func(t *testing.T) {
			tx, err := f.begin(ctx)
			if err != nil {
				t.Fatal(err)
			}
			if _, err = tx.ShopProduct.UpdateOneID(f.purchase.ShopProductID).SetSourcingMode(mode).Save(ctx); err != nil {
				t.Fatal(errors.Join(err, tx.Rollback()))
			}
			if _, err = f.prepare(ctx, tx); err != nil {
				t.Fatal("mutable private draft mode invalidated shared publication", errors.Join(err, tx.Rollback()))
			}
			if err = tx.Rollback(); err != nil {
				t.Fatal(err)
			}
			f.unchanged(ctx, t)
		})
	}
	tx, err := f.begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	legacy := f.definition.Candidates[0].Mapping.Binding
	if _, err = tx.SupplierBinding.Create().SetID(f.quote.ReleaseID).SetReleaseID(f.quote.ReleaseID).SetShopProductID(f.purchase.ShopProductID).SetData(&legacy).Save(ctx); err != nil {
		t.Fatal(errors.Join(err, tx.Rollback()))
	}
	if _, err = f.prepare(ctx, tx); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("one publication accepted conflicting binding models", errors.Join(err, tx.Rollback()))
	}
	if err = tx.Rollback(); err != nil {
		t.Fatal(err)
	}
	f.unchanged(ctx, t)
}

func TestSupplierRoutingPrepareValidatesEverySourceAndFreshCapability(t *testing.T) {
	f := newRoutingPrepareFixture(t)
	ctx := t.Context()
	for _, test := range []struct {
		name string
		edit func(*suppliers.RoutingSnapshot)
	}{
		{"future capture", func(value *suppliers.RoutingSnapshot) { value.CapturedAt = value.CapturedAt.Add(time.Second) }},
		{"quote identity game changed", func(value *suppliers.RoutingSnapshot) {
			value.Identity.GameID = uuid.NewString()
			for i := range value.Candidates {
				value.Candidates[i].Mapping.Identity = value.Identity
			}
		}},
		{"Nexus unavailable Fazer read only", func(value *suppliers.RoutingSnapshot) { value.Observations[0].State = suppliers.ObservationUnavailable }},
		{"expired permitted source", func(value *suppliers.RoutingSnapshot) {
			value.CapturedAt = value.CapturedAt.Add(-time.Minute)
			for i := range value.Observations {
				value.Observations[i].ObservedAt = value.CapturedAt
				value.Observations[i].ExpiresAt = value.CapturedAt.Add(time.Minute)
			}
		}},
		{"only second source input invalid", func(value *suppliers.RoutingSnapshot) {
			value.Candidates[0].Mapping.Binding.Product.Offers[0].Fields[0].Pattern = ""
			value.Candidates[1].Mapping.Binding.Product.Offers[0].Fields[0].Pattern = "^[0-9]+$"
		}},
	} {
		t.Run(test.name, func(t *testing.T) {
			var snapshot suppliers.RoutingSnapshot
			if err := json.Unmarshal([]byte(routingPrepareJSON(t, f.snapshot)), &snapshot); err != nil {
				t.Fatal(err)
			}
			test.edit(&snapshot)
			definition := suppliers.RoutingDefinition{Identity: snapshot.Identity, Fields: snapshot.Fields, Candidates: snapshot.Candidates, MarkupBPS: snapshot.MarkupBPS, OverrideMinor: snapshot.OverrideMinor}
			tx, err := f.begin(ctx)
			if err != nil {
				t.Fatal(err)
			}
			if _, err = tx.ExecContext(ctx, "UPDATE supplier_routing_quotes SET data=? WHERE id=?", routingPrepareJSON(t, snapshot), f.quote.ID); err != nil {
				t.Fatal(errors.Join(err, tx.Rollback()))
			}
			if _, err = tx.SupplierRoutingBinding.UpdateOneID(f.quote.ReleaseID).SetData(&definition).Save(ctx); err != nil {
				t.Fatal(errors.Join(err, tx.Rollback()))
			}
			if _, err = f.prepare(ctx, tx); err == nil {
				t.Fatal("unsafe quote or recipient accepted", tx.Rollback())
			}
			if err = tx.Rollback(); err != nil {
				t.Fatal(err)
			}
			f.unchanged(ctx, t)
		})
	}
	for name, providers := range map[string][]supply.PurchaseProvider{"none": nil, "wrong merchant": {&purchaseProvider{connection: suppliers.NexusProduction, merchant: "102"}}} {
		t.Run(name, func(t *testing.T) {
			worker, err := supply.NewPurchaser(f.base.auth.client, f.keys, providers, true, func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) })
			if err != nil {
				t.Fatal(err)
			}
			if err = worker.AddReadOnlyQuotes(f.fazer); err != nil {
				t.Fatal(err)
			}
			tx, err := f.begin(ctx)
			if err != nil {
				t.Fatal(err)
			}
			if _, err = worker.PrepareRoutingInTransaction(ctx, tx, f.purchase.ID, f.quote.ID, map[string]string{"player": "synthetic-private-player"}); !errors.Is(err, suppliers.ErrReadOnly) {
				t.Fatal("read-only or wrong merchant enabled purchases", errors.Join(err, tx.Rollback()))
			}
			if err = tx.Rollback(); err != nil {
				t.Fatal(err)
			}
			f.unchanged(ctx, t)
		})
	}
}

func TestSupplierRoutingPrepareRollbackAndConcurrentQuoteConsumption(t *testing.T) {
	f := newRoutingPrepareFixture(t)
	ctx := t.Context()
	tx, err := f.begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.prepare(ctx, tx); err != nil {
		t.Fatal(errors.Join(err, tx.Rollback()))
	}
	// Simulate an outer authenticated order transaction failing after prepare.
	if err = tx.Rollback(); err != nil {
		t.Fatal(err)
	}
	f.unchanged(ctx, t)
	var accepted atomic.Int32
	var work sync.WaitGroup
	for range 4 {
		work.Go(func() {
			transaction, beginErr := f.begin(ctx)
			if beginErr != nil {
				t.Error(beginErr)
				return
			}
			if _, prepareErr := f.prepare(ctx, transaction); prepareErr != nil {
				if rollbackErr := transaction.Rollback(); rollbackErr != nil {
					t.Error(rollbackErr)
				}
				if !errors.Is(prepareErr, supply.ErrConflict) {
					t.Error(prepareErr)
				}
				return
			}
			if commitErr := transaction.Commit(); commitErr != nil {
				t.Error(commitErr)
				return
			}
			accepted.Add(1)
		})
	}
	work.Wait()
	if accepted.Load() != 1 {
		t.Fatal("quote consumed more than once", accepted.Load())
	}
	if count, countErr := f.base.auth.client.SupplierRoutingPlan.Query().Count(ctx); countErr != nil || count != 1 {
		t.Fatal("concurrent plan uniqueness failed", count, countErr)
	}
	if count, countErr := f.base.auth.client.SecretBundle.Query().Count(ctx); countErr != nil || count != 1 {
		t.Fatal("concurrent failure left orphan inputs", count, countErr)
	}
	if count, countErr := f.base.auth.client.SupplierPurchase.Query().Count(ctx); countErr != nil || count != 0 {
		t.Fatal("concurrent preparation created a purchase", count, countErr)
	}
}

func TestSupplierRoutingPrepareRejectsRecipientAndRuntimePause(t *testing.T) {
	f := newRoutingPrepareFixture(t)
	ctx := t.Context()
	for name, values := range map[string]map[string]string{
		"missing":        {},
		"extra":          {"player": "synthetic-private-player", "password": "unexpected-synthetic-secret"},
		"source pattern": {"player": "12345"},
	} {
		t.Run(name, func(t *testing.T) {
			tx, err := f.begin(ctx)
			if err != nil {
				t.Fatal(err)
			}
			if _, err = f.worker.PrepareRoutingInTransaction(ctx, tx, f.purchase.ID, f.quote.ID, values); !errors.Is(err, supply.ErrInvalid) {
				t.Fatal("invalid recipient reached preparation", errors.Join(err, tx.Rollback()))
			}
			if err = tx.Rollback(); err != nil {
				t.Fatal(err)
			}
			f.unchanged(ctx, t)
		})
	}
	worker, err := supply.NewPurchaser(f.base.auth.client, f.keys, []supply.PurchaseProvider{f.provider}, false, func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) })
	if err != nil {
		t.Fatal(err)
	}
	tx, err := f.begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = worker.PrepareRoutingInTransaction(ctx, tx, f.purchase.ID, f.quote.ID, map[string]string{"player": "synthetic-private-player"}); !errors.Is(err, suppliers.ErrReadOnly) {
		t.Fatal("process pause was bypassed", errors.Join(err, tx.Rollback()))
	}
	if err = tx.Rollback(); err != nil {
		t.Fatal(err)
	}
	f.unchanged(ctx, t)
}

func TestSupplierRoutingPrepareAndLegacyPurchaseCannotCoexist(t *testing.T) {
	f := newRoutingPrepareFixture(t)
	ctx := t.Context()
	for _, sharedFirst := range []bool{false, true} {
		name := "legacy first"
		if sharedFirst {
			name = "shared first"
		}
		t.Run(name, func(t *testing.T) {
			tx, err := f.begin(ctx)
			if err != nil {
				t.Fatal(err)
			}
			legacy := func() error {
				_, prepareErr := f.worker.PrepareInTransaction(ctx, tx, f.purchase, f.contract, f.provider.quote, "1234", map[string]string{"native_player": "synthetic-private-player"})
				return prepareErr
			}
			shared := func() error {
				_, prepareErr := f.prepare(ctx, tx)
				return prepareErr
			}
			first, second := legacy, shared
			if sharedFirst {
				first, second = shared, legacy
			}
			if err = first(); err != nil {
				t.Fatal("first obligation failed", errors.Join(err, tx.Rollback()))
			}
			if err = second(); !errors.Is(err, supply.ErrConflict) {
				t.Fatal("opposite obligation coexisted", errors.Join(err, tx.Rollback()))
			}
			if count, countErr := tx.SecretBundle.Query().Count(ctx); countErr != nil || count != 1 {
				t.Fatal("blocked opposite obligation left a second secret", count, errors.Join(countErr, tx.Rollback()))
			}
			if err = tx.Rollback(); err != nil {
				t.Fatal(err)
			}
			f.unchanged(ctx, t)
		})
	}
}
