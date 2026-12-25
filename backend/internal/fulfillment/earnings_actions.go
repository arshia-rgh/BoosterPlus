package fulfillment

import (
	"context"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/notifications"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

func (s *Store) changePay(ctx context.Context, p *identity.Principal, id string, admin bool, fn func(*ent.Tx, *identity.Principal, payAssignment, payAgreementRow, time.Time) error) (EarningsView, error) {
	if !payID(id) {
		return EarningsView{}, ErrInvalid
	}
	capability := "booster"
	if admin {
		capability = "admin"
	}
	var out EarningsView
	err := s.auth.AuthorizedTransaction(ctx, p, capability, true, func(tx *ent.Tx, current *identity.Principal) error {
		assignment, err := payAssignmentByID(ctx, tx, id)
		if payMissing(err) {
			return &ent.NotFoundError{}
		}
		if err != nil {
			return err
		}
		if err = earningsAuthority(current, assignment, admin); err != nil {
			return err
		}
		agreement, err := payAgreementByID(ctx, tx, assignment.agreementID)
		if err != nil {
			return err
		}
		if agreement.assignmentID != assignment.id || assignment.version >= 2147483646 {
			return ErrConflict
		}
		if err = fn(tx, current, assignment, agreement, s.now().UTC().Truncate(time.Microsecond)); err != nil {
			return err
		}
		assignment, err = payAssignmentByID(ctx, tx, id)
		if err != nil {
			return err
		}
		out, err = earningsView(ctx, tx.Client(), assignment, admin)
		return err
	})
	return out, err
}

// noticeBooster links to the order, so it applies only to the current share: a
// former booster can no longer open that page.
func noticeBooster(ctx context.Context, tx *ent.Tx, a payAssignment, event string, at time.Time) error {
	if !a.current.Valid {
		return nil
	}
	return notifications.Enqueue(ctx, tx, a.boosterID, a.orderID, event, "order_staff", at)
}

func payDecisionMatches(a payAssignment, g payAgreementRow, input PayDecision) bool {
	return input.Version == a.version && input.AgreementID == g.ID && input.Version > 0
}

func payUnreleased(ctx context.Context, tx *ent.Tx, id string) error {
	released, err := payReleased(ctx, tx, id)
	if err != nil {
		return err
	}
	if released != nil {
		return ErrConflict
	}
	return nil
}

// ProposePay appends a revision; the former accepted net remains immutable.
func (s *Store) ProposePay(ctx context.Context, p *identity.Principal, id string, input PayProposal) (EarningsView, error) {
	amount, err := payCents(input.NetMinor, true)
	if err != nil || input.Version < 1 || !payID(input.RequestKey) || !bounded(input.Terms, 10, 4000) || !bounded(input.Reason, 10, 2000) || !bounded(input.Evidence, 0, 2000) {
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
			if prior.assignmentID != a.id || prior.NetMinor != input.NetMinor || prior.Terms != input.Terms || prior.Reason != input.Reason || prior.evidence != input.Evidence {
				return ErrConflict
			}
			return nil
		}
		if !payMissing(readErr) {
			return readErr
		}
		if input.Version != a.version {
			return ErrPayChanged
		}
		if err = payUnreleased(ctx, tx, a.id); err != nil {
			return err
		}
		replaces := ""
		if g.State == "accepted" {
			replaces = g.ID
		} else if g.ReplacesID != "" {
			prior, e := payAgreementByID(ctx, tx, g.ReplacesID)
			if e != nil {
				return e
			}
			if prior.State == "accepted" {
				replaces = prior.ID
			}
		}
		if amount == 0 && replaces == "" || (a.settlementRequired || replaces != "") && !bounded(input.Evidence, 10, 2000) {
			return ErrInvalid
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
		digest, e := payRefundsDigest(ctx, tx.Client(), a.orderID)
		if e != nil {
			return e
		}
		agreementID := uuid.NewString()
		var replacement any
		if replaces != "" {
			replacement = replaces
		}
		if _, err = tx.ExecContext(ctx, "INSERT INTO booster_pay_agreements(id,assignment_id,revision,replaces_id,state,net_minor,terms,reason,evidence,created_by,request_key,reviewed_refunds_digest,created_at,updated_at) VALUES (?,?,?,?,'proposed',?,?,?,?,?,?,?,?,?)", agreementID, a.id, revision, replacement, amount, input.Terms, input.Reason, input.Evidence, actor.User.ID, input.RequestKey, digest, now, now); err != nil {
			return err
		}
		if _, err = tx.ExecContext(ctx, "UPDATE booster_pay_assignments SET current_agreement_id=?,version=version+1,updated_at=? WHERE id=?", agreementID, now, a.id); err != nil {
			return err
		}
		event, err := payEvent(ctx, tx, a.id, agreementID, "proposed", actor.User.ID, "A new pay revision is ready for your review. It does not replace an accepted amount until you accept it.", now)
		if err != nil {
			return err
		}
		return noticeBooster(ctx, tx, a, event, now)
	})
}

