//go:build integration

package integration

import (
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
)

// Card #570: migration 66 records when the owner last saved wallet settings.
func TestWalletSettingsSaveTimeMigrationStartupReadiness(t *testing.T) {
	ctx := t.Context()
	db := testDB(t)
	r := runner(t, db)
	if err := r.Apply(ctx, 65); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("the previous schema must not start this application")
	}
	if err := r.Apply(ctx, 66); err != nil {
		t.Fatal(err)
	}
	var saved any
	if err := db.QueryRowContext(ctx, "SELECT updated_at FROM wallet_settings WHERE id=1").Scan(&saved); err != nil || saved != nil {
		t.Fatal("existing settings must not get an invented save time:", saved, err)
	}
	// Refused at schema 66 itself, where migration 66 is the newest applied.
	if err := r.Down(ctx, 1); err == nil || !strings.Contains(err.Error(), "wallet settings save time is forward-only") {
		t.Fatal("wallet settings save time rollback must be refused:", err)
	}
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal("migrated wallet settings must pass actual API/worker startup readiness:", err)
	}
	executeSQL(t, db, "ALTER TABLE wallet_settings MODIFY COLUMN updated_at VARCHAR(32) NULL")
	if err := database.Ready(ctx, db); err == nil || !strings.Contains(err.Error(), "wallet_settings.updated_at") {
		t.Fatal("readiness must still reject schema drift:", err)
	}
}
