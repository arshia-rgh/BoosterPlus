package businessalerts

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/ownerevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram"
)

const (
	chatWait        = 15 * time.Minute
	unconfirmedWait = 30 * time.Minute
	instantDelivery = 30 * time.Minute
)

// found is a waiting thing that no single write marks, because time passed or
// because many places can cause it. Key is the same as long as it waits.
type found struct {
	kind, key string
	ref       ownerevents.Ref
}

type sweeper struct {
	client  *ent.Client
	work    *fulfillment.Store
	finance *payments.Store
	bot     *telegram.Bot
	logger  *slog.Logger
	now     func() time.Time
}

// forgotten is how long the check must have been away before what waits then
// counts as old. A worker that was down for less still reports it.
const forgotten = 24 * time.Hour

// check looks for waiting work and queues an alert for what is new. What
// already waits at the first check is stored as known and never sent. It takes
// no lock that a payment or an order needs, and one part that fails does not
// hide the others.
func (s *sweeper) check(ctx context.Context) error {
	ctx, cancel := context.WithTimeout(ctx, 45*time.Second)
	defer cancel()
	var failed error
	for _, part := range []struct {
		name string
		read func(context.Context) ([]found, error)
	}{{"delivery", s.deliveries}, {"late", s.late}, {"booster_pay", s.boosterPay}, {"seller_pay", s.sellerPay}, {"chat", s.chats}, {"unconfirmed", s.unconfirmed}} {
		if err := s.queue(ctx, "business.checked."+part.name, part.read); err != nil {
			s.logger.ErrorContext(ctx, "waiting work not checked completely", "part", part.name) // The error may hold data.
			failed = errors.Join(failed, fmt.Errorf("%s: %w", part.name, err))
		}
	}
	return failed
}

func (s *sweeper) queue(ctx context.Context, setting string, read func(context.Context) ([]found, error)) error {
	last, err := s.bot.Setting(ctx, setting)
	if err != nil {
		return err
	}
	checked, err := time.Parse(time.RFC3339, last)
	old := err != nil || s.now().Sub(checked) > forgotten
	list, unread := read(ctx) // One bad record does not hide the others.
	if unread != nil && old && list == nil {
		return unread // Nothing could be read, so the next check is still the first.
	}
	if len(list) > 0 {
		if err = s.store(ctx, list, old); err != nil {
			return errors.Join(unread, err)
		}
	}
	return errors.Join(unread, s.bot.SetSetting(ctx, setting, s.now().UTC().Format(time.RFC3339)))
}

func (s *sweeper) store(ctx context.Context, list []found, old bool) error {
	tx, err := s.client.Tx(ctx)
	if err != nil {
		return err
	}
	for _, item := range list {
		item.ref.Skip = old
		if err = telegram.Queue(ctx, tx, item.kind, item.key, item.ref); err != nil {
			return errors.Join(err, tx.Rollback())
		}
	}
	return tx.Commit()
}

func (s *sweeper) deliveries(ctx context.Context) ([]found, error) {
	list, err := supply.DeliveryProblems(ctx, s.client, s.now())
	if err != nil {
		return nil, err
	}
	out := make([]found, 0, len(list))
	for _, problem := range list {
		// Two keys: "do not deliver by hand" and "the supplier refused" ask for
		// opposite things, so the second is told even after the first.
		key, part := "failed:", ""
		if problem.Unclear {
			key, part = "unclear:", partUnclear
		}
		out = append(out, found{ownerevents.Delivery, key + problem.OrderID, ownerevents.Ref{ID: problem.OrderID, Part: part, Reason: problem.Classification}})
	}
	return out, nil
}

// late lists paid shop orders past their longest promised time. An order that
// was already reported as failed or unclear is not reported again.
func (s *sweeper) late(ctx context.Context) ([]found, error) {
	ids, err := s.ids(ctx, `SELECT o.id FROM orders o
 JOIN order_contracts c ON c.id=o.current_contract
 JOIN payment_allocations a ON a.contract_id=c.id
 WHERE o.kind='shop' AND o.state IN ('queued','in_progress')
 AND a.created_at<=TIMESTAMPADD(MINUTE,-IF(CAST(JSON_UNQUOTE(JSON_EXTRACT(c.data,'$.delivery_max_hours')) AS SIGNED)=0,?,60*CAST(JSON_UNQUOTE(JSON_EXTRACT(c.data,'$.delivery_max_hours')) AS SIGNED)),?)
 AND NOT EXISTS(SELECT 1 FROM shop_deliveries d WHERE d.order_id=o.id AND d.state IN ('submitted','completed','failed'))
 AND NOT EXISTS(SELECT 1 FROM jobs j WHERE j.idempotency_key IN (CONCAT('tg:`+ownerevents.Delivery+`:failed:',o.id),CONCAT('tg:`+ownerevents.Delivery+`:unclear:',o.id)))
 ORDER BY a.created_at DESC,o.id DESC LIMIT 200`, int(instantDelivery/time.Minute), s.now())
	return references(ownerevents.DeliveryLate, "late:", ids, "", err)
}

