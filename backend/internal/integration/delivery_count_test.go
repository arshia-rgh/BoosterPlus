//go:build integration

package integration

import (
	"fmt"
	"slices"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/operations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

// needStaff checks, at the time of the alerts, that the overview, the owner's
// bot and the staff list agree on the deliveries that need a person.
func (f *paymentFixture) needStaff(t *testing.T, want ...string) {
	t.Helper()
	ctx, auth := t.Context(), f.base.auth
	now := func() time.Time { return auth.alerts.clock().Add(auth.alerts.ahead) }
	slices.Sort(want)
	if got, err := supply.NeedStaff(ctx, auth.client, now()); err != nil || !slices.Equal(got, want) {
		t.Fatalf("deliveries that need a person: %v, want %v: %v", got, want, err)
	}
	count := func(cards []operations.Card) int {
		for _, card := range cards {
			if card.Key == "deliveries" && card.Href == "/admin/shop/orders?queue=attention" {
				return card.Count
			}
		}
		return -1
	}
	overview, err := operations.New(auth.client, auth.service, now).Overview(ctx, f.base.admin)
	if err != nil || count(overview.Cards) != len(want) {
		t.Fatalf("the overview counts %d, want %d: %v", count(overview.Cards), len(want), err)
	}
	bot := ownerRead(t, auth.client, func(tx *ent.Tx) ([]operations.Card, error) {
		cards, _, e := operations.OwnerCounts(ctx, tx, now())
		return cards, e
	})
	if count(bot) != len(want) {
		t.Fatalf("the bot counts %d, want %d", count(bot), len(want))
	}
	if listed := f.attention(t, "attention"); !subset(want, listed) {
		t.Fatalf("the staff list shows %v without %v", listed, want)
	}
	if marked := f.attention(t, ""); !subset(want, marked) {
		t.Fatalf("staff lists mark %v without %v", marked, want)
	}
}

func subset(part, all []string) bool {
	return !slices.ContainsFunc(part, func(id string) bool { return !slices.Contains(all, id) })
}

// attention returns the orders that a staff list marks as needing attention.
func (f *paymentFixture) attention(t *testing.T, delivery string) (ids []string) {
	t.Helper()
	alerts := f.base.auth.alerts
	store := orders.New(f.base.auth.client, f.base.auth.service, func() time.Time { return alerts.clock().Add(alerts.ahead) })
	list, err := store.List(t.Context(), f.base.admin, true, "", "", "", orders.Filters{Delivery: delivery})
	if err != nil {
		t.Fatal(err)
	}
	for _, row := range list.Orders {
		if row.Staff != nil && row.Staff.SupplierAttention {
			ids = append(ids, row.ID)
		} else if delivery != "" && (row.Staff == nil || row.Staff.DeliveryState != "processing") {
			t.Fatalf("listed without a mark: %+v", row)
		}
	}
	return ids
}

// The alerts look at the newest 200 orders each minute; a count must miss none.
func TestDeliveryCountReadsEveryOpenOrder(t *testing.T) {
	f := paymentDB(t)
	worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	payPurchase(t, f, id)
	provider.createErr = suppliers.ErrAmbiguous
	if err := worker.Dispatch(t.Context(), purchase.ID); err != nil {
		t.Fatal(err)
	}
	const more = 1001 // One batch and one order, all newer and sorted before the failed one.
	at := f.base.auth.alerts.clock().Add(time.Hour)
	rows := make([]*ent.OrderCreate, more)
	for i := range rows {
		rows[i] = f.base.auth.client.Order.Create().SetID(fmt.Sprintf("00000000-0000-4000-8000-%012d", i)).SetUserID(f.base.buyer.User.ID).SetGameID(f.base.game.ID).SetGameName("Fixture").SetSlug(f.base.game.Slug).SetService("shop").SetKind(order.KindShop).SetRequestKey(fmt.Sprintf("00000000-0000-4000-9000-%012d", i)).SetRequestHash("fixture").SetState(order.StateInProgress).SetAnswers(map[string]any{}).SetSnapshot(map[string]any{}).SetEstimate(map[string]any{}).SetTermsVersion("fixture").SetCreatedAt(at).SetStateChangedAt(at).SetUpdatedAt(at)
	}
	for part := range slices.Chunk(rows, 200) {
		if err := f.base.auth.client.Order.CreateBulk(part...).Exec(t.Context()); err != nil {
			t.Fatal(err)
		}
	}
	if list, err := supply.DeliveryProblems(t.Context(), f.base.auth.client, at); err != nil || len(list) != 0 {
		t.Fatal("the failed order is not behind the newest ones", list, err)
	}
	got, err := supply.NeedStaff(t.Context(), f.base.auth.client, at)
	if err != nil || !slices.Equal(got, []string{id}) {
		t.Fatal(got, err)
	}
	if listed := f.attention(t, "attention"); !slices.Equal(listed, []string{id}) {
		t.Fatal(listed)
	}
}
