package fulfillment

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"slices"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/moneytransfer"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/servicecase"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// Refund evidence stays staff-only; the digest binds a deliberate review to it.
func payRefundsDigest(ctx context.Context, client *ent.Client, orderID string) (string, error) {
	rows, err := client.MoneyTransfer.Query().Where(moneytransfer.OrderIDEQ(orderID), moneytransfer.KindEQ("refund"), moneytransfer.StateNEQ("cancelled")).Order(ent.Asc(moneytransfer.FieldID)).Limit(101).All(ctx)
	if err != nil {
		return "", err
	}
	if len(rows) > 100 {
		return "", ErrConflict
	}
	if len(rows) == 0 {
		return "", nil
	}
	type evidence struct {
		ID, State, Amount string
		Version           int
	}
	values := make([]evidence, 0, len(rows))
	for _, row := range rows {
		values = append(values, evidence{row.ID, row.State, row.Amount, row.Version})
	}
	raw, err := json.Marshal(values)
	if err != nil {
		return "", err
	}
	digest := sha256.Sum256(raw)
	return hex.EncodeToString(digest[:]), nil
}

// payRefundsSeen names the refunds by ID and amount only, so a refund that was
// processing when staff set final pay does not ask for a new decision when it
// finishes. A new, changed or cancelled refund still does.
func payRefundsSeen(ctx context.Context, client *ent.Client, orderID string) (string, error) {
	rows, err := client.MoneyTransfer.Query().Where(moneytransfer.OrderIDEQ(orderID), moneytransfer.KindEQ("refund"), moneytransfer.StateNEQ("cancelled")).Order(ent.Asc(moneytransfer.FieldID)).Limit(101).All(ctx)
	if err != nil {
		return "", err
	}
	if len(rows) > 100 {
		return "", ErrConflict
	}
	values := make([][2]string, 0, len(rows))
	for _, row := range rows {
		values = append(values, [2]string{row.ID, row.Amount})
	}
	raw, err := json.Marshal(values)
	if err != nil {
		return "", err
	}
	// The "seen" domain keeps this apart from payRefundsDigest while still
	// fitting the 64-character reviewed_refunds_digest column.
	digest := sha256.Sum256(append([]byte("seen:"), raw...))
	return hex.EncodeToString(digest[:]), nil
}

func payActiveCase(ctx context.Context, client *ent.Client, id string) (bool, error) {
	return client.ServiceCase.Query().Where(servicecase.ActiveOrderIDEQ(id)).Exist(ctx)
}

func earningsView(ctx context.Context, client *ent.Client, assignment payAssignment, admin bool) (EarningsView, error) {
	return earningsProjection(ctx, client, assignment, admin, true)
}

