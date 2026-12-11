//go:build integration

package integration

import (
	"database/sql"
	"errors"
	"fmt"
	"maps"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/conversations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
)

// sortTimes gives row i three times with many ties, so the ID must break them.
func sortTimes(base time.Time, i int) (created, updated, changed time.Time) {
	return base.Add(time.Duration(i/3) * time.Minute), base.Add(time.Duration(i*7%20) * time.Minute), base.Add(time.Duration(i*11%15) * time.Minute)
}

type sortedRow struct {
	id string
	at time.Time
	// On a waiting sort rows group by rank first: open orders 0, closed 1;
	// open threads 0, waiting on the customer 1, resolved 2.
	rank int
}

// wantOrder is the stable order the API promises: by rank, then
// the column, then the ID. On waiting, "desc" (longest wait) is the oldest time.
func wantOrder(rows []sortedRow, key, dir string) []string {
	ascending := (dir == "asc") != (key == "waiting")
	slices.SortFunc(rows, func(a, b sortedRow) int {
		if a.rank != b.rank {
			return a.rank - b.rank
		}
		order := a.at.Compare(b.at)
		if order == 0 {
			order = strings.Compare(a.id, b.id)
		}
		if !ascending {
			order = -order
		}
		return order
	})
	ids := make([]string, 0, len(rows))
	for _, row := range rows {
		ids = append(ids, row.id)
	}
	return ids
}

