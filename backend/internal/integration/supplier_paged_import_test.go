//go:build integration

package integration

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplieritem"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

type pagedSupplierReader struct {
	merchant  string
	discovery suppliers.CatalogDiscovery
	calls     int
	before    func()
	err       error
	products  []suppliers.Product
}

func (r *pagedSupplierReader) Connection() suppliers.Connection { return suppliers.FazerProduction }
func (r *pagedSupplierReader) MerchantID() string               { return r.merchant }
func (r *pagedSupplierReader) Catalog(context.Context) (suppliers.Catalog, error) {
	return suppliers.Catalog{}, errors.New("paged import incorrectly used bulk path")
}
func (r *pagedSupplierReader) Discover(context.Context) (suppliers.CatalogDiscovery, error) {
	return r.discovery, nil
}
func (r *pagedSupplierReader) CatalogPage(_ context.Context, category suppliers.DiscoveryCategory) ([]suppliers.Product, error) {
	r.calls++
	if r.before != nil {
		r.before()
	}
	if r.err != nil {
		return nil, r.err
	}
	if r.products != nil {
		return r.products, nil
	}
	return []suppliers.Product{{ID: category.Key + ":product", GameID: category.Key, CategoryID: category.Key, Name: "Synthetic coins", Source: &suppliers.SourceEvidence{Family: category.Family, CategoryID: category.NativeID, OfferID: "one"}, Offers: []suppliers.Offer{{ID: "one", Cost: "1.25", Available: true, Quantity: suppliers.Quantity{Kind: "one", Min: "1", Max: "1", Step: "1"}}}}}, nil
}

func pagedSupplierFixture(t *testing.T, f *orderFixture) (*supply.Store, *pagedSupplierReader) {
	t.Helper()
	r := &pagedSupplierReader{merchant: strings.Repeat("a", 64), discovery: suppliers.CatalogDiscovery{Version: 1, Connection: suppliers.FazerProduction, Categories: []suppliers.DiscoveryCategory{{Key: "topup:first", Family: "topup", NativeID: "first", Name: "First"}, {Key: "code:second", Family: "gift_card", NativeID: "second", Name: "Second"}}}}
	s, err := supply.New(f.auth.client, f.auth.service, []supply.CatalogReader{r}, func() time.Time { return time.Unix(f.auth.clock.Load(), 0) })
	if err != nil {
		t.Fatal(err)
	}
	return s, r
}

func pagedJob(t *testing.T, f *orderFixture, id string, page, retry int) jobs.Job {
	t.Helper()
	var payload []byte
	if err := f.auth.db.QueryRowContext(t.Context(), "SELECT payload FROM jobs WHERE idempotency_key=?", fmt.Sprintf("supplier-page:%s:%d:%d", id, page, retry)).Scan(&payload); err != nil {
		t.Fatal(err)
	}
	return jobs.Job{Payload: payload}
}

func startPagedImport(t *testing.T, f *orderFixture, s *supply.Store) string {
	t.Helper()
	run, err := s.RequestImport(t.Context(), f.admin, suppliers.FazerProduction, uuid.NewString())
	if err != nil {
		t.Fatal(err)
	}
	if err = s.ImportHandler()(t.Context(), supplierImportJob(t, run.ID)); err != nil {
		t.Fatal(err)
	}
	return run.ID
}

