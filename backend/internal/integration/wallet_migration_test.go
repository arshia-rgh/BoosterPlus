//go:build integration

package integration

import (
	"database/sql"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
)

func TestWalletSourceMigrationPreservesCashHistoryAndLegacyAssignments(t *testing.T) {
	ctx := t.Context()
	db := testDB(t)
	migration := runner(t, db)
	if err := migration.Apply(ctx, 59); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("schema59 started schema60 application")
	}
	user, entry, work, orderID, booster := uuid.NewString(), uuid.NewString(), uuid.NewString(), uuid.NewString(), uuid.NewString()
	at := time.Now().UTC().Truncate(time.Microsecond)
	if _, err := db.ExecContext(ctx, "INSERT INTO wallets(user_id,available_minor,held_minor) VALUES (?,600,400)", user); err != nil {
		t.Fatal(err)
	}
	if _, err := db.ExecContext(ctx, "INSERT INTO wallet_entries(id,user_id,kind,reference_id,order_id,available_delta,held_delta,created_at) VALUES (?,?,'topup',?,'',1000,0,?),(?,?,'withdrawal_hold',?,'',-400,400,?)", entry, user, uuid.NewString(), at, uuid.NewString(), user, uuid.NewString(), at); err != nil {
		t.Fatal(err)
	}
	if _, err := db.ExecContext(ctx, "INSERT INTO fulfillments(id,order_id,assigned_id,mode,current_note,answers,created_at,updated_at) VALUES (?,?,?,'solo','Historical accepted work',JSON_OBJECT(),?,?)", work, orderID, booster, at, at); err != nil {
		t.Fatal(err)
	}
	if err := migration.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal("migration60 fails actual runtime readiness", err)
	}
	var cash, held, promo, version int64
	if err := db.QueryRowContext(ctx, "SELECT available_minor,held_minor,promo_minor,version FROM wallets WHERE user_id=?", user).Scan(&cash, &held, &promo, &version); err != nil || cash != 600 || held != 400 || promo != 0 || version != 1 {
		t.Fatal("migration reclassified or changed historic funds", cash, held, promo, version, err)
	}
	var afterCash, afterHeld, afterPromo, sequence sql.NullInt64
	if err := db.QueryRowContext(ctx, "SELECT promo_delta,cash_after_minor,held_after_minor,promo_after_minor,sequence FROM wallet_entries WHERE id=?", entry).Scan(&promo, &afterCash, &afterHeld, &afterPromo, &sequence); err != nil || promo != 0 || afterCash.Valid || afterHeld.Valid || afterPromo.Valid || sequence.Valid {
		t.Fatal("migration invented historical sources or running balances", err)
	}
	var count int
	if err := db.QueryRowContext(ctx, "SELECT COUNT(*) FROM booster_legacy_assignments WHERE order_id=?", orderID).Scan(&count); err != nil || count != 1 {
		t.Fatal("legacy work lost its explicit migration marker", count, err)
	}
	if err := db.QueryRowContext(ctx, "SELECT (SELECT COUNT(*) FROM wallet_grants)+(SELECT COUNT(*) FROM wallet_entry_sources)+(SELECT COUNT(*) FROM booster_pay_assignments)+(SELECT COUNT(*) FROM booster_pay_agreements)+(SELECT COUNT(*) FROM booster_pay_releases)").Scan(&count); err != nil || count != 0 {
		t.Fatal("migration inferred a historical grant, source or pay agreement", count, err)
	}
}
