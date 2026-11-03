package fulfillment

import (
	"context"
	"database/sql"
	"errors"
	"strconv"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

func payAgreementsPage(ctx context.Context, client *ent.Client, assignment string, before int) (out PayAgreementsPage, err error) {
	out = PayAgreementsPage{Agreements: []PayAgreement{}}
	query := "SELECT id,revision,state,net_minor,terms,reason,replaces_id,created_at,accepted_at FROM booster_pay_agreements WHERE assignment_id=?"
	args := []any{assignment}
	if before > 0 {
		query += " AND revision<?"
		args = append(args, before)
	}
	query += " ORDER BY revision DESC LIMIT 21"
	rows, err := client.QueryContext(ctx, query, args...)
	if err != nil {
		return out, err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	for rows.Next() {
		var g PayAgreement
		var replaces sql.NullString
		var accepted sql.NullTime
		var amount int64
		if err = rows.Scan(&g.ID, &g.Revision, &g.State, &amount, &g.Terms, &g.Reason, &replaces, &g.CreatedAt, &accepted); err != nil {
			return out, err
		}
		g.NetMinor, g.ReplacesID = strconv.FormatInt(amount, 10), replaces.String
		if accepted.Valid {
			g.AcceptedAt = &accepted.Time
		}
		out.Agreements = append(out.Agreements, g)
	}
	if err = rows.Err(); err != nil {
		return out, err
	}
	if len(out.Agreements) > 20 {
		out.Agreements = out.Agreements[:20]
		out.Next = out.Agreements[len(out.Agreements)-1].Revision
	}
	return out, nil
}

// PayAgreements reads only authorized immutable terms, never private staff evidence.
func (s *Store) PayAgreements(ctx context.Context, p *identity.Principal, id string, admin bool, before int) (PayAgreementsPage, error) {
	if !payID(id) || before < 0 || before > 1000 {
		return PayAgreementsPage{}, ErrInvalid
	}
	capability := "booster"
	if admin {
		capability = "admin"
	}
	var out PayAgreementsPage
	err := s.auth.AuthorizedTransaction(ctx, p, capability, false, func(tx *ent.Tx, current *identity.Principal) error {
		a, err := payAssignmentByID(ctx, tx, id)
		if payMissing(err) {
			return &ent.NotFoundError{}
		}
		if err != nil {
			return err
		}
		if err = earningsAuthority(current, a, admin); err != nil {
			return err
		}
		out, err = payAgreementsPage(ctx, tx.Client(), id, before)
		return err
	})
	return out, err
}

func payHistory(ctx context.Context, client *ent.Client, assignment string) (events []PayEvent, err error) {
	events = []PayEvent{}
	rows, err := client.QueryContext(ctx, "SELECT id,agreement_id,action,detail,created_at FROM booster_pay_events WHERE assignment_id=? ORDER BY created_at DESC,id DESC LIMIT 100", assignment)
	if err != nil {
		return nil, err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	for rows.Next() {
		var e PayEvent
		if err = rows.Scan(&e.ID, &e.AgreementID, &e.Action, &e.Detail, &e.CreatedAt); err != nil {
			return nil, err
		}
		events = append(events, e)
	}
	return events, rows.Err()
}

func payListIDs(ctx context.Context, client *ent.Client, query string, args []any) (ids []string, err error) {
	ids = []string{}
	rows, err := client.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	for rows.Next() {
		var id string
		if err = rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}
