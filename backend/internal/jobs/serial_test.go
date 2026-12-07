package jobs

import (
	"context"
	"errors"
	"sync"
	"testing"
	"time"
)

func TestSerialRunsOneCallAtATime(t *testing.T) {
	var mu sync.Mutex
	var active, peak int
	handler := Serial(func(context.Context, Job) error {
		mu.Lock()
		active++
		peak = max(peak, active)
		mu.Unlock()
		time.Sleep(5 * time.Millisecond)
		mu.Lock()
		active--
		mu.Unlock()
		return nil
	})
	var calls sync.WaitGroup
	for range 8 {
		calls.Go(func() {
			if err := handler(t.Context(), Job{}); err != nil {
				t.Error(err)
			}
		})
	}
	calls.Wait()
	if peak != 1 {
		t.Fatal("concurrent calls", peak)
	}
	release, holding := make(chan struct{}), make(chan struct{})
	busy := Serial(func(context.Context, Job) error { close(holding); <-release; return nil })
	go func() {
		if err := busy(t.Context(), Job{}); err != nil {
			t.Error(err)
		}
	}()
	<-holding
	defer close(release)
	ctx, cancel := context.WithTimeout(t.Context(), 20*time.Millisecond)
	defer cancel()
	if err := busy(ctx, Job{}); !errors.Is(err, context.DeadlineExceeded) {
		t.Fatal("a waiting call did not stop with its context", err)
	}
}
