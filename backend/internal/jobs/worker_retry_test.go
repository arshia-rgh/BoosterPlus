package jobs

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"strings"
	"sync"
	"testing"
	"testing/synctest"
	"time"

	"github.com/go-sql-driver/mysql"
)

func TestRunRecoversClaimDeadlock(t *testing.T) {
	for _, phase := range []string{"none", "housekeeping", "claim", "candidate_query", "two_deadlocks", "single_joined"} {
		t.Run(phase, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				ctx, cancel := context.WithCancel(t.Context())
				defer cancel()
				var failedOwner, owner string
				steps := []claimSQLStep{{kind: "begin"}, {kind: "exec", prefix: "UPDATE jobs SET state='failed'", err: claimDeadlockError()}, {kind: "rollback"}}
				if phase == "none" {
					steps = nil
				}
				if phase == "claim" {
					steps = append(claimHousekeepingSteps(), claimCandidateStep(), claimSQLStep{kind: "begin"}, claimSQLStep{
						kind: "exec", prefix: "UPDATE jobs SET state='running'", err: claimDeadlockError(),
						args: func(args []driver.NamedValue) { failedOwner = claimOwner(t, args[0]) },
					}, claimSQLStep{kind: "rollback"})
				}
				if phase == "candidate_query" {
					steps = append(claimHousekeepingSteps(), claimSQLStep{kind: "query", prefix: "SELECT id FROM jobs", err: claimDeadlockError()})
				}
				if phase == "two_deadlocks" {
					steps = append(steps, steps...)
				}
				if phase == "single_joined" {
					steps[1].err = errors.Join(fmt.Errorf("query: %w", claimDeadlockError()))
				}
				steps = append(steps, claimHousekeepingSteps()...)
				steps = append(steps, claimCandidateStep(), claimSQLStep{kind: "begin"}, claimSQLStep{
					kind: "exec", prefix: "UPDATE jobs SET state='running'",
					args: func(args []driver.NamedValue) {
						owner = claimOwner(t, args[0])
						if owner == failedOwner {
							t.Error("retried claim reused failed lease owner")
						}
					},
				}, claimSQLStep{kind: "exec", prefix: "UPDATE job_attempts SET outcome='lease_expired'"},
					claimSQLStep{kind: "exec", prefix: "INSERT INTO job_attempts"},
					claimSQLStep{kind: "query", prefix: "SELECT kind,payload,attempts", columns: []string{"kind", "payload", "attempts"}, rows: [][]driver.Value{{"system.ping", []byte(`{}`), int64(1)}}},
					claimSQLStep{kind: "commit"}, claimSQLStep{kind: "begin"}, claimSQLStep{
						kind: "exec", prefix: "UPDATE jobs SET state='complete'",
						args: func(args []driver.NamedValue) {
							if claimOwner(t, args[1]) != owner {
								t.Error("acknowledgement used a different lease owner")
							}
						},
					}, claimSQLStep{kind: "exec", prefix: "UPDATE job_attempts SET outcome=?"}, claimSQLStep{kind: "commit", done: cancel})
				store := newClaimSQLStore(t, steps)
				effects := 0
				started := time.Now()
				err := runLane(ctx, store, nil, map[string]Handler{"system.ping": func(_ context.Context, job Job) error {
					effects++
					if job.ID != "job-1" || job.Owner != owner || job.Attempts != 1 {
						t.Error("handler received an incorrect claim")
					}
					return nil
				}}, claimTestLogger())
				if err != nil || effects != 1 {
					t.Fatalf("recovery: err=%v, handler effects=%d", err, effects)
				}
				if phase == "none" && time.Since(started) != 0 {
					t.Error("uncontended job was delayed")
				}
			})
		})
	}
}

