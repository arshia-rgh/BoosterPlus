package migrate_test

import (
	"testing"
	"testing/fstest"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/migrate"
	"github.com/arshia-rgh/BoosterPlus/backend/migration"
)

func TestPackagedMigrations(t *testing.T) {
	t.Parallel()
	files, err := migrate.Load(migration.Files)
	if err != nil {
		t.Fatal(err)
	}
	if len(files) != 61 || len(files[0].Checksum) != 64 {
		t.Fatalf("unexpected manifest: %+v", files)
	}
	if len(files) != database.SchemaVersion {
		t.Fatal("runtime readiness version must match the packaged migration manifest")
	}
	// Every migration from 52 on is forward-only; 45-47 carry the same marker.
	// A reversible migration after 61 must change this rule deliberately.
	for _, file := range files {
		want := file.Version >= 45 && file.Version <= 47 || file.Version >= 52
		if (file.ForwardOnly != "") != want {
			t.Errorf("%s forward-only marker = %q", file.Name, file.ForwardOnly)
		}
	}
}

func TestForwardOnlyMarker(t *testing.T) {
	t.Parallel()
	files, err := migrate.Load(fstest.MapFS{"000001_a.sql": {Data: []byte("-- +goose NO TRANSACTION\n-- +goose Up\nSELECT 1;\n-- +goose Down\n-- why\nSIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='ledger is forward-only';\n")}})
	if err != nil || files[0].ForwardOnly != "ledger is forward-only" {
		t.Fatal(files, err)
	}
	// Whole-line comments may mention the keywords; a lowercase marker is still the marker.
	files, err = migrate.Load(fstest.MapFS{"000001_a.sql": {Data: []byte("-- +goose NO TRANSACTION\n-- +goose Up\nSELECT 1;\n-- +goose Down\n-- never run a batch on this table; see SIGNAL SQLSTATE notes\nsignal sqlstate '45000' set message_text = 'kept';\n")}})
	if err != nil || files[0].ForwardOnly != "kept" {
		t.Fatal(files, err)
	}
}

func TestRejectInvalidMigrationManifests(t *testing.T) {
	t.Parallel()
	valid := "-- +goose NO TRANSACTION\n-- +goose Up\nSELECT 1;\n-- +goose Down\nSELECT 1;\n"
	cases := map[string]fstest.MapFS{
		"empty":                      {},
		"gap":                        {"000002_gap.sql": {Data: []byte(valid)}},
		"duplicate":                  {"000001_a.sql": {Data: []byte(valid)}, "000001_b.sql": {Data: []byte(valid)}},
		"unsafe_name":                {"000001_A.sql": {Data: []byte(valid)}},
		"transactional_ddl":          {"000001_a.sql": {Data: []byte("-- +goose Up\nCREATE TABLE x(id INT);\n-- +goose Down\nDROP TABLE x;\n")}},
		"environment_expansion":      {"000001_a.sql": {Data: []byte(valid + "-- +goose ENVSUB ON\n")}},
		"missing_down":               {"000001_a.sql": {Data: []byte("-- +goose NO TRANSACTION\n-- +goose Up\nSELECT 1;\n")}},
		"empty_down_body":            {"000001_a.sql": {Data: []byte("-- +goose NO TRANSACTION\n-- +goose Up\nSELECT 1;\n-- +goose Down\n-- nothing to undo\n\n")}},
		"signal_with_ddl":            {"000001_a.sql": {Data: []byte("-- +goose NO TRANSACTION\n-- +goose Up\nSELECT 1;\n-- +goose Down\nDROP TABLE x;\nSIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'late guard';\n")}},
		"signal_other_state":         {"000001_a.sql": {Data: []byte("-- +goose NO TRANSACTION\n-- +goose Up\nSELECT 1;\n-- +goose Down\nsignal sqlstate '45001';\n")}},
		"signal_same_line":           {"000001_a.sql": {Data: []byte("-- +goose NO TRANSACTION\n-- +goose Up\nSELECT 1;\n-- +goose Down\nSELECT 1; SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'late';\n")}},
		"comment_only_down":          {"000001_a.sql": {Data: []byte("-- +goose NO TRANSACTION\n-- +goose Up\nSELECT 1;\n-- +goose Down\n# none\n/* nothing\n to undo */\n")}},
		"batch_after_comment":        {"000001_a.sql": {Data: []byte("-- +goose NO TRANSACTION\n-- +goose Up\nSELECT 1;\n-- +goose Down\n/* x */ BATCH LIMIT 100 DELETE FROM x;\n")}},
		"scaffold_reason":            {"000001_a.sql": {Data: []byte("-- +goose NO TRANSACTION\n-- +goose Up\nSELECT 1;\n-- +goose Down\nSIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '" + migrate.ScaffoldReason + "';\n")}},
		"batch_in_block_comment":     {"000001_a.sql": {Data: []byte("-- +goose NO TRANSACTION\n-- +goose Up\nSELECT 1;\n-- +goose Down\nDROP TABLE x;\n/* BATCH ON id LIMIT 1 DELETE FROM y */\n")}},
		"batch_behind_block_comment": {"000001_a.sql": {Data: []byte("-- +goose NO TRANSACTION\n-- +goose Up\nSELECT 1;\n-- +goose Down\n/* x\n-- */ BATCH LIMIT 100 DELETE FROM y;\n")}},
		"executable_comment":         {"000001_a.sql": {Data: []byte("-- +goose NO TRANSACTION\n-- +goose Up\nSELECT 1;\n-- +goose Down\nSELECT 1;\n/*T! BATCH LIMIT 100 DELETE FROM x */;\n")}},
		"signal_in_comment":          {"000001_a.sql": {Data: []byte("-- +goose NO TRANSACTION\n-- +goose Up\nSELECT 1;\n-- +goose Down\nDROP TABLE x;\n/* SIGNAL SQLSTATE '45000' */\n")}},
		"batch_down":                 {"000001_a.sql": {Data: []byte("-- +goose NO TRANSACTION\n-- +goose Up\nSELECT 1;\n-- +goose Down\nBATCH ON id LIMIT 100 DELETE FROM x;\n")}},
	}
	for name, source := range cases {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			if _, err := migrate.Load(source); err == nil {
				t.Fatal("unsafe manifest accepted")
			}
		})
	}
}
