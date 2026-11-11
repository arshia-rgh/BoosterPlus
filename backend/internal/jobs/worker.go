package jobs

import (
	"context"
	"crypto/rand"
	"errors"
	"log/slog"
	"math/big"
	"time"

	"github.com/go-sql-driver/mysql"
)

// Handler executes idempotent effects, honoring context cancellation.
type Handler func(context.Context, Job) error

// Run processes jobs until cancellation, renewing leases while handlers run.
func Run(ctx context.Context, store *Store, handlers map[string]Handler, logger *slog.Logger) error {
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	for {
		if ctx.Err() != nil {
			return nil
		}
		job, err := claimWithRetry(ctx, store)
		if err != nil {
			if ctx.Err() != nil {
				return nil
			}
			return err
		}
		if job == nil {
			select {
			case <-ctx.Done():
				return nil
			case <-ticker.C:
				continue
			}
		}
		handler, ok := handlers[job.Kind]
		if !ok {
			handler = func(context.Context, Job) error { return errors.New("unsupported job kind") }
		}
		if err := execute(ctx, store, job, handler); err != nil {
			logger.ErrorContext(ctx, "job processing failed", "job_id", job.ID, "kind", job.Kind)
		}
	}
}

func claimWithRetry(ctx context.Context, store *Store) (*Job, error) {
	const maxAttempts = 3
	for attempt := 0; ; attempt++ {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		job, err := store.Claim(ctx)
		if err == nil || attempt+1 == maxAttempts || !claimDeadlock(err) {
			return job, err
		}
		// Claim has finished its rollback before retrying with fresh transaction
		// state. Jitter spreads contending workers.
		delay := 100 * time.Millisecond << attempt
		jitter, jitterErr := rand.Int(rand.Reader, big.NewInt(int64(delay)))
		if jitterErr != nil {
			return nil, errors.Join(err, jitterErr)
		}
		timer := time.NewTimer(delay + time.Duration(jitter.Int64()))
		select {
		case <-ctx.Done():
			timer.Stop()
			return nil, ctx.Err()
		case <-timer.C:
		}
	}
}

func claimDeadlock(err error) bool {
	// Claim joins independent rollback/rows-close failures. Only a single
	// wrapped cause is safe, even if multiple causes report a deadlock.
	if joined, ok := err.(interface{ Unwrap() []error }); ok {
		causes := joined.Unwrap()
		return len(causes) == 1 && claimDeadlock(causes[0])
	}
	if cause := errors.Unwrap(err); cause != nil {
		return claimDeadlock(cause)
	}
	var sqlErr *mysql.MySQLError
	return errors.As(err, &sqlErr) && sqlErr != nil && sqlErr.Number == 1213
}

type leaseStore interface {
	Renew(context.Context, *Job) error
	Complete(context.Context, *Job) error
	Fail(context.Context, *Job) error
}

func execute(ctx context.Context, store leaseStore, job *Job, handler Handler) error {
	work, cancel := context.WithTimeout(ctx, 5*time.Minute)
	defer cancel()
	handlerDone := make(chan struct{})
	heartbeatDone := make(chan error, 1)
	go func() {
		ticker := time.NewTicker(10 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-handlerDone:
				heartbeatDone <- nil
				return
			case <-work.Done():
				heartbeatDone <- nil
				return
			case <-ticker.C:
				renewCtx, stopRenew := context.WithTimeout(work, 10*time.Second)
				err := store.Renew(renewCtx, job)
				stopRenew()
				if err != nil {
					cancel()
					heartbeatDone <- err
					return
				}
			}
		}
	}()
	handlerErr := invoke(work, *job, handler)
	// Let an in-flight renewal finish before acknowledging with the same lease.
	close(handlerDone)
	leaseErr := <-heartbeatDone
	if ctx.Err() != nil {
		return ctx.Err()
	} // Let the lease expire so another process can retry.
	if leaseErr != nil {
		return leaseErr
	}
	if handlerErr != nil {
		return errors.Join(handlerErr, store.Fail(ctx, job))
	}
	return store.Complete(ctx, job)
}

// A faulty handler must fail/retry its job without killing the process or logging secrets.
func invoke(ctx context.Context, job Job, handler Handler) (result error) {
	defer func() {
		if recover() != nil {
			result = errors.New("job handler panicked")
		}
	}()
	return handler(ctx, job)
}