func earningsProjection(ctx context.Context, client *ent.Client, assignment payAssignment, admin, history bool) (EarningsView, error) {
	row, err := client.Order.Get(ctx, assignment.orderID)
	if err != nil {
		return EarningsView{}, err
	}
	agreement, err := payAgreementByID(ctx, client, assignment.agreementID)
	if err != nil {
		return EarningsView{}, err
	}
	if agreement.assignmentID != assignment.id {
		return EarningsView{}, ErrConflict
	}
	released, err := payReleased(ctx, client, assignment.id)
	if err != nil {
		return EarningsView{}, err
	}
	digest, err := payRefundsDigest(ctx, client, row.ID)
	if err != nil {
		return EarningsView{}, err
	}
	activeCase, err := payActiveCase(ctx, client, row.ID)
	if err != nil {
		return EarningsView{}, err
	}
	release, service, answers, err := definition(row)
	if err != nil {
		return EarningsView{}, err
	}
	out := EarningsView{ID: assignment.id, OrderID: row.ID, Game: row.GameName, Service: service.Name, ServiceName: workName(row, service), RankRoute: catalog.RankRouteFor(release.Configuration, service, answers), OrderState: string(row.State), Version: assignment.version, Current: assignment.current.Valid, WorkApproved: assignment.workApproved.Valid, Agreement: agreement.PayAgreement, Released: released, CreatedAt: assignment.createdAt, History: []PayEvent{}, ReleaseBlocks: []string{}, Agreements: []PayAgreement{}}
	if agreement.State == "accepted" {
		out.AcceptedAgreement = &out.Agreement
	} else if agreement.ReplacesID != "" {
		prior, e := payAgreementByID(ctx, client, agreement.ReplacesID)
		if e != nil {
			return EarningsView{}, e
		}
		if prior.assignmentID != assignment.id {
			return EarningsView{}, ErrConflict
		}
		if prior.State == "accepted" {
			out.AcceptedAgreement = &prior.PayAgreement
		}
	}
	var finals int
	if err = walletledger.One(ctx, client, "SELECT COUNT(*) FROM booster_pay_events WHERE assignment_id=? AND agreement_id=? AND action='final_set'", []any{assignment.id, agreement.ID}, &finals); err != nil {
		return EarningsView{}, err
	}
	if out.Final = finals > 0; out.Final {
		agreed, e := agreedBeforeFinal(ctx, client, assignment.id, agreement)
		if e != nil {
			return EarningsView{}, e
		}
		out.FinalFromMinor = agreed.NetMinor
	}
	out.SettlementRequired = assignment.settlementRequired || assignment.reviewedRefunds != digest
	if out.SettlementRequired && out.Final && !assignment.settlementRequired {
		seen, e := payRefundsSeen(ctx, client, row.ID)
		if e != nil {
			return EarningsView{}, e
		}
		out.SettlementRequired = seen != agreement.reviewedRefunds
	}
	if released != nil {
		out.ReleaseBlocks = append(out.ReleaseBlocks, "already_released")
	}
	if agreement.State != "accepted" {
		out.ReleaseBlocks = append(out.ReleaseBlocks, "agreement_not_accepted")
	}
	if agreement.NetMinor != "0" && !assignment.workApproved.Valid {
		out.ReleaseBlocks = append(out.ReleaseBlocks, "work_not_approved")
	}
	if activeCase {
		out.ReleaseBlocks = append(out.ReleaseBlocks, "service_review_open")
	}
	if out.SettlementRequired {
		out.ReleaseBlocks = append(out.ReleaseBlocks, "settlement_review_required")
	}
	pendingRefund, err := client.MoneyTransfer.Query().Where(moneytransfer.OrderIDEQ(row.ID), moneytransfer.KindEQ("refund"), moneytransfer.StateNotIn("confirmed", "cancelled")).Exist(ctx)
	if err != nil {
		return EarningsView{}, err
	}
	if pendingRefund {
		out.ReleaseBlocks = append(out.ReleaseBlocks, "financial_review_pending")
	}
	out.ReleaseEligible = len(out.ReleaseBlocks) == 0
	if admin {
		out.BoosterID, out.RefundsDigest = assignment.boosterID, digest
		person, readErr := client.User.Get(ctx, assignment.boosterID)
		if readErr != nil {
			return EarningsView{}, readErr
		}
		out.BoosterName = person.StaffAlias
		if out.Final && out.SettlementRequired {
			if err = walletledger.One(ctx, client, "SELECT MIN(created_at) FROM money_transfers WHERE order_id=? AND kind='refund' AND state<>'cancelled' AND created_at>(SELECT MAX(created_at) FROM booster_pay_events WHERE assignment_id=? AND action='final_set')", []any{row.ID, assignment.id}, &out.FinalRefundAt); err != nil {
				return EarningsView{}, err
			}
		}
		if out.CreditFunding, err = walletledger.OrderCredit(ctx, client, row.ID, "booster_earnings", assignment.id); err != nil {
			return EarningsView{}, err
		}
	} else if out.Released != nil {
		// The internal release rationale is not a customer/payment evidence channel.
		out.Released.Reason = "Staff released your accepted earnings."
	}
	if !history {
		return out, nil
	}
	page, err := payAgreementsPage(ctx, client, assignment.id, 0)
	if err != nil {
		return EarningsView{}, err
	}
	out.Agreements, out.AgreementsNext = page.Agreements, page.Next
	out.History, err = payHistory(ctx, client, assignment.id, admin)
	if err != nil {
		return EarningsView{}, err
	}
	return out, nil
}

