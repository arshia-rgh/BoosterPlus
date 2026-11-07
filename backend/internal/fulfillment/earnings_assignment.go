package fulfillment

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

func currentPayAssignment(ctx context.Context, db walletledger.DB, orderID string) (*payAssignment, error) {
	var id string
	err := walletledger.One(ctx, db, "SELECT id FROM booster_pay_assignments WHERE current_order_id=?", []any{orderID}, &id)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	row, err := payAssignmentByID(ctx, db, id)
	return &row, err
}

func legacyPayAssignment(ctx context.Context, db walletledger.DB, orderID string) (bool, error) {
	var found int
	err := walletledger.One(ctx, db, "SELECT COUNT(*) FROM booster_legacy_assignments WHERE order_id=?", []any{orderID}, &found)
	return found == 1, err
}

// Assignment changes revoke access independently of an unresolved former pay share.
func bindAssignmentPay(ctx context.Context, tx *ent.Tx, actor *identity.Principal, row *ent.Order, work *ent.Fulfillment, previousBooster string, input Assignment, at time.Time) error {
	prior, err := currentPayAssignment(ctx, tx, row.ID)
	if err != nil {
		return err
	}
	if prior != nil && prior.boosterID == work.AssignedID {
		if input.PayNetMinor != "" || input.PayTerms != "" || input.PayRequestKey != "" {
			return ErrConflict
		}
		return nil
	}
	legacy, err := legacyPayAssignment(ctx, tx, row.ID)
	if err != nil {
		return err
	}
	if prior == nil && legacy && previousBooster == work.AssignedID && input.PayNetMinor == "" && input.PayTerms == "" && input.PayRequestKey == "" {
		return nil
	}
	amount, err := payCents(input.PayNetMinor, false)
	var issues []catalog.Issue
	if err != nil {
		issues = append(issues, catalog.Issue{Path: "pay_net_minor", Message: "Enter an amount above $0.00."})
	}
	if !bounded(input.PayTerms, 10, 4000) {
		issues = append(issues, catalog.Issue{Path: "pay_terms", Message: "Write at least 10 characters, up to 4,000."})
	}
	if len(issues) > 0 {
		return &catalog.Invalid{Issues: issues}
	}
	if !payID(input.PayRequestKey) {
		return ErrInvalid
	}
	if prior != nil {
		if prior.version >= 2147483646 {
			return ErrConflict
		}
		if _, err = tx.ExecContext(ctx, "UPDATE booster_pay_assignments SET current_order_id=NULL,settlement_required=TRUE,version=version+1,updated_at=? WHERE id=?", at, prior.id); err != nil {
			return err
		}
		if _, err = payEvent(ctx, tx, prior.id, prior.agreementID, "reassigned", actor.User.ID, "Work was reassigned. Your recorded pay terms remain; staff must review your share before release.", at); err != nil {
			return err
		}
	}
	assignmentID, agreementID := uuid.NewString(), uuid.NewString()
	if _, err = tx.ExecContext(ctx, "INSERT INTO booster_pay_assignments(id,order_id,fulfillment_id,booster_id,current_order_id,current_agreement_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)", assignmentID, row.ID, work.ID, work.AssignedID, row.ID, agreementID, at, at); err != nil {
		return err
	}
	digest, err := payRefundsDigest(ctx, tx.Client(), row.ID)
	if err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, "INSERT INTO booster_pay_agreements(id,assignment_id,revision,state,net_minor,terms,reason,created_by,request_key,reviewed_refunds_digest,created_at,updated_at) VALUES (?,?,1,'proposed',?,?,?,?,?,?,?,?)", agreementID, assignmentID, amount, input.PayTerms, "New prospective assignment pay offer.", actor.User.ID, input.PayRequestKey, digest, at, at); err != nil {
		return err
	}
	// The assignment notice already tells the booster; a second one would repeat it.
	_, err = payEvent(ctx, tx, assignmentID, agreementID, "proposed", actor.User.ID, "Review and accept the exact net USD pay and work scope before starting this assignment.", at)
	return err
}

func requireAcceptedPay(ctx context.Context, db walletledger.DB, row *ent.Order, work *ent.Fulfillment) error {
	state, _, err := payBlock(ctx, db, row, work)
	if err != nil {
		return err
	}
	if state != "" {
		return ErrConflict
	}
	return nil
}

// Existing staff completion approves work only. Money still requires ReleasePay.
func approveCurrentPayWork(ctx context.Context, tx *ent.Tx, p *identity.Principal, orderID, note string, at time.Time) error {
	assignment, err := currentPayAssignment(ctx, tx, orderID)
	if err != nil || assignment == nil {
		return err
	}
	if assignment.version >= 2147483646 {
		return ErrConflict
	}
	agreement, err := payAgreementByID(ctx, tx, assignment.agreementID)
	if err != nil {
		return err
	}
	if agreement.State != "accepted" {
		return ErrConflict
	}
	if _, err = tx.ExecContext(ctx, "UPDATE booster_pay_assignments SET work_approved_by=?,work_approved_at=?,work_evidence=?,version=version+1,updated_at=? WHERE id=?", p.User.ID, at, note, at, assignment.id); err != nil {
		return err
	}
	_, err = payEvent(ctx, tx, assignment.id, agreement.ID, "work_approved", p.User.ID, "Staff approved the completed work. Earnings have not yet been released.", at)
	return err
}

func addPayView(ctx context.Context, client *ent.Client, row *ent.Order, work *ent.Fulfillment, result *View, audience string) error {
	if audience == "account" {
		return nil
	}
	assignment, err := currentPayAssignment(ctx, client, row.ID)
	if err != nil {
		return err
	}
	if assignment == nil {
		result.LegacyPay, err = legacyPayAssignment(ctx, client, row.ID)
		return err
	}
	if assignment.boosterID != work.AssignedID {
		return ErrConflict
	}
	agreement, err := payAgreementByID(ctx, client, assignment.agreementID)
	if err != nil {
		return err
	}
	result.EarningsID, result.PayAgreementState, result.PayNetMinor = assignment.id, agreement.State, agreement.NetMinor
	released, err := payReleased(ctx, client, assignment.id)
	if err != nil {
		return err
	}
	result.PayReleased = released != nil
	return nil
}
