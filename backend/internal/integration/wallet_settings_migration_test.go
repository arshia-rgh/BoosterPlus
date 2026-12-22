//go:build integration

package integration

import (
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
)

// Card #570: the newest migration records when the owner last saved wallet
// settings. Versions derive from SchemaVersion so a renumber needs no edit here.
func TestWalletSettingsSaveTimeMigrationStartupReadiness(t *testing.T) {
	ctx := t.Context()
	db := testDB(t)
	r := runner(t, db)
	if name := r.Files()[database.SchemaVersion-1].Name; !strings.HasSuffix(name, "_wallet_settings_updated_at.sql") {
		t.Fatal("wallet settings save time is no longer the newest migration; update this test:", name)
	}
	if err := r.Apply(ctx, database.SchemaVersion-1); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("the previous schema must not start this application")
	}
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal("migrated wallet settings must pass actual API/worker startup readiness:", err)
	}
	var saved any
	if err := db.QueryRowContext(ctx, "SELECT updated_at FROM wallet_settings WHERE id=1").Scan(&saved); err != nil || saved != nil {
		t.Fatal("existing settings must not get an invented save time:", saved, err)
	}
	if err := r.Down(ctx, 1); err == nil || !strings.Contains(err.Error(), "forward-only") {
		t.Fatal("wallet settings save time rollback must be refused:", err)
	}
	executeSQL(t, db, "ALTER TABLE wallet_settings MODIFY COLUMN updated_at VARCHAR(32) NULL")
	if err := database.Ready(ctx, db); err == nil || !strings.Contains(err.Error(), "wallet_settings.updated_at") {
		t.Fatal("readiness must still reject schema drift:", err)
	}
}
