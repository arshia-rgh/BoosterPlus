package supply

import (
	"context"
	"errors"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierattempt"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpurchase"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// ErrBalance leaves the existing paid obligation unchanged.
var ErrBalance = errors.New("supplier balance is still insufficient")

// RetryInput carries a request ID that is the new attempt reference and makes lost responses
// and double clicks replayable without creating another purchase.
type RetryInput struct {
	Version   int    `json:"version"`
	RequestID string `json:"request_id"`
}

func (s *Purchaser) retryBlocked(ctx context.Context, tx *ent.Tx, row *ent.SupplierPurchase, entry *ent.SupplierAttempt) string {
	preflight := !row.PostClaimed && entry.State == "preflight_failed"
	if row.ConnectionID != string(suppliers.NexusProduction) && row.ConnectionID != string(suppliers.NexusSandbox) && (row.ConnectionID != string(suppliers.FazerProduction) || !preflight) {
		return "unsupported"
	}
	if row.State != "retryable" || row.Issue != "" || (!row.PostClaimed && !preflight) || !retryDisposition(entry.Disposition) || entry.ID != attemptID(row) || (entry.State != "rejected" && entry.State != "failed" && !preflight) {
		return "not_confirmed_safe"
	}
	if row.LeaseUntil != nil && row.LeaseUntil.After(s.now()) {
		return "checking"
	}
	if err := s.purchaseConnection(ctx, tx, row, true); err != nil {
		return "purchasing_paused"
	}
	if err := paid(ctx, tx, row); err != nil {
		return "payment_or_order_hold"
	}
	request, err := request(row)
	if err != nil {
		return "product_review"
	}
	values, err := s.inputs(ctx, tx, row, request.Offer.Fields)
	clear(values)
	if err != nil {
		return "delivery_details_expired"
	}
	return ""
}

func (s *Purchaser) retryRow(ctx context.Context, tx *ent.Tx, orderID string) (*ent.SupplierPurchase, error) {
	return tx.SupplierPurchase.Query().Where(supplierpurchase.OrderIDEQ(orderID)).Only(ctx)
}

// Retry only schedules one new attempt after two current-authority checks. The
// worker still verifies price, payment, case, recipient and the durable POST fence.
func (s *Purchaser) Retry(ctx context.Context, auth *identity.Service, principal *identity.Principal, orderID string, input RetryInput) error {
	if auth == nil || !validID(orderID) || !validID(input.RequestID) || !validVersion(input.Version) {
		return ErrInvalid
	}
	var row *ent.SupplierPurchase
	replayed := false
	check := func(tx *ent.Tx, current *identity.Principal) error {
		var err error
		row, err = s.retryRow(ctx, tx, orderID)
		if err != nil {
			return err
		}
		old, err := tx.SupplierAttempt.Get(ctx, input.RequestID)
		if err == nil {
			if old.PurchaseID != row.ID || old.ActorID != current.User.ID || old.Number <= 1 {
				return ErrConflict
			}
			replayed = true
			return nil
		}
		if !ent.IsNotFound(err) {
			return err
		}
		if row.Version != input.Version {
			return ErrConflict
		}
		entry, err := s.attempt(ctx, tx, row)
		if err != nil {
			return err
		}
		if s.retryBlocked(ctx, tx, row, entry) != "" {
			return ErrConflict
		}
		return nil
	}
	if err := auth.StaffTransaction(ctx, principal, true, check); err != nil {
		return err
	}
	if replayed {
		return nil
	}
	if row.ConnectionID != string(suppliers.FazerProduction) {
		reader, ok := s.providers[suppliers.Connection(row.ConnectionID)].(interface {
			Balance(context.Context) (suppliers.Decimal, error)
		})
		if !ok {
			return ErrUnavailable
		}
		balance, err := reader.Balance(ctx)
		if err != nil {
			return ErrUnavailable
		}
		available, e1 := balance.Rational()
		maximum, e2 := suppliers.Decimal(row.MaximumCost).Rational()
		if e1 != nil || e2 != nil {
			return ErrUnavailable
		}
		if available.Cmp(maximum) < 0 {
			return ErrBalance
		}
	}
	return auth.StaffTransaction(ctx, principal, true, func(tx *ent.Tx, current *identity.Principal) error {
		if err := check(tx, current); err != nil {
			return err
		}
		if replayed {
			return nil
		}
		entry, err := s.attempt(ctx, tx, row)
		if err != nil {
			return err
		}
		if entry.Number >= 1000000 {
			return ErrConflict
		}
		_, err = tx.SupplierAttempt.Create().SetID(input.RequestID).SetPurchaseID(row.ID).SetConnectionID(row.ConnectionID).SetNumber(entry.Number + 1).SetActorID(current.User.ID).SetCreatedAt(s.now()).SetUpdatedAt(s.now()).Save(ctx)
		if err != nil {
			return err
		}
		row, err = tx.SupplierPurchase.UpdateOne(row).SetAttemptID(input.RequestID).SetPostClaimed(false).SetState("checking").SetIssue("").ClearProviderID().SetProviderStatus("").SetCandidateProviderID("").SetActualCost("").SetDelivered("").SetScanOffset(0).SetLeaseOwner("").ClearLeaseUntil().SetNextCheck(s.now()).AddVersion(1).SetUpdatedAt(s.now()).Save(ctx)
		if err != nil {
			return err
		}
		if err = scheduleDispatch(ctx, tx, row); err != nil {
			return err
		}
		return audit(ctx, tx, current.User.ID, row.ID, "purchase_retry_requested", row.Version, s.now())
	})
}

// AttemptView contains staff metadata only; retained response bodies require a
// separate recent-verification reveal and are never returned to customer routes.
type AttemptView struct {
	ID          string    `json:"id"`
	Number      int       `json:"number"`
	State       string    `json:"state"`
	ProviderID  *string   `json:"provider_id,omitempty"`
	Code        string    `json:"error_code"`
	HTTPStatus  int       `json:"http_status"`
	Disposition string    `json:"disposition"`
	HasDetails  bool      `json:"has_details"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// StaffPurchase is intentionally not embedded in the customer delivery DTO.
type StaffPurchase struct {
	Resolution   ResolutionView   `json:"resolution"`
	Procurement  *ProcurementView `json:"procurement,omitempty"`
	Version      int              `json:"version"`
	State        string           `json:"state"`
	Connection   string           `json:"connection"`
	CanRetry     bool             `json:"can_retry"`
	RetryBlocked string           `json:"retry_blocked"`
	Disposition  string           `json:"disposition"`
	Code         string           `json:"error_code"`
	Issue        string           `json:"issue"`
	Attempts     []AttemptView    `json:"attempts"`
	NextBefore   int              `json:"next_before"`
}

// StaffPurchase returns eligibility and paginated metadata to current staff.
func (s *Purchaser) StaffPurchase(ctx context.Context, auth *identity.Service, p *identity.Principal, orderID string, before int) (out StaffPurchase, err error) {
	if auth == nil || !validID(orderID) || before < 0 {
		return out, ErrInvalid
	}
	err = auth.StaffTransaction(ctx, p, false, func(tx *ent.Tx, _ *identity.Principal) error {
		row, e := s.retryRow(ctx, tx, orderID)
		if ent.IsNotFound(e) {
			if e = s.unselectedStaffPurchase(ctx, tx, orderID, &out); e != nil {
				return e
			}
			records, readErr := s.resolutionRows(ctx, tx, orderID)
			if readErr != nil {
				return readErr
			}
			out.Resolution, e = s.resolutionView(ctx, tx, records)
			return e
		}
		if e != nil {
			return e
		}
		entry, e := s.attempt(ctx, tx, row)
		if e != nil {
			return e
		}
		blocked := s.retryBlocked(ctx, tx, row, entry)
		out = StaffPurchase{Version: row.Version, State: row.State, Connection: row.ConnectionID, CanRetry: blocked == "", RetryBlocked: blocked, Disposition: entry.Disposition, Code: entry.ErrorCode, Issue: row.Issue, Attempts: []AttemptView{}}
		out.Procurement, e = s.procurementView(ctx, tx, row)
		if e != nil {
			return e
		}
		records, e := s.resolutionRows(ctx, tx, orderID)
		if e != nil {
			return e
		}
		out.Resolution, e = s.resolutionView(ctx, tx, records)
		if e != nil {
			return e
		}
		query := tx.SupplierAttempt.Query().Where(supplierattempt.PurchaseIDEQ(row.ID)).Order(ent.Desc(supplierattempt.FieldNumber)).Limit(21)
		if before > 0 {
			query.Where(supplierattempt.NumberLT(before))
		}
		entries, e := query.All(ctx)
		if e != nil {
			return e
		}
		if len(entries) > 20 {
			entries = entries[:20]
			out.NextBefore = entries[19].Number
		}
		for _, item := range entries {
			out.Attempts = append(out.Attempts, AttemptView{ID: item.ID, Number: item.Number, State: item.State, ProviderID: item.ProviderID, Code: item.ErrorCode, HTTPStatus: item.HTTPStatus, Disposition: item.Disposition, HasDetails: item.ErrorSecretID != "" || item.ObservationSecretID != "", CreatedAt: item.CreatedAt, UpdatedAt: item.UpdatedAt})
		}
		return nil
	})
	if err != nil {
		return StaffPurchase{}, err
	}
	return out, nil
}
