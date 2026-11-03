package payments

import (
	"context"
	"encoding/json"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
)

// HoldLegacyTransferHandler preserves queued external transfers for review at cutover.
// A transfer already claimed may have reached the provider; only independent
// reconciliation can determine its result.
func (s *Store) HoldLegacyTransferHandler() jobs.Handler {
	return func(ctx context.Context, job jobs.Job) error {
		var ref struct {
			AttemptID string `json:"attempt_id"`
		}
		if e := json.Unmarshal(job.Payload, &ref); e != nil || !validID(ref.AttemptID) {
			return ErrInvalid
		}
		return s.fenced(ctx, func(tx *ent.Tx) error {
			attempt, e := tx.TransferAttempt.Get(ctx, ref.AttemptID)
			if e != nil {
				return e
			}
			if attempt.State != "approved" && attempt.State != "creating" {
				return nil
			}
			row, e := tx.MoneyTransfer.Get(ctx, attempt.TransferID)
			if e != nil {
				return e
			}
			if row.CurrentAttempt != attempt.ID || row.State != attempt.State {
				return ErrConflict
			}
			attemptUpdate := tx.TransferAttempt.UpdateOne(attempt).SetUpdatedAt(s.instant())
			recordUpdate := tx.MoneyTransfer.UpdateOne(row).AddVersion(1).SetUpdatedAt(s.instant())
			if attempt.State == "approved" && attempt.ProviderID == nil && attempt.BatchID == "" && attempt.LeaseOwner == "" {
				// The old writer claimed 'creating' before its POST. Only an
				// untouched approval is proven unissued and can be converted.
				attemptUpdate.ClearActiveTransferID().SetState("cutover_unissued").SetIssue("wallet_cutover_review")
				recordUpdate.SetCurrentAttempt("").SetState("verified")
			} else {
				attemptUpdate.SetState("uncertain").SetIssue("outgoing_uncertain")
				recordUpdate.SetState("uncertain")
			}
			if e = attemptUpdate.Exec(ctx); e != nil {
				return e
			}
			row, e = recordUpdate.Save(ctx)
			if e != nil {
				return e
			}
			return s.transferEvent(ctx, tx, nil, row, "wallet_cutover_review")
		})
	}
}
