//go:build integration

package integration

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"reflect"
	"sync/atomic"
	"testing"
	"time"

	"entgo.io/ent/dialect"
	entsql "entgo.io/ent/dialect/sql"
	"github.com/go-sql-driver/mysql"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/sellerdiscount"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
)

// A real first transaction finishes its projection, then rolls back as a
// serialization failure would. Optional fixture mutations happen only after
// rollback, so the retried READ COMMITTED transaction sees the new state.
// This driver is test-only and borrows the fixture's database connection.
type resaleRetryDriver struct {
	*entsql.Driver
	armed         atomic.Bool
	commits       atomic.Int64
	afterRollback func() error
}

func (d *resaleRetryDriver) BeginTx(ctx context.Context, opts *sql.TxOptions) (dialect.Tx, error) {
	tx, err := d.Driver.BeginTx(ctx, opts)
	if err != nil {
		return nil, err
	}
	sqlTx, ok := tx.(*entsql.Tx)
	if !ok {
		return nil, errors.Join(errors.New("retry fixture requires the SQL transaction driver"), tx.Rollback())
	}
	return &resaleRetryTx{Tx: sqlTx, owner: d}, nil
}

type resaleRetryTx struct {
	*entsql.Tx
	owner *resaleRetryDriver
}

func (tx *resaleRetryTx) Commit() error {
	tx.owner.commits.Add(1)
	if !tx.owner.armed.Swap(false) {
		return tx.Tx.Commit()
	}
	if err := tx.Rollback(); err != nil {
		return err
	}
	if tx.owner.afterRollback != nil {
		if err := tx.owner.afterRollback(); err != nil {
			return err
		}
	}
	return &mysql.MySQLError{Number: 1213, Message: "synthetic serialization failure after projection"}
}

func retryResaleProjection(t *testing.T, f *resaleFixture, afterRollback func() error) (*resale.Store, func()) {
	t.Helper()
	driver := &resaleRetryDriver{Driver: entsql.OpenDB(dialect.MySQL, f.base.auth.db), afterRollback: afterRollback}
	driver.armed.Store(true)
	client := ent.NewClient(ent.Driver(driver))
	now := func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) }
	auth, err := identity.New(client, f.base.auth.cfg, now, nil)
	if err != nil {
		t.Fatal(err)
	}
	// These projections inspect metadata only; no secret needs decryption.
	store := resale.New(client, auth, nil, now)
	return store, func() {
		t.Helper()
		if driver.armed.Load() || driver.commits.Load() != 2 {
			t.Fatalf("expected one failed commit and one successful retry, got %d commits", driver.commits.Load())
		}
	}
}

func TestResaleRetryRebuildsSellerDiscountState(t *testing.T) {
	f, pending := sellerDiscountSetup(t)
	ctx, seller, submission := t.Context(), f.intake.buyer, sellerSubmission(t, f)
	live, err := f.resale.DecideSellerDiscount(ctx, f.base.admin, pending.ID, "approve", resale.SellerDiscountChange{Version: pending.Version})
	if err != nil {
		t.Fatal(err)
	}
	preview, err := f.resale.PreviewSellerDiscount(ctx, seller, submission, resale.SellerDiscountInput{Percent: 20})
	if err != nil {
		t.Fatal(err)
	}
	pending, err = f.resale.RequestSellerDiscount(ctx, seller, submission, resale.SellerDiscountRequest{
		RequestKey: uuid.NewString(), Percent: 20, PreviewHash: preview.PreviewHash, Consent: true,
	})
	if err != nil {
		t.Fatal(err)
	}
	before, err := f.resale.SellerDiscounts(ctx, seller, submission)
	if err != nil || before.Live == nil || before.Pending == nil || before.BuyerTotal != "1110" || before.OriginalBuyerTotal != "1234" {
		t.Fatal("fixture must have live and pending discounts with different original/current totals", err)
	}
	t.Run("unchanged live and pending", func(t *testing.T) {
		store, checked := retryResaleProjection(t, f, nil)
		got, readErr := store.SellerDiscounts(ctx, seller, submission)
		if readErr != nil || !reflect.DeepEqual(got, before) {
			t.Fatalf("retry changed the successful discount snapshot: got %+v want %+v: %v", got, before, readErr)
		}
		checked()
	})
	t.Run("removed live and withdrawn pending", func(t *testing.T) {
		store, checked := retryResaleProjection(t, f, func() error {
			if _, e := f.resale.ChangeSellerDiscount(ctx, seller, live.ID, "remove", resale.SellerDiscountChange{Version: live.Version}); e != nil {
				return e
			}
			_, e := f.resale.ChangeSellerDiscount(ctx, seller, pending.ID, "withdraw", resale.SellerDiscountChange{Version: pending.Version})
			return e
		})
		got, readErr := store.SellerDiscounts(ctx, seller, submission)
		want, wantErr := f.resale.SellerDiscounts(ctx, seller, submission)
		if readErr != nil || wantErr != nil || !reflect.DeepEqual(got, want) || got.Live != nil || got.Pending != nil || got.OriginalBuyerTotal != "" || got.BuyerTotal != "1234" || len(got.History) != 2 {
			t.Fatalf("retry retained an aborted discount state: got %+v want %+v: %v %v", got, want, readErr, wantErr)
		}
		checked()
	})
	t.Run("listing disappears", func(t *testing.T) {
		store, checked := retryResaleProjection(t, f, func() error {
			return f.base.auth.client.AccountListing.DeleteOneID(f.listing.ID).Exec(ctx)
		})
		got, readErr := store.SellerDiscounts(ctx, seller, submission)
		want, wantErr := f.resale.SellerDiscounts(ctx, seller, submission)
		if readErr != nil || wantErr != nil || !reflect.DeepEqual(got, want) || got.Reason != "not_listed" || got.ListingID != "" || got.BuyerTotal != "" || len(got.History) != 0 {
			t.Fatalf("retry retained optional listing/discount fields: got %+v want %+v: %v %v", got, want, readErr, wantErr)
		}
		checked()
	})
}