// Card #150: staff order sorts on created, updated and waiting, both ways,
// page through every row exactly once in a stable order.
func TestStaffOrderServerSortKeysAndStableCursor(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	db := f.auth.db
	seed := f.create(t, "custom")
	columns := []string{}
	rows, err := db.QueryContext(ctx, "SELECT column_name FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='orders' ORDER BY ordinal_position")
	if err != nil {
		t.Fatal(err)
	}
	defer func() {
		if closeErr := rows.Close(); closeErr != nil {
			t.Error(closeErr)
		}
	}()
	for rows.Next() {
		var name string
		if err = rows.Scan(&name); err != nil {
			t.Fatal(err)
		}
		columns = append(columns, name)
	}
	if err = rows.Err(); err != nil {
		t.Fatal(err)
	}
	selected := make([]string, 0, len(columns))
	for _, name := range columns {
		if name == "id" || name == "request_key" {
			selected = append(selected, "?")
		} else {
			selected = append(selected, name)
		}
	}
	// #nosec G202 -- column names come from information_schema of the isolated test database, not from input.
	clone := "INSERT INTO orders (" + strings.Join(columns, ",") + ") SELECT " + strings.Join(selected, ",") + " FROM orders WHERE id=?"
	base := time.Date(2026, 12, 1, 9, 0, 0, 0, time.UTC)
	ids := []string{seed.Order.ID}
	for range 53 {
		id := uuid.NewString()
		args := []any{}
		for _, name := range columns {
			if name == "id" || name == "request_key" {
				args = append(args, map[bool]string{true: id, false: uuid.NewString()}[name == "id"])
			}
		}
		if _, err = db.ExecContext(ctx, clone, append(args, seed.Order.ID)...); err != nil {
			t.Fatal(err)
		}
		ids = append(ids, id)
	}
	byKey := map[string][]sortedRow{}
	paid, lastPaid := 0, time.Time{}
	for i, id := range ids {
		created, updated, changed := sortTimes(base, i)
		state := []string{"submitted", "completed", "queued", "cancelled", "in_progress", "rejected", "expired"}[i%7]
		if _, err = db.ExecContext(ctx, "UPDATE orders SET created_at=?, updated_at=?, state_changed_at=?, state=? WHERE id=?", created, updated, changed, state, id); err != nil {
			t.Fatal(err)
		}
		// Card #150: the directory counts paid orders only. Completed orders
		// are paid; cancelled, rejected and expired ones paid too but are out.
		if slices.Contains([]string{"completed", "cancelled", "rejected", "expired"}, state) {
			contract := uuid.NewString()
			insertBare(t, db, "order_contracts", map[string]any{"id": contract, "order_id": id, "active_order_id": id, "user_id": f.buyer.User.ID, "payment_state": "settled"})
			if _, err = db.ExecContext(ctx, "UPDATE orders SET current_contract=? WHERE id=?", contract, id); err != nil {
				t.Fatal(err)
			}
		}
		if state == "completed" {
			paid++
			lastPaid = created
		}
		// Open orders whose contract is unpaid or no longer active never count.
		if state == "queued" || state == "in_progress" {
			contract := uuid.NewString()
			fields := map[string]any{"id": contract, "order_id": id, "user_id": f.buyer.User.ID, "payment_state": "awaiting_payment", "active_order_id": id}
			if state == "in_progress" {
				fields["payment_state"], fields["active_order_id"] = "settled", nil
			}
			insertBare(t, db, "order_contracts", fields)
			if _, err = db.ExecContext(ctx, "UPDATE orders SET current_contract=? WHERE id=?", contract, id); err != nil {
				t.Fatal(err)
			}
		}
		closed := slices.Contains([]string{"completed", "cancelled", "rejected", "expired"}, state)
		byKey["created"] = append(byKey["created"], sortedRow{id, created, 0})
		byKey["updated"] = append(byKey["updated"], sortedRow{id, updated, 0})
		byKey["waiting"] = append(byKey["waiting"], sortedRow{id, changed, map[bool]int{true: 1}[closed]})
	}
	for _, key := range []string{"created", "updated", "waiting"} {
		for _, dir := range []string{"asc", "desc"} {
			want := wantOrder(slices.Clone(byKey[key]), key, dir)
			got := []string{}
			cursor := ""
			for page := 0; ; page++ {
				listing, e := f.store.List(ctx, f.admin, true, cursor, "", "", orders.Filters{Sort: key, Dir: dir})
				if e != nil || page > 3 {
					t.Fatal(key, dir, "page", page, e)
				}
				for _, item := range listing.Orders {
					got = append(got, item.ID)
					if item.Staff == nil || item.Staff.StateChangedAt.IsZero() {
						t.Fatal("staff list lacks the state change time")
					}
				}
				if cursor = listing.Next; cursor == "" {
					break
				}
			}
			if !slices.Equal(got, want) {
				t.Fatalf("%s %s: unstable or wrong order across pages", key, dir)
			}
		}
	}
	// The default stays newest created first.
	first, err := f.store.List(ctx, f.admin, true, "", "", "", orders.Filters{})
	if err != nil || first.Orders[0].ID != wantOrder(slices.Clone(byKey["created"]), "created", "desc")[0] {
		t.Fatal("default order changed", err)
	}
	for _, bad := range []orders.Filters{{Sort: "total"}, {Dir: "sideways"}} {
		if _, err = f.store.List(ctx, f.admin, true, "", "", "", bad); !errors.Is(err, orders.ErrConflict) {
			t.Fatal("unknown sort accepted", bad, err)
		}
	}
	if _, err = f.store.List(ctx, f.buyer, false, "", "", "", orders.Filters{Sort: "waiting"}); err == nil {
		t.Fatal("a customer chose a staff sort")
	}
	// Card #150 (owner, 12 December 2026): the customer directory counts paid
	// orders only and dates the latest of those, not the newest unpaid one.
	page, err := f.auth.service.Directory(ctx, f.admin, identity.UserQuery{Portal: "customer", Search: f.buyer.User.Email})
	if paid == 0 || !lastPaid.Before(base.Add(17*time.Minute)) {
		t.Fatal("fixture: the newest order must be unpaid", paid, lastPaid)
	}
	if err != nil || len(page.Users) != 1 || page.Users[0].OrderCount == nil || *page.Users[0].OrderCount != paid || page.Users[0].LastOrderAt == nil || !page.Users[0].LastOrderAt.Equal(lastPaid) {
		t.Fatal("customer order activity", err, page.Users)
	}
	other, err := f.auth.service.Directory(ctx, f.admin, identity.UserQuery{Portal: "customer", Search: f.other.User.Email})
	if err != nil || len(other.Users) != 1 || other.Users[0].OrderCount == nil || *other.Users[0].OrderCount != 0 || other.Users[0].LastOrderAt != nil {
		t.Fatal("a customer without orders", err)
	}
	staff, err := f.auth.service.Directory(ctx, f.admin, identity.UserQuery{Portal: "admin"})
	if err != nil || len(staff.Users) == 0 || staff.Users[0].OrderCount != nil {
		t.Fatal("staff rows carry customer order activity", err)
	}
}

