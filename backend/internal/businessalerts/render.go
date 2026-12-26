package businessalerts

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopdelivery"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpurchase"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/ownerevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

const (
	needsYou = "Needs you: "
	// askSupplier stands where a delivery by hand could pay for the item twice.
	askSupplier = "Check with the supplier before you deliver by hand."
	partUnclear = "unclear"
)

type renderer struct {
	client  *ent.Client
	finance *payments.Store
	now     func() time.Time
}

// one reads a single row; ok is false when there is none.
func (r *renderer) one(ctx context.Context, query string, args []any, dest ...any) (ok bool, err error) {
	err = walletledger.One(ctx, r.client, query, args, dest...)
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	return err == nil, err
}

// mark puts "Staff test." before an alert that a staff member's own customer
// account caused, so that it never looks like a customer's.
func mark(m message, test bool) message {
	if test {
		if m.Short == "" {
			m.Short = strings.TrimPrefix(m.Title, needsYou)
			m.Short = strings.ToUpper(m.Short[:1]) + m.Short[1:]
		}
		m.Title, m.Short = "Staff test. "+m.Title, "Staff test. "+m.Short
	}
	return m
}

// message adds a link to the bot's message only once it is known.
type message struct {
	Title, Short string
	Lines        []string
	Label, Path  string
}

func (m *message) line(text string) {
	if text != "" {
		m.Lines = append(m.Lines, text)
	}
}

func orderLink(m *message, id, label, section string) {
	m.line("Order " + short(id))
	m.Label, m.Path = label, "/admin/orders/"+id
	if section != "" {
		m.Path += "?section=" + section
	}
}

// Finance pages are named with ?view=, the form that sign-in brings the owner back to.
func depositLink(m *message, id string) {
	m.Label, m.Path = "Open deposits", "/admin/finance?view=deposits"
	if id != "" {
		m.line("Top-up " + short(id))
		m.Path += "&topup=" + id
	}
}

func (r *renderer) topup(ctx context.Context, e ownerevents.Ref) (message, error) {
	var user string
	var minor int64
	line, query, args := "Added to a customer’s wallet.", "SELECT user_id,amount_minor FROM wallet_topups WHERE id=?", []any{e.ID}
	if e.Reason == "staff" {
		line, query, args = "Added to a customer’s wallet by staff.", "SELECT t.user_id,c.amount_minor FROM wallet_topup_credits c JOIN wallet_topups t ON t.id=c.topup_id WHERE c.record_id=?", []any{e.Part}
	}
	if ok, err := r.one(ctx, query, args, &user, &minor); !ok {
		return message{}, err
	}
	amount, err := usd(minor)
	if err != nil {
		return message{}, err
	}
	m := message{Title: "Top-up: " + amount, Lines: []string{line}}
	depositLink(&m, e.ID)
	test, err := staffTest(ctx, r.client, user)
	return mark(m, test), err
}

func (r *renderer) order(ctx context.Context, e ownerevents.Ref) (message, error) {
	o, err := readOrder(ctx, r.client, e.ID)
	if err != nil {
		return message{}, err
	}
	m := message{Title: "New order, not paid: " + o.amount, Lines: []string{o.item}}
	orderLink(&m, e.ID, "Open order", "")
	return mark(m, o.test), nil
}

func (r *renderer) quote(ctx context.Context, e ownerevents.Ref) (message, error) {
	o, err := readOrder(ctx, r.client, e.ID)
	if err != nil {
		return message{}, err
	}
	m := message{Title: "New quote request", Lines: []string{o.item}}
	if o.estimate != "" {
		m.line("Estimate: " + o.estimate + ", not a price yet")
	}
	orderLink(&m, e.ID, "Open request", "")
	return mark(m, o.test), nil
}

func (r *renderer) paid(ctx context.Context, e ownerevents.Ref) (message, error) {
	o, err := readOrder(ctx, r.client, e.ID)
	if err != nil {
		return message{}, err
	}
	line, brief, err := paidWith(ctx, r.client, e.ID)
	if err != nil {
		return message{}, err
	}
	m := message{Title: "Order paid: " + o.amount}
	if brief != "" {
		m.Short = m.Title + ", " + brief
	}
	m.line(line)
	m.line(o.item)
	orderLink(&m, e.ID, "Open order", "payment")
	return mark(m, o.test), nil
}

func (r *renderer) completed(ctx context.Context, e ownerevents.Ref) (message, error) {
	o, err := readOrder(ctx, r.client, e.ID)
	if err != nil {
		return message{}, err
	}
	m := message{Title: "Order completed: " + o.amount, Lines: []string{o.item}}
	orderLink(&m, e.ID, "Open order", "")
	return mark(m, o.test), nil
}

