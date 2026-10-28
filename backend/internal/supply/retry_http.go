package supply

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/secretbundle"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

// RegisterStaff keeps retry and diagnostic authority exclusively in admin.
func (s *Purchaser) RegisterStaff(auth *identity.Service) func(*http.ServeMux) {
	return func(mux *http.ServeMux) {
		routes := map[string]func(http.ResponseWriter, *http.Request, *identity.Principal) error{
			"GET /api/v1/admin/orders/{id}/shop/supplier": func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
				before := 0
				if value := r.URL.Query().Get("before"); value != "" {
					var err error
					before, err = strconv.Atoi(value)
					if err != nil {
						return ErrInvalid
					}
				}
				out, err := s.StaffPurchase(r.Context(), auth, p, r.PathValue("id"), before)
				if err != nil {
					return err
				}
				return write(w, http.StatusOK, out)
			},
			"POST /api/v1/admin/orders/{id}/shop/supplier/recipient": func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
				var input struct{}
				if err := read(r, &input); err != nil {
					return err
				}
				out, err := s.ManualRecipient(r.Context(), auth, p, r.PathValue("id"))
				if err != nil {
					return err
				}
				w.Header().Set("Cache-Control", "no-store")
				return write(w, http.StatusOK, out)
			},
			"POST /api/v1/admin/orders/{id}/shop/supplier/resolve": func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
				var input ResolutionInput
				if err := read(r, &input); err != nil {
					return err
				}
				if err := s.Resolve(r.Context(), auth, p, r.PathValue("id"), input); err != nil {
					return err
				}
				return write(w, http.StatusAccepted, map[string]bool{"accepted": true})
			},
			"POST /api/v1/admin/orders/{id}/shop/supplier/retry": func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
				var input RetryInput
				if err := read(r, &input); err != nil {
					return err
				}
				if err := s.Retry(r.Context(), auth, p, r.PathValue("id"), input); err != nil {
					return err
				}
				return write(w, http.StatusAccepted, map[string]bool{"accepted": true})
			},
			"POST /api/v1/admin/orders/{id}/shop/supplier/diagnostics": func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
				var input struct {
					AttemptID string `json:"attempt_id"`
				}
				if err := read(r, &input); err != nil {
					return err
				}
				out, err := s.Diagnostics(r.Context(), auth, p, r.PathValue("id"), input.AttemptID)
				if err != nil {
					return err
				}
				return write(w, http.StatusOK, out)
			},
			"POST /api/v1/admin/orders/{id}/shop/supplier/check": func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
				var input struct{}
				if err := read(r, &input); err != nil {
					return err
				}
				if err := s.QueueCheck(r.Context(), auth, p, r.PathValue("id")); err != nil {
					return err
				}
				return write(w, http.StatusAccepted, map[string]bool{"accepted": true})
			},
		}
		for route, endpoint := range routes {
			mux.HandleFunc(route, auth.ProtectRate("admin", "supplier-order-actions", 60, purchaseLease, func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
				err := endpoint(w, r, p)
				switch {
				case errors.Is(err, ErrBalance):
					return write(w, http.StatusConflict, map[string]string{"code": "supplier_balance_low"})
				case errors.Is(err, ErrConflict):
					return write(w, http.StatusConflict, map[string]string{"code": "supplier_retry_changed"})
				case errors.Is(err, ErrInvalid):
					return write(w, http.StatusUnprocessableEntity, map[string]string{"code": "supplier_invalid"})
				case errors.Is(err, ErrUnavailable):
					return write(w, http.StatusServiceUnavailable, map[string]string{"code": "supplier_unavailable"})
				case ent.IsNotFound(err):
					return write(w, http.StatusNotFound, map[string]string{"code": "supplier_not_found"})
				default:
					return err
				}
			}))
		}
	}
}

// DiagnosticView is a bounded, short-lived staff reveal, never stored in HTML.
type DiagnosticView struct {
	AttemptID   string            `json:"attempt_id"`
	Responses   []json.RawMessage `json:"responses"`
	Unavailable bool              `json:"unavailable"`
}

// Diagnostics reveals retained errors only after recent staff verification.
func (s *Purchaser) Diagnostics(ctx context.Context, auth *identity.Service, p *identity.Principal, orderID, id string) (out DiagnosticView, err error) {
	if auth == nil || !validID(orderID) || !validID(id) {
		return out, ErrInvalid
	}
	out = DiagnosticView{AttemptID: id, Responses: []json.RawMessage{}}
	err = auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		row, e := s.retryRow(ctx, tx, orderID)
		if e != nil {
			return e
		}
		entry, e := tx.SupplierAttempt.Get(ctx, id)
		if e != nil {
			return e
		}
		if entry.PurchaseID != row.ID || entry.ConnectionID != row.ConnectionID {
			return ErrConflict
		}
		seen := map[string]bool{}
		for _, secretID := range []string{entry.ErrorSecretID, entry.ObservationSecretID} {
			if secretID == "" || seen[secretID] {
				continue
			}
			seen[secretID] = true
			secret, e := tx.SecretBundle.Get(ctx, secretID)
			if e != nil {
				return e
			}
			if secret.Purpose != secretbundle.PurposeSupplierError || secret.ResourceID != id || secret.OwnerID != row.UserID || secret.CipherOwnerID != "" {
				return ErrConflict
			}
			if secret.State != secretbundle.StateActive || !secret.ExpiresAt.After(s.now()) {
				out.Unavailable = true
				continue
			}
			raw, e := s.keys.Open(secret.ID, vault.Scope{Purpose: "supplier_error", ResourceID: id, OwnerID: row.UserID}, vault.Envelope{KeyID: secret.KeyVersion, WrappedKey: secret.WrappedKey, Payload: secret.EncryptedPayload})
			if e != nil {
				return e
			}
			if !json.Valid(raw) {
				clear(raw)
				return ErrUnavailable
			}
			out.Responses = append(out.Responses, json.RawMessage(raw))
		}
		out.Unavailable = out.Unavailable || len(out.Responses) == 0
		return audit(ctx, tx, current.User.ID, row.ID, "purchase_diagnostics_revealed", row.Version, s.now())
	})
	if err != nil {
		return DiagnosticView{}, err
	}
	return out, nil
}

// QueueCheck schedules GET-only reconciliation, including old unknown failures.
func (s *Purchaser) QueueCheck(ctx context.Context, auth *identity.Service, p *identity.Principal, orderID string) error {
	if auth == nil || !validID(orderID) {
		return ErrInvalid
	}
	return auth.StaffTransaction(ctx, p, false, func(tx *ent.Tx, current *identity.Principal) error {
		row, err := s.retryRow(ctx, tx, orderID)
		if err != nil {
			return err
		}
		if !row.PostClaimed || needsManualReview(row.Issue) {
			return ErrConflict
		}
		payload, err := json.Marshal(map[string]string{"purchase_id": row.ID, "attempt_id": attemptID(row)})
		if err != nil {
			return err
		}
		_, err = jobs.EnqueueEntTx(ctx, tx, "supplier.reconcile", "supplier-staff-check:"+row.ID+":"+strconv.Itoa(row.Version), payload)
		if err != nil {
			return err
		}
		return audit(ctx, tx, current.User.ID, row.ID, "purchase_check_requested", row.Version, s.now())
	})
}