// AcceptPay requires the named booster to accept their exact current revision.
func (s *Store) AcceptPay(ctx context.Context, p *identity.Principal, id string, input PayDecision, accept bool) (EarningsView, error) {
	if !payID(input.AgreementID) || input.Version < 1 || !bounded(input.Reason, 0, 2000) {
		return EarningsView{}, ErrInvalid
	}
	return s.changePay(ctx, p, id, false, func(tx *ent.Tx, actor *identity.Principal, a payAssignment, g payAgreementRow, now time.Time) error {
		next := "declined"
		if accept {
			next = "accepted"
		}
		if g.ID == input.AgreementID && g.State == next {
			return nil
		}
		// Declining an amendment restores the former accepted agreement. A
		// retry still refers to the declined revision and must remain harmless.
		if !accept && g.ID != input.AgreementID {
			previous, err := payAgreementByID(ctx, tx, input.AgreementID)
			if err != nil && !payMissing(err) {
				return err
			}
			if err == nil && previous.assignmentID == a.id && previous.State == "declined" {
				return nil
			}
		}
		if !payDecisionMatches(a, g, input) || g.State != "proposed" {
			return ErrPayChanged
		}
		if err := payUnreleased(ctx, tx, a.id); err != nil {
			return err
		}
		if accept {
			if _, err := tx.ExecContext(ctx, "UPDATE booster_pay_agreements SET state='accepted',accepted_at=?,updated_at=? WHERE id=?", now, now, g.ID); err != nil {
				return err
			}
			if g.ReplacesID != "" {
				if _, err := tx.ExecContext(ctx, "UPDATE booster_pay_agreements SET state='superseded',updated_at=? WHERE id=? AND assignment_id=? AND state='accepted'", now, g.ReplacesID, a.id); err != nil {
					return err
				}
			}
			digest, err := payRefundsDigest(ctx, tx.Client(), a.orderID)
			if err != nil {
				return err
			}
			hasCase, err := payActiveCase(ctx, tx.Client(), a.orderID)
			if err != nil {
				return err
			}
			// A reviewed share amendment resolves only the evidence it actually reviewed.
			resolved := g.ReplacesID != "" && digest == g.reviewedRefunds && !hasCase
			if resolved {
				_, err = tx.ExecContext(ctx, "UPDATE booster_pay_assignments SET version=version+1,settlement_required=FALSE,reviewed_refunds_digest=?,work_approved_at=NULL,work_approved_by=NULL,work_evidence='',updated_at=? WHERE id=?", digest, now, a.id)
			} else {
				_, err = tx.ExecContext(ctx, "UPDATE booster_pay_assignments SET version=version+1,work_approved_at=NULL,work_approved_by=NULL,work_evidence='',updated_at=? WHERE id=?", now, a.id)
			}
			if err != nil {
				return err
			}
		} else {
			if _, err := tx.ExecContext(ctx, "UPDATE booster_pay_agreements SET state='declined',updated_at=? WHERE id=?", now, g.ID); err != nil {
				return err
			}
			currentID := g.ID
			if g.ReplacesID != "" {
				prior, err := payAgreementByID(ctx, tx, g.ReplacesID)
				if err != nil {
					return err
				}
				if prior.State == "accepted" {
					currentID = prior.ID
				}
			}
			if _, err := tx.ExecContext(ctx, "UPDATE booster_pay_assignments SET current_agreement_id=?,version=version+1,updated_at=? WHERE id=?", currentID, now, a.id); err != nil {
				return err
			}
		}
		detail := "The named booster " + next + " this pay revision."
		// The reason stays here, staff and booster only. Order event messages reach
		// the customer, who never learns about booster pay.
		if reason := strings.TrimSpace(input.Reason); !accept && reason != "" {
			detail = reason
		}
		event, err := payEvent(ctx, tx, a.id, g.ID, next, actor.User.ID, detail, now)
		if err != nil {
			return err
		}
		return notifications.EnqueueAdmins(ctx, tx, a.orderID, event, now)
	})
}

