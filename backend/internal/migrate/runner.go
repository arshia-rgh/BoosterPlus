package migrate

import (
	"context"
	"crypto/rand"
	"database/sql"
	"errors"
	"fmt"
	"io/fs"
	"log/slog"
	"sync/atomic"
	"time"

	"github.com/go-sql-driver/mysql"
	"github.com/pressly/goose/v3"
	"github.com/pressly/goose/v3/database"
)

// ErrLocked requires operator investigation; migration locks never expire automatically.
var ErrLocked = errors.New("another migration runner owns the durable lock; inspect before recovery")

// ErrDrift indicates changed, missing, interrupted, or inconsistent migrations.
var ErrDrift = errors.New("migration integrity failure")

// Runner owns SQL migration execution. Never use it from server or worker startup.
type Runner struct {
	db         *sql.DB
	source     fs.FS
	files      []File
	statements statementCounter
	versions   *versionLog
}

// versionLog records whether goose reached the version-log delete, which it does
// only after every Down statement succeeded.
type versionLog struct {
	database.Store
	tables  tableChecker
	deleted atomic.Bool
}

// tableChecker is goose's optional native existence check, which embedding would hide.
type tableChecker interface {
	TableExists(ctx context.Context, db database.DBTxConn) (bool, error)
}

func newVersionLog() (*versionLog, error) {
	store, err := database.NewStore(database.DialectMySQL, goose.DefaultTablename)
	if err != nil {
		return nil, fmt.Errorf("initialize migration version log: %w", err)
	}
	tables, ok := store.(tableChecker)
	if !ok {
		return nil, errors.New("migration version log lacks its table check")
	}
	return &versionLog{Store: store, tables: tables}, nil
}

func (v *versionLog) Delete(ctx context.Context, db database.DBTxConn, version int64) error {
	v.deleted.Store(true)
	return v.Store.Delete(ctx, db, version)
}

func (v *versionLog) TableExists(ctx context.Context, db database.DBTxConn) (bool, error) {
	return v.tables.TableExists(ctx, db)
}

// statementCounter counts statements goose starts. It keeps no statement text.
type statementCounter struct{ started atomic.Int64 }

func (c *statementCounter) Enabled(context.Context, slog.Level) bool { return true }

func (c *statementCounter) Handle(_ context.Context, record slog.Record) error {
	if record.Message == "executing statement" {
		c.started.Add(1)
	}
	return nil
}

func (c *statementCounter) WithAttrs([]slog.Attr) slog.Handler { return c }

func (c *statementCounter) WithGroup(string) slog.Handler { return c }

// Status reports the journal state without mutating the schema.
type Status struct {
	Version int64  `json:"version"`
	Name    string `json:"name"`
	State   string `json:"state"`
}

// New validates the packaged migration set without accessing a database.
func New(db *sql.DB, source fs.FS) (*Runner, error) {
	files, err := Load(source)
	if err != nil {
		return nil, err
	}
	frozen, err := snapshot(files)
	if err != nil {
		return nil, err
	}
	versions, err := newVersionLog()
	if err != nil {
		return nil, err
	}
	return &Runner{db: db, source: frozen, files: files, versions: versions}, nil
}

// Files returns a copy of the migration manifest.
func (r *Runner) Files() []File { return append([]File(nil), r.files...) }