func TestResaleRetryRebuildsProgress(t *testing.T) {
	f := resaleDraftDB(t, "consignment", false)
	ctx, submission := t.Context(), sellerSubmission(t, f)
	payload, err := json.Marshal(map[string]string{"offer_id": f.offer.ID})
	if err != nil {
		t.Fatal(err)
	}
	if err = f.store.SellerObligationHandler()(ctx, jobs.Job{Payload: payload}); err != nil {
		t.Fatal(err)
	}
	before, err := f.resale.Progress(ctx, f.intake.buyer, submission, false)
	if err != nil || len(before.Blockers) == 0 || before.ListingState != "draft" || before.PayoutState == "" {
		t.Fatal("fixture must have publication blockers and a payout state", err)
	}
	t.Run("unchanged blockers", func(t *testing.T) {
		store, checked := retryResaleProjection(t, f, nil)
		got, readErr := store.Progress(ctx, f.intake.buyer, submission, false)
		if readErr != nil || !reflect.DeepEqual(got, before) {
			t.Fatalf("retry duplicated progress blockers: got %+v want %+v: %v", got, before, readErr)
		}
		checked()
	})
	t.Run("published between attempts", func(t *testing.T) {
		store, checked := retryResaleProjection(t, f, func() error {
			var e error
			f.listing, e = f.resale.ChangeListing(ctx, f.base.admin, f.listing.ID, "publish", resale.ListingInput{
				Version: f.listing.Version, Product: resaleProduct(), PublicReviewed: true,
			})
			return e
		})
		got, readErr := store.Progress(ctx, f.intake.buyer, submission, false)
		want, wantErr := f.resale.Progress(ctx, f.intake.buyer, submission, false)
		if readErr != nil || wantErr != nil || !reflect.DeepEqual(got, want) || len(got.Blockers) != 0 || got.ListingState != "published" {
			t.Fatalf("retry retained obsolete publication blockers: got %+v want %+v: %v %v", got, want, readErr, wantErr)
		}
		checked()
	})
	t.Run("new unaccepted offer", func(t *testing.T) {
		old, getErr := f.base.auth.client.SellerOffer.Get(ctx, f.offer.ID)
		if getErr != nil {
			t.Fatal(getErr)
		}
		store, checked := retryResaleProjection(t, f, func() error {
			_, e := f.base.auth.client.SellerOffer.Create().SetID(uuid.NewString()).SetSubmissionID(submission).
				SetSellerID(old.SellerID).SetRequestHash(old.RequestHash).
				SetData(old.Data).SetState("offered").SetExpiresAt(old.ExpiresAt).
				SetCreatedAt(old.CreatedAt.Add(time.Second)).SetUpdatedAt(old.UpdatedAt.Add(time.Second)).Save(ctx)
			return e
		})
		got, readErr := store.Progress(ctx, f.intake.buyer, submission, false)
		want, wantErr := f.resale.Progress(ctx, f.intake.buyer, submission, false)
		if readErr != nil || wantErr != nil || !reflect.DeepEqual(got, want) || got.OfferState != "offered" || got.ListingID != "" || got.ListingState != "" || got.PayoutState != "" || got.Handover.State != "missing" || got.Handover.Locked {
			t.Fatalf("retry retained an old offer's optional progress: got %+v want %+v: %v %v", got, want, readErr, wantErr)
		}
		checked()
	})
	if _, err = f.resale.Progress(ctx, f.base.buyer, submission, false); !ent.IsNotFound(err) {
		t.Fatal("foreign customer must not see the seller progress", err)
	}
}

