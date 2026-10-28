package supply

import (
	"context"
	"encoding/json"
	"errors"
	"strconv"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierconnection"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// PagedCatalogReader prevents a large multi-category catalog from occupying a
// single import lease. Its discovery sequence is persisted before product reads.
type PagedCatalogReader interface {
	CatalogReader
	Discover(context.Context) (suppliers.CatalogDiscovery, error)
	CatalogPage(context.Context, suppliers.DiscoveryCategory) ([]suppliers.Product, error)
}

type importProgress struct {
	Discovery suppliers.CatalogDiscovery `json:"discovery"`
	Digest    string                     `json:"digest"`
	Next      int                        `json:"next"`
	Retry     int                        `json:"retry"`
}

func pageProgress(row *ent.SupplierImport) (importProgress, error) {
	var out importProgress
	if row.Metadata == nil {
		if row.ProductCount != 0 || row.OfferCount != 0 {
			return out, ErrInvalid
		}
		return out, nil
	}
	raw, err := json.Marshal(row.Metadata["paged_import"])
	if err != nil || len(raw) > 8<<20 || string(raw) == "null" || suppliers.DecodeEvidenceJSON(raw, &out) != nil || out.Next < 0 || out.Retry < 0 || out.Retry > 8 {
		return out, ErrInvalid
	}
	if out.Next == 0 {
		if out.Digest != "" || out.Discovery.Version != 0 || len(out.Discovery.Categories) != 0 || row.ProductCount != 0 || row.OfferCount != 0 {
			return out, ErrInvalid
		}
		return out, nil
	}
	digest, err := suppliers.DiscoveryDigest(out.Discovery)
	if err != nil || digest != out.Digest || out.Discovery.Connection != suppliers.Connection(row.ConnectionID) || out.Next > len(out.Discovery.Categories)+1 || (row.State != "complete" && out.Next == len(out.Discovery.Categories)+1) {
		return out, ErrInvalid
	}
	return out, nil
}

func pageMetadata(progress importProgress) (map[string]any, error) {
	raw, err := json.Marshal(progress)
	if err != nil || len(raw) > 8<<20 {
		return nil, ErrInvalid
	}
	var value map[string]any
	if json.Unmarshal(raw, &value) != nil {
		return nil, ErrInvalid
	}
	return map[string]any{"paged_import": value}, nil
}

func (s *Store) importPage(ctx context.Context, row *ent.SupplierImport, input importJob, reader PagedCatalogReader) error {
	if reader.MerchantID() != row.MerchantID {
		return s.stopInvalidPageAuthority(ctx, row, "account_changed")
	}
	lease := uuid.NewString()
	var progress importProgress
	claimed := false
	err := s.auth.StaffJobTransaction(ctx, row.CreatedBy, row.AuthVersion, func(tx *ent.Tx) error {
		current, e := tx.SupplierImport.Get(ctx, row.ID)
		if e != nil {
			return e
		}
		conn, e := tx.SupplierConnection.Get(ctx, row.ConnectionID)
		if e != nil {
			return e
		}
		if conn.ActiveImport != row.ID || (current.State != "queued" && current.State != "loading") {
			return nil
		}
		if conn.MerchantID != row.MerchantID || current.MerchantID != row.MerchantID {
			return ErrConflict
		}
		progress, e = pageProgress(current)
		if e != nil {
			return s.failPageTx(ctx, tx, row, "catalog_progress_invalid")
		}
		if input.Cursor < progress.Next || input.Cursor == progress.Next && input.Retry < progress.Retry {
			return nil // Committed page replay after a lost queue acknowledgement.
		}
		if input.Cursor != progress.Next || input.Retry != progress.Retry || input.Digest != progress.Digest {
			return ErrConflict
		}
		if current.LeaseUntil != nil && current.LeaseUntil.After(s.now()) {
			// A crashed queue worker can be reclaimed before this business
			// lease expires. A durable wake-up avoids exhausting queue retries.
			return s.deferActivePage(ctx, tx, current, input)
		}
		_, e = tx.SupplierImport.UpdateOne(current).SetState("loading").SetLeaseOwner(lease).SetLeaseUntil(s.now().Add(importLease)).SetIssue("").SetUpdatedAt(s.now()).Save(ctx)
		claimed = e == nil
		return e
	})
	if errors.Is(err, identity.ErrForbidden) {
		return s.stopInvalidPageAuthority(ctx, row, "authority_changed")
	}
	if err != nil || !claimed {
		return err
	}
	// Leave a full minute for fenced persistence before the queue's 5m timeout.
	readCtx, cancel := context.WithTimeout(ctx, 4*time.Minute)
	defer cancel()
	var products []suppliers.Product
	if input.Cursor == 0 {
		progress.Discovery, err = reader.Discover(readCtx)
		if err == nil {
			progress.Digest, err = suppliers.DiscoveryDigest(progress.Discovery)
			if progress.Discovery.Connection != suppliers.Connection(row.ConnectionID) {
				err = ErrInvalid
			}
		}
	} else {
		products, err = reader.CatalogPage(readCtx, progress.Discovery.Categories[input.Cursor-1])
	}
	if err != nil {
		return s.pageFetchFailure(ctx, row, input, lease, err)
	}
	err = s.commitPage(ctx, row, input, lease, progress, products)
	if errors.Is(err, identity.ErrForbidden) {
		return s.stopInvalidPageAuthority(ctx, row, "authority_changed")
	}
	return err
}

func (s *Store) failPageTx(ctx context.Context, tx *ent.Tx, row *ent.SupplierImport, issue string) error {
	if _, err := tx.SupplierImport.UpdateOneID(row.ID).SetState("failed").SetIssue(issue).SetLeaseOwner("").ClearLeaseUntil().SetUpdatedAt(s.now()).Save(ctx); err != nil {
		return err
	}
	_, err := tx.SupplierConnection.Update().Where(supplierconnection.IDEQ(row.ConnectionID), supplierconnection.ActiveImportEQ(row.ID)).SetActiveImport("").SetUpdatedAt(s.now()).Save(ctx)
	return err
}

// stopInvalidPageAuthority is cleanup only: it cannot write catalog items,
// change a current catalog or clear another import's active pointer.
func (s *Store) stopInvalidPageAuthority(ctx context.Context, row *ent.SupplierImport, issue string) error {
	return s.auth.SystemTransaction(ctx, func(tx *ent.Tx) error {
		current, err := tx.SupplierImport.Get(ctx, row.ID)
		if err != nil || (current.State != "queued" && current.State != "loading") {
			return err
		}
		if current.CreatedBy != row.CreatedBy || current.AuthVersion != row.AuthVersion || current.ConnectionID != row.ConnectionID || current.MerchantID != row.MerchantID {
			return ErrConflict
		}
		switch issue {
		case "authority_changed":
			actor, e := tx.User.Get(ctx, row.CreatedBy)
			if e != nil {
				return e
			}
			if actor.Portal == string(identity.PortalAdmin) && actor.DeletedAt == nil && !actor.Suspended && actor.MfaEnabled && actor.EmailVerifiedAt != nil && actor.AuthVersion == row.AuthVersion && (actor.Role == identity.RoleAdmin || actor.Role == identity.RoleOwner) {
				return ErrConflict
			}
		case "account_changed":
			reader := s.readers[suppliers.Connection(row.ConnectionID)]
			if reader != nil && reader.MerchantID() == row.MerchantID {
				return ErrConflict
			}
		default:
			return ErrInvalid
		}
		return s.failPageTx(ctx, tx, row, issue)
	})
}

func (s *Store) enqueuePage(ctx context.Context, tx *ent.Tx, row *ent.SupplierImport, progress importProgress, delay time.Duration) error {
	raw, err := json.Marshal(importJob{ID: row.ID, Cursor: progress.Next, Retry: progress.Retry, Digest: progress.Digest})
	if err != nil {
		return ErrInvalid
	}
	key := "supplier-page:" + row.ID + ":" + strconv.Itoa(progress.Next) + ":" + strconv.Itoa(progress.Retry)
	id, err := jobs.EnqueueEntTx(ctx, tx, "supplier.import", key, raw)
	if err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, "UPDATE jobs SET available_at=? WHERE id=? AND state='pending'", s.now().Add(delay), id)
	return err
}

