//go:build integration

package integration

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
)

func enqueueKind(t *testing.T, db *sql.DB, kind, key string) {
	t.Helper()
	tx, err := db.BeginTx(t.Context(), nil)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = jobs.EnqueueTx(t.Context(), tx, kind, key, json.RawMessage(`{}`)); err != nil {
		t.Fatal(errors.Join(err, tx.Rollback()))
	}
	if err = tx.Commit(); err != nil {
		t.Fatal(err)
	}
}

func startLanes(t *testing.T, db *sql.DB, handlers map[string]jobs.Handler) (context.CancelFunc, <-chan error) {
	t.Helper()
	ctx, cancel := context.WithCancel(t.Context())
	done, stopped := make(chan error, 1), make(chan struct{})
	go func() {
		defer close(stopped)
		done <- jobs.Run(ctx, jobs.New(db), handlers, slog.New(slog.DiscardHandler))
	}()
	t.Cleanup(func() { cancel(); <-stopped })
	return cancel, done
}

func waitFor(t *testing.T, limit time.Duration, what string, ok func() bool) {
	t.Helper()
	deadline := time.Now().Add(limit)
	for !ok() {
		if time.Now().After(deadline) {
			t.Fatal("timed out waiting for", what)
		}
		time.Sleep(20 * time.Millisecond)
	}
}

// Card #320: a supplier import stuck for a minute and a slow payment provider
// occupy every general lane, yet sign-in mail is sent within seconds and the
// slow jobs' heartbeats still get database connections.
func TestSignInMailIsNotQueuedBehindSlowJobs(t *testing.T) {
	db := queueDB(t)
	db.SetMaxOpenConns(jobs.PoolSize)
	db.SetMaxIdleConns(jobs.PoolSize / 2)
	var busy atomic.Int32
	blocked := func(ctx context.Context, _ jobs.Job) error { // a supplier read that hangs for 60 s
		busy.Add(1)
		select {
		case <-ctx.Done():
		case <-time.After(60 * time.Second):
		}
		return ctx.Err()
	}
	slowProvider := func(ctx context.Context, _ jobs.Job) error { // each poll waits the 15 s provider timeout
		busy.Add(1)
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(15 * time.Second):
			return nil
		}
	}
	sent := make(chan string, 2)
	mail := func(_ context.Context, job jobs.Job) error { sent <- job.Kind; return nil }
	for i := range 3 {
		enqueueKind(t, db, "supplier.import", fmt.Sprintf("slow-import-%d", i))
		enqueueKind(t, db, "payments.reconcile", fmt.Sprintf("slow-reconcile-%d", i))
	}
	startLanes(t, db, map[string]jobs.Handler{"supplier.import": blocked, "payments.reconcile": slowProvider, "identity.email": mail, "activity.email": mail})
	general := len(jobs.Lanes) - 1
	waitFor(t, 10*time.Second, "slow jobs on every general lane", func() bool { return int(busy.Load()) == general })
	slowSince := time.Now()
	enqueued := time.Now()
	enqueueKind(t, db, "activity.email", "notice")
	enqueueKind(t, db, "identity.email", "sign-in-code")
	for range 2 {
		select {
		case <-sent:
		case <-time.After(5 * time.Second):
			t.Fatal("mail waited behind slow jobs")
		}
	}
	if took := time.Since(enqueued); took > 3*time.Second {
		t.Fatal("sign-in mail took", took)
	}
	// After the first 10 s heartbeat a lease reaches about now+30 s; an unrenewed
	// lease from the claim would be under now+20 s by now.
	time.Sleep(time.Until(slowSince.Add(12 * time.Second)))
	var running, renewed int
	if err := db.QueryRowContext(t.Context(), "SELECT COUNT(*), COALESCE(SUM(lease_until > DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 20 SECOND)),0) FROM jobs WHERE state='running'").Scan(&running, &renewed); err != nil {
		t.Fatal(err)
	}
	if running != general || renewed != running {
		t.Fatalf("heartbeats did not renew: running %d renewed %d", running, renewed)
	}
	if waits := db.Stats().WaitCount; waits != 0 {
		t.Fatal("a connection request waited for the pool", waits)
	}
}