func TestSupplierPagedImportRetainsSoldOutZeroMaximumPrivately(t *testing.T) {
	f := orderDB(t)
	s, r := pagedSupplierFixture(t, f)
	stock, minimum, maximum, offerID := 0, 1, 0, "sold-out-card"
	products, err := fazercards.NormalizeGiftCards(fazercards.GiftCards{
		Category: fazercards.Category{ID: "test_us", Name: "Test US cards"}, Kind: fazercards.GiftCard,
		Offers: []fazercards.GiftCardOffer{{ID: &offerID, Name: "Sold out", Cost: "2", Stock: &stock, Minimum: &minimum, Maximum: &maximum}},
	})
	if err != nil || len(products) != 1 {
		t.Fatal("sold-out fixture did not normalize", err)
	}
	r.products = products
	r.discovery.Categories = []suppliers.DiscoveryCategory{{Key: products[0].CategoryID, Family: "gift_card", NativeID: "test_us", Name: "Test US cards"}}
	id := startPagedImport(t, f, s)
	job := pagedJob(t, f, id, 1, 0)
	if err = s.ImportHandler()(t.Context(), job); err != nil {
		t.Fatal("sold-out category blocked import completion", err)
	}
	page, err := s.Library(t.Context(), f.admin, suppliers.FazerProduction, supply.Filters{})
	if err != nil || page.Import == nil || page.Import.ID != id || page.Import.State != "complete" || len(page.Items) != 1 || page.Connection.PurchasesEnabled {
		t.Fatal("import did not remain private with purchasing disabled", err)
	}
	item := page.Items[0]
	if len(item.Offers) != 1 || item.Offers[0].Available || !slices.Contains(item.ReviewIssues, "source_out_of_stock") || item.Offers[0].Quantity.Min != "1" || item.Offers[0].Quantity.Max != "1" {
		t.Fatal("sold-out public projection became buyable")
	}
	saved, err := f.auth.client.SupplierItem.Query().Where(supplieritem.ImportIDEQ(id)).Only(t.Context())
	if err != nil || saved.Data == nil || saved.Data.Source == nil || saved.Data.Source.Maximum == nil || *saved.Data.Source.Maximum != 0 || saved.Data.Source.Stock == nil || *saved.Data.Source.Stock != 0 {
		t.Fatal("import lost the actual supplier bounds", err)
	}
	if err = s.ImportHandler()(t.Context(), job); err != nil || r.calls != 1 {
		t.Fatal("completed page replayed supplier reads", err)
	}
	if count, e := f.auth.client.ShopProduct.Query().Count(t.Context()); e != nil || count != 0 {
		t.Fatal("catalog import published products", e)
	}
}

func TestSupplierPagedImportAtomicReplayAndCompletion(t *testing.T) {
	f := orderDB(t)
	s, r := pagedSupplierFixture(t, f)
	ctx := t.Context()
	id := startPagedImport(t, f, s)
	first := pagedJob(t, f, id, 1, 0)
	if _, err := s.Library(ctx, f.admin, suppliers.FazerProduction, supply.Filters{ImportID: id}); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("partial import exposed", err)
	}
	r.before = func() {
		// A duplicate worker cannot acquire the active page lease.
		if err := s.ImportHandler()(ctx, first); err != nil {
			t.Error("concurrent page not deferred", err)
		}
		f.auth.clock.Add(361)
	}
	if err := s.ImportHandler()(ctx, first); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("expired page committed", err)
	}
	if count, err := f.auth.client.SupplierItem.Query().Where(supplieritem.ImportIDEQ(id)).Count(ctx); err != nil || count != 0 {
		t.Fatal("partial category committed", err)
	}
	r.before = nil
	if err := s.ImportHandler()(ctx, first); err != nil {
		t.Fatal(err)
	}
	before := r.calls
	if err := s.ImportHandler()(ctx, first); err != nil || r.calls != before {
		t.Fatal("committed page replayed network", err)
	}
	if err := s.ImportHandler()(ctx, pagedJob(t, f, id, 2, 0)); err != nil {
		t.Fatal(err)
	}
	page, err := s.Library(ctx, f.admin, suppliers.FazerProduction, supply.Filters{})
	if err != nil || page.Import == nil || page.Import.ID != id || len(page.Items) != 2 || page.Import.ProductCount != 2 || page.Import.OfferCount != 2 {
		t.Fatal("complete snapshot incorrect", err)
	}
	if count, e := f.auth.client.ShopProduct.Query().Count(ctx); e != nil || count != 0 {
		t.Fatal("discovery published products", e)
	}
	if err = s.ImportHandler()(ctx, pagedJob(t, f, id, 2, 0)); err != nil || r.calls != before+1 {
		t.Fatal("final acknowledgement replayed", err)
	}
}