// SettlePay records a separate evidenced decision to preserve the accepted net.
func (s *Store) SettlePay(ctx context.Context, p *identity.Principal, id string, input PayDecision) (EarningsView, error) {
	if !bounded(input.Reason, 10, 2000) || !bounded(input.Evidence, 10, 2000) {
		return EarningsView{}, ErrInvalid
	}
	return s.changePay(ctx, p, id, true, func(tx *ent.Tx, actor *identity.Principal, a payAssignment, g payAgreementRow, now time.Time) error {
		if !payDecisionMatches(a, g, input) || g.State != "accepted" {
			return ErrPayChanged
		}
		if err := payUnreleased(ctx, tx, a.id); err != nil {
			return err
		}
		view, err := earningsView(ctx, tx.Client(), a, true)
		if err != nil {
			return err
		}
		if view.RefundsDigest != input.RefundsDigest {
			return ErrConflict
		}
		hasCase, err := payActiveCase(ctx, tx.Client(), a.orderID)
		if err != nil {
			return err
		}
		if hasCase {
			return ErrConflict
		}
		if _, err = tx.ExecContext(ctx, "UPDATE booster_pay_assignments SET settlement_required=FALSE,reviewed_refunds_digest=?,settlement_reason=?,settlement_evidence=?,settlement_by=?,settlement_at=?,version=version+1,updated_at=? WHERE id=?", view.RefundsDigest, input.Reason, input.Evidence, actor.User.ID, now, now, a.id); err != nil {
			return err
		}
		_, err = payEvent(ctx, tx, a.id, g.ID, "settlement_reviewed", actor.User.ID, "Staff reviewed the matter and preserved your accepted net. Release remains a separate decision.", now)
		return err
	})
}

// VerifyPayWork records proof for a former share or an explicitly amended closed order.
func (s *Store) VerifyPayWork(ctx context.Context, p *identity.Principal, id string, input PayDecision) (EarningsView, error) {
	if !bounded(input.Reason, 10, 2000) || !bounded(input.Evidence, 10, 2000) {
		return EarningsView{}, ErrInvalid
	}
	return s.changePay(ctx, p, id, true, func(tx *ent.Tx, actor *identity.Principal, a payAssignment, g payAgreementRow, now time.Time) error {
		if !payDecisionMatches(a, g, input) || g.State != "accepted" {
			return ErrPayChanged
		}
		if err := payUnreleased(ctx, tx, a.id); err != nil {
			return err
		}
		row, err := tx.Order.Get(ctx, a.orderID)
		if err != nil {
			return err
		}
		if a.current.Valid && row.State != order.StateCompleted && (row.State != order.StateCancelled || g.ReplacesID == "") {
			return ErrConflict
		}
		hasCase, err := payActiveCase(ctx, tx.Client(), a.orderID)
		if err != nil {
			return err
		}
		if hasCase {
			return ErrConflict
		}
		if _, err = tx.ExecContext(ctx, "UPDATE booster_pay_assignments SET work_approved_by=?,work_approved_at=?,work_evidence=?,version=version+1,updated_at=? WHERE id=?", actor.User.ID, now, input.Evidence, now, a.id); err != nil {
			return err
		}
		_, err = payEvent(ctx, tx, a.id, g.ID, "work_approved", actor.User.ID, "Staff verified the completed agreed share. Earnings have not yet been released.", now)
		return err
	})
}

