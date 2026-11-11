//go:build integration

package integration

import (
	"fmt"
	"reflect"
	"strings"
	"sync"
	"testing"
	"time"

	"entgo.io/ent/dialect"
	entsql "entgo.io/ent/dialect/sql"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/booking"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/favorite"
	entwork "github.com/arshia-rgh/BoosterPlus/backend/ent/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

type auditQueryProbe struct {
	mu    sync.Mutex
	lines []string
}

func (p *auditQueryProbe) log(v ...any) {
	p.mu.Lock()
	defer p.mu.Unlock()
	// Retain SQL shape only, not fixture identities or parameter data.
	p.lines = append(p.lines, strings.SplitN(fmt.Sprint(v...), " args=", 2)[0])
}
func (p *auditQueryProbe) take() []string {
	p.mu.Lock()
	defer p.mu.Unlock()
	lines := p.lines
	p.lines = nil
	return lines
}
func auditReads(lines []string) int {
	count := 0
	for _, line := range lines {
		if strings.Contains(line, "query=SELECT") {
			count++
		}
	}
	return count
}
func auditClient(t *testing.T, f *authFixture) (*ent.Client, *identity.Service, *auditQueryProbe) {
	t.Helper()
	probe := &auditQueryProbe{}
	client := ent.NewClient(ent.Driver(dialect.Debug(entsql.OpenDB(dialect.MySQL, f.db), probe.log)))
	auth, err := identity.New(client, f.cfg, func() time.Time { return time.Unix(f.clock.Load(), 0) }, nil)
	if err != nil {
		t.Fatal(err)
	}
	return client, auth, probe
}

func TestAuditPublishedReadSkipsDraftConfiguration(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	original, err := f.catalog.Published(ctx, f.game.Slug)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.auth.client.Game.UpdateOneID(f.game.ID).SetConfiguration(map[string]any{"name": "Unpublished private draft", "unused": strings.Repeat("x", 100000)}).Save(ctx); err != nil {
		t.Fatal(err)
	}
	client, auth, probe := auditClient(t, f.auth)
	got, err := catalog.New(client, auth).Published(ctx, f.game.Slug)
	if err != nil || !reflect.DeepEqual(got, original) {
		t.Fatal("released projection changed", err)
	}
	lines := probe.take()
	if auditReads(lines) != 2 {
		t.Fatal("published read query bound", lines)
	}
	for _, line := range lines {
		if strings.Contains(line, "FROM `games`") && strings.Contains(line, "`configuration`") {
			t.Fatal("public game read selected draft", line)
		}
	}
}

func TestAuditFavoritesBatchAvailability(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	client, auth, probe := auditClient(t, f.auth)
	store := orders.New(client, auth, nil)
	expected := map[string]bool{}
	names := map[string]string{}
	for i := range 50 {
		id, target, kind, key, service := uuid.NewString(), uuid.NewString(), favorite.KindService, "", "boost"
		available := true
		if i >= 20 {
			kind, key, service = favorite.KindAccount, uuid.NewString(), ""
			available = i%3 == 0
			if i%3 != 2 {
				state := "published"
				if !available {
					state = "sold"
				}
				if _, err := f.auth.client.AccountListing.Create().SetID(key).SetOrigin(accountlisting.OriginPlayora).SetGameID(f.game.ID).SetGameName("Synthetic").SetSlug(f.game.Slug).SetState(state).SetDraft(map[string]any{}).Save(ctx); err != nil {
					t.Fatal(err)
				}
			}
		}
		name := fmt.Sprintf("Saved label %d", i)
		if _, err := f.auth.client.Favorite.Create().SetID(id).SetUserID(f.buyer.User.ID).SetTarget(target).SetSlug(f.game.Slug).SetKind(kind).SetService(service).SetPackageKey(key).SetName(name).Save(ctx); err != nil {
			t.Fatal(err)
		}
		expected[id], names[id] = available, name
		if i == 0 {
			page, err := store.Favorites(ctx, f.buyer, "")
			if err != nil || len(page.Favorites) != 1 || !page.Favorites[0].Available {
				t.Fatal("single favorite", err)
			}
			if reads := auditReads(probe.take()); reads != 3 {
				t.Fatal("single-game baseline", reads)
			}
		}
	}
	page, err := store.Favorites(ctx, f.buyer, "")
	if err != nil || len(page.Favorites) != 50 || page.Next != "" {
		t.Fatal("mixed favorites", err)
	}
	if reads := auditReads(probe.take()); reads != 5 {
		t.Fatal("same-game mixed favorites must use five reads", reads)
	}
	previous := ""
	for _, item := range page.Favorites {
		if item.Available != expected[item.ID] || item.Name != names[item.ID] || item.ID <= previous {
			t.Fatal("favorite availability, stored label or order changed", item)
		}
		previous = item.ID
	}
	foreign, err := store.Favorites(ctx, f.other, "")
	if err != nil || len(foreign.Favorites) != 0 {
		t.Fatal("foreign favorites leaked", err)
	}
	for _, mutate := range []func() error{
		func() error { return f.auth.client.Game.UpdateOneID(f.game.ID).SetPaused(true).Exec(ctx) },
		func() error {
			return f.auth.client.Game.UpdateOneID(f.game.ID).SetPaused(false).SetArchived(true).Exec(ctx)
		},
		func() error {
			return f.auth.client.Game.UpdateOneID(f.game.ID).SetArchived(false).SetPublished(false).Exec(ctx)
		},
	} {
		if err = mutate(); err != nil {
			t.Fatal(err)
		}
		page, err = store.Favorites(ctx, f.buyer, "")
		if err != nil {
			t.Fatal(err)
		}
		for _, item := range page.Favorites {
			if item.Available || item.Name != names[item.ID] {
				t.Fatal("request cache outlived visibility change", item)
			}
		}
	}
}

func TestAuditFulfillmentListBoundedHydration(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	detail := f.paid(t, "duo")
	base := f.assign(t, detail)
	source, err := f.auth.client.Order.Get(ctx, base.OrderID)
	if err != nil {
		t.Fatal(err)
	}
	originalWork, err := f.auth.client.Fulfillment.Query().Where(entwork.OrderIDEQ(source.ID)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	now := time.Unix(f.auth.clock.Load(), 0)
	forecast := map[string]any{"version": originalWork.Version, "workload": 0, "forecast": map[string]any{"calculated_at": now.Format(time.RFC3339), "rule": "synthetic", "zone": "UTC"}}
	if _, err = f.auth.client.Fulfillment.UpdateOneID(originalWork.ID).SetForecast(forecast).Save(ctx); err != nil {
		t.Fatal(err)
	}
	client, auth, probe := auditClient(t, f.auth)
	keys, err := vault.NewKeyring("v1", map[string][]byte{"v1": vaultKey(t)})
	if err != nil {
		t.Fatal(err)
	}
	store, err := fulfillment.New(client, auth, keys, func() time.Time { return now })
	if err != nil {
		t.Fatal(err)
	}
	one, err := store.List(ctx, f.admin, "admin", "")
	if err != nil || len(one.Items) != 1 {
		t.Fatal("single work", err)
	}
	baseline := auditReads(probe.take())
	ids := []string{source.ID}
	for i := 1; i < 50; i++ {
		id, contractID := uuid.NewString(), uuid.NewString()
		state := order.StateQueued
		if i == 1 {
			state = order.StateCompleted
		}
		_, err = f.auth.client.Order.Create().SetID(id).SetUserID(source.UserID).SetGameID(source.GameID).SetGameName(source.GameName).SetSlug(source.Slug).SetService(source.Service).SetPackageKey(source.PackageKey).SetVariantKey(source.VariantKey).SetKind(source.Kind).SetRequestKey(uuid.NewString()).SetRequestHash(source.RequestHash).SetState(state).SetAnswers(source.Answers).SetSnapshot(source.Snapshot).SetEstimate(source.Estimate).SetTermsVersion(source.TermsVersion).SetCurrentContract(contractID).Save(ctx)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = f.auth.client.OrderContract.Create().SetID(contractID).SetOrderID(id).SetActiveOrderID(id).SetUserID(source.UserID).SetGameID(source.GameID).SetPaymentState(ordercontract.PaymentStateSettled).SetData(map[string]any{}).Save(ctx); err != nil {
			t.Fatal(err)
		}
		work, createErr := f.auth.client.Fulfillment.Create().SetOrderID(id).SetAssignedID(f.booster.User.ID).SetMode(entwork.ModeTogether).SetCurrentNote("Synthetic bounded query fixture").SetAnswers(originalWork.Answers).SetForecast(map[string]any{"version": 1, "workload": 49, "forecast": forecast["forecast"]}).Save(ctx)
		if createErr != nil {
			t.Fatal(createErr)
		}
		if i%2 == 0 {
			assignment, agreement := uuid.NewString(), uuid.NewString()
			executeSQL(t, f.auth.db, "INSERT INTO booster_pay_assignments(id,order_id,fulfillment_id,booster_id,current_order_id,current_agreement_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)", assignment, id, work.ID, f.booster.User.ID, id, agreement, now, now)
			executeSQL(t, f.auth.db, "INSERT INTO booster_pay_agreements(id,assignment_id,revision,state,net_minor,terms,reason,created_by,request_key,created_at,updated_at) VALUES (?,?,1,'accepted',1000,'Synthetic accepted terms','Synthetic fixture',?,?,?,?)", agreement, assignment, f.admin.User.ID, uuid.NewString(), now, now)
		} else {
			executeSQL(t, f.auth.db, "INSERT INTO booster_legacy_assignments(order_id) VALUES (?)", id)
		}
		ids = append(ids, id)
	}
	earliest := ""
	for i := 0; i < 4; i++ {
		assigned, state, start := f.booster.User.ID, booking.StateConfirmed, now.Add(time.Duration(i+1)*time.Hour)
		if i == 0 {
			assigned = f.second.User.ID
		}
		if i == 1 {
			state = booking.StateCancelled
		}
		slot, e := f.auth.client.Booking.Create().SetOrderID(source.ID).SetUserID(source.UserID).SetAssignedID(assigned).SetAvailabilityID(uuid.NewString()).SetRequestKey(uuid.NewString()).SetRequestHash(strings.Repeat("a", 64)).SetStartsAt(start).SetEndsAt(start.Add(30 * time.Minute)).SetTimezone("UTC").SetState(state).Save(ctx)
		if e != nil {
			t.Fatal(e)
		}
		if i == 2 {
			earliest = slot.ID
		}
	}
	for _, audience := range []string{"admin", "booster"} {
		principal := f.admin
		if audience == "booster" {
			principal = f.booster
		}
		probe.take()
		page, e := store.List(ctx, principal, audience, "")
		if e != nil || len(page.Items) != 50 {
			t.Fatal("full page", audience, len(page.Items), e)
		}
		lines := probe.take()
		reads := auditReads(lines)
		if reads != baseline || reads > 16 {
			t.Fatal("list reads grew with rows", baseline, reads)
		}
		fenced := false
		for _, line := range lines {
			if strings.Contains(line, "UPDATE auth_controls") {
				fenced = true
			}
		}
		if !fenced {
			t.Fatal("list lost authorization fence")
		}
		for _, item := range page.Items {
			expected, e := f.work.Get(ctx, principal, item.OrderID, audience)
			if e != nil {
				t.Fatal(e)
			}
			expected.LastChange = nil
			actual := item
			actual.NextSession = nil
			if !reflect.DeepEqual(actual, expected) {
				t.Fatalf("list/detail mismatch for %s %s\nactual=%+v\nexpected=%+v", audience, item.OrderID, actual, expected)
			}
			if item.OrderID == source.ID && (item.NextSession == nil || item.NextSession.ID != earliest) {
				t.Fatal("earliest current-assignee confirmed session", item.NextSession)
			}
		}
	}
	foreign, err := store.List(ctx, f.second, "booster", "")
	if err != nil || len(foreign.Items) != 0 {
		t.Fatal("foreign assignment leak", err)
	}
	// The paid-current binding must exclude old, foreign and retired contracts.
	executeSQL(t, f.auth.db, "UPDATE order_contracts SET active_order_id=NULL WHERE order_id=?", ids[1])
	executeSQL(t, f.auth.db, "UPDATE order_contracts SET user_id=? WHERE order_id=?", f.other.User.ID, ids[2])
	executeSQL(t, f.auth.db, "UPDATE order_contracts SET payment_state='retired' WHERE order_id=?", ids[3])
	filtered, err := store.List(ctx, f.admin, "admin", "")
	if err != nil || len(filtered.Items) != 47 {
		t.Fatal("invalid current contracts reached hydration", len(filtered.Items), err)
	}
}