func (s *sweeper) boosterPay(ctx context.Context) ([]found, error) {
	list, err := s.work.PayWaiting(ctx)
	if list == nil {
		return nil, err
	}
	out := make([]found, 0, len(list))
	for _, pay := range list {
		// New final pay is a new agreement, and a new decision.
		out = append(out, found{ownerevents.Pay, pay.ID + ":" + pay.Agreement.ID, ownerevents.Ref{ID: pay.ID, Reason: "booster"}})
	}
	return out, err
}

func (s *sweeper) sellerPay(ctx context.Context) ([]found, error) {
	list, err := s.finance.SellerPayWaiting(ctx, "")
	if list == nil {
		return nil, err
	}
	out := make([]found, 0, len(list))
	for _, row := range list {
		// A reviewed new amount is a new decision.
		out = append(out, found{ownerevents.Pay, row.ID + ":" + row.SettlementID, ownerevents.Ref{ID: row.ID, Reason: "seller"}})
	}
	return out, err
}

// waitingChats starts a wait at the first customer message after the last
// answer, so more messages in the same wait stay one alert.
const waitingChats = ` FROM conversations c JOIN conversation_messages m ON m.conversation_id=c.id
 WHERE c.state='open' AND m.created_at<=? AND m.public_sequence=(
 SELECT MIN(q.public_sequence) FROM conversation_messages q WHERE q.conversation_id=c.id AND q.visibility='public' AND q.sender_role='customer'
 AND q.public_sequence>(SELECT COALESCE(MAX(r.public_sequence),0) FROM conversation_messages r WHERE r.conversation_id=c.id AND r.visibility='public' AND r.sender_role<>'customer'))`

func (s *sweeper) chats(ctx context.Context) (_ []found, err error) {
	rows, err := s.client.QueryContext(ctx, "SELECT c.id,m.id"+waitingChats+" ORDER BY m.created_at DESC,m.id DESC LIMIT 200", s.now().Add(-chatWait))
	if err != nil {
		return nil, err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	var out []found
	for rows.Next() {
		var chat, message string
		if err = rows.Scan(&chat, &message); err != nil {
			return nil, err
		}
		out = append(out, found{ownerevents.Chat, chat + ":" + message, ownerevents.Ref{ID: chat, Part: message}})
	}
	return out, rows.Err()
}

// unconfirmed lists payment requests whose creation the provider never
// confirmed. A top-up stays so until money arrives for it; a request from
// before the wallet ends with its own expiry.
func (s *sweeper) unconfirmed(ctx context.Context) ([]found, error) {
	before := s.now().Add(-unconfirmedWait)
	topups, err := s.ids(ctx, "SELECT id FROM wallet_topups WHERE state='uncertain' AND created_at<=? ORDER BY created_at DESC,id DESC LIMIT 200", before)
	out, err := references(ownerevents.Review, "unconfirmed:", topups, "unconfirmed", err)
	if err != nil {
		return nil, err
	}
	attempts, err := s.ids(ctx, "SELECT id FROM payment_attempts WHERE state='uncertain' AND updated_at<=? ORDER BY updated_at DESC,id DESC LIMIT 200", before)
	list, err := references(ownerevents.Review, "unconfirmed:", attempts, "unconfirmed_order", err)
	if err != nil {
		return nil, err
	}
	return append(out, list...), nil
}

func references(kind, prefix string, ids []string, reason string, err error) ([]found, error) {
	if err != nil {
		return nil, err
	}
	out := make([]found, 0, len(ids))
	for _, id := range ids {
		out = append(out, found{kind, prefix + id, ownerevents.Ref{ID: id, Reason: reason}})
	}
	return out, nil
}

func (s *sweeper) ids(ctx context.Context, query string, args ...any) (_ []string, err error) {
	var rows *sql.Rows
	if rows, err = s.client.QueryContext(ctx, query, args...); err != nil {
		return nil, err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	var out []string
	for rows.Next() {
		var id string
		if err = rows.Scan(&id); err != nil {
			return nil, err
		}
		out = append(out, id)
	}
	return out, rows.Err()
}