// Status reads existing journal records. An empty database has only pending files.
func (r *Runner) Status(ctx context.Context) (_ []Status, resultErr error) {
	states := make(map[int64]string)
	rows, err := r.db.QueryContext(ctx, "SELECT version, checksum, state FROM schema_migration_journal ORDER BY version")
	if err != nil {
		var mysqlErr *mysql.MySQLError
		if !errors.As(err, &mysqlErr) || mysqlErr.Number != 1146 {
			return nil, fmt.Errorf("read migration journal: %w", err)
		}
	} else {
		defer func() { resultErr = errors.Join(resultErr, rows.Close()) }()
		for rows.Next() {
			var version int64
			var checksum, state string
			if err := rows.Scan(&version, &checksum, &state); err != nil {
				return nil, fmt.Errorf("scan journal: %w", err)
			}
			if version < 1 || version > int64(len(r.files)) || r.files[version-1].Checksum != checksum {
				return nil, fmt.Errorf("%w: changed or missing version %d", ErrDrift, version)
			}
			if state != "applied" && state != "rolled_back" {
				return nil, fmt.Errorf("%w: version %d is %s", ErrDrift, version, state)
			}
			states[version] = state
		}
		if err := rows.Err(); err != nil {
			return nil, fmt.Errorf("read journal rows: %w", err)
		}
	}
	result := make([]Status, 0, len(r.files))
	for _, file := range r.files {
		state := states[file.Version]
		if state == "" {
			state = "pending"
		}
		result = append(result, Status{Version: file.Version, Name: file.Name, State: state})
	}
	return result, nil
}

func (r *Runner) bootstrapLock(ctx context.Context) error {
	if _, err := r.db.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS schema_migration_lock (id INT NOT NULL PRIMARY KEY, owner VARCHAR(64) NOT NULL, acquired_at DATETIME(6) NOT NULL)`); err != nil {
		return fmt.Errorf("bootstrap migration lock: %w", err)
	}
	return nil
}

func (r *Runner) bootstrapJournal(ctx context.Context) error {
	// Only the durable lock owner may initialize the journal. Concurrent
	// first-install DDL must not overlap another runner's journal writes.
	if _, err := r.db.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS schema_migration_journal (version BIGINT NOT NULL PRIMARY KEY, filename VARCHAR(255) NOT NULL, checksum CHAR(64) NOT NULL, state VARCHAR(20) NOT NULL, started_at DATETIME(6) NOT NULL, finished_at DATETIME(6) NULL)`); err != nil {
		return fmt.Errorf("bootstrap migration journal: %w", err)
	}
	return nil
}

// Apply migrates up to target; target zero selects all available migrations.
func (r *Runner) Apply(ctx context.Context, target int64) error {
	if target == 0 {
		target = int64(len(r.files))
	}
	if target < 1 || target > int64(len(r.files)) {
		return errors.New("target migration does not exist")
	}
	return r.exclusive(ctx, func(provider *goose.Provider) error {
		statuses, err := r.Status(ctx)
		if err != nil {
			return err
		}
		for _, status := range statuses {
			if status.Version > target || status.State == "applied" {
				continue
			}
			if err := r.applyOne(ctx, provider, status.Version, true); err != nil {
				return err
			}
		}
		return nil
	})
}

