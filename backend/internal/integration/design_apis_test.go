//go:build integration

package integration

import (
	"encoding/json"
	"maps"
	"net/http"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/santhosh-tekuri/jsonschema/v6"

	"github.com/arshia-rgh/BoosterPlus/backend/api"
	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	d "github.com/arshia-rgh/BoosterPlus/backend/ent/availabilitydelivery"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/notification"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/notifications"
)

// contractSchema compiles one component schema of the published contract.
func contractSchema(t *testing.T, name string) *jsonschema.Schema {
	t.Helper()
	var contract any
	if err := json.Unmarshal(api.Contract, &contract); err != nil {
		t.Fatal(err)
	}
	compiler := jsonschema.NewCompiler()
	if err := compiler.AddResource("contract.json", contract); err != nil {
		t.Fatal(err)
	}
	schema, err := compiler.Compile("contract.json#/components/schemas/" + name)
	if err != nil {
		t.Fatal(err)
	}
	return schema
}

// Card #557: "Mark all read" on Notifications (customer) and Activity
// (booster, admin) marks only the signed-in portal's own notices read.
func TestReadAllActivityNoticesIsPortalScoped(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	buyerToken, buyer := f.auth.login(t, "readall-buyer@example.test")
	_, other := f.auth.login(t, "readall-other@example.test")
	_, pendingBooster := f.auth.staffLogin(t, "readall-booster@example.test", identity.RoleBooster)
	_, _, boosterToken, booster := f.auth.enrollToken(t, pendingBooster)

	type seeded struct{ user, kind string }
	notices := map[string]seeded{}
	tx, err := f.auth.client.Tx(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for _, s := range []seeded{
		{buyer.User.ID, "order_customer"}, {buyer.User.ID, "order_customer"},
		// A staff kind under a customer account: never listed or marked by the customer portal.
		{buyer.User.ID, "conversation_staff"},
		{other.User.ID, "order_customer"},
		{booster.User.ID, "order_staff"},
	} {
		event := uuid.NewString()
		if err = notifications.Enqueue(ctx, tx, s.user, uuid.NewString(), event, s.kind, time.Now()); err != nil {
			t.Fatal(err)
		}
		notices[event] = s
	}
	if err = tx.Commit(); err != nil {
		t.Fatal(err)
	}
	unread := func() map[string]bool {
		t.Helper()
		rows, readErr := f.auth.client.Notification.Query().All(ctx)
		if readErr != nil {
			t.Fatal(readErr)
		}
		out := map[string]bool{}
		for _, row := range rows {
			if _, ok := notices[row.MessageID]; ok {
				out[row.MessageID] = row.ReadAt == nil
			}
		}
		return out
	}

	store, err := notifications.New(f.auth.client, f.auth.service, "http://localhost")
	if err != nil {
		t.Fatal(err)
	}
	server := mediaServer(t, f.auth, store.Register)
	customer := newPortalClient(t, server, identity.PortalCustomer, buyerToken)
	const path = "/api/v1/me/notifications/read-all"
	if got := customer.do(http.MethodPost, path, nil, "", map[string]string{"Origin": "https://evil.test"}); got.status != http.StatusForbidden {
		t.Fatal("cross-origin mark all read", got.status)
	}
	if got := customer.do(http.MethodGet, path, nil, "", nil); got.status != http.StatusMethodNotAllowed && got.status != http.StatusNotFound {
		t.Fatal("GET mark all read", got.status)
	}
	for _, bad := range []string{"", "?up_to=", "?up_to=" + strings.Repeat("f", 37)} {
		if got := customer.do(http.MethodPost, path+bad, nil, "", nil); got.status != http.StatusBadRequest {
			t.Fatal("mark all read without a valid bound", bad, got.status)
		}
	}
	listed := decodeJSON[notifications.Listing](t, customer.do(http.MethodGet, "/api/v1/me/notifications", nil, "", nil))
	// The unread total is this account's, in this portal (#659): the other
	// account's notice or the buyer's staff kind would make it 3.
	if len(listed.Notifications) != 2 || listed.Unread != 2 {
		t.Fatal("customer list", listed)
	}
	// A notice that arrives after the list loaded stays unread and keeps its email.
	late := uuid.NewString()
	tx, err = f.auth.client.Tx(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if err = notifications.Enqueue(ctx, tx, buyer.User.ID, uuid.NewString(), late, "order_customer", time.Now()); err != nil {
		t.Fatal(err)
	}
	if err = tx.Commit(); err != nil {
		t.Fatal(err)
	}
	for n := range 2 {
		if got := customer.do(http.MethodPost, path+"?up_to="+listed.Notifications[0].ID, nil, "", nil); got.status != http.StatusNoContent {
			t.Fatal("customer mark all read", n, got.status, string(got.body))
		}
	}
	for event, isUnread := range unread() {
		s := notices[event]
		want := s.user != buyer.User.ID || s.kind != "order_customer"
		if isUnread != want {
			t.Fatalf("after customer mark all read: %s notice of %s unread=%v", s.kind, s.user, isUnread)
		}
	}
	if relisted := decodeJSON[notifications.Listing](t, customer.do(http.MethodGet, "/api/v1/me/notifications", nil, "", nil)); relisted.Unread != 1 {
		t.Fatal("customer unread after mark all read, the late notice only", relisted.Unread)
	}
	lateRow, err := f.auth.client.Notification.Query().Where(notification.MessageIDEQ(late)).Only(ctx)
	if err != nil || lateRow.ReadAt != nil || lateRow.EmailState != notification.EmailStatePending {
		t.Fatal("a notice newer than up_to was marked read or lost its email", err)
	}

	boosterClient := newPortalClient(t, server, identity.PortalBooster, boosterToken)
	boosterList := decodeJSON[notifications.Listing](t, boosterClient.do(http.MethodGet, "/api/v1/me/notifications", nil, "", map[string]string{"X-Playora-Portal": "booster"}))
	if len(boosterList.Notifications) != 1 || boosterList.Unread != 1 {
		t.Fatal("booster list", boosterList)
	}
	if got := boosterClient.do(http.MethodPost, path+"?up_to="+boosterList.Notifications[0].ID, nil, "", map[string]string{"X-Playora-Portal": "booster"}); got.status != http.StatusNoContent {
		t.Fatal("booster mark all read", got.status, string(got.body))
	}
	if relisted := decodeJSON[notifications.Listing](t, boosterClient.do(http.MethodGet, "/api/v1/me/notifications", nil, "", map[string]string{"X-Playora-Portal": "booster"})); relisted.Unread != 0 {
		t.Fatal("booster unread after mark all read", relisted.Unread)
	}
	for event, isUnread := range unread() {
		s := notices[event]
		if s.user == booster.User.ID && isUnread {
			t.Fatal("booster notice stayed unread")
		}
		if s.user == other.User.ID && !isUnread {
			t.Fatal("another account's notice was marked read")
		}
	}
	if n, countErr := f.auth.client.Notification.Query().Where(notification.UserIDEQ(buyer.User.ID), notification.KindEQ("conversation_staff"), notification.ReadAtIsNil()).Count(ctx); countErr != nil || n != 1 {
		t.Fatal("another portal's kind was marked read", n, countErr)
	}
}

// Card #659: the list reports the portal's unread total on every page, so an
// unread notice on an older page still shows Mark all read and the bell, and
// marking all read from the newest page clears it.
func TestActivityNoticesCountUnreadOnOlderPages(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	token, buyer := f.auth.login(t, "unread-total@example.test")
	tx, err := f.auth.client.Tx(ctx)
	if err != nil {
		t.Fatal(err)
	}
	// 52 customer notices (two pages) and one staff kind on the same account,
	// which the customer portal never counts.
	for _, kind := range append(slices.Repeat([]string{"order_customer"}, 52), "conversation_staff") {
		if err = notifications.Enqueue(ctx, tx, buyer.User.ID, uuid.NewString(), uuid.NewString(), kind, time.Now()); err != nil {
			t.Fatal(err)
		}
	}
	if err = tx.Commit(); err != nil {
		t.Fatal(err)
	}
	oldest, err := f.auth.client.Notification.Query().Where(notification.UserIDEQ(buyer.User.ID), notification.KindEQ("order_customer")).Order(ent.Asc(notification.FieldID)).First(ctx)
	if err != nil {
		t.Fatal(err)
	}
	// Every customer notice is read except the oldest, which only page two lists.
	if _, err = f.auth.client.Notification.Update().Where(notification.UserIDEQ(buyer.User.ID), notification.KindEQ("order_customer"), notification.IDNEQ(oldest.ID)).SetReadAt(time.Now()).Save(ctx); err != nil {
		t.Fatal(err)
	}
	store, err := notifications.New(f.auth.client, f.auth.service, "http://localhost")
	if err != nil {
		t.Fatal(err)
	}
	client := newPortalClient(t, mediaServer(t, f.auth, store.Register), identity.PortalCustomer, token)
	schema := contractSchema(t, "ActivityNotices")
	list := func(after string) notifications.Listing {
		t.Helper()
		got := client.do(http.MethodGet, "/api/v1/me/notifications?after="+after, nil, "", nil)
		var value any
		if err := json.Unmarshal(got.body, &value); err != nil || got.status != http.StatusOK {
			t.Fatal("list", got.status, err)
		}
		if err := schema.Validate(value); err != nil {
			t.Fatal("list contract", err)
		}
		return decodeJSON[notifications.Listing](t, got)
	}
	first := list("")
	if len(first.Notifications) != 50 || first.Next == "" || first.Unread != 1 {
		t.Fatal("first page", len(first.Notifications), first.Next, first.Unread)
	}
	for _, notice := range first.Notifications {
		if !notice.Read {
			t.Fatal("the newest page should be all read", notice.ID)
		}
	}
	if older := list(first.Next); older.Unread != 1 || len(older.Notifications) != 2 || older.Notifications[1].ID != oldest.ID || older.Notifications[1].Read {
		t.Fatal("older page", older)
	}
	if got := client.do(http.MethodPost, "/api/v1/me/notifications/read-all?up_to="+first.Notifications[0].ID, nil, "", nil); got.status != http.StatusNoContent {
		t.Fatal("mark all read", got.status, string(got.body))
	}
	if after := list(""); after.Unread != 0 {
		t.Fatal("unread after mark all read", after.Unread)
	}
	if n, countErr := f.auth.client.Notification.Query().Where(notification.UserIDEQ(buyer.User.ID), notification.KindEQ("conversation_staff"), notification.ReadAtIsNil()).Count(ctx); countErr != nil || n != 1 {
		t.Fatal("another portal's notice changed", n, countErr)
	}
}

// Card #557: the customer's "Package availability emails" switch is stored on
// the account, read back on /me in the contract shape, and kept when a save
// leaves it out.
func TestProfileStoresAvailabilityEmailPreference(t *testing.T) {
	f := orderDB(t)
	token, signedIn := f.auth.login(t, "availability-pref@example.test")
	server := mediaServer(t, f.auth)
	client := newPortalClient(t, server, identity.PortalCustomer, token)
	schema := contractSchema(t, "User")
	me := func() bool {
		t.Helper()
		got := client.do(http.MethodGet, "/api/v1/me", nil, "", nil)
		var value any
		if err := json.Unmarshal(got.body, &value); err != nil || got.status != http.StatusOK {
			t.Fatal("me", got.status, err)
		}
		if err := schema.Validate(value); err != nil {
			t.Fatal("me contract", err)
		}
		return decodeJSON[identity.UserView](t, got).NotifyAvailability
	}
	if !me() {
		t.Fatal("availability emails must default on")
	}
	save := func(body map[string]any) {
		t.Helper()
		if got := client.json(http.MethodPost, "/api/v1/me/profile", body); got.status != http.StatusNoContent {
			t.Fatal("profile save", got.status, string(got.body))
		}
	}
	save(map[string]any{"display_name": "Pref", "staff_alias": "", "notify_updates": true, "notify_availability": false})
	if me() {
		t.Fatal("availability emails switched off but still on")
	}
	save(map[string]any{"display_name": "Pref", "staff_alias": "", "notify_updates": false})
	stored, err := f.auth.client.User.Get(t.Context(), signedIn.User.ID)
	if err != nil || stored.NotifyAvailability || stored.NotifyUpdates {
		t.Fatal("a save without notify_availability must keep it", err)
	}
	if got := client.json(http.MethodPost, "/api/v1/me/profile", map[string]any{"display_name": "Pref", "staff_alias": "", "notify_updates": true, "notify_availability": "no"}); got.status < 400 || got.status >= 500 {
		t.Fatal("non-boolean preference accepted", got.status)
	}

	// The time zone (owner, 13 December 2026: "Save on account"): an IANA
	// zone only, kept when left out, cleared with "".
	zone := func() string {
		t.Helper()
		return decodeJSON[identity.UserView](t, client.do(http.MethodGet, "/api/v1/me", nil, "", nil)).TimeZone
	}
	if zone() != "" {
		t.Fatal("time zone must start unset")
	}
	save(map[string]any{"display_name": "Pref", "staff_alias": "", "notify_updates": true, "time_zone": "Asia/Tokyo"})
	me()
	if zone() != "Asia/Tokyo" {
		t.Fatal("time zone not saved")
	}
	// Letter case is not tested: macOS zone files are case-insensitive, so
	// "asia/tokyo" loads there; the Linux runtime rejects it.
	for _, bad := range []any{"Mars/Base", "Local", "../etc/passwd", strings.Repeat("A", 65), 9} {
		if got := client.json(http.MethodPost, "/api/v1/me/profile", map[string]any{"display_name": "Pref", "staff_alias": "", "notify_updates": true, "time_zone": bad}); got.status != http.StatusBadRequest && got.status != http.StatusUnprocessableEntity {
			t.Fatal("invalid time zone accepted", bad, got.status)
		}
	}
	save(map[string]any{"display_name": "Pref", "staff_alias": "", "notify_updates": true})
	if zone() != "Asia/Tokyo" {
		t.Fatal("a save without time_zone must keep it")
	}
	save(map[string]any{"display_name": "Pref", "staff_alias": "", "notify_updates": true, "time_zone": ""})
	if zone() != "" {
		t.Fatal("an empty time zone must clear it")
	}

	// Staff dates follow their device: a booster cannot store a zone.
	_, pending := f.auth.staffLogin(t, "zone-booster@example.test", identity.RoleBooster)
	_, _, boosterToken, _ := f.auth.enrollToken(t, pending)
	staff := newPortalClient(t, server, identity.PortalBooster, boosterToken)
	raw, err := json.Marshal(map[string]any{"display_name": "Booster", "staff_alias": "", "notify_updates": true, "time_zone": "Asia/Tokyo"})
	if err != nil {
		t.Fatal(err)
	}
	if got := staff.do(http.MethodPost, "/api/v1/me/profile", raw, "application/json", map[string]string{"X-Playora-Portal": "booster"}); got.status != http.StatusForbidden {
		t.Fatal("booster stored a time zone", got.status, string(got.body))
	}
}

// Card #807: each save sends only what it changes, so a name, an alias, a
// preference and a time zone saved together all survive, in either order.
func TestProfileSavesKeepWhatTheyLeaveOut(t *testing.T) {
	f := orderDB(t)
	server := mediaServer(t, f.auth)
	token, _ := f.auth.login(t, "profile-race@example.test")
	_, pending := f.auth.staffLogin(t, "profile-race-pro@example.test", identity.RoleBooster)
	_, _, boosterToken, _ := f.auth.enrollToken(t, pending)
	for _, test := range []struct {
		portal identity.Portal
		token  string
		saves  []map[string]any
	}{
		{identity.PortalCustomer, token, []map[string]any{{"display_name": "Renamed"}, {"time_zone": "Asia/Tokyo"}, {"notify_updates": false}, {"notify_availability": false}}},
		{identity.PortalBooster, boosterToken, []map[string]any{{"display_name": "Renamed"}, {"staff_alias": "Alias"}, {"notify_updates": false}}},
	} {
		client := newPortalClient(t, server, test.portal, test.token)
		headers := map[string]string{"X-Playora-Portal": string(test.portal)}
		save := func(body map[string]any, want int) {
			t.Helper()
			raw, err := json.Marshal(body)
			if err != nil {
				t.Fatal(err)
			}
			if got := client.do(http.MethodPost, "/api/v1/me/profile", raw, "application/json", headers); got.status != want {
				t.Fatal("profile save", test.portal, body, got.status, string(got.body))
			}
		}
		me := func() map[string]any {
			t.Helper()
			return decodeJSON[map[string]any](t, client.do(http.MethodGet, "/api/v1/me", nil, "", headers))
		}
		start := me()
		for range 2 {
			for _, body := range test.saves {
				save(body, http.StatusNoContent)
			}
			stored := me()
			for _, body := range test.saves {
				for field, want := range body {
					if stored[field] != want {
						t.Fatal("a later save undid", test.portal, field, stored[field])
					}
				}
			}
			// An empty save changes nothing.
			save(map[string]any{}, http.StatusNoContent)
			if again := me(); !maps.Equal(stored, again) {
				t.Fatal("an empty save changed the profile", test.portal, again)
			}
			// Back to the start values, then the same saves the other way round.
			for _, body := range test.saves {
				for field := range body {
					save(map[string]any{field: start[field]}, http.StatusNoContent)
				}
			}
			if back := me(); !maps.Equal(start, back) {
				t.Fatal("restoring one field changed another", test.portal, back)
			}
			slices.Reverse(test.saves)
		}
		save(map[string]any{"display_name": strings.Repeat("A", 101)}, http.StatusBadRequest)
		if test.portal == identity.PortalCustomer {
			save(map[string]any{"staff_alias": "Alias"}, http.StatusForbidden)
		}
	}
}

// Card #557: the session reminder email shows the session time in the
// customer's saved zone (UTC when unset is covered by the unit test).
func TestSessionReminderEmailUsesCustomerTimeZone(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	window, start := f.availability(t)
	proposed := f.propose(t, f.handoff(t, f.assign(t, f.paid(t, "duo"))), window, start)
	confirmed, err := f.work.ChangeBooking(ctx, f.booster, proposed.OrderID, proposed.ID, "booster", "confirm", fulfillment.BookingAction{Version: proposed.Version, Note: "Confirm available slot"})
	if err != nil {
		t.Fatal(err)
	}
	zone := "Asia/Tokyo"
	if err = f.auth.service.UpdateProfile(ctx, f.buyer, nil, nil, nil, nil, &zone); err != nil {
		t.Fatal(err)
	}
	if err = f.work.Reminders(ctx); err != nil {
		t.Fatal(err)
	}
	notice, err := f.auth.client.Notification.Query().Where(notification.MessageIDEQ(confirmed.ID), notification.KindEQ("booking_customer")).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	delivery, err := notifications.New(f.auth.client, f.auth.service, f.auth.cfg.PublicOrigin)
	if err != nil {
		t.Fatal(err)
	}
	sender := &recordingSender{}
	if err = delivery.EmailHandler(sender)(ctx, jobs.Job{Payload: []byte(`{"notification_id":"` + notice.ID + `"}`)}); err != nil {
		t.Fatal(err)
	}
	tokyo, err := time.LoadLocation(zone)
	if err != nil {
		t.Fatal(err)
	}
	want := "Session time: " + confirmed.StartsAt.In(tokyo).Format("Monday 2 January 2006, 15:04") + " Asia/Tokyo"
	if len(sender.messages) != 1 || !strings.Contains(sender.messages[0].Body, want) {
		t.Fatal("reminder email lacks the session time in the customer's zone", want, sender.messages)
	}
}

// Card #557: with the switch off an availability email is skipped, but the
// subscription stays active and its consent stays; switched on again, the
// next opening is emailed.
func TestAvailabilityEmailPreferenceSkipsSendAndKeepsSubscription(t *testing.T) {
	f := availabilityDB(t)
	ctx := t.Context()
	off, on := false, true
	f.capacity(t, 0)
	v := f.subscribe(t)
	if err := f.auth.service.UpdateProfile(ctx, f.buyer, nil, nil, nil, &off, nil); err != nil {
		t.Fatal(err)
	}
	f.capacity(t, 1)
	sender := &recordingSender{}
	if err := f.alerts.EmailHandler(sender)(ctx, f.delivery(t)); err != nil {
		t.Fatal(err)
	}
	if len(sender.messages) != 0 {
		t.Fatal("availability email sent with the switch off")
	}
	if n, err := f.auth.client.AvailabilityDelivery.Query().Where(d.StateEQ("suppressed")).Count(ctx); err != nil || n != 1 {
		t.Fatal("skipped delivery not recorded", n, err)
	}
	row, err := f.auth.client.AvailabilitySubscription.Get(ctx, v.ID)
	if err != nil || row.State != "active" || row.Version != v.Version {
		t.Fatal("the switch must not change the subscription", err)
	}
	if err = f.auth.service.UpdateProfile(ctx, f.buyer, nil, nil, nil, &on, nil); err != nil {
		t.Fatal(err)
	}
	// A later opening; the clock moves so the fixture picks its new delivery.
	f.auth.clock.Add(60)
	f.capacity(t, 0)
	f.capacity(t, 1)
	if err = f.alerts.EmailHandler(sender)(ctx, f.delivery(t)); err != nil {
		t.Fatal(err)
	}
	if len(sender.messages) != 1 {
		t.Fatal("availability email not sent after switching back on", len(sender.messages))
	}
}

// Card #557: migration 65 adds the switch (on for existing accounts) and the
// time zone (unset); an older
// schema cannot start this application, and the change is forward-only.
func TestNotifyAvailabilityMigrationStartupReadiness(t *testing.T) {
	ctx := t.Context()
	db := testDB(t)
	r := runner(t, db)
	if err := r.Apply(ctx, 64); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("schema64 must not start a schema65 application")
	}
	id := uuid.NewString()
	insertBare(t, db, "users", map[string]any{"id": id, "email": "existing@example.test"})
	if err := r.Apply(ctx, 65); err != nil {
		t.Fatal(err)
	}
	var enabled bool
	var zone string
	if err := db.QueryRowContext(ctx, "SELECT notify_availability, time_zone FROM users WHERE id=?", id).Scan(&enabled, &zone); err != nil || !enabled || zone != "" {
		t.Fatal("existing accounts must keep availability emails on and have no time zone", enabled, zone, err)
	}
	// Refused at schema 65 itself, where migration 65 is the newest applied.
	if err := r.Down(ctx, 1); err == nil || !strings.Contains(err.Error(), "account preferences are forward-only") {
		t.Fatal("availability preference rollback must be refused:", err)
	}
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal("migrated schema must pass actual API/worker startup readiness:", err)
	}
}