// Card #150: a state change, and only a state change, moves state_changed_at.
func TestStateChangeTimesFollowOrderAndConversationStates(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	detail := f.create(t, "custom")
	row, err := f.auth.client.Order.Get(ctx, detail.Order.ID)
	if err != nil || !row.StateChangedAt.Equal(row.CreatedAt) {
		t.Fatal("a new order entered its state when it was created", err)
	}
	f.auth.clock.Add(60)
	if _, err = f.store.IssueQuote(ctx, f.admin, detail.Order.ID, f.quote(detail)); err != nil {
		t.Fatal(err)
	}
	if row, err = f.auth.client.Order.Get(ctx, detail.Order.ID); err != nil || row.State != "quoted" || !row.StateChangedAt.Equal(f.now()) {
		t.Fatal("quoting did not stamp the state change", err)
	}
	store := supportStore(f)
	thread, err := store.Create(ctx, f.buyer, false, conversations.CreateInput{RequestKey: uuid.NewString(), Kind: "presales", Subject: "Waiting time"})
	if err != nil {
		t.Fatal(err)
	}
	f.auth.clock.Add(60)
	if _, err = store.Send(ctx, f.admin, thread.ID, true, conversations.SendInput{RequestKey: uuid.NewString(), Body: "Staff answer", Visibility: "public"}); err != nil {
		t.Fatal(err)
	}
	answered := f.now()
	f.auth.clock.Add(60)
	if _, err = store.Send(ctx, f.admin, thread.ID, true, conversations.SendInput{RequestKey: uuid.NewString(), Body: "Staff follow-up", Visibility: "public"}); err != nil {
		t.Fatal(err)
	}
	listing, err := store.List(ctx, f.admin, true, conversations.ListFilters{Search: thread.ID})
	if err != nil || len(listing.Conversations) != 1 || listing.Conversations[0].State != "waiting" || listing.Conversations[0].StateChangedAt == nil || !listing.Conversations[0].StateChangedAt.Equal(answered) {
		t.Fatal("a second message in the same state moved the waiting time", err)
	}
	customer, err := store.List(ctx, f.buyer, false, conversations.ListFilters{Search: thread.ID})
	if err != nil || len(customer.Conversations) != 1 || customer.Conversations[0].StateChangedAt != nil || customer.Conversations[0].AssignedName != "" {
		t.Fatal("customer list carries staff-only fields", err)
	}
}

// Card #150: staff conversations sort on updated and waiting, both ways,
// with a stable cursor; customers cannot pick a staff sort.
func TestStaffConversationServerSortAndStableCursor(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	store := supportStore(f)
	base := time.Date(2026, 12, 1, 9, 0, 0, 0, time.UTC)
	byKey := map[string][]sortedRow{}
	for i := range 53 {
		value, err := store.Create(ctx, f.buyer, false, conversations.CreateInput{RequestKey: uuid.NewString(), Kind: "presales", Subject: fmt.Sprintf("Sort record %d", i)})
		if err != nil {
			t.Fatal(err)
		}
		_, updated, changed := sortTimes(base, i)
		state := []string{"open", "waiting", "resolved"}[i%3]
		if _, err = f.auth.db.ExecContext(ctx, "UPDATE conversations SET updated_at=?, state_changed_at=?, state=? WHERE id=?", updated, changed, state, value.ID); err != nil {
			t.Fatal(err)
		}
		byKey["updated"] = append(byKey["updated"], sortedRow{value.ID, updated, 0})
		byKey["waiting"] = append(byKey["waiting"], sortedRow{value.ID, changed, slices.Index([]string{"open", "waiting", "resolved"}, state)})
	}
	for _, key := range []string{"updated", "waiting"} {
		for _, dir := range []string{"asc", "desc"} {
			want := wantOrder(slices.Clone(byKey[key]), key, dir)
			got := []string{}
			after := ""
			for page := 0; ; page++ {
				listing, err := store.List(ctx, f.admin, true, conversations.ListFilters{After: after, Kind: "presales", Sort: key, Dir: dir})
				if err != nil || page > 3 {
					t.Fatal(key, dir, page, err)
				}
				for _, item := range listing.Conversations {
					got = append(got, item.ID)
				}
				if after = listing.Next; after == "" {
					break
				}
			}
			if !slices.Equal(got, want) {
				t.Fatalf("%s %s: unstable or wrong order across pages", key, dir)
			}
			// An old UUID bookmark resumes in the same sort.
			legacy, err := store.List(ctx, f.admin, true, conversations.ListFilters{After: want[49], Kind: "presales", Sort: key, Dir: dir})
			if err != nil || len(legacy.Conversations) != 3 || legacy.Conversations[0].ID != want[50] {
				t.Fatal("legacy cursor in a staff sort", key, dir, err)
			}
		}
	}
	if _, err := store.List(ctx, f.buyer, false, conversations.ListFilters{Sort: "waiting"}); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("a customer chose a staff sort", err)
	}
	if _, err := store.List(ctx, f.admin, true, conversations.ListFilters{Sort: "subject"}); !errors.Is(err, conversations.ErrConflict) {
		t.Fatal("unknown sort accepted", err)
	}
}