// Down reverses exactly steps versions. The CLI separately restricts environments.
func (r *Runner) Down(ctx context.Context, steps int) error {
	if steps < 1 {
		return errors.New("down requires a positive step count")
	}
	return r.exclusive(ctx, func(provider *goose.Provider) error {
		if _, err := r.Status(ctx); err != nil {
			return err
		}
		current, err := provider.GetDBVersion(ctx)
		if err != nil {
			return fmt.Errorf("read schema version: %w", err)
		}
		if int64(steps) > current {
			return errors.New("rollback exceeds applied migrations")
		}
		// Refuse before any journal write or statement; 45-47 and 52+ carry the marker.
		for version := current; version > current-int64(steps); version-- {
			if file := r.files[version-1]; file.ForwardOnly != "" {
				return fmt.Errorf("migration %s is forward-only (%s); rollback requires a separately verified pre-migration restore", file.Name, file.ForwardOnly)
			}
		}
		if current >= 51 && current-int64(steps) < 51 {
			var approved bool
			// Older code would compare allocations with list amounts and the original
			// seller terms, holding discounted deliveries and payouts. Custom
			// requests and issued quotes also contain promises older code cannot
			// honour, even before acceptance. Coupon-only issued quotes are
			// conservative evidence because old code rechecks the older cent floor.
			if err := r.db.QueryRowContext(ctx, "SELECT EXISTS(SELECT 1 FROM seller_discounts WHERE state IN ('approved','removed')) OR EXISTS(SELECT 1 FROM supplier_quotes WHERE discount IS NOT NULL) OR EXISTS(SELECT 1 FROM order_contracts WHERE JSON_CONTAINS_PATH(data,'one','$.price_adjustment')) OR EXISTS(SELECT 1 FROM order_quotes WHERE JSON_CONTAINS_PATH(data,'one','$.price_adjustment') OR (state='issued' AND JSON_CONTAINS_PATH(data,'one','$.discount'))) OR EXISTS(SELECT 1 FROM orders WHERE JSON_CONTAINS_PATH(estimate,'one','$.discount_lock','$.sale'))").Scan(&approved); err != nil {
				return fmt.Errorf("read discount evidence: %w", err)
			}
			if approved {
				return errors.New("discounted contracts and approved seller discounts are forward-only; rollback across schema 51 requires a separately verified pre-migration restore")
			}
		}
		if current >= 50 && current-int64(steps) < 50 {
			var owned bool
			if err := r.db.QueryRowContext(ctx, "SELECT EXISTS(SELECT 1 FROM account_listings WHERE origin='playora')").Scan(&owned); err != nil {
				return fmt.Errorf("read account inventory origin: %w", err)
			}
			if owned {
				return errors.New("PLAYORA-owned inventory is forward-only; rollback across schema 50 requires a separately verified pre-migration restore")
			}
		}
		if current >= 43 && current-int64(steps) < 43 {
			return errors.New("private chat form replies are forward-only; rollback across schema 43 requires a separately verified pre-migration restore")
		}
		if current >= 42 && current-int64(steps) < 42 {
			return errors.New("manual payout receipts are forward-only; rollback across schema 42 requires a separately verified pre-migration restore")
		}
		if current >= 41 && current-int64(steps) < 41 {
			return errors.New("identity namespaces are forward-only; rollback across schema 41 requires a separately verified pre-migration restore")
		}
		for version := current; version > current-int64(steps); version-- {
			if err := r.applyOne(ctx, provider, version, false); err != nil {
				return err
			}
		}
		return nil
	})
}

func (r *Runner) exclusive(ctx context.Context, action func(*goose.Provider) error) (result error) {
	if err := r.bootstrapLock(ctx); err != nil {
		return err
	}
	owner := rand.Text()
	_, err := r.db.ExecContext(ctx, "INSERT INTO schema_migration_lock (id, owner, acquired_at) VALUES (1, ?, UTC_TIMESTAMP(6))", owner)
	if err != nil {
		var mysqlErr *mysql.MySQLError
		if errors.As(err, &mysqlErr) && mysqlErr.Number == 1062 {
			return ErrLocked
		}
		return fmt.Errorf("acquire migration lock: %w", err)
	}
	defer func() {
		cleanup, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
		defer cancel()
		_, releaseErr := r.db.ExecContext(cleanup, "DELETE FROM schema_migration_lock WHERE id = 1 AND owner = ?", owner)
		result = errors.Join(result, releaseErr)
	}()
	if journalErr := r.bootstrapJournal(ctx); journalErr != nil {
		return journalErr
	}
	provider, err := goose.NewProvider(goose.DialectCustom, r.db, r.source, goose.WithStore(r.versions), goose.WithDisableGlobalRegistry(true), goose.WithVerbose(true), goose.WithSlog(slog.New(&r.statements)))
	if err != nil {
		return fmt.Errorf("initialize SQL migration provider: %w", err)
	}
	if err := r.Verify(ctx); err != nil {
		return err
	}
	return action(provider)
}