// Card #564: an existing session keeps working at the new schema with an
// unknown label; an older schema never starts the new application.
func TestSessionDeviceMigrationStartupReadiness(t *testing.T) {
	ctx := t.Context()
	db := testDB(t)
	r := runner(t, db)
	if err := r.Apply(ctx, 66); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("the previous schema must not start this application")
	}
	insertBare(t, db, "auth_sessions", map[string]any{"id": "existing-session", "portal": "customer", "user_id": uuid.NewString(), "token_hash": strings.Repeat("a", 64)})
	if err := r.Apply(ctx, 67); err != nil {
		t.Fatal(err)
	}
	var browser, os string
	if err := db.QueryRowContext(ctx, "SELECT browser_family, os_family FROM auth_sessions WHERE id='existing-session'").Scan(&browser, &os); err != nil || browser != "" || os != "" {
		t.Fatal("existing sessions must stay unlabelled", browser, os, err)
	}
	// Refused at schema 67 itself, where migration 67 is the newest applied.
	if err := r.Down(ctx, 1); err == nil || !strings.Contains(err.Error(), "session device labels are forward-only") {
		t.Fatal("session label rollback must be refused:", err)
	}
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal("migrated schema must pass actual API/worker startup readiness:", err)
	}
}

// Card #571: a submission made before the new ownership sentence keeps the one
// its seller was shown; an older schema never starts the new application.
func TestOwnershipStatementMigrationStartupReadiness(t *testing.T) {
	ctx := t.Context()
	db := testDB(t)
	r := runner(t, db)
	if err := r.Apply(ctx, 67); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("the previous schema must not start this application")
	}
	insertBare(t, db, "account_submissions", map[string]any{"id": "existing-submission", "user_id": uuid.NewString(), "ownership_declared": true})
	if err := r.Apply(ctx, 68); err != nil {
		t.Fatal(err)
	}
	var declared bool
	var statement string
	if err := db.QueryRowContext(ctx, "SELECT ownership_declared, ownership_statement FROM account_submissions WHERE id='existing-submission'").Scan(&declared, &statement); err != nil || !declared || statement != "authority" {
		t.Fatal("existing submissions must keep the sentence they declared", declared, statement, err)
	}
	if _, err := db.ExecContext(ctx, "UPDATE account_submissions SET ownership_statement='something else' WHERE id='existing-submission'"); err == nil {
		t.Fatal("the column accepted a statement nobody was shown")
	}
	// Refused at schema 68 itself, where migration 68 is the newest applied.
	if err := r.Down(ctx, 1); err == nil || !strings.Contains(err.Error(), "the declared ownership statement is forward-only") {
		t.Fatal("ownership statement rollback must be refused:", err)
	}
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal("migrated schema must pass actual API/worker startup readiness:", err)
	}
}

