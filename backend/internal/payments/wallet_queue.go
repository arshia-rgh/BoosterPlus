package payments

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/user"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// WalletTakeover requires the owner to check the outside transfer before assuming
// responsibility for a request whose assigned operator lost staff authority.
type WalletTakeover struct {
	Reason   string `json:"reason"`
	Reviewed bool   `json:"reviewed"`
}

// TakeOverWithdrawal records an owner’s reviewed reassignment from a former staff account.
func (s *Store) TakeOverWithdrawal(ctx context.Context, p *identity.Principal, id string, input WalletTakeover) (WalletWithdrawal, error) {
	if !validID(id) || !input.Reviewed || !validText(input.Reason, 10, 2000) {
		return WalletWithdrawal{}, ErrInvalid
	}
	var out WalletWithdrawal
	err := s.auth.AuthorizedTransaction(ctx, p, "owner", true, func(tx *ent.Tx, current *identity.Principal) error {
		found, e := walletRows(ctx, tx, withdrawalColumns+" WHERE id=? FOR UPDATE", []any{id}, scanWithdrawal)
		if e != nil {
			return e
		}
		if len(found) != 1 || found[0].State != "processing" {
			return ErrConflict
		}
		out = found[0]
		if out.ClaimedBy == current.User.ID {
			return nil
		}
		former, e := tx.User.Get(ctx, out.ClaimedBy)
		if e != nil && !ent.IsNotFound(e) {
			return e
		}
		if former != nil && !former.Suspended && former.DeletedAt == nil && former.Portal == string(identity.PortalAdmin) && slices.Contains([]string{identity.RoleAdmin, identity.RoleOwner}, former.Role) {
			return ErrConflict
		}
		_, e = tx.ExecContext(ctx, "UPDATE wallet_withdrawals SET claimed_by=? WHERE id=? AND state='processing'", current.User.ID, id)
		if e != nil {
			return e
		}
		e = tx.AuthAudit.Create().SetID(rand.Text()).SetActorID(current.User.ID).SetActorReference(current.User.ID).SetAction("payments.wallet_withdrawal_takeover").SetTargetID(id).SetMetadata(map[string]string{"previous_staff": out.ClaimedBy, "reason": input.Reason, "external_transfer_reviewed": "true"}).SetCreatedAt(s.instant()).Exec(ctx)
		out.ClaimedBy = current.User.ID
		return e
	})
	return out, err
}

type walletQueue struct {
	Withdrawals []WalletWithdrawal `json:"withdrawals"`
	Next        string             `json:"next"`
}

// forClaimer blanks the receiving address and memo on every request the staff
// member has not claimed: only the claimer sends the transfer (owner, card #570 Q4).
func forClaimer(rows []WalletWithdrawal, staff string) {
	for i := range rows {
		if rows[i].State != "processing" || rows[i].ClaimedBy != staff {
			rows[i].Address, rows[i].Memo = "", ""
		}
	}
}

// claimerView applies forClaimer to a single-row staff response, so a decision
// replay cannot read a finished request's address (security review round 2).
func claimerView(p *identity.Principal) func(WalletWithdrawal, error) (any, error) {
	return func(w WalletWithdrawal, err error) (any, error) {
		rows := []WalletWithdrawal{w}
		forClaimer(rows, p.User.ID)
		return rows[0], err
	}
}

const queueRank = "CASE state WHEN 'pending' THEN 0 WHEN 'processing' THEN 1 ELSE 2 END"

// Assigned is the staff member whose claimed requests are listed ("Assigned to you").
type withdrawalFilter struct{ Portal, User, State, Selected, Assigned string }

