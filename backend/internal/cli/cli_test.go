package cli_test

import (
	"bytes"
	"fmt"
	"os"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/cli"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/migrate"
)

func TestOfflineCommands(t *testing.T) {
	t.Parallel()
	for _, args := range [][]string{{"version"}, {"db", "migrate", "validate"}} {
		t.Run(strings.Join(args, " "), func(t *testing.T) {
			t.Parallel()
			var output bytes.Buffer
			command := cli.New(&output, func(string) string { return "" })
			command.SetArgs(args)
			if err := command.ExecuteContext(t.Context()); err != nil {
				t.Fatal(err)
			}
			if output.Len() == 0 {
				t.Fatal("missing command output")
			}
		})
	}
}

func TestDestructiveAndInvalidCommandsFailBeforeDatabaseAccess(t *testing.T) {
	t.Parallel()
	for _, args := range [][]string{{"db", "migrate", "down", "--steps", "1"}, {"db", "migrate", "create", "../../unsafe"}, {"db", "migrate", "up", "unexpected"}, {"coupons", "over-limit", "unexpected"}, {"coupons", "over-limit"}, {"home-views", "unexpected"}, {"home-views"}} {
		var output bytes.Buffer
		command := cli.New(&output, func(string) string { return "production" })
		command.SetArgs(args)
		if err := command.ExecuteContext(t.Context()); err == nil {
			t.Fatalf("unsafe args accepted: %v", args)
		}
	}
}

func TestShopRunsNeedAnOperatorAndReviewedIDs(t *testing.T) {
	t.Parallel()
	for _, name := range []string{"update-terms", "retire-provider"} {
		for want, args := range map[string][]string{"--operator is required": {"shop", name}, "--execute requires --ids from a reviewed report": {"shop", name, "--operator", "test", "--execute"}} {
			var output bytes.Buffer
			command := cli.New(&output, func(string) string { return "production" })
			command.SetArgs(args)
			if err := command.ExecuteContext(t.Context()); err == nil || err.Error() != want {
				t.Fatal("run not refused by its own check", args, err)
			}
		}
	}
}

func TestCreatedMigrationIsForwardOnlyAndLoads(t *testing.T) {
	t.Parallel()
	directory := t.TempDir()
	if err := os.WriteFile(directory+"/000001_first.sql", []byte("-- +goose NO TRANSACTION\n-- +goose Up\nSELECT 1;\n-- +goose Down\nSELECT 1;\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	root, openErr := os.OpenRoot(directory)
	if openErr != nil {
		t.Fatal(openErr)
	}
	t.Cleanup(func() {
		if err := root.Close(); err != nil {
			t.Error(err)
		}
	})
	for i, name := range []string{"second", "third"} {
		var output bytes.Buffer
		command := cli.New(&output, func(string) string { return "" })
		command.SetArgs([]string{"db", "migrate", "create", name, "--dir", directory})
		if err := command.ExecuteContext(t.Context()); err != nil {
			t.Fatal("a completed migration must not break the next command:", err)
		}
		if _, err := migrate.Load(os.DirFS(directory)); err == nil || !strings.Contains(err.Error(), "scaffold") {
			t.Fatal("an unfinished forward-only reason must be refused:", err)
		}
		created := fmt.Sprintf("%06d_%s.sql", i+2, name)
		data, err := root.ReadFile(created)
		if err != nil {
			t.Fatal(err)
		}
		if err := root.WriteFile(created, []byte(strings.Replace(string(data), migrate.ScaffoldReason, name+" is forward-only", 1)), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	files, err := migrate.Load(os.DirFS(directory))
	if err != nil || len(files) != 3 || files[2].ForwardOnly == "" {
		t.Fatal("created migrations must load with the forward-only marker:", files, err)
	}
}
