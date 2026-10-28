package fazercards

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
)

func newCreateExpectation(t *testing.T) OrderExpectation {
	t.Helper()
	expected := expectedOrder(t)
	expected.KnownID = ""
	expected.KnownPublicID = ""
	return expected
}

func TestCreateRequestUsesOnlyExactDocumentedNativeFields(t *testing.T) {
	expected := newCreateExpectation(t)
	request, err := BuildCreateRequest(expected)
	if err != nil {
		t.Fatal(err)
	}
	if request.RequestPath() != "/topups/order" || request.IdempotencyKey() != fixtureOrderKey || request.ExpectedCost() != "1.00" || len(request.Digest()) != 64 {
		t.Fatal("wrong request binding")
	}
	body := string(request.RequestBody())
	if body != `{"category_id":"mlbb-global","offer_id":"86-diamonds","fields":{"player_id":"synthetic-player","server_id":"synthetic-zone"}}` {
		t.Fatal("unexpected top-up encoding")
	}
	for _, forbidden := range []string{"maxTotalPrice", "amount", "price", "quantity", "idempotency_key", "currency"} {
		if strings.Contains(body, forbidden) {
			t.Fatal("invented price or top-up field")
		}
	}
	if jsonFixture(t, request) != "{}" {
		t.Fatal("private request leaked through JSON")
	}
	expected.Kind = GiftCard
	expected.OfferID = "code-86"
	expected.Quantity = "2"
	expected.Recipients = nil
	request, err = BuildCreateRequest(expected)
	if err != nil {
		t.Fatal(err)
	}
	if request.RequestPath() != "/giftcards/order" || string(request.RequestBody()) != `{"category_id":"mlbb-global","card_id":"code-86","quantity":2}` {
		t.Fatal("unexpected code encoding")
	}
}

func TestPreparedCreateCopiesInputsAndBindsAccountReferenceAndBody(t *testing.T) {
	expected := newCreateExpectation(t)
	request, err := BuildCreateRequest(expected)
	if err != nil {
		t.Fatal(err)
	}
	first := request.Digest()
	expected.Recipients["player_id"] = "mutated"
	copyBody := request.RequestBody()
	clear(copyBody)
	if !request.valid() || request.Digest() != first || !strings.Contains(string(request.RequestBody()), "synthetic-player") {
		t.Fatal("saved request mutated through caller values")
	}
	for _, change := range []func(*OrderExpectation){
		func(v *OrderExpectation) { v.IdempotencyKey = "second-attempt" },
		func(v *OrderExpectation) { v.AccountPin = strings.Repeat("a", 64) },
		func(v *OrderExpectation) { v.OfferID = "different-offer" },
		func(v *OrderExpectation) { v.Recipients["player_id"] = "different-player" },
	} {
		next := newCreateExpectation(t)
		change(&next)
		other, buildErr := BuildCreateRequest(next)
		if buildErr != nil || other.Digest() == first {
			t.Fatal("request subject/reference/body not bound", buildErr)
		}
	}
}

func TestCreateRequestRejectsUnsupportedOrAlreadyIdentifiedOrders(t *testing.T) {
	for _, change := range []func(*OrderExpectation){
		func(v *OrderExpectation) { v.IdempotencyKey = "" },
		func(v *OrderExpectation) { v.IdempotencyKey = "request\r\nkey" },
		func(v *OrderExpectation) { v.KnownID = "1" },
		func(v *OrderExpectation) { v.KnownPublicID = "ord-1" },
		func(v *OrderExpectation) { v.Quantity = "2" },
		func(v *OrderExpectation) { v.ExpectedCost = "0" },
		func(v *OrderExpectation) { v.CategoryID = "" },
		func(v *OrderExpectation) { v.OfferID = "" },
		func(v *OrderExpectation) { v.Kind = "unknown" },
		func(v *OrderExpectation) { v.Recipients["password"] = "secret" },
		func(v *OrderExpectation) { v.Recipients = nil },
		func(v *OrderExpectation) { v.Kind = GiftCard; v.Quantity = "101"; v.Recipients = nil },
		func(v *OrderExpectation) { v.Kind = GiftCard; v.Quantity = "1.5"; v.Recipients = nil },
		func(v *OrderExpectation) { v.Kind = GiftCard },
	} {
		expected := newCreateExpectation(t)
		change(&expected)
		if _, err := BuildCreateRequest(expected); !errors.Is(err, ErrInvalid) {
			t.Fatal("accepted unsupported request", err)
		}
	}
	if (PreparedCreate{}).valid() {
		t.Fatal("zero request accepted")
	}
	request, err := BuildCreateRequest(newCreateExpectation(t))
	if err != nil {
		t.Fatal(err)
	}
	request.body = json.RawMessage(`{"category_id":"another"}`)
	if request.valid() {
		t.Fatal("altered body passed saved binding")
	}
}