func earningsAuthority(p *identity.Principal, row payAssignment, admin bool) error {
	if admin {
		return identity.Require(p, "admin")
	}
	if err := identity.Require(p, "booster"); err != nil {
		return err
	}
	if p.User.ID != row.boosterID {
		return identity.ErrForbidden
	}
	return nil
}

// Earnings returns an own financial record even after work access is reassigned.
func (s *Store) Earnings(ctx context.Context, p *identity.Principal, id string, admin bool) (EarningsView, error) {
	if !payID(id) {
		return EarningsView{}, ErrInvalid
	}
	var out EarningsView
	capability := "booster"
	if admin {
		capability = "admin"
	}
	err := s.auth.AuthorizedTransaction(ctx, p, capability, false, func(tx *ent.Tx, current *identity.Principal) error {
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
		out, err = earningsView(ctx, tx.Client(), assignment, admin)
		return err
	})
	return out, err
}

type earningsCursor struct {
	At time.Time `json:"at"`
	ID string    `json:"id"`
}

func parseEarningsCursor(value string) (earningsCursor, error) {
	var cursor earningsCursor
	if value == "" {
		return cursor, nil
	}
	if len(value) > 512 {
		return cursor, ErrInvalid
	}
	raw, err := base64.RawURLEncoding.DecodeString(value)
	if err != nil || json.Unmarshal(raw, &cursor) != nil || !payID(cursor.ID) || cursor.At.IsZero() {
		return earningsCursor{}, ErrInvalid
	}
	return cursor, nil
}

const (
	payList   = "SELECT a.id FROM booster_pay_assignments a JOIN booster_pay_agreements g ON g.id=a.current_agreement_id LEFT JOIN booster_pay_releases r ON r.assignment_id=a.id WHERE 1=1"
	ownerTurn = " AND r.assignment_id IS NULL AND a.work_approved_at IS NOT NULL AND g.state='accepted' AND g.net_minor>0 AND EXISTS(SELECT 1 FROM wallet_entries w WHERE w.kind='purchase' AND w.reference_id=a.order_id AND w.promo_delta<>0)"
)

// OwnerPay adds up what EarningsList shows as the owner's turn. It checks no
// one's access: call it only for a reader that is already limited to the owner.
func OwnerPay(ctx context.Context, tx *ent.Tx) (out walletledger.OwnerPay, err error) {
	const most = 1000
	ids, err := payListIDs(ctx, tx.Client(), payList+ownerTurn+" ORDER BY a.created_at,a.id LIMIT ?", []any{most + 1})
	if err != nil {
		return out, err
	}
	for i, id := range ids {
		if i == most {
			return out, ErrConflict
		}
		assignment, e := payAssignmentByID(ctx, tx, id)
		if e != nil {
			return out, e
		}
		v, e := earningsProjection(ctx, tx.Client(), assignment, false, false)
		if e != nil {
			return out, e
		}
		if !v.ReleaseEligible {
			continue
		}
		if more, e := out.Add(v.Agreement.NetMinor); e != nil || !more {
			return out, e
		}
	}
	return out, nil
}

// PayWaiting lists the pay that EarningsList shows as the owner's turn, latest
// approved work first. It only reads and takes no lock. Work that cannot be read
// is an error beside the rest of the list.
func (s *Store) PayWaiting(ctx context.Context) ([]EarningsView, error) {
	ids, err := payListIDs(ctx, s.client, payList+ownerTurn+" ORDER BY a.work_approved_at DESC,a.id DESC LIMIT 100", nil)
	if err != nil {
		return nil, err
	}
	out := []EarningsView{}
	for _, id := range ids {
		assignment, e := payAssignmentByID(ctx, s.client, id)
		if e == nil {
			var view EarningsView
			if view, e = earningsProjection(ctx, s.client, assignment, true, false); view.ReleaseEligible && e == nil {
				out = append(out, view)
			}
		}
		err = errors.Join(err, e)
	}
	return out, err
}

