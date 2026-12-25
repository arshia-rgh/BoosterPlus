//go:build integration

package integration

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/orderevent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/privacy"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// Card #1080: the privacy export tells the customer what the order page
// tells them: staff delivery steps and older system wording are masked by the
// same function, while staff still read the stored events.
func TestPrivacyExportMasksOrderEventsLikeTheOrderPage(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	payPurchase(t, f, id)
	provider.createErr = &suppliers.CreateFailure{Status: 400, Code: "REGION_RESTRICTED"}
	if err := worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	row, err := f.base.auth.client.Order.Get(ctx, id)
	if err != nil || row.Kind != order.KindShop {
		t.Fatal("shop order fixture", err)
	}
	review, err := f.base.auth.client.OrderEvent.Query().Where(orderevent.OrderIDEQ(id), orderevent.VersionEQ(row.Version)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	// Isolated historical rows: older system wording on the review event, and
	// a staff delivery step with a staff note.
	stored := "This product is not available for this account region."
	if _, err = f.base.auth.client.ExecContext(ctx, "UPDATE order_events SET action='supplier_delivery_review', message=? WHERE id=?", stored, review.ID); err != nil {
		t.Fatal(err)
	}
	claimID := "c1080000-0000-4000-8000-000000000001"
	note := "Staff took the manual delivery for this player."
	if _, err = f.base.auth.client.ExecContext(ctx, "INSERT INTO order_events (id, order_id, version, action, message, actor_id, actor_role, created_at) VALUES (?, ?, ?, 'shop_delivery_claim', ?, ?, 'administrator', ?)", claimID, id, row.Version+100, note, f.base.admin.User.ID, time.Unix(f.base.auth.clock.Load(), 0).UTC()); err != nil {
		t.Fatal(err)
	}

	page, err := f.base.store.Events(ctx, f.base.buyer, id, false, 0)
	if err != nil {
		t.Fatal(err)
	}
	shown := map[string][2]string{}
	for _, event := range page {
		shown[event.ID] = [2]string{event.Action, event.Message}
	}
	s := privacy.New(f.base.auth.client, f.base.auth.service, func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) })
	export, err := s.Export(ctx, f.base.buyer, privacy.ExportInput{Section: "order_events"})
	if err != nil {
		t.Fatal(err)
	}
	text := func(value any) string {
		out, ok := value.(string)
		if !ok {
			t.Fatalf("export field is %T, not text", value)
		}
		return out
	}
	exported := map[string][2]string{}
	for _, record := range export.Records {
		if record["order_id"] == id {
			exported[text(record["id"])] = [2]string{text(record["action"]), text(record["message"])}
		}
	}
	if len(exported) != len(shown) || len(exported) < 2 {
		t.Fatalf("export lists %d events, the order page %d", len(exported), len(shown))
	}
	for eventID, want := range shown {
		if exported[eventID] != want {
			t.Fatalf("event %s: export %q, order page %q", eventID, exported[eventID], want)
		}
	}
	if exported[claimID][0] != "shop_delivery_processing" || !strings.Contains(exported[claimID][1], "Your delivery is processing") {
		t.Fatal("staff delivery step not masked", exported[claimID])
	}
	if exported[review.ID][0] != "supplier_delivery_review" || !strings.Contains(exported[review.ID][1], "reviewing a delivery delay") {
		t.Fatal("older system wording not masked", exported[review.ID])
	}
	raw, err := json.Marshal(export)
	if err != nil {
		t.Fatal(err)
	}
	for _, private := range []string{stored, note, "shop_delivery_claim", "actor_role", "administrator"} {
		if strings.Contains(string(raw), private) {
			t.Fatal("export leaked", private)
		}
	}

	staff, err := f.base.store.Events(ctx, f.base.admin, id, true, 0)
	if err != nil {
		t.Fatal(err)
	}
	seen := 0
	for _, event := range staff {
		if (event.ID == claimID && event.Action == "shop_delivery_claim" && event.Message == note) || (event.ID == review.ID && event.Message == stored) {
			seen++
		}
	}
	if seen != 2 {
		t.Fatal("staff no longer read the stored events")
	}
}
