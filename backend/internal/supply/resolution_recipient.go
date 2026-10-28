package supply

import (
	"context"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// ResolutionRecipient is private, short-lived staff presentation, never history.
type ResolutionRecipient struct {
	OrderID string                     `json:"order_id"`
	Fields  []ResolutionRecipientField `json:"fields"`
}

// ResolutionRecipientField retains secret classification for an explicit reveal.
type ResolutionRecipientField struct {
	ID     string `json:"id"`
	Label  string `json:"label"`
	Secret bool   `json:"secret"`
	Value  string `json:"value"`
}

// ManualRecipient reveals only after a safe manual claim and recent verification.
// Expired or erased values remain unavailable and must be requested through chat.
func (s *Purchaser) ManualRecipient(ctx context.Context, auth *identity.Service, p *identity.Principal, id string) (out ResolutionRecipient, err error) {
	if auth == nil || !validID(id) {
		return out, ErrInvalid
	}
	err = auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		rows, e := s.resolutionRows(ctx, tx, id)
		if e != nil {
			return e
		}
		if rows.work == nil || rows.work.State != "processing" || rows.work.AssignedID != current.User.ID && current.User.Role != identity.RoleOwner {
			return identity.ErrForbidden
		}
		view, e := s.resolutionView(ctx, tx, rows)
		if e != nil {
			return e
		}
		if !view.CanComplete {
			return ErrConflict
		}
		var fields []suppliers.Field
		source := rows.purchase
		if source != nil {
			request, requestErr := request(source)
			if requestErr != nil {
				return requestErr
			}
			fields = request.Offer.Fields
		} else {
			fields = rows.plan.Data.Fields
			source = &ent.SupplierPurchase{ID: rows.plan.ID, UserID: rows.plan.UserID, InputSecretID: rows.plan.InputSecretID}
		}
		values, e := s.inputs(ctx, tx, source, fields)
		if e != nil {
			return e
		}
		defer clear(values)
		out = ResolutionRecipient{OrderID: id, Fields: []ResolutionRecipientField{}}
		for _, field := range fields {
			if value, ok := values[field.ID]; ok {
				out.Fields = append(out.Fields, ResolutionRecipientField{ID: field.ID, Label: field.Label, Secret: field.Secret, Value: value})
			}
		}
		return audit(ctx, tx, current.User.ID, id, "manual_recipient_revealed", rows.work.Version, s.now())
	})
	if err != nil {
		return ResolutionRecipient{}, err
	}
	return out, nil
}
