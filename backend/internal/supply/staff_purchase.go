package supply

import (
	"context"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierattempt"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpurchase"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

func (s *Purchaser) retryRow(ctx context.Context, tx *ent.Tx, orderID string) (*ent.SupplierPurchase, error) {
	return tx.SupplierPurchase.Query().Where(supplierpurchase.OrderIDEQ(orderID)).Only(ctx)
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
// There is no purchase retry: each obligation sends at most one create.
type StaffPurchase struct {
	Resolution  ResolutionView   `json:"resolution"`
	Procurement *ProcurementView `json:"procurement,omitempty"`
	Attention   AttentionView    `json:"attention"`
	Version     int              `json:"version"`
	State       string           `json:"state"`
	Connection  string           `json:"connection"`
	Disposition string           `json:"disposition"`
	Code        string           `json:"error_code"`
	Issue       string           `json:"issue"`
	Attempts    []AttemptView    `json:"attempts"`
	NextBefore  int              `json:"next_before"`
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
			if e != nil {
				return e
			}
			out.Attention = attentionView(records, nil)
			return nil
		}
		if e != nil {
			return e
		}
		entry, e := s.attempt(ctx, tx, row)
		if e != nil {
			return e
		}
		out = StaffPurchase{Version: row.Version, State: row.State, Connection: row.ConnectionID, Disposition: entry.Disposition, Code: entry.ErrorCode, Issue: row.Issue, Attempts: []AttemptView{}}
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
		out.Attention = attentionView(records, entry)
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