func (s *Store) deferActivePage(ctx context.Context, tx *ent.Tx, row *ent.SupplierImport, input importJob) error {
	if row.LeaseUntil == nil || !validID(row.LeaseOwner) {
		return s.failPageTx(ctx, tx, row, "catalog_progress_invalid")
	}
	raw, err := json.Marshal(input)
	if err != nil {
		return ErrInvalid
	}
	// One continuation per lease, even if several duplicate jobs find it.
	key := "supplier-wait:" + row.ID + ":" + row.LeaseOwner
	id, err := jobs.EnqueueEntTx(ctx, tx, "supplier.import", key, raw)
	if err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, "UPDATE jobs SET available_at=? WHERE id=? AND state='pending'", row.LeaseUntil.Add(time.Second), id)
	return err
}

type delayedCatalogError interface {
	RetryableRead() bool
	RetryDelay() time.Duration
}

func (s *Store) pageFetchFailure(ctx context.Context, row *ent.SupplierImport, input importJob, lease string, failure error) error {
	var delayed delayedCatalogError
	retry := errors.As(failure, &delayed) && delayed.RetryableRead()
	err := s.auth.StaffJobTransaction(ctx, row.CreatedBy, row.AuthVersion, func(tx *ent.Tx) error {
		if e := s.fenced(ctx, tx, row, lease); e != nil {
			return e
		}
		current, e := tx.SupplierImport.Get(ctx, row.ID)
		if e != nil {
			return e
		}
		progress, e := pageProgress(current)
		if e != nil || progress.Next != input.Cursor || progress.Retry != input.Retry || progress.Digest != input.Digest {
			return ErrConflict
		}
		if !retry || progress.Retry >= 8 {
			return s.failPageTx(ctx, tx, row, "supplier_unavailable")
		}
		progress.Retry++
		metadata, e := pageMetadata(progress)
		if e != nil {
			return e
		}
		delay := min(max(delayed.RetryDelay(), time.Duration(1<<progress.Retry)*time.Second), time.Hour)
		if _, e = tx.SupplierImport.UpdateOne(current).SetMetadata(metadata).SetState("queued").SetIssue("waiting_for_supplier").SetLeaseOwner("").ClearLeaseUntil().SetUpdatedAt(s.now()).Save(ctx); e != nil {
			return e
		}
		return s.enqueuePage(ctx, tx, row, progress, delay)
	})
	if errors.Is(err, identity.ErrForbidden) {
		return s.stopInvalidPageAuthority(ctx, row, "authority_changed")
	}
	return err
}

func validatePage(category suppliers.DiscoveryCategory, products []suppliers.Product) (int, error) {
	if products == nil || len(products) > 10000 {
		return 0, ErrInvalid
	}
	seen, offers := map[string]bool{}, 0
	bytes := 2
	for _, product := range products {
		if product.ID == "" || len(product.ID) > 240 || seen[product.ID] || product.GameID != category.Key || product.CategoryID != category.Key || product.Name == "" || len(product.Name) > 2000 || product.Source == nil || product.Source.Family != category.Family || product.Source.CategoryID != category.NativeID || len(product.Offers) > 1000 {
			return 0, ErrInvalid
		}
		raw, err := json.Marshal(product)
		if err != nil || bytes+len(raw)+1 > 8<<20 {
			return 0, ErrInvalid
		}
		bytes += len(raw) + 1
		seen[product.ID] = true
		offers += len(product.Offers)
	}
	return offers, nil
}