func TestSupplierPagedImportCancellationIdentityAndAuthorityFences(t *testing.T) {
	f := orderDB(t)
	s, r := pagedSupplierFixture(t, f)
	ctx := t.Context()
	id := startPagedImport(t, f, s)
	r.before = func() {
		if err := s.CancelImport(ctx, f.admin, id); err != nil {
			t.Error(err)
		}
	}
	if err := s.ImportHandler()(ctx, pagedJob(t, f, id, 1, 0)); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("cancelled page committed", err)
	}
	r.before = nil
	other := startPagedImport(t, f, s)
	if err := s.ImportHandler()(ctx, pagedJob(t, f, id, 1, 0)); err != nil {
		t.Fatal(err)
	}
	conn, err := f.auth.client.SupplierConnection.Get(ctx, string(suppliers.FazerProduction))
	if err != nil || conn.ActiveImport != other {
		t.Fatal("cancelled replay cleared another import", err)
	}
	r.merchant = strings.Repeat("b", 64)
	if err = s.ImportHandler()(ctx, pagedJob(t, f, other, 1, 0)); err != nil {
		t.Fatal(err)
	}
	row, err := f.auth.client.SupplierImport.Get(ctx, other)
	if err != nil || row.State != "failed" || row.Issue != "account_changed" {
		t.Fatal("changed merchant not stopped", err)
	}
	r.merchant = strings.Repeat("a", 64)
	id = startPagedImport(t, f, s)
	r.before = func() {
		if _, e := f.auth.client.User.UpdateOneID(f.admin.User.ID).AddAuthVersion(1).Save(ctx); e != nil {
			t.Error(e)
		}
	}
	if err = s.ImportHandler()(ctx, pagedJob(t, f, id, 1, 0)); err != nil {
		t.Fatal(err)
	}
	row, err = f.auth.client.SupplierImport.Get(ctx, id)
	if err != nil || row.State != "failed" || row.Issue != "authority_changed" {
		t.Fatal("revoked importer stranded", err)
	}
	conn, err = f.auth.client.SupplierConnection.Get(ctx, string(suppliers.FazerProduction))
	if err != nil || conn.ActiveImport != "" || conn.CurrentImport != "" {
		t.Fatal("unauthorized import exposed or stranded", err)
	}
	if count, e := f.auth.client.SupplierItem.Query().Count(ctx); e != nil || count != 0 {
		t.Fatal("fenced products persisted", e)
	}
}

type pagedRateLimit struct{}

func (pagedRateLimit) Error() string             { return "synthetic rate limit" }
func (pagedRateLimit) RetryableRead() bool       { return true }
func (pagedRateLimit) RetryDelay() time.Duration { return 2 * time.Minute }

func TestSupplierPagedImportBackoffCorruptionAndIncompleteFinalization(t *testing.T) {
	f := orderDB(t)
	s, r := pagedSupplierFixture(t, f)
	ctx := t.Context()
	baseline := startPagedImport(t, f, s)
	for page := 1; page <= 2; page++ {
		if err := s.ImportHandler()(ctx, pagedJob(t, f, baseline, page, 0)); err != nil {
			t.Fatal(err)
		}
	}
	id := startPagedImport(t, f, s)
	first := pagedJob(t, f, id, 1, 0)
	r.err = pagedRateLimit{}
	if err := s.ImportHandler()(ctx, first); err != nil {
		t.Fatal(err)
	}
	var at time.Time
	if err := f.auth.db.QueryRowContext(ctx, "SELECT available_at FROM jobs WHERE idempotency_key=?", fmt.Sprintf("supplier-page:%s:1:1", id)).Scan(&at); err != nil || at.Before(time.Unix(f.auth.clock.Load(), 0).Add(2*time.Minute)) {
		t.Fatal("retry timing ignored", err)
	}
	before := r.calls
	if err := s.ImportHandler()(ctx, first); err != nil || r.calls != before {
		t.Fatal("old retry replay fetched again", err)
	}
	r.err = nil
	if err := s.ImportHandler()(ctx, pagedJob(t, f, id, 1, 1)); err != nil {
		t.Fatal(err)
	}
	// Missing prior-page evidence must never activate an incomplete snapshot.
	if _, err := f.auth.client.SupplierItem.Delete().Where(supplieritem.ImportIDEQ(id)).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	if err := s.ImportHandler()(ctx, pagedJob(t, f, id, 2, 0)); err != nil {
		t.Fatal(err)
	}
	row, err := f.auth.client.SupplierImport.Get(ctx, id)
	if err != nil || row.State != "failed" || row.Issue != "catalog_incomplete" {
		t.Fatal("missing page activated", err)
	}
	id = startPagedImport(t, f, s)
	job := pagedJob(t, f, id, 1, 0)
	if _, err = f.auth.client.SupplierImport.UpdateOneID(id).SetMetadata(map[string]any{"paged_import": map[string]any{"next": 2}}).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if err = s.ImportHandler()(ctx, job); err != nil {
		t.Fatal(err)
	}
	row, err = f.auth.client.SupplierImport.Get(ctx, id)
	if err != nil || row.State != "failed" || row.Issue != "catalog_progress_invalid" {
		t.Fatal("corrupt cursor resumed", err)
	}
	page, err := s.Library(ctx, f.admin, suppliers.FazerProduction, supply.Filters{})
	if err != nil || page.Import == nil || page.Import.ID != baseline {
		t.Fatal("failed imports replaced last complete catalog", err)
	}
}