func TestRunBoundsRepeatedClaimDeadlocks(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		var steps []claimSQLStep
		var last error
		for range 3 {
			last = claimDeadlockError()
			steps = append(steps, claimSQLStep{kind: "begin"}, claimSQLStep{kind: "exec", prefix: "UPDATE jobs SET state='failed'", err: last}, claimSQLStep{kind: "rollback"})
		}
		started := time.Now()
		err := runLane(t.Context(), newClaimSQLStore(t, steps), nil, nil, claimTestLogger())
		elapsed := time.Since(started)
		if !errors.Is(err, last) || elapsed < 300*time.Millisecond || elapsed >= 600*time.Millisecond {
			t.Fatalf("unbounded/incorrect retry: err=%v, elapsed=%s", err, elapsed)
		}
	})
}

func TestRunClaimCancellation(t *testing.T) {
	for _, before := range []bool{true, false} {
		t.Run(fmt.Sprintf("before_claim=%t", before), func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				ctx, cancel := context.WithCancel(t.Context())
				defer cancel()
				var steps []claimSQLStep
				if before {
					cancel()
				} else {
					steps = []claimSQLStep{{kind: "begin"}, {kind: "exec", prefix: "UPDATE jobs SET state='failed'", err: claimDeadlockError()}, {kind: "rollback"}}
				}
				store := newClaimSQLStore(t, steps)
				done := make(chan error, 1)
				go func() { done <- runLane(ctx, store, nil, nil, claimTestLogger()) }()
				synctest.Wait()
				started := time.Now()
				cancel()
				if err := <-done; err != nil {
					t.Fatalf("cancelled worker returned %v", err)
				}
				if time.Since(started) != 0 {
					t.Error("cancellation waited for retry backoff")
				}
			})
		})
	}
}

func TestRunPropagatesNonRetryableClaimErrors(t *testing.T) {
	for _, test := range []struct {
		name     string
		err      error
		rollback error
	}{
		{name: "unknown", err: errors.New("database unavailable")},
		{name: "deadlock_text_only", err: errors.New("Error 1213: Deadlock found")},
		{name: "duplicate_key", err: &mysql.MySQLError{Number: 1062}},
		{name: "lock_timeout", err: &mysql.MySQLError{Number: 1205}},
		{name: "other_serialization", err: &mysql.MySQLError{Number: 9007}},
		{name: "wrapped_other", err: fmt.Errorf("query: %w", &mysql.MySQLError{Number: 1205})},
		{name: "joined_unknown", err: errors.Join(claimDeadlockError(), errors.New("connection failure"))},
		{name: "rollback_failure", err: claimDeadlockError(), rollback: errors.New("rollback failed")},
		{name: "rollback_deadlock", err: claimDeadlockError(), rollback: claimDeadlockError()},
	} {
		t.Run(test.name, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				steps := []claimSQLStep{{kind: "begin"}, {kind: "exec", prefix: "UPDATE jobs SET state='failed'", err: test.err}, {kind: "rollback", err: test.rollback}}
				started := time.Now()
				err := runLane(t.Context(), newClaimSQLStore(t, steps), nil, nil, claimTestLogger())
				if !errors.Is(err, test.err) || (test.rollback != nil && !errors.Is(err, test.rollback)) || time.Since(started) != 0 {
					t.Fatalf("non-retryable error was delayed or lost: %v", err)
				}
			})
		})
	}
}

func claimDeadlockError() error {
	return &mysql.MySQLError{Number: 1213, SQLState: [5]byte{'4', '0', '0', '0', '1'}, Message: "synthetic deadlock"}
}

func claimHousekeepingSteps() []claimSQLStep {
	return []claimSQLStep{{kind: "begin"}, {kind: "exec", prefix: "UPDATE jobs SET state='failed'"}, {kind: "exec", prefix: "UPDATE job_attempts a JOIN jobs"}, {kind: "commit"}}
}

func claimCandidateStep() claimSQLStep {
	return claimSQLStep{kind: "query", prefix: "SELECT id FROM jobs", columns: []string{"id"}, rows: [][]driver.Value{{"job-1"}}}
}

func claimOwner(t *testing.T, arg driver.NamedValue) string {
	t.Helper()
	owner, ok := arg.Value.(string)
	if !ok || owner == "" {
		t.Error("missing claim owner")
	}
	return owner
}

func claimTestLogger() *slog.Logger {
	return slog.New(slog.DiscardHandler)
}