func (r *renderer) customer(ctx context.Context, e ownerevents.Ref) (message, error) {
	var created time.Time
	if ok, err := r.one(ctx, "SELECT created_at FROM users WHERE id=?", []any{e.ID}, &created); !ok {
		return message{}, err
	}
	var today int
	if _, err := r.one(ctx, "SELECT COUNT(*) FROM users WHERE portal='customer' AND created_at>=? AND (created_at<? OR created_at=? AND id<=?)", []any{tehranDay(created).UTC(), created, created, e.ID}, &today); err != nil {
		return message{}, err
	}
	m := message{Title: fmt.Sprintf("New customer: %d today", today), Lines: []string{"Signed up with email."}, Label: "Open customer", Path: "/admin/customers/" + e.ID}
	if e.Reason == "google" {
		m.Lines[0] = "Signed up with Google."
	}
	test, err := staffTest(ctx, r.client, e.ID)
	return mark(m, test), err
}

func (r *renderer) submission(ctx context.Context, e ownerevents.Ref) (message, error) {
	var user, game string
	if ok, err := r.one(ctx, "SELECT user_id,game_name FROM account_submissions WHERE id=?", []any{e.ID}, &user, &game); !ok {
		return message{}, err
	}
	m := message{Title: "New account for sale", Lines: []string{game, "A seller sent it for review.", "Account " + short(e.ID)}, Label: "Open account", Path: "/admin/submissions/" + e.ID}
	if e.Reason == "again" {
		m.Title = "Account for sale, sent again"
	}
	test, err := staffTest(ctx, r.client, user)
	return mark(m, test), err
}

func (r *renderer) withdrawal(ctx context.Context, e ownerevents.Ref) (message, error) {
	var user, portal, state string
	var minor int64
	if ok, err := r.one(ctx, "SELECT w.user_id,u.portal,w.state,w.amount_minor FROM wallet_withdrawals w JOIN users u ON u.id=w.user_id WHERE w.id=?", []any{e.ID}, &user, &portal, &state, &minor); !ok || state != "pending" {
		return message{}, err // Claimed or decided before the alert could be sent.
	}
	amount, err := usd(minor)
	if err != nil {
		return message{}, err
	}
	var waiting int
	if _, err = r.one(ctx, "SELECT COUNT(*) FROM wallet_withdrawals WHERE state IN ('pending','processing')", nil, &waiting); err != nil {
		return message{}, err
	}
	who := "customer"
	if portal == "booster" {
		who = "booster"
	}
	m := message{Title: needsYou + "withdrawal, " + amount, Lines: []string{"A " + who + " is waiting for this money.", "Claim it in the admin before you send anything."}}
	if waiting > 1 {
		m.line(fmt.Sprintf("%d withdrawals are waiting, including this one.", waiting))
	}
	m.line("Withdrawal " + short(e.ID))
	m.Label, m.Path = "Open withdrawal", "/admin/finance?view=withdrawals&portal="+who+"&withdrawal="+e.ID
	test, err := staffTest(ctx, r.client, user)
	return mark(m, test), err
}

// review explains one payment that staff must look at. e.ID is the top-up, or
// the payment request of an order from before the wallet, or empty.
func (r *renderer) review(ctx context.Context, e ownerevents.Ref) (message, error) {
	m := message{Title: needsYou + "payment review"}
	if e.Part != "" {
		var issue string
		if ok, err := r.one(ctx, "SELECT issue FROM payment_records WHERE id=?", []any{e.Part}, &issue); !ok || issue == "" {
			return message{}, err // Settled or credited by staff before the alert could be sent.
		}
	}
	if e.ID == "" {
		m.line("The payment belongs to no top-up.")
		depositLink(&m, "")
		return m, nil
	}
	var user, state string
	var minor int64
	ok, err := r.one(ctx, "SELECT user_id,state,amount_minor FROM wallet_topups WHERE id=?", []any{e.ID}, &user, &state, &minor)
	if err != nil {
		return message{}, err
	}
	var amount, orderID string
	if ok {
		amount, err = usd(minor)
	} else {
		var currency, value string
		if ok, err = r.one(ctx, "SELECT user_id,state,currency,amount_minor,order_id FROM payment_attempts WHERE id=?", []any{e.ID}, &user, &state, &currency, &value, &orderID); !ok {
			return message{}, err
		}
		amount, err = money(currency, value)
	}
	if err != nil {
		return message{}, err
	}
	unconfirmed := strings.HasPrefix(e.Reason, "unconfirmed")
	if unconfirmed && state != "uncertain" {
		return message{}, nil // It was confirmed or closed before the alert could be sent.
	}
	m.Title += ", " + amount
	line := "The payment details do not match."
	switch e.Reason {
	case "underpaid":
		line = "Less money arrived than the " + amount + " asked for."
	case "overpaid", "grown":
		line = "More money arrived than the " + amount + " asked for."
	case "duplicate_funds":
		line = "A second payment came for the same top-up."
	case "provider_failed":
		line = "Money arrived, but the payment provider says the payment failed or was cancelled."
	case "late":
		line = "The money came after the time ran out."
	case "unconfirmed", "unconfirmed_order":
		line = "The payment provider did not confirm that it created this payment request."
	}
	m.line(line)
	if orderID != "" {
		orderLink(&m, orderID, "Open order", "payment")
	} else {
		depositLink(&m, e.ID)
	}
	test, err := staffTest(ctx, r.client, user)
	return mark(m, test), err
}

