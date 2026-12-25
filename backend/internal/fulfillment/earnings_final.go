package fulfillment

import (
	"context"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// PayFinal is staff's own decision on a booster's pay after a cancellation,
// refund or reassignment. Owner decision, 7 November 2026: staff decide alone,
// from zero up to the accepted amount, and the booster is told why.
type PayFinal struct {
	Version       int    `json:"version"`
	AgreementID   string `json:"agreement_id"`
	RefundsDigest string `json:"refunds_digest"`
	RequestKey    string `json:"request_key"`
	NetMinor      string `json:"net_minor"`
	Reason        string `json:"reason"`
	Evidence      string `json:"evidence"`
	Release       bool   `json:"release"`
}

func minorUSD(cents int64) string {
	return fmt.Sprintf("USD %d.%02d", cents/100, cents%100)
}

// finalPayAllowed holds only where the accepted work did not finish as agreed:
// the order ended, a former booster's share, or a finished order with a refund.
// An unpaid final pay can be set again, also when its refund was cancelled.
// A running order's pay changes only through an offer the booster accepts.
func finalPayAllowed(row *ent.Order, a payAssignment, digest string, final bool) bool {
	if row.State == order.StateCancelled || row.State == order.StateRejected || row.State == order.StateExpired || !a.current.Valid {
		return true
	}
	return row.State == order.StateCompleted && (a.settlementRequired || digest != "" || final)
}

// FinalPay replaces the accepted amount with staff's final amount, without the
// booster's acceptance, and optionally releases it in the same step.
func (s *Store) FinalPay(ctx context.Context, p *identity.Principal, id string, input PayFinal) (EarningsView, error) {
	amount, amountErr := payCents(input.NetMinor, true)
	var issues []catalog.Issue
	if amountErr != nil {
		issues = append(issues, catalog.Issue{Path: "net_minor", Message: "Enter an amount, such as 12.50."})
	}
	if !bounded(input.Reason, 10, 2000) {
		issues = append(issues, catalog.Issue{Path: "reason", Message: "Tell the booster why, in at least 10 characters."})
	}
	if !bounded(input.Evidence, 0, 2000) {
		issues = append(issues, catalog.Issue{Path: "evidence", Message: "Keep this note within 2,000 characters."})
	}
	if len(issues) > 0 {
		return EarningsView{}, &catalog.Invalid{Issues: issues}
	}
	if input.Version < 1 || !payID(input.AgreementID) || !payID(input.RequestKey) {
		return EarningsView{}, ErrInvalid
	}
	return s.changePay(ctx, p, id, true, func(tx *ent.Tx, actor *identity.Principal, a payAssignment, g payAgreementRow, now time.Time) error {
		var priorID string
		readErr := walletledger.One(ctx, tx, "SELECT id FROM booster_pay_agreements WHERE created_by=? AND request_key=?", []any{actor.User.ID, input.RequestKey}, &priorID)
		if readErr == nil {
			prior, e := payAgreementByID(ctx, tx, priorID)
			if e != nil {
				return e
			}
			if prior.assignmentID != a.id || prior.NetMinor != strconv.FormatInt(amount, 10) || prior.Reason != input.Reason || prior.evidence != input.Evidence {
				return ErrConflict
			}
			// A retry may arrive after a pending refund finished: pay it now.
			if !input.Release || prior.ID != a.agreementID {
				return nil
			}
			// The booster had the final-pay notice already; this payout comes later.
			return releaseIfEligible(ctx, tx, actor, a, prior, input.Reason, now, true)
		}
		if !payMissing(readErr) {
			return readErr
		}
		if input.Version != a.version || input.AgreementID != g.ID {
			return ErrPayChanged
		}
		if err := payUnreleased(ctx, tx, a.id); err != nil {
			return err
		}
		base := g
		if g.State != "accepted" {
			if g.State != "proposed" || g.ReplacesID == "" {
				return ErrPayNoAgreement
			}
			prior, err := payAgreementByID(ctx, tx, g.ReplacesID)
			if err != nil {
				return err
			}
			if prior.assignmentID != a.id || prior.State != "accepted" {
				return ErrPayNoAgreement
			}
			base = prior
		}
		// A second decision is still capped by the pay the booster agreed to,
		// not by an earlier final amount.
		ceiling, err := agreedBeforeFinal(ctx, tx.Client(), a.id, base)
		if err != nil {
			return err
		}
		agreed, err := payCents(ceiling.NetMinor, true)
		if err != nil {
			return err
		}
		if amount > agreed {
			return &catalog.Invalid{Issues: []catalog.Issue{{Path: "net_minor", Message: "Enter at most " + minorUSD(agreed) + ", the agreed pay."}}}
		}
		row, err := tx.Order.Get(ctx, a.orderID)
		if err != nil {
			return err
		}
		digest, err := payRefundsDigest(ctx, tx.Client(), a.orderID)
		if err != nil {
			return err
		}
		if digest != input.RefundsDigest {
			return ErrPayChanged
		}
		if !finalPayAllowed(row, a, digest, ceiling.ID != base.ID) {
			return ErrPayFinalNotAllowed
		}
		hasCase, err := payActiveCase(ctx, tx.Client(), a.orderID)
		if err != nil {
			return err
		}
		if hasCase {
			return ErrPayCaseOpen
		}
		if g.State == "proposed" {
			if _, err = tx.ExecContext(ctx, "UPDATE booster_pay_agreements SET state='cancelled',updated_at=? WHERE id=?", now, g.ID); err != nil {
				return err
			}
		}
		var revision int
		if err = walletledger.One(ctx, tx, "SELECT COALESCE(MAX(revision),0)+1 FROM booster_pay_agreements WHERE assignment_id=?", []any{a.id}, &revision); err != nil {
			return err
		}
		if revision > 1000 {
			return ErrConflict
		}
		seen, err := payRefundsSeen(ctx, tx.Client(), a.orderID)
		if err != nil {
			return err
		}
		agreementID := uuid.NewString()
		if _, err = tx.ExecContext(ctx, "INSERT INTO booster_pay_agreements(id,assignment_id,revision,replaces_id,state,net_minor,terms,reason,evidence,created_by,request_key,reviewed_refunds_digest,created_at,accepted_at,updated_at) VALUES (?,?,?,?,'accepted',?,?,?,?,?,?,?,?,?,?)", agreementID, a.id, revision, base.ID, amount, base.Terms, input.Reason, input.Evidence, actor.User.ID, input.RequestKey, seen, now, now, now); err != nil {
			return err
		}
		if _, err = tx.ExecContext(ctx, "UPDATE booster_pay_agreements SET state='superseded',updated_at=? WHERE id=? AND assignment_id=? AND state='accepted'", now, base.ID, a.id); err != nil {
			return err
		}
		// Staff's decision is the review: it settles the refunds it saw and
		// approves the share it pays. Zero pay needs no approval to close.
		var approvedBy, approvedAt any
		if amount > 0 {
			approvedBy, approvedAt = actor.User.ID, now
		}
		if _, err = tx.ExecContext(ctx, "UPDATE booster_pay_assignments SET current_agreement_id=?,settlement_required=FALSE,reviewed_refunds_digest=?,settlement_reason=?,settlement_evidence=?,settlement_by=?,settlement_at=?,work_approved_by=?,work_approved_at=?,work_evidence=?,version=version+1,updated_at=? WHERE id=?", agreementID, digest, input.Reason, input.Evidence, actor.User.ID, now, approvedBy, approvedAt, input.Evidence, now, a.id); err != nil {
			return err
		}
		detail := "Staff set your final pay for this order to " + minorUSD(amount) + ", from " + minorUSD(agreed) + ". Reason: " + strings.TrimSpace(input.Reason)
		event, err := payEvent(ctx, tx, a.id, agreementID, "final_set", actor.User.ID, detail, now)
		if err != nil {
			return err
		}
		if err = noticeBooster(ctx, tx, a, event, now); err != nil {
			return err
		}
		if !input.Release {
			return nil
		}
		next, err := payAssignmentByID(ctx, tx, a.id)
		if err != nil {
			return err
		}
		final, err := payAgreementByID(ctx, tx, agreementID)
		if err != nil {
			return err
		}
		return releaseIfEligible(ctx, tx, actor, next, final, input.Reason, now, false)
	})
}

// releaseIfEligible pays a final amount now unless a release check still holds,
// such as a customer refund that is still processing, or the pay waits for the
// owner because granted credit paid for the order. In the same step as the
// decision, the final-pay notice already covers the payout.
func releaseIfEligible(ctx context.Context, tx *ent.Tx, actor *identity.Principal, a payAssignment, g payAgreementRow, reason string, now time.Time, notify bool) error {
	released, err := payReleased(ctx, tx, a.id)
	if err != nil || released != nil {
		return err
	}
	view, err := earningsView(ctx, tx.Client(), a, true)
	if err != nil {
		return err
	}
	owner := identity.Require(actor, "owner") == nil
	if !view.ReleaseEligible || ownerMustApprove(view, g) && !owner {
		return nil
	}
	return payOut(ctx, tx, actor, a, g, reason, now, notify)
}

// agreedBeforeFinal walks back past staff final-pay rows to the pay the booster
// themselves agreed to.
func agreedBeforeFinal(ctx context.Context, db walletledger.DB, assignment string, g payAgreementRow) (payAgreementRow, error) {
	for range 1000 {
		var finals int
		if err := walletledger.One(ctx, db, "SELECT COUNT(*) FROM booster_pay_events WHERE assignment_id=? AND agreement_id=? AND action='final_set'", []any{assignment, g.ID}, &finals); err != nil {
			return g, err
		}
		if finals == 0 || g.ReplacesID == "" {
			return g, nil
		}
		prior, err := payAgreementByID(ctx, db, g.ReplacesID)
		if err != nil {
			return g, err
		}
		g = prior
	}
	return g, ErrConflict
}
