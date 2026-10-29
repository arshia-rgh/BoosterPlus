package fazercards

import (
	"encoding/json"
	"errors"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func expectedOrder(t *testing.T) OrderExpectation {
	t.Helper()
	pin, err := (Account{Login: "synthetic-shop", CreatedAt: "2026-10-26T09:12:52.230Z"}).Fingerprint()
	if err != nil {
		t.Fatal(err)
	}
	return OrderExpectation{AccountPin: pin, IdempotencyKey: fixtureOrderKey, Kind: TopUp, CategoryID: "mlbb-global", OfferID: "86-diamonds", Quantity: "1", Recipients: map[string]string{"player_id": "synthetic-player", "server_id": "synthetic-zone"}, ExpectedCost: "1.00", KnownID: "9007199254740993", KnownPublicID: "ord-123"}
}

func TestOrderBindingRequiresExactImmutableSourceAndEveryRecipient(t *testing.T) {
	expected := expectedOrder(t)
	changes := map[string]func(map[string]any){
		"key":            func(v map[string]any) { v["idempotency_key"] = "another-attempt" },
		"internal ID":    func(v map[string]any) { v["id"] = 33 },
		"public ID":      func(v map[string]any) { v["public_id"] = "ord-44" },
		"category":       func(v map[string]any) { v["category_id"] = "mlbb-other-region" },
		"offer":          func(v map[string]any) { v["offer_id"] = "different-product" },
		"player":         func(v map[string]any) { v["player_id"] = "another-player" },
		"server":         func(v map[string]any) { v["server_id"] = "another-zone" },
		"missing server": func(v map[string]any) { delete(v, "server_id") },
		"nested server is not authoritative": func(v map[string]any) {
			delete(v, "server_id")
			v["fields"] = map[string]any{"server_id": "synthetic-zone"}
		},
		"extra recipient": func(v map[string]any) { v["username"] = "another-target" },
	}
	for name, change := range changes {
		t.Run(name, func(t *testing.T) {
			body := orderFixture()
			change(body)
			observed, err := decodeOrder(json.RawMessage(jsonFixture(t, body)), expected.AccountPin, true)
			if err != nil {
				if name == "nested server is not authoritative" && errors.Is(err, ErrEvidence) {
					return
				}
				t.Fatal(err)
			}
			if _, err = BindOrder(expected, observed); !errors.Is(err, ErrEvidence) {
				t.Fatal("mismatched purchase accepted", err)
			}
		})
	}
	observed, err := decodeOrder(json.RawMessage(jsonFixture(t, orderFixture())), expected.AccountPin, true)
	if err != nil {
		t.Fatal(err)
	}
	observed.AccountPin = "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff"
	if _, err = BindOrder(expected, observed); !errors.Is(err, ErrEvidence) {
		t.Fatal("wrong account accepted", err)
	}
	if _, err = BindOrder(expected, OrderEvidence{}); !errors.Is(err, ErrEvidence) {
		t.Fatal("unread evidence accepted", err)
	}
	listOnly, err := decodeOrder(json.RawMessage(jsonFixture(t, orderFixture())), expected.AccountPin, false)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = BindOrder(expected, listOnly); !errors.Is(err, ErrEvidence) {
		t.Fatal("history candidate bypassed full order fetch", err)
	}
}

func TestOrderBindingRecordsActualCostIncreaseWithoutChangingCustomerTotal(t *testing.T) {
	expected := expectedOrder(t)
	for _, amount := range []suppliers.Decimal{"0.99", "1", "1.234567890123456789", "9.99"} {
		body := orderFixture()
		body["amount"] = amount
		observed, err := decodeOrder(json.RawMessage(jsonFixture(t, body)), expected.AccountPin, true)
		if err != nil {
			t.Fatal(err)
		}
		bound, err := BindOrder(expected, observed)
		if err != nil || bound.ActualCost != amount || bound.CostIncreased != (amount == "1.234567890123456789" || amount == "9.99") || bound.Status != OrderCompleted {
			t.Fatal("cost variance lost or delivery rewritten", err)
		}
	}
	body := orderFixture()
	body["amount"] = "0"
	body["status"] = "refund"
	body["fail_reason"] = "Synthetic rejected request"
	observed, err := decodeOrder(json.RawMessage(jsonFixture(t, body)), expected.AccountPin, true)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = BindOrder(expected, observed); err != nil {
		t.Fatal("zero reported refund amount rejected", err)
	}
	expected.ExpectedCost = "0"
	if _, err = BindOrder(expected, observed); !errors.Is(err, ErrInvalid) {
		t.Fatal("zero expected procurement cost accepted", err)
	}
}

func TestGiftCardOrderRequiresExactQuantityAndNoTopUpRecipient(t *testing.T) {
	expected := expectedOrder(t)
	expected.Kind = GiftCard
	expected.OfferID = "code-86"
	expected.Quantity = "2"
	expected.Recipients = nil
	body := orderFixture()
	body["type"] = "giftcard"
	body["card_id"] = "code-86"
	body["quantity"] = 2
	delete(body, "offer_id")
	delete(body, "player_id")
	delete(body, "server_id")
	observed, err := decodeOrder(json.RawMessage(jsonFixture(t, body)), expected.AccountPin, true)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = BindOrder(expected, observed); err != nil {
		t.Fatal(err)
	}
	expected.Quantity = "1"
	if _, err = BindOrder(expected, observed); !errors.Is(err, ErrEvidence) {
		t.Fatal("wrong number of codes accepted", err)
	}
	for _, bad := range []any{0, 101, "1.5", "999999999999"} {
		body["quantity"] = bad
		if _, err = decodeOrder(json.RawMessage(jsonFixture(t, body)), expected.AccountPin, true); !errors.Is(err, ErrEvidence) {
			t.Fatal("unsupported quantity accepted", err)
		}
	}
}
