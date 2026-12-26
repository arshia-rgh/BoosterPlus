// Package businessalerts tells the owner about money, orders, new customers and
// waiting work. A queued alert holds references only; its facts are read here
// when it is sent. Names, e-mail addresses, game IDs, chat text and text that a
// customer or seller wrote never leave the database through this package.
package businessalerts

import (
	"context"
	"encoding/json"
	"fmt"
	"strconv"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// money shows exact minor units, "USD 1,234.56".
func money(currency, minor string) (string, error) {
	n, err := strconv.ParseInt(minor, 10, 64)
	if err != nil || n < 0 {
		return "", fmt.Errorf("invalid amount")
	}
	whole := strconv.FormatInt(n/100, 10)
	for i := len(whole) - 3; i > 0; i -= 3 {
		whole = whole[:i] + "," + whole[i:]
	}
	return fmt.Sprintf("%s %s.%02d", currency, whole, n%100), nil
}

func usd(minor int64) (string, error) { return money("USD", strconv.FormatInt(minor, 10)) }

// short is the reference the admin pages show.
func short(id string) string { return id[:min(8, len(id))] }

type orderFacts struct {
	row *ent.Order
	// item is "Mobile Legends, rank boost", from catalog names only.
	item string
	// amount is the agreed price; empty while there is none.
	amount string
	// maxHours is the promised delivery time, 0 for instant delivery.
	maxHours int
	estimate string
	test     bool
}

func decode[T any](data any) (out T, err error) {
	raw, err := json.Marshal(data)
	if err == nil {
		err = json.Unmarshal(raw, &out)
	}
	return out, err
}

func readOrder(ctx context.Context, client *ent.Client, id string) (orderFacts, error) {
	row, err := client.Order.Get(ctx, id)
	if err != nil {
		return orderFacts{}, err
	}
	out := orderFacts{row: row, item: orderItem(row)}
	if row.CurrentContract != "" {
		contract, e := client.OrderContract.Get(ctx, row.CurrentContract)
		if e != nil {
			return out, e
		}
		terms, e := decode[orders.Commercial](contract.Data)
		if e != nil {
			return out, e
		}
		out.maxHours = terms.DeliveryMaxHours
		if out.amount, e = money(terms.Currency, terms.AmountMinor); e != nil {
			return out, e
		}
	} else if estimate, e := decode[catalog.Estimate](row.Estimate); e == nil && estimate.Outcome == "estimated" && estimate.AmountMinor != "" {
		if out.estimate, e = money(estimate.Currency, estimate.AmountMinor); e != nil {
			return out, e
		}
	}
	out.test, err = staffTest(ctx, client, row.UserID)
	return out, err
}

func orderItem(row *ent.Order) string {
	kind, name := orders.PublicPurchase(row)
	if kind == "account" {
		name = "account" // The listing's title is the seller's own text.
	}
	item := row.GameName
	if name != "" {
		item += ", " + lowerFirst(name)
	}
	if row.Kind == order.KindShop {
		if n, ok := row.ShopSnapshot["quantity"].(float64); ok && n > 1 {
			item += fmt.Sprintf(", %.0f pieces", n)
		}
	}
	return item
}

// lowerFirst keeps a name that starts with an abbreviation: "MPL pass".
func lowerFirst(name string) string {
	first, size := utf8.DecodeRuneInString(name)
	if second, _ := utf8.DecodeRuneInString(name[size:]); size == 0 || unicode.IsUpper(second) {
		return name
	}
	return string(unicode.ToLower(first)) + name[size:]
}

// staffTest recognises a customer account that belongs to a staff member: both
// verified the same e-mail address. The address itself is never shown.
func staffTest(ctx context.Context, client *ent.Client, userID string) (bool, error) {
	var n int
	err := walletledger.One(ctx, client, "SELECT COUNT(*) FROM users c JOIN users s ON s.email=c.email AND s.portal='admin' AND s.email_verified_at IS NOT NULL AND NOT s.suspended AND s.deleted_at IS NULL WHERE c.id=? AND c.portal='customer' AND c.email_verified_at IS NOT NULL", []any{userID}, &n)
	return n > 0, err
}

// paidWith says how much of an order was granted credit, which is not money
// received. Both are empty for an order paid only with cash.
func paidWith(ctx context.Context, client *ent.Client, orderID string) (line, brief string, err error) {
	split, err := walletledger.OrderCredit(ctx, client, orderID, "", "")
	if err != nil || split == nil {
		return "", "", err
	}
	if split.CashMinor == "0" {
		return "All from spending credit, no cash.", "all spending credit", nil
	}
	cash, err := money("USD", split.CashMinor)
	if err != nil {
		return "", "", err
	}
	credit, err := money("USD", split.CreditMinor)
	return cash + " cash, " + credit + " spending credit", credit + " spending credit", err
}

// tehranDay returns the start of the Tehran day that at belongs to.
func tehranDay(at time.Time) time.Time {
	at = at.In(telegram.Tehran)
	return time.Date(at.Year(), at.Month(), at.Day(), 0, 0, 0, 0, telegram.Tehran)
}
