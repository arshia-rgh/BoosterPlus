//go:build integration

package integration

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"reflect"
	"sync/atomic"
	"testing"
	"time"

	"entgo.io/ent/dialect"
	entsql "entgo.io/ent/dialect/sql"
	"github.com/go-sql-driver/mysql"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/availabilitywindow"
	work "github.com/arshia-rgh/BoosterPlus/backend/internal/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

// The real first transaction completes every addAvailability, then rolls back
// before returning a known serialization error. No production retry hook is used.
// This test driver borrows the fixture's connection; its owner closes it.
type availabilityRetryDriver struct {
	*entsql.Driver
	armed   atomic.Bool
	commits atomic.Int64
	number  uint16
}

func (d *availabilityRetryDriver) BeginTx(ctx context.Context, opts *sql.TxOptions) (dialect.Tx, error) {
	tx, err := d.Driver.BeginTx(ctx, opts)
	if err != nil {
		return nil, err
	}
	sqlTx, ok := tx.(*entsql.Tx)
	if !ok {
		return nil, errors.Join(errors.New("expected SQL transaction"), tx.Rollback())
	}
	return &availabilityRetryTx{Tx: sqlTx, owner: d}, nil
}

type availabilityRetryTx struct {
	*entsql.Tx
	owner *availabilityRetryDriver
}

func (tx *availabilityRetryTx) Commit() error {
	tx.owner.commits.Add(1)
	if !tx.owner.armed.Swap(false) {
		return tx.Tx.Commit()
	}
	if err := tx.Rollback(); err != nil {
		return err
	}
	return &mysql.MySQLError{Number: tx.owner.number, Message: "synthetic serialization failure after complete availability series"}
}

func retryAvailabilitySeries(t *testing.T, f *fulfillmentFixture, number uint16) (*work.Store, func()) {
	t.Helper()
	driver := &availabilityRetryDriver{Driver: entsql.OpenDB(dialect.MySQL, f.auth.db), number: number}
	driver.armed.Store(true)
	client := ent.NewClient(ent.Driver(driver))
	now := func() time.Time { return time.Unix(f.auth.clock.Load(), 0) }
	auth, err := identity.New(client, f.auth.cfg, now, nil)
	if err != nil {
		t.Fatal(err)
	}
	ring, err := vault.NewKeyring("v1", map[string][]byte{"v1": vaultKey(t)})
	if err != nil {
		t.Fatal(err)
	}
	store, err := work.New(client, auth, ring, now)
	if err != nil {
		t.Fatal(err)
	}
	return store, func() {
		t.Helper()
		if driver.armed.Load() || driver.commits.Load() != 2 {
			t.Fatalf("expected one failed commit and one successful retry, got %d commits", driver.commits.Load())
		}
	}
}

func TestAvailabilitySeriesSerializationRetryReturnsOnlyCommittedWindows(t *testing.T) {
	for _, number := range []uint16{1213, 9007} {
		t.Run(fmt.Sprintf("mysql_%d", number), func(t *testing.T) {
			f := fulfillmentDB(t)
			ctx := t.Context()
			seed, start := f.availability(t)
			// Review order deliberately differs from chronological database order.
			starts := []time.Time{start.Add(21 * 24 * time.Hour), start.Add(7 * 24 * time.Hour)}
			input := work.AvailabilitySeries{RequestKey: uuid.NewString()}
			for _, at := range starts {
				input.Windows = append(input.Windows, work.WindowInput{Start: localInstant(at), End: localInstant(at.Add(time.Hour))})
			}
			store, checkRetry := retryAvailabilitySeries(t, f, number)
			created, err := store.AddAvailabilitySeries(ctx, f.booster, f.booster.User.ID, false, input)
			if err != nil {
				t.Fatal("create retried series", err)
			}
			checkRetry()
			assertCommittedSeries(t, f, seed.ID, starts, created)
			ordinary, err := f.work.AddAvailabilitySeries(ctx, f.booster, f.booster.User.ID, false, input)
			if err != nil || !reflect.DeepEqual(created, ordinary) {
				t.Fatal("retried create differs from committed series replay", err)
			}

			store, checkRetry = retryAvailabilitySeries(t, f, number)
			replayed, err := store.AddAvailabilitySeries(ctx, f.booster, f.booster.User.ID, false, input)
			if err != nil {
				t.Fatal("replay retried series", err)
			}
			checkRetry()
			assertCommittedSeries(t, f, seed.ID, starts, replayed)
			if !reflect.DeepEqual(created, replayed) {
				t.Fatal("retried existing series changed committed windows")
			}
			for _, window := range input.Windows {
				if window.RequestKey != "" {
					t.Fatal("mutated caller request keys")
				}
			}
			input.Windows[1].End = localInstant(starts[1].Add(2 * time.Hour))
			if _, err = f.work.AddAvailabilitySeries(ctx, f.booster, f.booster.User.ID, false, input); !errors.Is(err, work.ErrConflict) {
				t.Fatal("changed same-key series accepted", err)
			}
			assertCommittedSeries(t, f, seed.ID, starts, created)
		})
	}
}

func assertCommittedSeries(t *testing.T, f *fulfillmentFixture, seedID string, starts []time.Time, result work.AvailabilitySeriesResult) {
	t.Helper()
	if len(result.Windows) != len(starts) {
		t.Fatalf("returned %d windows for %d reviewed dates", len(result.Windows), len(starts))
	}
	rows, err := f.auth.client.AvailabilityWindow.Query().Where(availabilitywindow.UserIDEQ(f.booster.User.ID), availabilitywindow.IDNEQ(seedID)).All(t.Context())
	if err != nil || len(rows) != len(starts) {
		t.Fatalf("committed %d windows for %d reviewed dates: %v", len(rows), len(starts), err)
	}
	byID := make(map[string]*ent.AvailabilityWindow, len(rows))
	for _, row := range rows {
		byID[row.ID] = row
	}
	for i, window := range result.Windows {
		row := byID[window.ID]
		if row == nil {
			t.Fatalf("window %d is duplicated or was not committed", i)
		}
		if !window.StartsAt.Equal(starts[i]) || !window.EndsAt.Equal(starts[i].Add(time.Hour)) {
			t.Fatalf("window %d did not preserve review order", i)
		}
		if window.Version != row.Version || !window.StartsAt.Equal(row.StartsAt) || !window.EndsAt.Equal(row.EndsAt) || window.Timezone != row.Timezone || window.Active != row.Active {
			t.Fatalf("window %d differs from its committed row", i)
		}
		delete(byID, window.ID)
	}
}