func (r *renderer) refund(ctx context.Context, e ownerevents.Ref) (message, error) {
	var user string
	var credited int64
	if ok, err := r.one(ctx, "SELECT t.user_id,"+payments.RefundedAmount+" FROM payment_records r JOIN wallet_topups t ON t.id=r.attempt_id LEFT JOIN wallet_topup_credits c ON c.record_id=r.id WHERE r.id=?", []any{e.Part}, &user, &credited); err != nil {
		return message{}, err
	} else if !ok {
		if e.ID != "" {
			return r.orderRefund(ctx, e)
		}
		m := message{Title: "Payment refunded, never credited", Lines: []string{"The payment provider sent the money back.", "The payment belongs to no top-up."}}
		depositLink(&m, "")
		return m, nil
	}
	m := message{Title: "Top-up refunded, never credited", Lines: []string{"The payment provider sent the money back."}}
	if credited > 0 {
		var back int64
		if taken, err := r.one(ctx, "SELECT 1 FROM wallet_entries WHERE kind=? AND reference_id=?", []any{walletledger.KindTakeBack, e.Part}, &back); taken || err != nil {
			return message{}, err // Staff took it back before the alert could be sent.
		}
		amount, err := usd(credited)
		if err != nil {
			return message{}, err
		}
		m = message{Title: needsYou + "top-up refunded, " + amount, Lines: []string{"The payment provider took back money that was already in a wallet. That wallet is paused now. Check it in the admin."}}
	}
	depositLink(&m, e.ID)
	test, err := staffTest(ctx, r.client, user)
	return mark(m, test), err
}

// orderRefund is for an order that was paid directly, before the wallet.
func (r *renderer) orderRefund(ctx context.Context, e ownerevents.Ref) (message, error) {
	var orderID, user, currency, minor string
	var settled bool
	if ok, err := r.one(ctx, "SELECT a.order_id,a.user_id,a.currency,a.amount_minor,EXISTS(SELECT 1 FROM payment_receipts c JOIN payment_allocations l ON l.receipt_id=c.id WHERE c.record_id=p.id) FROM payment_records p JOIN payment_attempts a ON a.id=p.attempt_id WHERE p.id=?", []any{e.Part}, &orderID, &user, &currency, &minor, &settled); !ok {
		return message{}, err
	}
	m := message{Title: "Order payment refunded, never used", Lines: []string{"The payment provider sent the money back."}}
	if settled {
		amount, err := money(currency, minor)
		if err != nil {
			return message{}, err
		}
		m = message{Title: needsYou + "order payment refunded, " + amount, Lines: []string{"The payment provider took back the money for this order. Check it in the admin."}}
	}
	orderLink(&m, orderID, "Open order", "payment")
	test, err := staffTest(ctx, r.client, user)
	return mark(m, test), err
}