// The ordered driver exercises real Store transactions without a network or
// database. A rollback must finish before the next transaction can begin.
type claimSQLStep struct {
	kind, prefix string
	err          error
	columns      []string
	rows         [][]driver.Value
	args         func([]driver.NamedValue)
	done         func()
}

type claimSQLConn struct {
	mu    sync.Mutex
	t     *testing.T
	steps []claimSQLStep
}

func newClaimSQLStore(t *testing.T, steps []claimSQLStep) *Store {
	t.Helper()
	conn := &claimSQLConn{t: t, steps: steps}
	db := sql.OpenDB(claimSQLConnector{conn: conn})
	db.SetMaxOpenConns(1)
	t.Cleanup(func() {
		if err := db.Close(); err != nil {
			t.Error(err)
		}
		conn.mu.Lock()
		defer conn.mu.Unlock()
		if len(conn.steps) != 0 {
			t.Errorf("%d expected SQL operations were not executed", len(conn.steps))
		}
	})
	return New(db)
}

func (c *claimSQLConn) take(kind, query string, args []driver.NamedValue) claimSQLStep {
	c.mu.Lock()
	defer c.mu.Unlock()
	if len(c.steps) == 0 {
		c.t.Errorf("unexpected SQL operation %s", kind)
		return claimSQLStep{err: errors.New("unexpected SQL operation")}
	}
	step := c.steps[0]
	c.steps = c.steps[1:]
	if step.kind != kind || !strings.HasPrefix(query, step.prefix) {
		c.t.Errorf("SQL operation %s does not match expected %s (%s)", kind, step.kind, step.prefix)
		return claimSQLStep{err: errors.New("incorrect SQL operation order")}
	}
	if step.args != nil {
		step.args(args)
	}
	if step.done != nil {
		step.done()
	}
	return step
}

func (c *claimSQLConn) Prepare(string) (driver.Stmt, error) {
	return nil, errors.New("unexpected prepare")
}
func (c *claimSQLConn) Close() error { return nil }
func (c *claimSQLConn) Begin() (driver.Tx, error) {
	step := c.take("begin", "", nil)
	return claimSQLTx{conn: c}, step.err
}
func (c *claimSQLConn) BeginTx(_ context.Context, options driver.TxOptions) (driver.Tx, error) {
	if options.Isolation != driver.IsolationLevel(sql.LevelReadCommitted) || options.ReadOnly {
		c.t.Error("unexpected claim transaction options")
	}
	return c.Begin()
}
func (c *claimSQLConn) ExecContext(_ context.Context, query string, args []driver.NamedValue) (driver.Result, error) {
	step := c.take("exec", query, args)
	return driver.RowsAffected(1), step.err
}
func (c *claimSQLConn) QueryContext(_ context.Context, query string, args []driver.NamedValue) (driver.Rows, error) {
	step := c.take("query", query, args)
	return &claimSQLRows{columns: step.columns, rows: step.rows}, step.err
}

type claimSQLTx struct{ conn *claimSQLConn }

func (tx claimSQLTx) Commit() error   { return tx.conn.take("commit", "", nil).err }
func (tx claimSQLTx) Rollback() error { return tx.conn.take("rollback", "", nil).err }

type claimSQLConnector struct{ conn *claimSQLConn }

func (c claimSQLConnector) Connect(context.Context) (driver.Conn, error) { return c.conn, nil }
func (c claimSQLConnector) Driver() driver.Driver                        { return claimSQLDriver{} }

type claimSQLDriver struct{}

func (claimSQLDriver) Open(string) (driver.Conn, error) {
	return nil, errors.New("unexpected driver open")
}

type claimSQLRows struct {
	columns []string
	rows    [][]driver.Value
}

func (r *claimSQLRows) Columns() []string { return r.columns }
func (r *claimSQLRows) Close() error      { return nil }
func (r *claimSQLRows) Next(values []driver.Value) error {
	if len(r.rows) == 0 {
		return io.EOF
	}
	copy(values, r.rows[0])
	r.rows = r.rows[1:]
	return nil
}
