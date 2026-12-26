// Package ownernumbers answers the owner's questions in Telegram: numbers of a
// period, what waits for a person, money held and the state of the queues. It
// counts with the same queries as the admin pages, so the two always agree. It
// only reads, and shows counts and amounts, never a person.
package ownernumbers

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/operations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/opsmetrics"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/reports"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

const (
	daily, weekly = "summary.daily", "summary.weekly"
	sendHour      = 9 // Tehran
)

type numbers struct {
	db      *sql.DB
	client  *ent.Client
	finance *payments.Store
	now     func() time.Time
}

// Register gives the bot its number commands and its summaries. A nil now
// means the real time.
func Register(bot *telegram.Bot, db *sql.DB, client *ent.Client, finance *payments.Store, now func() time.Time) {
	if now == nil {
		now = time.Now
	}
	n := &numbers{db, client, finance, now}
	failed := telegram.Message{Title: "The numbers did not load"}
	bot.Command(telegram.Command{Name: "stats", Help: "Numbers for today or a longer period", Handle: n.stats, Failed: failed})
	bot.Command(telegram.Command{Name: "todo", Help: "What is waiting for you now", Handle: n.todo, Failed: failed})
	bot.Command(telegram.Command{Name: "money", Help: "Customer wallets, withdrawals and pay", Handle: n.money, Failed: failed})
	bot.Command(telegram.Command{Name: "health", Help: "Shows if everything is running", Handle: n.health, Failed: failed})
	bot.Alert(telegram.Kind{Name: daily, Label: "Daily summary", Alone: true, Once: true, Render: n.summary(wholeDay)})
	bot.Alert(telegram.Kind{Name: weekly, Label: "Weekly summary", Alone: true, Once: true, Render: n.summary(wholeWeek)})
	bot.Every(time.Minute, n.queueSummaries)
}

// read runs fn in one transaction, so that one message shows one moment. TiDB
// has no read-only transaction, so it always rolls back; fn must take no lock.
func (n *numbers) read(ctx context.Context, fn func(*ent.Tx) error) (err error) {
	tx, err := n.client.Tx(ctx)
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, tx.Rollback()) }()
	return fn(tx)
}

// compared reads a period and the one before it.
func compared(ctx context.Context, tx *ent.Tx, p period) (is, was reports.Figures, err error) {
	if is, err = reports.ReadFigures(ctx, tx, p.from, p.to); err == nil {
		was, err = reports.ReadFigures(ctx, tx, p.was[0], p.was[1])
	}
	return is, was, err
}

func (n *numbers) stats(ctx context.Context, args string) (m telegram.Message, err error) {
	p := choose(args, n.now())
	err = n.read(ctx, func(tx *ent.Tx) error {
		is, was, e := compared(ctx, tx, p)
		m = statsMessage(p, is, was)
		return e
	})
	return m, err
}

func (n *numbers) todo(ctx context.Context, _ string) (m telegram.Message, err error) {
	err = n.read(ctx, func(tx *ent.Tx) error {
		cards, _, e := operations.OwnerCounts(ctx, tx, n.now())
		if e == nil {
			m, e = todoMessage(cards)
		}
		return e
	})
	return m, err
}

func (n *numbers) money(ctx context.Context, _ string) (m telegram.Message, err error) {
	err = n.read(ctx, func(tx *ent.Tx) error {
		now := n.now()
		funds, e := payments.ReadCustomerFunds(ctx, tx)
		if e != nil {
			return e
		}
		_, withdrawals, e := operations.OwnerCounts(ctx, tx, now)
		if e != nil {
			return e
		}
		var pay [2]walletledger.OwnerPay
		if pay[0], e = fulfillment.OwnerPay(ctx, tx); e != nil {
			return e
		}
		if pay[1], e = n.finance.SellerOwnerPay(ctx, tx); e != nil {
			return e
		}
		m, e = moneyMessage(funds, withdrawals, pay[0], pay[1], now)
		return e
	})
	return m, err
}

func (n *numbers) health(ctx context.Context, _ string) (telegram.Message, error) {
	snapshot, err := opsmetrics.Read(ctx, n.db)
	if err != nil {
		return telegram.Message{}, err
	}
	return healthMessage(snapshot.Values)
}

// summary names its period by the last day it covers, which is the event's id.
func (n *numbers) summary(covered func(time.Time) period) func(context.Context, telegram.Event) (telegram.Message, error) {
	return func(ctx context.Context, e telegram.Event) (m telegram.Message, err error) {
		last, err := time.ParseInLocation(time.DateOnly, e.ID, telegram.Tehran)
		if err != nil {
			return m, err
		}
		p := covered(last)
		if !day(n.now()).Equal(p.to) {
			p.name = dates(p.from, p.to) // Sent late: it is no longer about yesterday.
		}
		err = n.read(ctx, func(tx *ent.Tx) error {
			is, was, readErr := compared(ctx, tx, p)
			if readErr != nil {
				return readErr
			}
			cards, _, readErr := operations.OwnerCounts(ctx, tx, n.now())
			if readErr == nil {
				m, readErr = summaryMessage(p, is, was, cards)
			}
			return readErr
		})
		return m, err
	}
}

// queueSummaries runs every minute. The queue keeps one summary per covered
// day, so a restart or a second worker adds none, and a worker that was down at
// nine o'clock sends it later the same day.
func (n *numbers) queueSummaries(ctx context.Context) error {
	now := n.now().In(telegram.Tehran)
	if now.Hour() < sendHour {
		return nil
	}
	covered := day(now).AddDate(0, 0, -1).Format(time.DateOnly)
	tx, err := n.client.Tx(ctx)
	if err != nil {
		return err
	}
	err = telegram.Queue(ctx, tx, daily, covered, nil)
	if err == nil && now.Weekday() == time.Saturday {
		err = telegram.Queue(ctx, tx, weekly, covered, nil)
	}
	if err != nil {
		return errors.Join(err, tx.Rollback())
	}
	return tx.Commit()
}