func (r *renderer) pay(ctx context.Context, e ownerevents.Ref) (message, error) {
	var orderID, who, amount, path string
	var err error
	if e.Reason == "booster" {
		var minor int64
		if ok, e2 := r.one(ctx, "SELECT a.order_id,g.net_minor FROM booster_pay_assignments a JOIN booster_pay_agreements g ON g.id=a.current_agreement_id LEFT JOIN booster_pay_releases x ON x.assignment_id=a.id WHERE a.id=? AND a.work_approved_at IS NOT NULL AND g.state='accepted' AND x.assignment_id IS NULL", []any{e.ID}, &orderID, &minor); !ok {
			return message{}, e2 // Approved or changed before the alert could be sent.
		}
		who, path = "Booster", "/admin/finance/booster-earnings/"+e.ID
		amount, err = usd(minor)
	} else {
		// The amount can change, or the pay be approved or held, before the alert is sent.
		list, e2 := r.finance.SellerPayWaiting(ctx, e.ID)
		if e2 != nil || len(list) == 0 {
			return message{}, e2
		}
		var submission string
		if ok, e3 := r.one(ctx, "SELECT v.order_id,s.submission_id FROM money_transfers t JOIN seller_offers s ON s.id=t.seller_offer_id JOIN account_listings l ON l.offer_id=s.id JOIN account_reservations v ON v.active_listing_id=l.id AND v.state='paid' WHERE t.id=?", []any{e.ID}, &orderID, &submission); !ok {
			return message{}, e3
		}
		who, path = "Seller", "/admin/submissions/"+submission+"?section=payout"
		amount, err = money("USD", list[0].AmountMinor)
	}
	if err != nil {
		return message{}, err
	}
	o, err := readOrder(ctx, r.client, orderID)
	if err != nil {
		return message{}, err
	}
	split, err := walletledger.OrderCredit(ctx, r.client, orderID, "", "")
	if err != nil {
		return message{}, err
	}
	m := message{Title: needsYou + "approve pay, " + amount, Lines: []string{who + " pay, " + o.item}}
	switch {
	case split == nil:
	case split.CashMinor == "0":
		m.line("The order was paid only with spending credit, no cash.")
	default:
		cash, e1 := money("USD", split.CashMinor)
		credit, e2 := money("USD", split.CreditMinor)
		if err = errors.Join(e1, e2); err != nil {
			return message{}, err
		}
		m.line("The order was paid with " + cash + " cash and " + credit + " spending credit.")
	}
	m.line("Order " + short(orderID))
	m.Label, m.Path = "Open pay", path
	return mark(m, o.test), nil
}

// deliveryReasons names what the staff order page explains at length. A code
// that is missing here still sends the alert, without a reason.
var deliveryReasons = map[string]string{
	"supplier_rejected":        "The supplier refused the order.",
	"supplier_failed":          "The supplier did not complete the order.",
	"insufficient_balance":     "The supplier balance is too low.",
	"price_review":             "No offer fits the price limit.",
	"no_eligible_source":       "No offer fits the price limit.",
	"partial_delivery":         "Only a part was delivered.",
	"delivery_evidence_review": "The proof does not match.",
	"evidence_conflict":        "The proof does not match.",
	"product_review":           "The order could not be prepared.",
	"eligibility_review":       "The order could not be prepared.",
	"not_submitted":            "The order could not be prepared.",
	"internal_error":           "The order could not be prepared.",
}

// checkFirst are the outcomes after which the customer may already have the
// item, or a part of it.
var checkFirst = map[string]bool{"supplier_failed": true, "partial_delivery": true, "delivery_evidence_review": true, "evidence_conflict": true}

// delivering reports an open order without a delivery by staff in these states.
func (r *renderer) delivering(ctx context.Context, o orderFacts, states ...string) (bool, error) {
	if o.row.State != order.StateQueued && o.row.State != order.StateInProgress && o.row.State != order.StateOnHold {
		return false, nil
	}
	taken, err := r.client.ShopDelivery.Query().Where(shopdelivery.OrderIDEQ(o.row.ID), shopdelivery.StateIn(states...)).Exist(ctx)
	return !taken, err
}

func (r *renderer) delivery(ctx context.Context, e ownerevents.Ref) (message, error) {
	o, err := readOrder(ctx, r.client, e.ID)
	if err != nil {
		return message{}, err
	}
	if open, openErr := r.delivering(ctx, o, "processing", "held", "submitted", "completed", "failed"); !open {
		return message{}, openErr // Delivered, closed or taken over before the alert could be sent.
	}
	m := message{Title: needsYou + "delivery failed, " + o.amount}
	if e.Part == partUnclear || e.Reason == "delivery_evidence_review" || e.Reason == "evidence_conflict" {
		m.Title = needsYou + "delivery unclear, " + o.amount
	}
	switch {
	case e.Part == partUnclear:
		m.line("Do not deliver by hand yet. The supplier may still deliver.")
	case checkFirst[e.Reason]:
		m.line(askSupplier)
	}
	m.line(o.item)
	m.line(deliveryReasons[e.Reason])
	orderLink(&m, e.ID, "Open order", "fulfillment")
	return mark(m, o.test), nil
}

