//go:build integration

package integration

import (
	"maps"
	"reflect"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"entgo.io/ent/dialect"
	entsql "entgo.io/ent/dialect/sql"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/booking"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversation"
	entfulfillment "github.com/arshia-rgh/BoosterPlus/backend/ent/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

func countedFulfillmentStore(t *testing.T, f *fulfillmentFixture) (*fulfillment.Store, *atomic.Int64) {
	t.Helper()
	reads := new(atomic.Int64)
	client := ent.NewClient(ent.Driver(entsql.OpenDB(dialect.MySQL, f.auth.db)), ent.Debug(), ent.Log(func(args ...any) {
		// Count Ent Query and raw QueryContext calls, including those on the
		// authorization transaction. Never print query arguments or private data.
		if len(args) == 1 {
			if text, ok := args[0].(string); ok && strings.Contains(text, ".Query") {
				reads.Add(1)
			}
		}
	}))
	clock := func() time.Time { return time.Unix(f.auth.clock.Load(), 0) }
	auth, err := identity.New(client, f.auth.cfg, clock, nil)
	if err != nil {
		t.Fatal(err)
	}
	keys, err := vault.NewKeyring("v1", map[string][]byte{"v1": vaultKey(t)})
	if err != nil {
		t.Fatal(err)
	}
	store, err := fulfillment.New(client, auth, keys, clock)
	if err != nil {
		t.Fatal(err)
	}
	return store, reads
}

func cloneFulfillmentListRow(t *testing.T, f *fulfillmentFixture, source *ent.Order, index int) *ent.Fulfillment {
	t.Helper()
	ctx, client := t.Context(), f.auth.client
	id, contractID, workID := uuid.NewString(), uuid.NewString(), uuid.NewString()
	now := time.Unix(f.auth.clock.Load(), 0)
	answers := maps.Clone(source.Answers)
	mode := entfulfillment.ModeAccount
	if index%2 == 0 {
		mode, answers["mode"] = entfulfillment.ModeTogether, "duo"
	}
	state := order.StateQueued
	if index == 6 {
		state = order.StateCompleted
	}
	if _, err := client.Order.Create().SetID(id).SetUserID(source.UserID).SetGameID(source.GameID).SetGameName(source.GameName).SetSlug(source.Slug).SetService(source.Service).SetKind(source.Kind).SetRequestKey(uuid.NewString()).SetRequestHash("synthetic-list-copy").SetState(state).SetAnswers(answers).SetSnapshot(source.Snapshot).SetEstimate(source.Estimate).SetTermsVersion(source.TermsVersion).SetCurrentContract(contractID).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := client.OrderContract.Create().SetID(contractID).SetOrderID(id).SetActiveOrderID(id).SetUserID(source.UserID).SetGameID(source.GameID).SetPaymentState(ordercontract.PaymentStateSettled).SetData(map[string]any{}).Save(ctx); err != nil {
		t.Fatal(err)
	}
	work, err := client.Fulfillment.Create().SetID(workID).SetOrderID(id).SetAssignedID(f.booster.User.ID).SetMode(mode).SetCurrentNote("Synthetic list fixture").SetAnswers(map[string]any{"player": "private ordinary handoff"}).SetUpdatedAt(now.Add(time.Duration(index) * time.Second)).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if index == 3 {
		if _, err = f.auth.db.ExecContext(ctx, "INSERT INTO booster_legacy_assignments(order_id) VALUES (?)", id); err != nil {
			t.Fatal(err)
		}
	} else if index != 4 {
		assignmentID, agreementID := uuid.NewString(), uuid.NewString()
		if _, err = f.auth.db.ExecContext(ctx, "INSERT INTO booster_pay_assignments(id,order_id,fulfillment_id,booster_id,current_order_id,current_agreement_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)", assignmentID, id, workID, f.booster.User.ID, id, agreementID, now, now); err != nil {
			t.Fatal(err)
		}
		amount := 1000
		if index == 5 {
			amount = 0
		}
		payState := "accepted"
		if index == 1 {
			payState = "proposed"
		}
		if _, err = f.auth.db.ExecContext(ctx, "INSERT INTO booster_pay_agreements(id,assignment_id,revision,state,net_minor,terms,reason,created_by,request_key,created_at,updated_at) VALUES (?,?,1,?,?,?,?,?,?,?,?)", agreementID, assignmentID, payState, amount, "Synthetic pay terms", "Synthetic list fixture", f.admin.User.ID, uuid.NewString(), now, now); err != nil {
			t.Fatal(err)
		}
		if index == 2 {
			if _, err = f.auth.db.ExecContext(ctx, "INSERT INTO booster_pay_releases(assignment_id,agreement_id,net_minor,released_by,reason,released_at) VALUES (?,?,1000,?,?,?)", assignmentID, agreementID, f.admin.User.ID, "Synthetic release", now); err != nil {
				t.Fatal(err)
			}
		}
	}
	if index%3 != 0 {
		if _, err = client.Conversation.Create().SetUserID(source.UserID).SetKind(conversation.KindFulfillment).SetFulfillmentOrderID(id).SetBoosterShared(index%3 == 1).SetSubject("Synthetic coordination").SetRequestKey(uuid.NewString()).SetRequestHash("synthetic-list-copy").SetCreatedBy(f.admin.User.ID).Save(ctx); err != nil {
			t.Fatal(err)
		}
	}
	return work
}

func TestFulfillmentListBatchesReadsAndPreservesProjection(t *testing.T) {
	f := fulfillmentDB(t)
	ctx, client := t.Context(), f.auth.client
	first := f.assign(t, f.paid(t, "duo"))
	source, err := client.Order.Get(ctx, first.OrderID)
	if err != nil {
		t.Fatal(err)
	}
	firstWork, err := client.Fulfillment.Query().Where(entfulfillment.OrderIDEQ(first.OrderID)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	setForecast := func(work *ent.Fulfillment, workload int) {
		t.Helper()
		if _, e := client.Fulfillment.UpdateOneID(work.ID).SetForecast(map[string]any{"version": work.Version, "workload": workload, "forecast": map[string]any{"rule": "synthetic"}}).Save(ctx); e != nil {
			t.Fatal(e)
		}
	}
	setForecast(firstWork, 0)
	counted, reads := countedFulfillmentStore(t, f)
	one, err := counted.List(ctx, f.booster, "booster", "")
	if err != nil || len(one.Items) != 1 || one.Items[0].ForecastReview {
		t.Fatal("one assigned row", len(one.Items), err)
	}
	oneReads := reads.Load()
	reads.Store(0)
	empty, err := counted.List(ctx, f.second, "booster", "")
	if err != nil || len(empty.Items) != 0 || reads.Load() >= oneReads {
		t.Fatal("empty page must skip hydration", err)
	}
	works := []*ent.Fulfillment{firstWork}
	for index := 1; index < 50; index++ {
		works = append(works, cloneFulfillmentListRow(t, f, source, index))
	}
	// Forty-nine active paid assignments; each active row excludes itself.
	// Completed work excludes nothing. Detail and list must agree in both cases.
	for index, work := range works {
		count := 48
		if index == 6 {
			count = 49
		}
		setForecast(work, count)
	}
	now := time.Unix(f.auth.clock.Load(), 0)
	next := map[string]string{}
	for index, work := range works {
		if work.Mode != entfulfillment.ModeTogether {
			continue
		}
		for offset := range 4 {
			assigned, state := work.AssignedID, booking.StateConfirmed
			if offset == 0 {
				assigned = f.second.User.ID
			}
			if offset == 1 {
				state = booking.StateCancelled
			}
			start := now.Add(time.Duration(offset+1) * time.Hour)
			row, e := client.Booking.Create().SetOrderID(work.OrderID).SetUserID(source.UserID).SetAssignedID(assigned).SetAvailabilityID(uuid.NewString()).SetRequestKey(uuid.NewString()).SetRequestHash("synthetic-booking").SetStartsAt(start).SetEndsAt(start.Add(time.Hour)).SetTimezone("UTC").SetState(state).Save(ctx)
			if e != nil {
				t.Fatal(e)
			}
			if offset == 2 && index != 6 {
				next[work.OrderID] = row.ID
			}
		}
	}
	reads.Store(0)
	page, err := counted.List(ctx, f.booster, "booster", "")
	if err != nil || len(page.Items) != 50 || page.Next != "" {
		t.Fatal("full assigned page", len(page.Items), err)
	}
	pageReads := reads.Load()
	// The mixed page adds one legacy query; session and forecast branches
	// execute on both pages. Count includes raw pay/booking queries, not just Ent.
	if pageReads > oneReads+1 || pageReads > 20 {
		t.Fatalf("per-row hydration returned: one=%d fifty=%d", oneReads, pageReads)
	}
	t.Logf("All SQL reads: one row=%d; fifty mixed rows=%d", oneReads, pageReads)
	for _, audience := range []string{"booster", "admin"} {
		principal := f.booster
		if audience == "admin" {
			principal = f.admin
		}
		page, err = counted.List(ctx, principal, audience, "")
		if err != nil {
			t.Fatal(err)
		}
		for _, item := range page.Items {
			detail, e := f.work.Get(ctx, principal, item.OrderID, audience)
			if e != nil {
				t.Fatal(e)
			}
			if item.ForecastReview {
				t.Fatal("unchanged forecast differs", item.OrderID)
			}
			if expected := next[item.OrderID]; expected != "" {
				if item.NextSession == nil || item.NextSession.ID != expected {
					t.Fatal("next session not scoped to current assignment", item.OrderID)
				}
			} else if item.NextSession != nil {
				t.Fatal("unexpected inactive/solo session", item.OrderID)
			}
			// Detail adds latest-change state; lists historically add next session.
			detail.LastChange, item.NextSession = nil, nil
			if !reflect.DeepEqual(item, detail) {
				t.Fatalf("%s projection differs for %s", audience, item.OrderID)
			}
		}
	}
	foreign := cloneFulfillmentListRow(t, f, source, 51)
	if _, err = client.Fulfillment.UpdateOneID(foreign.ID).SetAssignedID(f.second.User.ID).Save(ctx); err != nil {
		t.Fatal(err)
	}
	page, err = counted.List(ctx, f.booster, "booster", "")
	if err != nil || len(page.Items) != 50 || page.Next != "" {
		t.Fatal("foreign assignment affected page", len(page.Items), err)
	}
	if _, err = f.auth.db.ExecContext(ctx, "UPDATE booster_pay_assignments SET booster_id=? WHERE current_order_id=?", f.second.User.ID, foreign.OrderID); err != nil {
		t.Fatal(err)
	}
	adminPage, err := counted.List(ctx, f.admin, "admin", "")
	if err != nil || len(adminPage.Items) != 50 || adminPage.Next == "" {
		t.Fatal("admin pagination", err)
	}
	tail, err := counted.List(ctx, f.admin, "admin", adminPage.Next)
	if err != nil || len(tail.Items) != 1 || tail.Items[0].OrderID != first.OrderID || tail.Next != "" {
		t.Fatal("admin cursor continuity", err)
	}
	filtered, err := counted.ListFiltered(ctx, f.booster, "booster", fulfillment.ListFilters{Search: first.OrderID})
	if err != nil || len(filtered.Items) != 1 || filtered.Items[0].OrderID != first.OrderID {
		t.Fatal("filter must precede hydration", err)
	}
	if _, err = f.auth.db.ExecContext(ctx, "UPDATE booster_pay_assignments SET booster_id=? WHERE current_order_id=?", f.second.User.ID, first.OrderID); err != nil {
		t.Fatal(err)
	}
	if _, err = counted.List(ctx, f.booster, "booster", ""); err == nil {
		t.Fatal("mismatched current pay assignee was exposed")
	}
	if _, err = f.auth.db.ExecContext(ctx, "UPDATE booster_pay_assignments SET booster_id=?,current_agreement_id=? WHERE current_order_id=?", f.booster.User.ID, uuid.NewString(), first.OrderID); err != nil {
		t.Fatal(err)
	}
	if _, err = counted.List(ctx, f.booster, "booster", ""); err == nil {
		t.Fatal("missing current agreement was silently omitted")
	}
	// Changes to sharing are read on every list; no page hydration cache exists.
	if _, err = client.Conversation.Update().Where(conversation.FulfillmentOrderIDEQ(works[1].OrderID)).SetBoosterShared(false).Save(ctx); err != nil {
		t.Fatal(err)
	}
	filtered, err = counted.ListFiltered(ctx, f.booster, "booster", fulfillment.ListFilters{Search: works[1].OrderID})
	if err != nil || len(filtered.Items) != 1 || filtered.Items[0].CoordinationID != "" {
		t.Fatalf("fresh sharing projection: %v", err)
	}
}
