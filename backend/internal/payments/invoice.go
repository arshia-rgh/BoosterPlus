package payments

import (
	"context"
	"encoding/json"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/paymentattempt"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
)

// InvoiceHandler drains pre-wallet jobs without issuing new order invoices.
func (s *Store) InvoiceHandler() jobs.Handler {
	return func(ctx context.Context, job jobs.Job) error {
		var ref struct {
			AttemptID string `json:"attempt_id"`
		}
		if json.Unmarshal(job.Payload, &ref) != nil || !validID(ref.AttemptID) {
			return ErrInvalid
		}
		return s.fenced(ctx, func(tx *ent.Tx) error {
			row, err := tx.PaymentAttempt.Get(ctx, ref.AttemptID)
			if err != nil {
				return err
			}
			if row.Account != s.account {
				return ErrConflict
			}
			if row.State == "creating" {
				return tx.PaymentAttempt.UpdateOne(row).SetState("uncertain").SetIssue("invoice_uncertain").SetUpdatedAt(s.instant()).Exec(ctx)
			}
			if row.State == "new" && !row.PostClaimed && row.InvoiceID == nil && row.FundsDetectedAt == nil {
				return s.retire(ctx, tx, row, "wallet_cutover")
			}
			return nil
		})
	}
}
func (s *Store) expire(ctx context.Context) error {
	return s.fenced(ctx, func(tx *ent.Tx) error {
		rows, err := tx.PaymentAttempt.Query().Where(paymentattempt.AccountEQ(s.account), paymentattempt.ExpiresAtLTE(s.instant()), paymentattempt.ActiveContractIDNotNil(), paymentattempt.FundsDetectedAtIsNil(), paymentattempt.StateNEQ("settled")).Order(ent.Asc(paymentattempt.FieldExpiresAt)).Limit(50).All(ctx)
		if err != nil {
			return err
		}
		for _, row := range rows {
			if err = s.retire(ctx, tx, row, "local_expiry"); err != nil {
				return err
			}
		}
		return nil
	})
}