func (s *Store) withdrawalQueueFiltered(ctx context.Context, after string, filter withdrawalFilter) (walletQueue, error) {
	query := withdrawalColumns + " WHERE user_id IN (SELECT id FROM users WHERE portal IN ('customer','booster'))"
	var args []any
	if filter.Selected != "" {
		if !validID(filter.Selected) {
			return walletQueue{}, ErrInvalid
		}
		query += " AND id=?"
		args = append(args, filter.Selected)
		// A deep link names one request, whatever the list filters.
		filter.State, filter.Assigned, after = "", "", ""
	}
	if filter.Portal != "" {
		if filter.Portal != "customer" && filter.Portal != "booster" {
			return walletQueue{}, ErrInvalid
		}
		query += " AND user_id IN (SELECT id FROM users WHERE portal=?)"
		args = append(args, filter.Portal)
	}
	if filter.User != "" {
		if !validID(filter.User) {
			return walletQueue{}, ErrInvalid
		}
		query += " AND user_id=?"
		args = append(args, filter.User)
	}
	if filter.Assigned != "" {
		query += " AND claimed_by=?"
		args = append(args, filter.Assigned)
	}
	if filter.State != "" {
		if !slices.Contains([]string{"pending", "processing", "completed", "failed"}, filter.State) {
			return walletQueue{}, ErrInvalid
		}
		query += " AND state=?"
		args = append(args, filter.State)
	}
	if after != "" {
		if len(after) > 180 {
			return walletQueue{}, ErrInvalid
		}
		raw, err := base64.RawURLEncoding.DecodeString(after)
		if err != nil {
			return walletQueue{}, ErrInvalid
		}
		parts := strings.Split(string(raw), "|")
		if len(parts) != 3 || !validID(parts[2]) {
			return walletQueue{}, ErrInvalid
		}
		rank, e := strconv.Atoi(parts[0])
		if e != nil || rank < 0 || rank > 2 {
			return walletQueue{}, ErrInvalid
		}
		at, e := time.Parse(time.RFC3339Nano, parts[1])
		if e != nil {
			return walletQueue{}, ErrInvalid
		}
		// Pending requests are oldest first. Resolved history is most recent first.
		if rank < 2 {
			query += " AND (" + queueRank + ">? OR (" + queueRank + "=? AND (created_at>? OR (created_at=? AND id>?))))"
		} else {
			query += " AND (" + queueRank + "=2 AND (created_at<? OR (created_at=? AND id>?)))"
		}
		if rank < 2 {
			args = append(args, rank, rank)
		}
		args = append(args, at, at, parts[2])
	}
	query += " ORDER BY " + queueRank + ", CASE WHEN state IN ('pending','processing') THEN created_at END ASC, CASE WHEN state IN ('completed','failed') THEN created_at END DESC,id ASC LIMIT 51"
	rows, err := walletRows(ctx, s.client, query, args, scanWithdrawal)
	if err != nil {
		return walletQueue{}, err
	}
	result := walletQueue{Withdrawals: rows}
	if len(rows) > 50 {
		last := rows[49]
		rank := "2"
		switch last.State {
		case "pending":
			rank = "0"
		case "processing":
			rank = "1"
		}
		result.Next = base64.RawURLEncoding.EncodeToString([]byte(rank + "|" + last.CreatedAt.Format(time.RFC3339Nano) + "|" + last.ID))
		result.Withdrawals = rows[:50]
	}
	ids := make([]string, len(result.Withdrawals))
	for i, row := range result.Withdrawals {
		ids[i] = row.UserID
	}
	people, err := walletPeople(ctx, s.client, ids)
	if err != nil {
		return walletQueue{}, err
	}
	staff, err := staffNames(ctx, s.client, result.Withdrawals)
	if err != nil {
		return walletQueue{}, err
	}
	for i := range result.Withdrawals {
		result.Withdrawals[i].Person = people[result.Withdrawals[i].UserID]
		result.Withdrawals[i].ClaimedByName = staff[result.Withdrawals[i].ClaimedBy]
	}
	return result, nil
}

// staffNames gives each claiming staff member's alias, else display name, so
// the queue can say who holds a request.
func staffNames(ctx context.Context, db *ent.Client, rows []WalletWithdrawal) (map[string]string, error) {
	var ids []string
	for _, row := range rows {
		if row.ClaimedBy != "" && !slices.Contains(ids, row.ClaimedBy) {
			ids = append(ids, row.ClaimedBy)
		}
	}
	out := map[string]string{}
	if len(ids) == 0 {
		return out, nil
	}
	users, err := db.User.Query().Where(user.IDIn(ids...)).Select(user.FieldID, user.FieldDisplayName, user.FieldStaffAlias).All(ctx)
	if err != nil {
		return nil, err
	}
	for _, row := range users {
		name := strings.Join(strings.Fields(row.StaffAlias), " ")
		if name == "" {
			name = strings.Join(strings.Fields(row.DisplayName), " ")
		}
		out[row.ID] = name
	}
	return out, nil
}