func (r *Runner) applyOne(ctx context.Context, provider *goose.Provider, version int64, up bool) error {
	file := r.files[version-1]
	var startedAt time.Time
	var finishedAt sql.NullTime
	if !up {
		if err := r.db.QueryRowContext(ctx, "SELECT started_at, finished_at FROM schema_migration_journal WHERE version=?", version).Scan(&startedAt, &finishedAt); err != nil {
			return fmt.Errorf("read migration journal: %w", err)
		}
	}
	_, err := r.db.ExecContext(ctx, `INSERT INTO schema_migration_journal (version, filename, checksum, state, started_at) VALUES (?, ?, ?, 'running', UTC_TIMESTAMP(6)) ON DUPLICATE KEY UPDATE state='running', started_at=UTC_TIMESTAMP(6), finished_at=NULL`, file.Version, file.Name, file.Checksum)
	if err != nil {
		return fmt.Errorf("record migration attempt: %w", err)
	}
	r.statements.started.Store(0)
	r.versions.deleted.Store(false)
	if _, applyErr := provider.ApplyVersion(ctx, version, up); applyErr != nil {
		if !up && unchanged(applyErr, r.statements.started.Load(), r.versions.deleted.Load()) {
			// The restore must survive the cancellation that may have caused the failure.
			restore, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
			defer cancel()
			result, restoreErr := r.db.ExecContext(restore, "UPDATE schema_migration_journal SET state='applied', started_at=?, finished_at=? WHERE version=? AND state='running'", startedAt, finishedAt, version)
			if restoreErr == nil {
				if rows, rowsErr := result.RowsAffected(); rowsErr != nil || rows != 1 {
					restoreErr = errors.Join(errors.New("journal row was not the running attempt"), rowsErr)
				}
			}
			if restoreErr != nil {
				return errors.Join(fmt.Errorf("migration %s interrupted; inspect schema and journal before recovery: %w", file.Name, applyErr), fmt.Errorf("restore migration journal: %w", restoreErr))
			}
			return fmt.Errorf("rollback of %s refused before it changed anything; its journal row was restored (earlier steps of this command stay rolled back): %w", file.Name, applyErr)
		}
		return fmt.Errorf("migration %s interrupted; inspect schema and journal before recovery: %w", file.Name, applyErr)
	}
	state := "applied"
	if !up {
		state = "rolled_back"
	}
	_, err = r.db.ExecContext(ctx, "UPDATE schema_migration_journal SET state=?, finished_at=UTC_TIMESTAMP(6) WHERE version=?", state, version)
	if err != nil {
		return fmt.Errorf("finalize migration journal: %w", err)
	}
	return nil
}

// rejectedBeforeChange lists server errors that refuse a statement before it
// changes anything. Interrupts (1317), timeouts and unknown errors are not here:
// a killed session's TiDB DDL job may still finish.
var rejectedBeforeChange = map[uint16]bool{
	1048: true, // column cannot be null
	1050: true, // table exists
	1054: true, // unknown column
	1060: true, // duplicate column
	1061: true, // duplicate key name
	1062: true, // duplicate entry
	1064: true, // syntax error
	1091: true, // cannot drop a missing column or key
	1138: true, // invalid use of NULL
	1265: true, // strict-mode truncation; TiDB's answer when NULL rows block a NOT NULL change (migration 050's first Down statement)
	1146: true, // table does not exist
	1451: true, // referenced row
	1452: true, // missing referenced row
	1644: true, // SIGNAL
}

// unchanged reports that a failed Down step changed nothing: goose failed before
// its first statement, or the server refused that first statement outright. It
// assumes one statement is atomic; Load refuses non-transactional BATCH DML.
func unchanged(err error, started int64, deleted bool) bool {
	if deleted {
		return false
	}
	var partial *goose.PartialError
	if !errors.As(err, &partial) {
		return started == 0
	}
	var rejected *mysql.MySQLError
	return started == 1 && errors.As(partial.Err, &rejected) && rejectedBeforeChange[rejected.Number]
}