// Card #928: alerts saved before the release start without remembered accounts;
// an older schema never starts the new application.
func TestAvailabilityMatchesMigrationStartupReadiness(t *testing.T) {
	ctx := t.Context()
	db := testDB(t)
	r := runner(t, db)
	if err := r.Apply(ctx, 68); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("the previous schema must not start this application")
	}
	if err := r.Apply(ctx, 69); err != nil {
		t.Fatal(err)
	}
	insertBare(t, db, "availability_matches", map[string]any{"id": "first", "target_id": "alert", "listing_id": "account"})
	if _, err := db.ExecContext(ctx, "INSERT INTO availability_matches (id,target_id,listing_id) VALUES ('second','alert','account')"); err == nil {
		t.Fatal("one alert remembered the same account twice")
	}
	// Refused at schema 69 itself, where migration 69 is the newest applied.
	if err := r.Down(ctx, 1); err == nil || !strings.Contains(err.Error(), "remembered alert matches are forward-only") {
		t.Fatal("remembered matches rollback must be refused:", err)
	}
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal("migrated schema must pass actual API/worker startup readiness:", err)
	}
}

// Card #1057: readiness requires the notice list and unread count indexes;
// an older schema never starts the new application, and notices are kept.
func TestNotificationIndexesMigrationStartupReadiness(t *testing.T) {
	ctx := t.Context()
	db := testDB(t)
	r := runner(t, db)
	if err := r.Apply(ctx, 69); err != nil {
		t.Fatal(err)
	}
	insertBare(t, db, "notifications", map[string]any{"id": "kept", "user_id": "person", "message_id": "message", "kind": "order_customer"})
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("the previous schema must not start this application")
	}
	if err := r.Apply(ctx, 70); err != nil {
		t.Fatal(err)
	}
	var kept int
	if err := db.QueryRowContext(ctx, "SELECT COUNT(*) FROM notifications WHERE id='kept' AND user_id='person' AND read_at IS NULL").Scan(&kept); err != nil || kept != 1 {
		t.Fatal("the migration changed an existing notice:", kept, err)
	}
	if err := r.Down(ctx, 1); err == nil || !strings.Contains(err.Error(), "notification indexes are forward-only") {
		t.Fatal("notification indexes rollback must be refused:", err)
	}
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal("migrated schema must pass actual API/worker startup readiness:", err)
	}
	for name, columns := range map[string]string{"notification_recent": "user_id, id", "notification_unread": "user_id, read_at"} {
		if _, err := db.ExecContext(ctx, "DROP INDEX "+name+" ON notifications"); err != nil {
			t.Fatal(err)
		}
		if err := database.Ready(ctx, db); err == nil {
			t.Fatal("a schema without " + name + " must not pass readiness")
		}
		if _, err := db.ExecContext(ctx, "CREATE INDEX "+name+" ON notifications ("+columns+")"); err != nil {
			t.Fatal(err)
		}
	}
}