func TestSupplierPagedImportQueueLeaseRecoveryDoesNotExhaust(t *testing.T) {
	f := orderDB(t)
	s, _ := pagedSupplierFixture(t, f)
	ctx := t.Context()
	id := startPagedImport(t, f, s)
	// The discovery handler committed before its queue acknowledgement.
	queue := jobs.New(f.auth.db)
	if _, err := f.auth.db.ExecContext(ctx, "UPDATE jobs SET state='complete' WHERE kind<>'supplier.import'"); err != nil {
		t.Fatal(err)
	}
	job, err := queue.Claim(ctx)
	if err != nil || job == nil {
		t.Fatal("discovery queue missing", err)
	}
	if err = s.ImportHandler()(ctx, *job); err != nil {
		t.Fatal(err)
	}
	if err = queue.Complete(ctx, job); err != nil {
		t.Fatal(err)
	}
	if _, err = f.auth.db.ExecContext(ctx, "UPDATE jobs SET available_at=DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 1 SECOND) WHERE kind='supplier.import' AND state='pending'"); err != nil {
		t.Fatal(err)
	}
	job, err = queue.Claim(ctx)
	if err != nil || job == nil {
		t.Fatal("page queue missing", err)
	}
	lease := uuid.NewString()
	if _, err = f.auth.client.SupplierImport.UpdateOneID(id).SetState("loading").SetLeaseOwner(lease).SetLeaseUntil(time.Unix(f.auth.clock.Load(), 0).Add(6 * time.Minute)).Save(ctx); err != nil {
		t.Fatal(err)
	}
	// Reproduce the final permitted queue reclaim while its business lease
	// is still live. This must schedule recovery, not fail the fifth attempt.
	if _, err = f.auth.db.ExecContext(ctx, "UPDATE jobs SET attempts=4,lease_until=DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 1 SECOND) WHERE id=?", job.ID); err != nil {
		t.Fatal(err)
	}
	job, err = queue.Claim(ctx)
	if err != nil || job == nil || job.Attempts != 5 {
		t.Fatal("queue reclaim not exercised", err)
	}
	if err = s.ImportHandler()(ctx, *job); err != nil {
		t.Fatal("active business lease consumed final retry", err)
	}
	if err = queue.Complete(ctx, job); err != nil {
		t.Fatal(err)
	}
	var state string
	if err = f.auth.db.QueryRowContext(ctx, "SELECT state FROM jobs WHERE id=?", job.ID).Scan(&state); err != nil || state != "complete" {
		t.Fatal("reclaimed job exhausted", err)
	}
	f.auth.clock.Add(361)
	key := "supplier-wait:" + id + ":" + lease
	if _, err = f.auth.db.ExecContext(ctx, "UPDATE jobs SET available_at=DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 1 SECOND) WHERE idempotency_key=?", key); err != nil {
		t.Fatal(err)
	}
	continuation, err := queue.Claim(ctx)
	if err != nil || continuation == nil || continuation.Attempts != 1 {
		t.Fatal("durable continuation missing", err)
	}
	if err = s.ImportHandler()(ctx, *continuation); err != nil {
		t.Fatal(err)
	}
	if err = queue.Complete(ctx, continuation); err != nil {
		t.Fatal(err)
	}
	if count, e := f.auth.client.SupplierItem.Query().Where(supplieritem.ImportIDEQ(id)).Count(ctx); e != nil || count != 1 {
		t.Fatal("expired page did not resume exactly once", e)
	}
}