// Many claimers in one process still run every job exactly once.
func TestLanesRunEveryJobOnce(t *testing.T) {
	db := queueDB(t)
	db.SetMaxOpenConns(jobs.PoolSize)
	const pings, mails = 120, 20
	for i := range pings {
		enqueueKind(t, db, "system.ping", fmt.Sprintf("ping-%d", i))
	}
	for i := range mails {
		enqueueKind(t, db, "identity.email", fmt.Sprintf("mail-%d", i))
	}
	var mu sync.Mutex
	runs := map[string]int{}
	var active, peak int
	count := func(_ context.Context, job jobs.Job) error {
		mu.Lock()
		runs[job.ID]++
		active++
		peak = max(peak, active)
		mu.Unlock()
		time.Sleep(5 * time.Millisecond)
		mu.Lock()
		active--
		mu.Unlock()
		return nil
	}
	startLanes(t, db, map[string]jobs.Handler{"system.ping": count, "identity.email": count})
	waitFor(t, 60*time.Second, "every job complete", func() bool {
		var complete int
		if err := db.QueryRowContext(t.Context(), "SELECT COUNT(*) FROM jobs WHERE state='complete'").Scan(&complete); err != nil {
			t.Fatal(err)
		}
		return complete == pings+mails
	})
	mu.Lock()
	defer mu.Unlock()
	if len(runs) != pings+mails {
		t.Fatal("jobs run", len(runs))
	}
	for id, n := range runs {
		if n != 1 {
			t.Fatalf("job %s ran %d times", id, n)
		}
	}
	var attempts int
	if err := db.QueryRowContext(t.Context(), "SELECT COUNT(*) FROM job_attempts").Scan(&attempts); err != nil || attempts != pings+mails {
		t.Fatal("attempt rows", attempts, err)
	}
	if peak < 2 {
		t.Fatal("lanes did not run side by side", peak)
	}
}

// Shutdown stops every lane and waits for every running handler; their jobs
// stay leased for recovery and nothing is acknowledged after cancellation.
func TestLanesShutDownCleanly(t *testing.T) {
	db := queueDB(t)
	for i := range 6 {
		enqueueKind(t, db, "system.ping", fmt.Sprintf("held-%d", i))
	}
	enqueueKind(t, db, "identity.email", "held-mail") // newest, so only the mail lane reaches it
	var active atomic.Int32
	hold := func(ctx context.Context, _ jobs.Job) error {
		active.Add(1)
		defer active.Add(-1)
		<-ctx.Done()
		return ctx.Err()
	}
	cancel, done := startLanes(t, db, map[string]jobs.Handler{"system.ping": hold, "identity.email": hold})
	waitFor(t, 10*time.Second, "every lane busy", func() bool { return int(active.Load()) == len(jobs.Lanes) })
	cancel()
	select {
	case err := <-done:
		if err != nil {
			t.Fatal(err)
		}
	case <-time.After(3 * time.Second):
		t.Fatal("worker did not stop")
	}
	if n := active.Load(); n != 0 {
		t.Fatal("handlers still running after Run returned", n)
	}
	var running, pending, finished int
	if err := db.QueryRowContext(t.Context(), "SELECT COALESCE(SUM(state='running'),0), COALESCE(SUM(state='pending'),0), COALESCE(SUM(state IN ('complete','failed')),0) FROM jobs").Scan(&running, &pending, &finished); err != nil {
		t.Fatal(err)
	}
	if running != len(jobs.Lanes) || pending != 7-len(jobs.Lanes) || finished != 0 {
		t.Fatalf("after shutdown: running %d pending %d finished %d", running, pending, finished)
	}
}

// The mail lane claims only its kinds, sign-in codes before older activity mail.
func TestMailLaneClaimsSignInFirstAndOnlyMail(t *testing.T) {
	db := queueDB(t)
	enqueueKind(t, db, "system.ping", "other")
	enqueueKind(t, db, "activity.email", "older-notice")
	enqueueKind(t, db, "identity.email", "newer-code")
	store := jobs.New(db)
	for _, want := range []string{"identity.email", "activity.email"} {
		job, err := store.Claim(t.Context(), jobs.Lanes[0]...)
		if err != nil || job == nil || job.Kind != want {
			t.Fatalf("mail lane claimed %+v %v, want %s", job, err, want)
		}
	}
	if job, err := store.Claim(t.Context(), jobs.Lanes[0]...); err != nil || job != nil {
		t.Fatal("mail lane claimed another kind", job, err)
	}
}

// A lane whose claims fail stops every other lane, and Run reports the error.
func TestFailingLaneStopsTheOthers(t *testing.T) {
	db := queueDB(t)
	for i := range len(jobs.Lanes) - 1 {
		enqueueKind(t, db, "system.ping", fmt.Sprintf("hold-%d", i))
	}
	var active atomic.Int32
	hold := func(ctx context.Context, _ jobs.Job) error {
		active.Add(1)
		defer active.Add(-1)
		<-ctx.Done()
		return ctx.Err()
	}
	_, done := startLanes(t, db, map[string]jobs.Handler{"system.ping": hold})
	waitFor(t, 10*time.Second, "general lanes busy", func() bool { return int(active.Load()) == len(jobs.Lanes)-1 })
	// Every claim now fails (it touches job_attempts); the general lanes are
	// busy, so only the idle mail lane polls and fails.
	executeSQL(t, db, "DROP TABLE job_attempts")
	select {
	case err := <-done:
		if err == nil {
			t.Fatal("Run hid the failing lane")
		}
	case <-time.After(10 * time.Second):
		t.Fatal("a failing lane did not stop the others")
	}
	if n := active.Load(); n != 0 {
		t.Fatal("handlers still running after Run returned", n)
	}
}
