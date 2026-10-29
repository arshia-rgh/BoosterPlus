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