// EarningsList separates pro-owned agreements from the staff release queue.
func (s *Store) EarningsList(ctx context.Context, p *identity.Principal, admin bool, state, userID, orderID, after string) (EarningsPage, error) {
	cursor, err := parseEarningsCursor(after)
	if err != nil || userID != "" && !payID(userID) || orderID != "" && !payID(orderID) || !slices.Contains([]string{"", "unreleased", "released", "proposed", "accepted", "declined", "cancelled", "owner"}, state) || state == "owner" && !admin {
		return EarningsPage{}, ErrInvalid
	}
	// A booster may filter only by status; person and order stay staff-only.
	if !admin && (userID != "" || orderID != "") {
		return EarningsPage{}, ErrInvalid
	}
	out := EarningsPage{Earnings: []EarningsView{}}
	capability := "booster"
	if admin {
		capability = "admin"
	}
	err = s.auth.AuthorizedTransaction(ctx, p, capability, false, func(tx *ent.Tx, current *identity.Principal) error {
		query := payList
		args := []any{}
		if orderID != "" {
			if _, e := tx.Order.Get(ctx, orderID); e != nil {
				return e
			}
			query += " AND a.order_id=?"
			args = append(args, orderID)
			totals := OrderPayTotals{OrderID: orderID}
			if e := walletledger.One(ctx, tx, "SELECT COUNT(*),COALESCE(SUM(g.net_minor),0),COALESCE(SUM(r.net_minor),0),COALESCE(SUM(CASE WHEN r.assignment_id IS NULL THEN g.net_minor ELSE 0 END),0) FROM booster_pay_assignments a LEFT JOIN booster_pay_agreements g ON g.assignment_id=a.id AND g.state='accepted' LEFT JOIN booster_pay_releases r ON r.assignment_id=a.id WHERE a.order_id=?", []any{orderID}, &totals.Assignments, &totals.AgreedMinor, &totals.ReleasedMinor, &totals.PendingMinor); e != nil {
				return e
			}
			out.Totals = &totals
		}
		if !admin {
			userID = current.User.ID
		}
		if userID != "" {
			query += " AND a.booster_id=?"
			args = append(args, userID)
		}
		switch state {
		case "unreleased":
			query += " AND r.assignment_id IS NULL AND EXISTS(SELECT 1 FROM booster_pay_agreements accepted WHERE accepted.assignment_id=a.id AND accepted.state='accepted')"
		case "released":
			query += " AND r.assignment_id IS NOT NULL"
		case "owner":
			// Finished credit-paid work waiting for the owner. The projection below
			// decides the rest, so a page may hold fewer rows than it read.
			query += ownerTurn
		case "proposed":
			query += " AND g.state='proposed' AND r.assignment_id IS NULL"
		case "accepted", "declined", "cancelled":
			// The current agreement's own state; released pay stays "accepted".
			query += " AND g.state=?"
			args = append(args, state)
		}
		if cursor.ID != "" {
			query += " AND (a.created_at>? OR (a.created_at=? AND a.id>?))"
			args = append(args, cursor.At, cursor.At, cursor.ID)
		}
		query += " ORDER BY a.created_at ASC,a.id ASC LIMIT 51"
		ids, readErr := payListIDs(ctx, tx.Client(), query, args)
		if readErr != nil {
			return readErr
		}
		var last payAssignment
		for _, id := range ids[:min(len(ids), 50)] {
			assignment, e := payAssignmentByID(ctx, tx, id)
			if e != nil {
				return e
			}
			v, e := earningsProjection(ctx, tx.Client(), assignment, admin, false)
			if e != nil {
				return e
			}
			last = assignment
			if state != "owner" || v.ReleaseEligible {
				out.Earnings = append(out.Earnings, v)
			}
		}
		if len(ids) > 50 {
			raw, e := json.Marshal(earningsCursor{At: last.createdAt, ID: last.id})
			if e != nil {
				return e
			}
			out.Next = base64.RawURLEncoding.EncodeToString(raw)
		}
		return nil
	})
	return out, err
}

func payMissing(err error) bool { return errors.Is(err, sql.ErrNoRows) }
