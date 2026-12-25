//go:build integration

package integration

import (
	"io"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/go-sql-driver/mysql"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/cli"
)

// A long statement on a large table must finish in `db migrate up`, while the
// connection of the API, the worker and the other commands still gives up.
func TestMigrationOutlastsTheOrdinaryStatementLimit(t *testing.T) {
	t.Parallel()
	db := testDB(t)
	cfg, err := mysql.ParseDSN(os.Getenv("TEST_DATABASE_DSN"))
	if err != nil {
		t.Fatal("invalid test database DSN")
	}
	if nameErr := db.QueryRowContext(t.Context(), "SELECT DATABASE()").Scan(&cfg.DBName); nameErr != nil {
		t.Fatal(nameErr)
	}
	directory := t.TempDir()
	if writeErr := os.WriteFile(filepath.Join(directory, "000001_slow.sql"), []byte("-- +goose NO TRANSACTION\n-- +goose Up\nDO SLEEP(12);\n-- +goose Down\nDO 0;\n"), 0o600); writeErr != nil {
		t.Fatal(writeErr)
	}
	ordinary := make(chan time.Duration, 1)
	started := time.Now()
	go func() {
		if _, execErr := db.ExecContext(t.Context(), "DO SLEEP(12)"); execErr == nil {
			t.Error("the ordinary connection waited for the whole statement")
		}
		ordinary <- time.Since(started)
	}()
	command := cli.New(io.Discard, func(name string) string {
		return map[string]string{"MIGRATION_DATABASE_DSN": cfg.FormatDSN(), "APP_ENV": "test"}[name]
	})
	command.SetArgs([]string{"db", "migrate", "up", "--dir", directory})
	migrateErr := command.ExecuteContext(t.Context())
	if elapsed := time.Since(started); migrateErr != nil || elapsed < 12*time.Second {
		t.Fatalf("migration after %s: %v", elapsed, migrateErr)
	}
	if waited := <-ordinary; waited < 9*time.Second || waited > 11500*time.Millisecond {
		t.Fatalf("the ordinary connection gave up after %s, expected about 10 seconds", waited)
	}
	var state string
	if stateErr := db.QueryRowContext(t.Context(), "SELECT state FROM schema_migration_journal WHERE version=1").Scan(&state); stateErr != nil || state != "applied" {
		t.Fatalf("journal state %q: %v", state, stateErr)
	}
}