// Card #150: migration 64 adds the state change times; an older schema
// cannot start this application, and the change is forward-only.
func TestStateChangedAtMigrationStartupReadiness(t *testing.T) {
	ctx := t.Context()
	db := testDB(t)
	r := runner(t, db)
	if err := r.Apply(ctx, 63); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("schema63 must not start a schema64 application")
	}
	// Rows written before 64 take their state change time from the backfill.
	orderAt, publicAt := time.Date(2026, 11, 2, 8, 0, 0, 0, time.UTC), time.Date(2026, 11, 3, 9, 0, 0, 0, time.UTC)
	orderID, threadID := uuid.NewString(), uuid.NewString()
	insertBare(t, db, "orders", map[string]any{"id": orderID, "updated_at": orderAt})
	insertBare(t, db, "conversations", map[string]any{"id": threadID, "public_updated_at": publicAt, "updated_at": publicAt.Add(time.Hour)})
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	var orderChanged, threadChanged time.Time
	if err := db.QueryRowContext(ctx, "SELECT state_changed_at FROM orders WHERE id=?", orderID).Scan(&orderChanged); err != nil || !orderChanged.Equal(orderAt) {
		t.Fatal("order backfill must copy updated_at:", orderChanged, err)
	}
	if err := db.QueryRowContext(ctx, "SELECT state_changed_at FROM conversations WHERE id=?", threadID).Scan(&threadChanged); err != nil || !threadChanged.Equal(publicAt) {
		t.Fatal("conversation backfill must copy public_updated_at:", threadChanged, err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal("migrated state change times must pass actual API/worker startup readiness:", err)
	}
	if err := r.Down(ctx, 1); err == nil || !strings.Contains(err.Error(), "forward-only") {
		t.Fatal("state change times rollback must be refused:", err)
	}
	if _, err := db.ExecContext(ctx, "DROP INDEX order_state_age ON orders"); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil || !strings.Contains(err.Error(), "report indexes are missing") {
		t.Fatal("readiness must reject a missing sort index:", err)
	}
}

// insertBare writes one row with the given values and a placeholder for every
// other column that has no default, so an old schema can hold a row.
func insertBare(t *testing.T, db *sql.DB, table string, set map[string]any) {
	t.Helper()
	rows, err := db.QueryContext(t.Context(), "SELECT column_name, data_type, column_type FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=? AND is_nullable='NO' AND column_default IS NULL AND extra NOT LIKE '%auto_increment%'", table)
	if err != nil {
		t.Fatal(err)
	}
	defer func() {
		if closeErr := rows.Close(); closeErr != nil {
			t.Error(closeErr)
		}
	}()
	values := map[string]any{}
	for rows.Next() {
		var name, kind, full string
		if err = rows.Scan(&name, &kind, &full); err != nil {
			t.Fatal(err)
		}
		switch kind {
		case "enum":
			values[name] = strings.Trim(strings.Split(strings.TrimSuffix(strings.TrimPrefix(full, "enum("), ")"), ",")[0], "'")
		case "json":
			values[name] = "{}"
		case "datetime", "timestamp":
			values[name] = time.Date(2026, 11, 1, 0, 0, 0, 0, time.UTC)
		case "varchar", "char", "text", "longtext", "mediumtext":
			values[name] = uuid.NewString()[:8]
		default:
			values[name] = 0
		}
	}
	if err = rows.Err(); err != nil {
		t.Fatal(err)
	}
	maps.Copy(values, set)
	names, args := []string{}, []any{}
	for name, value := range values {
		names, args = append(names, "`"+name+"`"), append(args, value)
	}
	// #nosec G202 -- the table name is a test literal and column names come from information_schema or the caller's literal map keys, not from input.
	if _, err = db.ExecContext(t.Context(), "INSERT INTO "+table+" ("+strings.Join(names, ",")+") VALUES ("+strings.TrimSuffix(strings.Repeat("?,", len(names)), ",")+")", args...); err != nil {
		t.Fatal(table, err)
	}
}