func (r *renderer) late(ctx context.Context, e ownerevents.Ref) (message, error) {
	o, err := readOrder(ctx, r.client, e.ID)
	if err != nil {
		return message{}, err
	}
	if open, openErr := r.delivering(ctx, o, "submitted", "completed", "failed"); !open {
		return message{}, openErr // Work that staff took over and left is late too.
	}
	var paid time.Time
	if ok, e2 := r.one(ctx, "SELECT created_at FROM payment_allocations WHERE contract_id=?", []any{o.row.CurrentContract}, &paid); !ok {
		return message{}, e2
	}
	due := paid.Add(time.Duration(o.maxHours) * time.Hour)
	promise := r.paidAt(paid) + ", promised by " + r.clock(due) + "."
	if o.maxHours == 0 {
		// The listing says "instant"; the 30 minutes are only our own patience.
		due, promise = paid, r.paidAt(paid)+", instant delivery."
	}
	m := message{Title: needsYou + "delivery is " + span(r.now().Sub(due)) + " late"}
	sent, err := r.client.SupplierPurchase.Query().Where(supplierpurchase.OrderIDEQ(e.ID), supplierpurchase.Or(supplierpurchase.PostClaimed(true), supplierpurchase.CreateClaimedAtNotNil())).Exist(ctx)
	if err != nil {
		return message{}, err
	}
	if sent {
		m.line(askSupplier)
	}
	m.line(o.item)
	m.line(promise)
	orderLink(&m, e.ID, "Open order", "fulfillment")
	return mark(m, o.test), nil
}

var caseNames = map[string]string{"cancellation": "cancellation request", "dispute": "dispute", "no_show": "booster no-show", "missed_target": "missed target", "payment": "payment problem"}

func (r *renderer) serviceCase(ctx context.Context, e ownerevents.Ref) (message, error) {
	var orderID, kind string
	if ok, err := r.one(ctx, "SELECT order_id,kind FROM service_cases WHERE id=? AND active_order_id IS NOT NULL", []any{e.ID}, &orderID, &kind); !ok {
		return message{}, err // Closed before the alert could be sent.
	}
	o, err := readOrder(ctx, r.client, orderID)
	if err != nil {
		return message{}, err
	}
	m := message{Title: needsYou + caseNames[kind] + ", " + o.amount, Lines: []string{"Opened by the customer.", o.item}}
	if e.Reason == "staff" {
		m.Lines[0] = "Opened by staff."
	}
	orderLink(&m, orderID, "Open order", "")
	return mark(m, o.test), nil
}

func (r *renderer) chat(ctx context.Context, e ownerevents.Ref) (message, error) {
	var user, kind, game string
	var since time.Time
	before := r.now().Add(-chatWait)
	if ok, err := r.one(ctx, "SELECT c.user_id,c.kind,COALESCE((SELECT g.name FROM games g WHERE g.slug=c.slug),''),m.created_at"+waitingChats+" AND c.id=? AND m.id=?", []any{before, e.ID, e.Part}, &user, &kind, &game, &since); !ok {
		return message{}, err // Answered before the alert could be sent.
	}
	var waiting int
	if _, err := r.one(ctx, "SELECT COUNT(*)"+waitingChats, []any{before}, &waiting); err != nil {
		return message{}, err
	}
	line := map[string]string{"presales": "Support chat", "submission": "Account sale chat"}[kind]
	if line == "" {
		line = "Order chat"
	}
	if game != "" {
		line += ", " + game
	}
	m := message{Title: needsYou + "chat waiting for " + span(r.now().Sub(since)), Lines: []string{line}}
	if waiting > 1 {
		m.line(fmt.Sprintf("%d chats are waiting, including this one.", waiting))
	}
	m.line("Chat " + short(e.ID))
	m.Label, m.Path = "Open chat", "/admin/support/"+e.ID
	test, err := staffTest(ctx, r.client, user)
	return mark(m, test), err
}

// span shows a wait in its largest whole unit: "15 min", "2 h", "3 days".
func span(d time.Duration) string {
	switch {
	case d < time.Hour:
		return fmt.Sprintf("%d min", max(1, int(d/time.Minute)))
	case d < 48*time.Hour:
		return fmt.Sprintf("%d h", int(d/time.Hour))
	}
	return fmt.Sprintf("%d days", int(d/(24*time.Hour)))
}

// paidAt is "Paid at 06:40", or "Paid 26 Dec, 06:40" on another day.
func (r *renderer) paidAt(at time.Time) string {
	if text := r.clock(at); strings.Contains(text, ",") {
		return "Paid " + text
	}
	return "Paid at " + r.clock(at)
}

// clock shows a Tehran time, with the date when it is not today.
func (r *renderer) clock(at time.Time) string {
	at = at.In(telegram.Tehran)
	if tehranDay(at).Equal(tehranDay(r.now())) {
		return at.Format("15:04")
	}
	return at.Format("2 Jan, 15:04")
}
