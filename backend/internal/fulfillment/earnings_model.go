package fulfillment

import (
	"context"
	"database/sql"
	"errors"
	"strconv"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// PayAgreement preserves each proposed and accepted net amount independently.
type PayAgreement struct {
	ID         string     `json:"id"`
	Revision   int        `json:"revision"`
	State      string     `json:"state"`
	NetMinor   string     `json:"net_minor"`
	Terms      string     `json:"terms"`
	Reason     string     `json:"reason"`
	ReplacesID string     `json:"replaces_id"`
	CreatedAt  time.Time  `json:"created_at"`
	AcceptedAt *time.Time `json:"accepted_at"`
}

// PayRelease is a deliberately approved credit, not an estimated earning.
type PayRelease struct {
	NetMinor   string    `json:"net_minor"`
	ReleasedAt time.Time `json:"released_at"`
	Reason     string    `json:"reason"`
}

// PayEvent exposes the beneficiary's agreement history, without other people's pay.
type PayEvent struct {
	ID          string    `json:"id"`
	AgreementID string    `json:"agreement_id"`
	Action      string    `json:"action"`
	Detail      string    `json:"detail"`
	CreatedAt   time.Time `json:"created_at"`
	// Final is staff-only, on the events that set a final pay.
	Final *PayFinalChange `json:"final,omitempty"`
}

// PayFinalChange says who set a final pay, why, and what it replaced.
type PayFinalChange struct {
	NetMinor  string     `json:"net_minor"`
	FromMinor string     `json:"from_minor,omitempty"`
	Reason    string     `json:"reason"`
	Name      string     `json:"name"`
	RefundAt  *time.Time `json:"refund_at,omitempty"`
}

// EarningsView never contains buyer identity. A booster's view also never contains
// checkout price or customer payment evidence.
type EarningsView struct {
	ID                 string         `json:"id"`
	OrderID            string         `json:"order_id"`
	BoosterID          string         `json:"booster_id,omitempty"`
	BoosterName        string         `json:"booster_name,omitempty"`
	Game               string         `json:"game"`
	Service            string         `json:"service"`
	OrderState         string         `json:"order_state"`
	Version            int            `json:"version"`
	Current            bool           `json:"current"`
	WorkApproved       bool           `json:"work_approved"`
	Agreement          PayAgreement   `json:"agreement"`
	AcceptedAgreement  *PayAgreement  `json:"accepted_agreement"`
	Agreements         []PayAgreement `json:"agreements"`
	AgreementsNext     int            `json:"agreements_next"`
	Released           *PayRelease    `json:"released"`
	SettlementRequired bool           `json:"settlement_required"`
	RefundsDigest      string         `json:"refunds_digest,omitempty"`
	ReleaseEligible    bool           `json:"release_eligible"`
	// Final marks a pay staff set alone after a cancellation, refund or
	// reassignment; FinalFromMinor is the accepted amount it replaced.
	Final          bool   `json:"final"`
	FinalFromMinor string `json:"final_from_minor,omitempty"`
	// FinalRefundAt is staff-only: the customer refund that came after the final
	// pay was set, so staff must set it again.
	FinalRefundAt *time.Time `json:"final_refund_at,omitempty"`
	ReleaseBlocks []string   `json:"release_blocks"`
	History       []PayEvent `json:"history"`
	CreatedAt     time.Time  `json:"created_at"`

	// CreditFunding is staff-only: set when granted credit paid for the order,
	// so only the owner may turn this pay into cash.
	CreditFunding *walletledger.CreditFunding `json:"credit_funding,omitempty"`

	// ServiceName and RankRoute name the work without buyer identity; see View.
	ServiceName string             `json:"service_name"`
	RankRoute   *catalog.RankRoute `json:"rank_route,omitempty"`
}

// EarningsPage provides a stable chronological cursor for agreement history.
type EarningsPage struct {
	Earnings []EarningsView  `json:"earnings"`
	Next     string          `json:"next"`
	Totals   *OrderPayTotals `json:"totals,omitempty"`
}

// OrderPayTotals is staff-only, whole-order evidence across assignment shares.
// Proposed amounts never replace accepted commitments in these totals.
type OrderPayTotals struct {
	OrderID       string `json:"order_id"`
	Assignments   int    `json:"assignments"`
	AgreedMinor   string `json:"agreed_minor"`
	ReleasedMinor string `json:"released_minor"`
	PendingMinor  string `json:"pending_minor"`
}

// PayAgreementsPage preserves exact own pay terms across revisions.
type PayAgreementsPage struct {
	Agreements []PayAgreement `json:"agreements"`
	Next       int            `json:"next"`
}

// PayProposal cannot overwrite a previously accepted amount or terms.
type PayProposal struct {
	Version    int    `json:"version"`
	RequestKey string `json:"request_key"`
	NetMinor   string `json:"net_minor"`
	Terms      string `json:"terms"`
	Reason     string `json:"reason"`
	Evidence   string `json:"evidence"`
}

// PayDecision binds acceptance, settlement and release to the reviewed revision.
type PayDecision struct {
	Version       int    `json:"version"`
	AgreementID   string `json:"agreement_id"`
	RefundsDigest string `json:"refunds_digest"`
	Reason        string `json:"reason"`
	Evidence      string `json:"evidence"`
}

type payAssignment struct {
	id, orderID, workID, boosterID, agreementID, reviewedRefunds string
	current                                                      sql.NullString
	version                                                      int
	settlementRequired                                           bool
	workApproved                                                 sql.NullTime
	createdAt                                                    time.Time
}

type payAgreementRow struct {
	PayAgreement
	assignmentID, requestKey, createdBy, reviewedRefunds, evidence string
}

func payID(value string) bool {
	id, err := uuid.Parse(value)
	return err == nil && id.String() == value
}

func payCents(value string, allowZero bool) (int64, error) {
	if value == "0" && allowZero {
		return 0, nil
	}
	n, err := walletledger.Cents(value)
	if err != nil {
		return 0, ErrInvalid
	}
	return n, nil
}

func payAssignmentByID(ctx context.Context, db walletledger.DB, id string) (payAssignment, error) {
	var row payAssignment
	err := walletledger.One(ctx, db, "SELECT id,order_id,fulfillment_id,booster_id,current_order_id,current_agreement_id,version,settlement_required,reviewed_refunds_digest,work_approved_at,created_at FROM booster_pay_assignments WHERE id=?", []any{id}, &row.id, &row.orderID, &row.workID, &row.boosterID, &row.current, &row.agreementID, &row.version, &row.settlementRequired, &row.reviewedRefunds, &row.workApproved, &row.createdAt)
	return row, err
}

func payAgreementByID(ctx context.Context, db walletledger.DB, id string) (payAgreementRow, error) {
	var row payAgreementRow
	var replaces sql.NullString
	var accepted sql.NullTime
	var amount int64
	err := walletledger.One(ctx, db, "SELECT id,assignment_id,revision,state,net_minor,terms,reason,replaces_id,created_by,request_key,reviewed_refunds_digest,evidence,created_at,accepted_at FROM booster_pay_agreements WHERE id=?", []any{id}, &row.ID, &row.assignmentID, &row.Revision, &row.State, &amount, &row.Terms, &row.Reason, &replaces, &row.createdBy, &row.requestKey, &row.reviewedRefunds, &row.evidence, &row.CreatedAt, &accepted)
	row.NetMinor, row.ReplacesID = strconv.FormatInt(amount, 10), replaces.String
	if accepted.Valid {
		row.AcceptedAt = &accepted.Time
	}
	return row, err
}

func payReleased(ctx context.Context, db walletledger.DB, id string) (*PayRelease, error) {
	var out PayRelease
	err := walletledger.One(ctx, db, "SELECT net_minor,released_at,reason FROM booster_pay_releases WHERE assignment_id=?", []any{id}, &out.NetMinor, &out.ReleasedAt, &out.Reason)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return &out, err
}

// payEvent returns its ID so a notice about it stays deduplicated.
func payEvent(ctx context.Context, tx *ent.Tx, assignment, agreement, action, actor, detail string, at time.Time) (string, error) {
	id := uuid.NewString()
	_, err := tx.ExecContext(ctx, "INSERT INTO booster_pay_events(id,assignment_id,agreement_id,action,actor_id,detail,created_at) VALUES (?,?,?,?,?,?,?)", id, assignment, agreement, action, actor, detail, at)
	if err != nil {
		return "", err
	}
	return id, tx.AuthAudit.Create().SetID(uuid.NewString()).SetActorID(actor).SetActorReference(actor).SetTargetID(assignment).SetAction("booster_pay." + action).SetMetadata(map[string]string{"agreement_id": agreement}).SetCreatedAt(at).Exec(ctx)
}