// ReleasePay credits one accepted obligation exactly once, separately from work approval.
func (s *Store) ReleasePay(ctx context.Context, p *identity.Principal, id string, input PayDecision) (EarningsView, error) {
	if !bounded(input.Reason, 10, 2000) || !payID(input.AgreementID) {
		return EarningsView{}, ErrInvalid
	}
	return s.changePay(ctx, p, id, true, func(tx *ent.Tx, actor *identity.Principal, a payAssignment, g payAgreementRow, now time.Time) error {
		released, err := payReleased(ctx, tx, a.id)
		if err != nil {
			return err
		}
		if released != nil {
			if input.AgreementID != g.ID {
				return ErrConflict
			}
			return nil
		}
		if !payDecisionMatches(a, g, input) {
			return ErrPayChanged
		}
		return payOut(ctx, tx, actor, a, g, input.Reason, now, true)
	})
}

// ownerMustApprove holds when granted credit paid for the order: this pay would
// turn that credit into cash. Zero pay moves no cash.
func ownerMustApprove(view EarningsView, g payAgreementRow) bool {
	return view.CreditFunding != nil && g.NetMinor != "0"
}

// payOut credits the accepted net once, if every release check passes. Every
// booster payout goes through it, so the owner's approval is enforced here.
func payOut(ctx context.Context, tx *ent.Tx, actor *identity.Principal, a payAssignment, g payAgreementRow, reason string, now time.Time, notify bool) error {
	view, err := earningsView(ctx, tx.Client(), a, true)
	if err != nil {
		return err
	}
	if !view.ReleaseEligible {
		// The page offers the payment only while nothing holds it.
		return ErrPayChanged
	}
	amount, err := payCents(g.NetMinor, true)
	if err != nil {
		return err
	}
	if amount > 0 {
		if ownerMustApprove(view, g) && identity.Require(actor, "owner") != nil {
			return identity.ErrForbidden
		}
		if err = walletledger.CreditRecorded(ctx, tx, a.boosterID, "booster_earnings", a.id, strconv.FormatInt(amount, 10), walletledger.Metadata{ActorID: actor.User.ID, Reason: reason, Context: map[string]string{"order_id": a.orderID, "agreement_id": g.ID, "actor_role": actor.User.Role}}, now); err != nil {
			return err
		}
	}
	if _, err = tx.ExecContext(ctx, "INSERT INTO booster_pay_releases(assignment_id,agreement_id,net_minor,released_by,reason,released_at) VALUES (?,?,?,?,?,?)", a.id, g.ID, amount, actor.User.ID, reason, now); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, "UPDATE booster_pay_assignments SET version=version+1,updated_at=? WHERE id=?", now, a.id); err != nil {
		return err
	}
	detail := "Staff released the accepted net to your booster wallet."
	if amount == 0 {
		detail = "The accepted zero settlement is closed. No wallet credit was created."
	}
	event, err := payEvent(ctx, tx, a.id, g.ID, "released", actor.User.ID, detail, now)
	if err != nil || !notify {
		return err
	}
	return noticeBooster(ctx, tx, a, event, now)
}

// CancelPay withdraws only an unaccepted offer; it cannot cancel an earned obligation.
func (s *Store) CancelPay(ctx context.Context, p *identity.Principal, id string, input PayDecision) (EarningsView, error) {
	if !bounded(input.Reason, 10, 2000) {
		return EarningsView{}, ErrInvalid
	}
	return s.changePay(ctx, p, id, true, func(tx *ent.Tx, actor *identity.Principal, a payAssignment, g payAgreementRow, now time.Time) error {
		if g.State == "cancelled" && g.ID == input.AgreementID {
			return nil
		}
		if !payDecisionMatches(a, g, input) || g.State != "proposed" && g.State != "declined" || g.ReplacesID != "" {
			return ErrPayChanged
		}
		if err := payUnreleased(ctx, tx, a.id); err != nil {
			return err
		}
		if _, err := tx.ExecContext(ctx, "UPDATE booster_pay_agreements SET state='cancelled',updated_at=? WHERE id=?", now, g.ID); err != nil {
			return err
		}
		if _, err := tx.ExecContext(ctx, "UPDATE booster_pay_assignments SET settlement_required=FALSE,version=version+1,updated_at=? WHERE id=?", now, a.id); err != nil {
			return err
		}
		_, err := payEvent(ctx, tx, a.id, g.ID, "cancelled", actor.User.ID, "Staff withdrew the unaccepted offer. No earnings or wallet movement were created.", now)
		return err
	})
}