// Card #564 (owner, 21 December 2026): a session signed in over HTTP carries
// only a browser family and an OS family from its User-Agent, listed on
// /me/sessions. The raw header and the client address are stored nowhere on
// the session row or in its audit entry.
func TestSessionListsCoarseDeviceFamilies(t *testing.T) {
	f := authDB(t, nil)
	server := mediaServer(t, f)
	const userAgent = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
	const email = "session-device@example.test"
	anonymousClient := newPortalClient(t, server, identity.PortalCustomer, "")
	post := func(path string, body map[string]any) httpResult {
		t.Helper()
		raw, err := json.Marshal(body)
		if err != nil {
			t.Fatal(err)
		}
		return anonymousClient.do(http.MethodPost, path, raw, "application/json", map[string]string{"User-Agent": userAgent})
	}
	requested := post("/api/v1/auth/email/request", map[string]any{"email": email, "purpose": "login", "accept_terms": true})
	if requested.status != http.StatusAccepted {
		t.Fatal("email request", requested.status, string(requested.body))
	}
	challenge := decodeJSON[struct {
		ID string `json:"challenge_id"`
	}](t, requested).ID
	verified := post("/api/v1/auth/email/verify", map[string]any{"challenge_id": challenge, "code": f.deliver(t, email)})
	if verified.status != http.StatusOK {
		t.Fatal("email verify", verified.status, string(verified.body))
	}
	token := ""
	for _, line := range verified.header.Values("Set-Cookie") {
		if cookie, err := http.ParseSetCookie(line); err == nil && cookie.Name == "bp-customer-session" && cookie.Value != "" {
			token = cookie.Value
		}
	}
	if token == "" {
		t.Fatal("no session cookie after sign-in")
	}
	// A second session without a browser header stays unknown (past the
	// two-minute resend cooldown).
	f.clock.Add(121)
	_, other := f.login(t, email)

	client := newPortalClient(t, server, identity.PortalCustomer, token)
	listed := client.do(http.MethodGet, "/api/v1/me/sessions", nil, "", nil)
	var value any
	if err := json.Unmarshal(listed.body, &value); err != nil || listed.status != http.StatusOK {
		t.Fatal("sessions", listed.status, err)
	}
	if err := contractSchema(t, "SessionList").Validate(value); err != nil {
		t.Fatal("sessions contract", err)
	}
	type row struct {
		ID      string `json:"id"`
		Current bool   `json:"current"`
		Browser string `json:"browser_family"`
		OS      string `json:"os_family"`
	}
	rows := decodeJSON[struct {
		Sessions []row `json:"sessions"`
	}](t, listed).Sessions
	if len(rows) != 2 {
		t.Fatal("want both sessions", rows)
	}
	for _, item := range rows {
		switch {
		case item.Current && (item.Browser != "Chrome" || item.OS != "macOS"):
			t.Fatal("signed-in session label", item)
		case item.ID == other.Session.ID && (item.Browser != "" || item.OS != ""):
			t.Fatal("a session without a User-Agent must stay unknown", item)
		}
	}

	// Nothing but the families: no column of either row or of the user's
	// audit entries holds the raw header, a version or the client address.
	stored, err := f.db.QueryContext(t.Context(), "SELECT * FROM auth_sessions WHERE user_id=?", other.User.ID)
	if err != nil {
		t.Fatal(err)
	}
	defer func() {
		if closeErr := stored.Close(); closeErr != nil {
			t.Error(closeErr)
		}
	}()
	columns, err := stored.Columns()
	if err != nil {
		t.Fatal(err)
	}
	cells := make([]any, len(columns))
	for i := range cells {
		cells[i] = new(any)
	}
	leaks := func(text string) bool {
		return strings.Contains(text, "Mozilla") || strings.Contains(text, "Chrome/") || strings.Contains(text, "AppleWebKit") || strings.Contains(text, "10_15_7") || strings.Contains(text, "127.0.0.1")
	}
	for stored.Next() {
		if err = stored.Scan(cells...); err != nil {
			t.Fatal(err)
		}
		for i, cell := range cells {
			if text, ok := (*cell.(*any)).([]byte); ok && leaks(string(text)) {
				t.Fatal("session column stores request detail:", columns[i])
			}
		}
	}
	if err = stored.Err(); err != nil {
		t.Fatal(err)
	}
	var audits string
	if err = f.db.QueryRowContext(t.Context(), "SELECT IFNULL(GROUP_CONCAT(CAST(metadata AS CHAR)),'') FROM auth_audits WHERE actor_id=? OR target_id=?", other.User.ID, other.User.ID).Scan(&audits); err != nil {
		t.Fatal(err)
	}
	if leaks(audits) || strings.Contains(audits, "Chrome") || strings.Contains(audits, "macOS") {
		t.Fatal("audit entries carry the session label or request detail:", audits)
	}
}

