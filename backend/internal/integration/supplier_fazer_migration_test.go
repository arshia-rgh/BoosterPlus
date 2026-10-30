//go:build integration

package integration

import (
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
)

func TestSupplierFazerRecoveryMigrationKeepsOldAttemptsReadOnly(t *testing.T) {
	db := testDB(t)
	r := runner(t, db)
	ctx := t.Context()
	if err := r.Apply(ctx, 56); err != nil {
		t.Fatal(err)
	}
	executeSQL(t, db, "INSERT INTO supplier_native_attempts (id,purchase_id,merchant_id,request_secret_id,request_digest,created_at,updated_at) VALUES ('native-old','purchase-old',?,'secret-old',?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6))", strings.Repeat("a", 64), strings.Repeat("b", 64))
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("old schema accepted by new worker")
	}
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal(err)
	}
	var allowed bool
	var count int
	var last any
	if err := db.QueryRowContext(ctx, "SELECT replay_allowed,replay_count,last_replay_at FROM supplier_native_attempts WHERE id='native-old'").Scan(&allowed, &count, &last); err != nil {
		t.Fatal(err)
	}
	if allowed || count != 0 || last != nil {
		t.Fatal("migration authorized old attempt replay")
	}
	if err := r.Down(ctx, 1); err == nil || !strings.Contains(err.Error(), "forward-only") {
		t.Fatal("recovery fences destructively rolled back", err)
	}
}

// Migration58 marks every obligation whose create was ever claimed (including
// one reset by the retired staff retry) and removes all replay authority,
// while unclaimed and preflight-only obligations stay unmarked.
func TestSupplierSingleSubmissionMigrationBackfillsClaims(t *testing.T) {
	db := testDB(t)
	r := runner(t, db)
	ctx := t.Context()
	if err := r.Apply(ctx, 57); err != nil {
		t.Fatal(err)
	}
	insert := "INSERT INTO supplier_purchases (id,order_id,contract_id,user_id,connection_id,merchant_id,product,offer_id,quantity,maximum_cost,amount_minor,input_secret_id,state,post_claimed,next_check,created_at,updated_at) VALUES (?,?,?,'user','nexus-production','m','{}','default','1','1','100','secret',?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),UTC_TIMESTAMP(6))"
	for _, row := range []struct {
		id, state string
		claimed   bool
	}{{"claimed", "pending", true}, {"reset", "checking", false}, {"preflight", "held", false}, {"unpaid", "awaiting_payment", false}} {
		executeSQL(t, db, insert, row.id, "order-"+row.id, "contract-"+row.id, row.state, row.claimed)
	}
	attempt := "INSERT INTO supplier_attempts (id,purchase_id,connection_id,number,state,created_at,updated_at) VALUES (?,?,'nexus-production',?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6))"
	executeSQL(t, db, attempt, "a-reset-1", "reset", 1, "rejected")
	executeSQL(t, db, attempt, "a-reset-2", "reset", 2, "prepared")
	executeSQL(t, db, attempt, "a-preflight", "preflight", 1, "preflight_failed")
	executeSQL(t, db, attempt, "a-unpaid", "unpaid", 1, "prepared")
	executeSQL(t, db, "INSERT INTO supplier_native_attempts (id,purchase_id,merchant_id,request_secret_id,request_digest,replay_allowed,created_at,updated_at) VALUES ('native-live','claimed','m','s',?,TRUE,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6))", strings.Repeat("c", 64))
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	for id, want := range map[string]bool{"claimed": true, "reset": true, "preflight": false, "unpaid": false} {
		var marked bool
		if err := db.QueryRowContext(ctx, "SELECT create_claimed_at IS NOT NULL FROM supplier_purchases WHERE id=?", id).Scan(&marked); err != nil {
			t.Fatal(err)
		}
		if marked != want {
			t.Fatal("create claim backfill wrong", id, marked)
		}
	}
	var allowed bool
	if err := db.QueryRowContext(ctx, "SELECT replay_allowed FROM supplier_native_attempts WHERE id='native-live'").Scan(&allowed); err != nil || allowed {
		t.Fatal("replay authority survived migration", err)
	}
	if err := r.Down(ctx, 1); err == nil || !strings.Contains(err.Error(), "forward-only") {
		t.Fatal("single-submission fences destructively rolled back", err)
	}
}
