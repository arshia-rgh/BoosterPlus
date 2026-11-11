package jobs

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"testing/synctest"
	"time"
)

func TestInvalidJobsFailBeforeDatabaseAccess(t *testing.T) {
	// Validation must reject these before a zero-value transaction can be used.
	for _, input := range []struct{ kind, key, payload string }{{"bad kind", "key", "{}"}, {"system.ping", "", "{}"}, {"system.ping", strings.Repeat("x", 161), "{}"}, {"system.ping", "key", "{"}, {"system.ping", "key", "{} {}"}, {"system.ping", "key", strings.Repeat("x", 16385)}} {
		if _, err := EnqueueTx(t.Context(), &sql.Tx{}, input.kind, input.key, json.RawMessage(input.payload)); err == nil {
			t.Fatal("invalid job accepted")
		}
	}
	if _, err := EnqueueTx(t.Context(), nil, "system.ping", "key", json.RawMessage(`{}`)); err == nil {
		t.Fatal("nil transaction accepted")
	}
}
func TestHandlerPanicIsRedacted(t *testing.T) {
	err := invoke(t.Context(), Job{}, func(context.Context, Job) error { panic("secret-marker") })
	if err == nil || strings.Contains(err.Error(), "secret-marker") {
		t.Fatal("panic was not safely converted")
	}
}

type testLease struct {
	renew             func(context.Context) error
	completed, failed bool
}

func (s *testLease) Renew(ctx context.Context, _ *Job) error { return s.renew(ctx) }
func (s *testLease) Complete(context.Context, *Job) error    { s.completed = true; return nil }
func (s *testLease) Fail(context.Context, *Job) error        { s.failed = true; return nil }

func TestFinishingDuringRenewal(t *testing.T) {
	for _, handlerErr := range []error{nil, errors.New("failed")} {
		synctest.Test(t, func(t *testing.T) {
			started := make(chan struct{})
			store := &testLease{renew: func(ctx context.Context) error {
				close(started)
				select {
				case <-ctx.Done():
					return ctx.Err()
				case <-time.After(time.Second):
					return nil
				}
			}}
			err := execute(t.Context(), store, &Job{}, func(context.Context, Job) error { <-started; return handlerErr })
			if !errors.Is(err, handlerErr) || store.completed != (handlerErr == nil) || store.failed != (handlerErr != nil) {
				t.Fatalf("wrong disposition after in-flight renewal: err=%v, complete=%t, fail=%t", err, store.completed, store.failed)
			}
		})
	}
}
func TestLostRenewalCancelsHandlerWithoutAcknowledgement(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		store := &testLease{renew: func(context.Context) error { return ErrLeaseLost }}
		err := execute(t.Context(), store, &Job{}, func(ctx context.Context, _ Job) error { <-ctx.Done(); return ctx.Err() })
		if !errors.Is(err, ErrLeaseLost) || store.completed || store.failed {
			t.Fatal("lost lease acknowledged", err)
		}
	})
}