// Card #568: a conversation notice names its thread for the customer who owns
// it and for staff; never another customer's thread, and never for boosters.
func TestActivityNoticeSubjectsStayWithTheirReaders(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	buyerToken, buyer := f.auth.login(t, "subject-buyer@example.test")
	_, other := f.auth.login(t, "subject-other@example.test")
	_, pendingAdmin := f.auth.staffLogin(t, "subject-admin@example.test", identity.RoleAdmin)
	_, _, adminToken, admin := f.auth.enrollToken(t, pendingAdmin)
	_, pendingBooster := f.auth.staffLogin(t, "subject-booster@example.test", identity.RoleBooster)
	_, _, boosterToken, booster := f.auth.enrollToken(t, pendingBooster)

	thread := func(owner, subject string) string {
		t.Helper()
		row, err := f.auth.client.Conversation.Create().SetUserID(owner).SetKind(conversation.KindPresales).
			SetSubject(subject).SetRequestKey(uuid.NewString()).SetRequestHash("synthetic").SetCreatedBy(owner).Save(ctx)
		if err != nil {
			t.Fatal(err)
		}
		return row.ID
	}
	own := thread(buyer.User.ID, "Own synthetic thread")
	foreign := thread(other.User.ID, "Another customer's thread")
	tx, err := f.auth.client.Tx(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for _, s := range []struct{ user, resource, kind string }{
		{buyer.User.ID, own, "conversation_customer"},
		// A notice that points at someone else's thread never reveals its subject.
		{buyer.User.ID, foreign, "conversation_customer"},
		{buyer.User.ID, uuid.NewString(), "order_customer"},
		{admin.User.ID, foreign, "conversation_staff"},
		{booster.User.ID, own, "coordination_booster"},
	} {
		if err = notifications.Enqueue(ctx, tx, s.user, s.resource, uuid.NewString(), s.kind, time.Now()); err != nil {
			t.Fatal(err)
		}
	}
	if err = tx.Commit(); err != nil {
		t.Fatal(err)
	}
	store, err := notifications.New(f.auth.client, f.auth.service, "http://localhost")
	if err != nil {
		t.Fatal(err)
	}
	server := mediaServer(t, f.auth, store.Register)
	notice := contractSchema(t, "ActivityNotice")
	subjects := func(portal identity.Portal, token string) map[string]string {
		t.Helper()
		// /me routes are shared: staff portals name themselves, as the proxy does.
		headers := map[string]string{}
		if portal != identity.PortalCustomer {
			headers["X-Playora-Portal"] = string(portal)
		}
		got := newPortalClient(t, server, portal, token).do(http.MethodGet, "/api/v1/me/notifications", nil, "", headers)
		if got.status != http.StatusOK {
			t.Fatal(portal, got.status, string(got.body))
		}
		var raw struct{ Notifications []any }
		if err := json.Unmarshal(got.body, &raw); err != nil {
			t.Fatal(err)
		}
		for _, row := range raw.Notifications {
			if err := notice.Validate(row); err != nil {
				t.Fatal("notice breaks the contract", err)
			}
		}
		out := map[string]string{}
		for _, row := range decodeJSON[notifications.Listing](t, got).Notifications {
			out[strings.TrimPrefix(row.Href, "/admin")] += row.Subject + "|"
		}
		return out
	}
	customer := subjects(identity.PortalCustomer, buyerToken)
	if customer["/support/"+own] != "Own synthetic thread|" || customer["/support/"+foreign] != "|" || len(customer) != 3 {
		t.Fatal("customer subjects", customer)
	}
	if staff := subjects(identity.PortalAdmin, adminToken); staff["/support/"+foreign] != "Another customer's thread|" {
		t.Fatal("staff subjects", staff)
	}
	for href, subject := range subjects(identity.PortalBooster, boosterToken) {
		if subject != "|" {
			t.Fatal("booster notice carries a subject", href, subject)
		}
	}
}