func TestResaleRetryRebuildsQueueAndInventoryPages(t *testing.T) {
	f, pending := sellerDiscountSetup(t)
	ctx := t.Context()
	rejected, err := f.resale.DecideSellerDiscount(ctx, f.base.admin, pending.ID, "reject", resale.SellerDiscountChange{Version: pending.Version, Note: "Synthetic rejected history for retry pagination."})
	if err != nil {
		t.Fatal(err)
	}
	template, err := f.base.auth.client.SellerDiscount.Get(ctx, rejected.ID)
	if err != nil {
		t.Fatal(err)
	}
	for range 50 {
		if _, err = f.base.auth.client.SellerDiscount.Create().SetID(uuid.NewString()).
			SetListingID(template.ListingID).SetOfferID(template.OfferID).SetOfferVersion(template.OfferVersion).
			SetReleaseID(template.ReleaseID).SetSellerID(template.SellerID).SetPercent(template.Percent).
			SetState(discounts.SellerRejected).SetData(template.Data).SetRequestKey(uuid.NewString()).
			SetRequestHash(template.RequestHash).SetConsentedAt(template.ConsentedAt).
			SetCreatedAt(template.CreatedAt).SetUpdatedAt(template.UpdatedAt).Save(ctx); err != nil {
			t.Fatal(err)
		}
	}
	queue, err := f.resale.SellerDiscountQueue(ctx, f.base.admin, discounts.SellerRejected, "")
	if err != nil || len(queue.Items) != 50 || queue.Next == "" {
		t.Fatal("fixture must have a full queue page plus continuation", err)
	}
	store, checked := retryResaleProjection(t, f, func() error {
		_, e := f.base.auth.client.SellerDiscount.Delete().Where(sellerdiscount.IDNEQ(rejected.ID)).Exec(ctx)
		return e
	})
	queue, err = store.SellerDiscountQueue(ctx, f.base.admin, discounts.SellerRejected, "")
	wantQueue, wantErr := f.resale.SellerDiscountQueue(ctx, f.base.admin, discounts.SellerRejected, "")
	if err != nil || wantErr != nil || !reflect.DeepEqual(queue, wantQueue) || len(queue.Items) != 1 || queue.Next != "" {
		t.Fatalf("retry retained queue rows/cursor: got %+v want %+v: %v %v", queue, wantQueue, err, wantErr)
	}
	checked()

	var keep string
	for range 51 {
		row, createErr := f.resale.CreatePlayoraListing(ctx, f.base.admin, playoraInput(f))
		if createErr != nil {
			t.Fatal(createErr)
		}
		keep = row.ID
	}
	filter := resale.InventoryFilter{Ownership: "playora"}
	items, next, _, err := f.resale.Inventory(ctx, f.base.admin, filter)
	if err != nil || len(items) != 50 || next == "" {
		t.Fatal("fixture must have a full inventory page plus continuation", err)
	}
	store, checked = retryResaleProjection(t, f, func() error {
		_, e := f.base.auth.client.AccountListing.Delete().Where(accountlisting.OriginEQ(accountlisting.OriginPlayora), accountlisting.IDNEQ(keep)).Exec(ctx)
		return e
	})
	items, next, counts, err := store.Inventory(ctx, f.base.admin, filter)
	wantItems, wantNext, wantCounts, wantErr := f.resale.Inventory(ctx, f.base.admin, filter)
	if err != nil || wantErr != nil || !reflect.DeepEqual(items, wantItems) || next != wantNext || counts != wantCounts || len(items) != 1 || next != "" {
		t.Fatalf("retry retained inventory cursor/counts: items %d/%d, next %q/%q, counts %+v/%+v: %v %v", len(items), len(wantItems), next, wantNext, counts, wantCounts, err, wantErr)
	}
	checked()
	if _, _, _, err = f.resale.Inventory(ctx, f.intake.buyer, filter); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("customer must not read staff inventory", err)
	}
}
