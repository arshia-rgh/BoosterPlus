package businessalerts

import (
	"context"
	"encoding/json"
	"log/slog"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/ownerevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram"
)

// Register gives the bot its alerts about money, orders, customers and waiting
// work. It returns the check, run every minute, that finds what no single write
// marks. A nil now means the real time.
func Register(bot *telegram.Bot, client *ent.Client, work *fulfillment.Store, finance *payments.Store, logger *slog.Logger, now func() time.Time) (check func(context.Context) error) {
	if now == nil {
		now = time.Now
	}
	r := &renderer{client: client, finance: finance, now: now}
	// The order is the order of the buttons in /alerts.
	for _, k := range []struct {
		name, label string
		urgent      bool
		render      func(context.Context, ownerevents.Ref) (message, error)
	}{
		{ownerevents.Topup, "Top-ups", false, r.topup},
		{ownerevents.Customer, "New customers", false, r.customer},
		{ownerevents.Order, "New orders", false, r.order},
		{ownerevents.Paid, "Paid orders", false, r.paid},
		{ownerevents.Completed, "Completed orders", false, r.completed},
		{ownerevents.Quote, "Quote requests", false, r.quote},
		{ownerevents.Review, "Payment reviews", true, r.review},
		{ownerevents.Refund, "Top-up refunds", true, r.refund},
		{ownerevents.Withdrawal, "Withdrawals", true, r.withdrawal},
		{ownerevents.Delivery, "Failed deliveries", true, r.delivery},
		{ownerevents.DeliveryLate, "Late deliveries", true, r.late},
		{ownerevents.Submission, "Accounts for sale", false, r.submission},
		{ownerevents.Case, "Cases", true, r.serviceCase},
		{ownerevents.Pay, "Pay approvals", true, r.pay},
		{ownerevents.Chat, "Chats waiting", true, r.chat},
	} {
		bot.Alert(telegram.Kind{Name: k.name, Label: k.label, Urgent: k.urgent, Render: func(ctx context.Context, e telegram.Event) (telegram.Message, error) {
			var ref ownerevents.Ref
			if err := json.Unmarshal(e.Data, &ref); err != nil || ref.Skip {
				return telegram.Message{}, err
			}
			m, err := k.render(ctx, ref)
			if err != nil || m.Title == "" {
				return telegram.Message{}, err
			}
			return telegram.Message{Title: m.Title, Short: m.Short, Lines: m.Lines, Link: &telegram.Link{Label: m.Label, Path: m.Path}}, nil
		}})
	}
	s := &sweeper{client: client, work: work, finance: finance, bot: bot, logger: logger, now: now}
	bot.Every(time.Minute, s.check)
	return s.check
}
