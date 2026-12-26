//go:build integration

package integration

import (
	"encoding/json"
	"reflect"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	workapi "github.com/arshia-rgh/BoosterPlus/backend/internal/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/operations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/reports"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletrefund"
)

func ownerRead[T any](t *testing.T, client *ent.Client, read func(*ent.Tx) (T, error)) T {
	t.Helper()
	tx, err := client.Tx(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	out, err := read(tx)
	if rollbackErr := tx.Rollback(); err != nil || rollbackErr != nil {
		t.Fatal(err, rollbackErr)
	}
	return out
}

// figureSeed writes known records at chosen times, through the real ledger.
type figureSeed struct {
	*orderFixture
}

func (f figureSeed) order(t *testing.T, kind order.Kind, state order.State, at time.Time) *ent.Order {
	t.Helper()
	row, err := f.auth.client.Order.Create().SetUserID(f.buyer.User.ID).SetGameID(f.game.ID).SetGameName("Fixture").SetSlug(f.game.Slug).SetService("fixture").SetKind(kind).SetRequestKey(uuid.NewString()).SetRequestHash(strings.Repeat("a", 64)).SetState(state).SetAnswers(map[string]any{}).SetSnapshot(map[string]any{}).SetEstimate(map[string]any{}).SetTermsVersion("fixture").SetCreatedAt(at).SetStateChangedAt(at).SetUpdatedAt(at).Save(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	return row
}

func (f figureSeed) ledger(t *testing.T, fn func(*ent.Tx) error) {
	t.Helper()
	if err := f.auth.service.SystemTransaction(t.Context(), fn); err != nil {
		t.Fatal(err)
	}
}

func (f figureSeed) topup(t *testing.T, minor string, at time.Time) {
	t.Helper()
	f.ledger(t, func(tx *ent.Tx) error {
		return walletledger.Credit(t.Context(), tx, f.buyer.User.ID, "topup", uuid.NewString(), minor, at)
	})
}

func (f figureSeed) grant(t *testing.T, minor string, at time.Time) {
	t.Helper()
	f.ledger(t, func(tx *ent.Tx) error {
		id := uuid.NewString()
		if _, err := tx.ExecContext(t.Context(), "INSERT INTO wallet_grants(id,user_id,request_key,request_hash,owner_id,amount_minor,category_mask,reason,customer_message,created_at) VALUES (?,?,?,'',?,?,7,'Synthetic grant','Synthetic grant',?)", id, f.buyer.User.ID, uuid.NewString(), f.admin.User.ID, minor, at); err != nil {
			return err
		}
		return walletledger.Grant(t.Context(), tx, f.buyer.User.ID, id, minor, walletledger.Metadata{}, at)
	})
}

// pay debits the wallet for the order and records its receipt in one time.
func (f figureSeed) pay(t *testing.T, row *ent.Order, minor, state string, at time.Time) {
	t.Helper()
	ctx, user := t.Context(), f.buyer.User.ID
	f.ledger(t, func(tx *ent.Tx) error {
		plan, err := walletledger.Plan(ctx, tx, user, "shop", minor)
		if err != nil {
			return err
		}
		if err = walletledger.Pay(ctx, tx, user, row.ID, plan, walletledger.Metadata{}, at); err != nil {
			return err
		}
		var entry string
		if err = walletledger.One(ctx, tx, "SELECT id FROM wallet_entries WHERE kind='purchase' AND reference_id=?", []any{row.ID}, &entry); err != nil {
			return err
		}
		cents, err := strconv.ParseInt(minor, 10, 64)
		if err != nil {
			return err
		}
		amount := strconv.FormatFloat(float64(cents)/100, 'f', 2, 64)
		receipt, err := tx.PaymentReceipt.Create().SetRecordID(entry).SetAttemptID(uuid.NewString()).SetOrderID(row.ID).SetUserID(user).SetCurrency("USD").SetNetwork("wallet").SetAmount(amount).SetState(state).SetObservationID(uuid.NewString()).SetCreatedAt(at).SetUpdatedAt(at).Save(ctx)
		if err != nil {
			return err
		}
		return tx.PaymentAllocation.Create().SetOrderID(row.ID).SetReceiptID(receipt.ID).SetContractID(uuid.NewString()).SetCurrency("USD").SetAmountMinor(minor).SetCryptoAmount(amount).SetCreatedAt(at).Exec(ctx)
	})
}

// refund records the obligation and its credit, as staff approval does.
func (f figureSeed) refund(t *testing.T, row *ent.Order, amount, paid string, at time.Time) {
	t.Helper()
	ctx, user := t.Context(), f.buyer.User.ID
	minor, err := walletrefund.Minor(amount)
	if err != nil {
		t.Fatal(err)
	}
	f.ledger(t, func(tx *ent.Tx) error {
		transfer, err := tx.MoneyTransfer.Create().SetKind("refund").SetRequestHash(strings.Repeat("b", 64)).SetCaseID(uuid.NewString()).SetReceiptID(uuid.NewString()).SetOrderID(row.ID).SetUserID(user).SetAccount("wallet").SetCurrency("USD").SetNetwork("wallet").SetAmount(amount).SetTerms("Synthetic").SetState("confirmed").SetRecipient(map[string]any{}).SetCreatedAt(at).SetUpdatedAt(at).Save(ctx)
		if err != nil {
			return err
		}
		return walletledger.RefundOrder(ctx, tx, user, row.ID, transfer.ID, minor, paid, at)
	})
}

func (f figureSeed) event(t *testing.T, row *ent.Order, action string, version int, at time.Time) {
	t.Helper()
	if err := f.auth.client.OrderEvent.Create().SetOrderID(row.ID).SetVersion(version).SetAction(action).SetActorID(f.admin.User.ID).SetActorRole("admin").SetCreatedAt(at).Exec(t.Context()); err != nil {
		t.Fatal(err)
	}
}

func (f figureSeed) user(t *testing.T, portal, role string, at time.Time) {
	t.Helper()
	if err := f.auth.client.User.Create().SetPortal(portal).SetEmail(uuid.NewString() + "@example.test").SetRole(role).SetCreatedAt(at).Exec(t.Context()); err != nil {
		t.Fatal(err)
	}
}

// reported adds up the staff's own report rows for the same period.
func reported(t *testing.T, f *orderFixture, from, to time.Time) reports.Figures {
	t.Helper()
	store := reports.New(f.auth.service, f.now)
	rows := func(kind, state string) [][]string {
		page, err := store.Preview(t.Context(), f.admin, reports.Query{Kind: kind, State: state, From: from.UTC().Format(time.RFC3339Nano), To: to.UTC().Format(time.RFC3339Nano)})
		if err != nil || page.Next != "" {
			t.Fatal(kind, page.Next, err)
		}
		return page.Rows
	}
	cents := func(v string) int64 {
		n, err := strconv.ParseInt(v, 10, 64)
		if err != nil {
			t.Fatal(err)
		}
		return n
	}
	var out reports.Figures
	for _, row := range rows("orders", "") {
		switch {
		case strings.Contains(strings.Join(row, "|"), "|shop|"):
			out.Shop++
		case strings.Contains(strings.Join(row, "|"), "|account|"):
			out.Accounts++
		default:
			out.Boosting++
		}
	}
	for _, row := range rows("receipts", "confirmed") {
		minor, err := walletrefund.Minor(row[7])
		if err != nil {
			t.Fatal(err)
		}
		out.Paid.Count++
		out.Paid.Cash += cents(minor)
	}
	for _, row := range rows("refunds", "confirmed") {
		out.Refunds.Count++
		out.Refunds.Cash += cents(row[8])
		out.Refunds.Credit += cents(row[9])
	}
	return out
}

func TestOwnerFiguresEqualStaffReportsAcrossTehranMidnight(t *testing.T) {
	f := figureSeed{orderDB(t)}
	f.auth.alerts.seeded = []string{"completed"}
	tehran, err := time.LoadLocation("Asia/Tehran")
	if err != nil {
		t.Fatal(err)
	}
	// 20:30 UTC: a UTC day would put both sides of it into one period.
	midnight := time.Date(2025, 6, 11, 0, 0, 0, 0, tehran)
	first, last := midnight.AddDate(0, 0, -1), midnight.AddDate(0, 0, 1)
	before, noon := midnight.Add(-time.Microsecond), midnight.Add(12*time.Hour)

	// The day before midnight: a gift, two top-ups and an order paid by both.
	f.grant(t, "400", first)
	f.topup(t, "1000", first)
	f.topup(t, "2500000", before)
	mixed := f.order(t, order.KindShop, order.StateCompleted, first)
	f.pay(t, mixed, "1234", "confirmed", before)
	f.order(t, order.KindCustom, order.StateSubmitted, before)
	f.order(t, order.KindPackage, order.StateAwaitingPayment, before)
	f.user(t, "customer", "account", first)
	f.user(t, "customer", "account", before)
	f.user(t, "admin", "administrator", first)
	f.user(t, "booster", "booster", first)

	// From midnight: the refund counts here and leaves yesterday's order paid.
	f.topup(t, "700", midnight)
	cash := f.order(t, order.KindAccount, order.StateCompleted, midnight)
	// Large enough to fail if the stored text were added up as a float.
	f.pay(t, cash, "1234567", "confirmed", midnight)
	unsettled := f.order(t, order.KindShop, order.StateAwaitingPayment, noon)
	f.pay(t, unsettled, "900", "reversed", noon)
	f.refund(t, mixed, "12.34", "1234", noon)
	f.user(t, "customer", "account", midnight)
	f.ledger(t, func(tx *ent.Tx) error {
		if e := walletledger.TakeBack(t.Context(), tx, f.buyer.User.ID, uuid.NewString(), 300, noon, walletledger.Metadata{}); e != nil {
			return e
		}
		return walletledger.CreditRecorded(t.Context(), tx, f.buyer.User.ID, "legacy_refund", uuid.NewString(), "50", walletledger.Metadata{}, noon)
	})
	// Completed a moment before midnight, its event a moment after: once, today.
	// A completed order that was later reopened and cancelled is not completed.
	f.event(t, mixed, "approve_completion", 1, midnight)
	if _, err = f.auth.client.Order.UpdateOneID(mixed.ID).SetStateChangedAt(before).Save(t.Context()); err != nil {
		t.Fatal(err)
	}
	f.event(t, cash, "account_acknowledge", 1, noon)
	f.event(t, cash, "approve_completion", 2, noon)
	reopened := f.order(t, order.KindPackage, order.StateCancelled, noon)
	f.event(t, reopened, "approve_completion", 1, noon)
	// The next day starts exactly at last and belongs to neither.
	f.order(t, order.KindShop, order.StateSubmitted, last)
	f.topup(t, "9999", last)

	read := func(from, to time.Time) reports.Figures {
		t.Helper()
		return ownerRead(t, f.auth.client, func(tx *ent.Tx) (reports.Figures, error) {
			return reports.ReadFigures(t.Context(), tx, from, to)
		})
	}
	want := map[time.Time]reports.Figures{
		first:    {Customers: 2, Boosting: 2, Shop: 1, Paid: reports.Sum{Count: 1, Cash: 834, Credit: 400}, Topups: reports.Sum{Count: 2, Cash: 2501000}},
		midnight: {Customers: 1, Boosting: 1, Shop: 1, Accounts: 1, Paid: reports.Sum{Count: 1, Cash: 1234567}, Topups: reports.Sum{Count: 1, Cash: 700}, TakenBack: reports.Sum{Count: 1, Cash: 300}, Refunds: reports.Sum{Count: 2, Cash: 884, Credit: 400}, Completed: 2},
	}
	for from, figures := range want {
		to := from.AddDate(0, 0, 1)
		got := read(from, to)
		if !reflect.DeepEqual(got, figures) {
			t.Fatalf("%s: got %+v, want %+v", from, got, figures)
		}
		staff := reported(t, f.orderFixture, from, to)
		if got.Orders() != staff.Orders() || got.Boosting != staff.Boosting || got.Shop != staff.Shop || got.Accounts != staff.Accounts || got.Paid.Count != staff.Paid.Count || got.Paid.Total() != staff.Paid.Total() {
			t.Fatalf("%s: got %+v, the staff report has %+v", from, got, staff)
		}
		// The report has no row for the historical credit without an obligation.
		if from.Equal(midnight) {
			staff.Refunds.Count, staff.Refunds.Cash = staff.Refunds.Count+1, staff.Refunds.Cash+50
		}
		if got.Refunds != staff.Refunds {
			t.Fatalf("%s: refunds %+v, the staff report has %+v", from, got.Refunds, staff.Refunds)
		}
	}
	if empty := read(last.AddDate(0, 0, 5), last.AddDate(0, 0, 6)); !reflect.DeepEqual(empty, reports.Figures{}) {
		t.Fatalf("an empty day has figures: %+v", empty)
	}
	// An old order in euros is named apart and leaves every dollar figure alone.
	euro := f.order(t, order.KindShop, order.StateCompleted, noon)
	f.pay(t, euro, "123", "confirmed", noon)
	if _, err = f.auth.client.ExecContext(t.Context(), "UPDATE payment_allocations SET currency='EUR' WHERE order_id=?", euro.ID); err != nil {
		t.Fatal(err)
	}
	mixedDay := want[midnight]
	mixedDay.Shop++
	mixedDay.PaidForeign = []reports.Foreign{{Currency: "EUR", Count: 1, Minor: 123}}
	if got := read(midnight, last); !reflect.DeepEqual(got, mixedDay) {
		t.Fatalf("a day with euros: got %+v, want %+v", got, mixedDay)
	}
}

func TestOwnerCountsEqualOverview(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	f.create(t, "custom")
	for i, user := range []string{f.buyer.User.ID, f.other.User.ID} {
		if _, err := f.auth.client.ExecContext(ctx, "INSERT INTO wallet_withdrawals(id,user_id,request_key,amount_minor,settings_version,currency,network,address,memo,state,created_at) VALUES (?,?,?,?,1,'usdtbsc','bsc','synthetic-address','',?,?)", uuid.NewString(), user, uuid.NewString(), 4500+i, []string{"pending", "processing"}[i], f.now()); err != nil {
			t.Fatal(err)
		}
	}
	owner := privacyOwner(t, f)
	overview, err := operations.New(f.auth.client, f.auth.service, f.now).Overview(ctx, owner)
	if err != nil {
		t.Fatal(err)
	}
	type counts struct {
		cards       []operations.Card
		withdrawals []operations.WithdrawalSummary
	}
	got := ownerRead(t, f.auth.client, func(tx *ent.Tx) (counts, error) {
		cards, withdrawals, e := operations.OwnerCounts(ctx, tx, f.now())
		return counts{cards, withdrawals}, e
	})
	// The overview adds the three task queue counts at the end.
	staff := overview.Cards[:len(overview.Cards)-3]
	if overview.Cards[len(staff)].Key != "failed_jobs" || !reflect.DeepEqual(got.cards, staff) || !reflect.DeepEqual(got.withdrawals, overview.Withdrawals) {
		t.Fatalf("owner counts %+v differ from the overview %+v", got, overview)
	}
	if got.cards[len(got.cards)-1].Key != "privacy" || got.withdrawals[0].AmountMinor != "4500" || got.withdrawals[1].AmountMinor != "4501" {
		t.Fatalf("owner counts are incomplete: %+v", got)
	}
	raw, err := json.Marshal([]any{got.cards, got.withdrawals})
	if err != nil || strings.Contains(string(raw), f.buyer.User.ID) || strings.Contains(string(raw), "Fixture") {
		t.Fatal("owner counts carry private data", err)
	}
}

func TestCustomerFundsExcludeCreditAndOtherPortals(t *testing.T) {
	f := figureSeed{orderDB(t)}
	f.auth.alerts.seeded = []string{"customer"}
	ctx, now := t.Context(), f.now()
	f.topup(t, "1000", now)
	f.grant(t, "400", now)
	f.ledger(t, func(tx *ent.Tx) error {
		return walletledger.Hold(ctx, tx, f.buyer.User.ID, uuid.NewString(), "250", now)
	})
	f.ledger(t, func(tx *ent.Tx) error {
		return walletledger.Credit(ctx, tx, f.other.User.ID, "booster_earnings", uuid.NewString(), "7777", now)
	})
	if _, err := f.auth.client.ExecContext(ctx, "UPDATE users SET portal='booster' WHERE id=?", f.other.User.ID); err != nil {
		t.Fatal(err)
	}
	got := ownerRead(t, f.auth.client, func(tx *ent.Tx) (payments.CustomerFunds, error) {
		return payments.ReadCustomerFunds(ctx, tx)
	})
	if got != (payments.CustomerFunds{Cash: 750, Held: 250, Credit: 400}) {
		t.Fatalf("customer funds: %+v", got)
	}
}

// assertBoosterOwnerPay compares with the list behind the finance page.
func assertBoosterOwnerPay(t *testing.T, f *fulfillmentFixture) {
	t.Helper()
	list, err := f.work.EarningsList(t.Context(), f.admin, true, "owner", "", "", "")
	if err != nil || list.Next != "" {
		t.Fatal(list.Next, err)
	}
	var want walletledger.OwnerPay
	for _, v := range list.Earnings {
		if _, err = want.Add(v.Agreement.NetMinor); err != nil {
			t.Fatal(err)
		}
	}
	got := ownerRead(t, f.auth.client, func(tx *ent.Tx) (walletledger.OwnerPay, error) { return workapi.OwnerPay(t.Context(), tx) })
	if got != want {
		t.Fatalf("booster pay for the owner: %+v, the finance page shows %+v", got, want)
	}
}

func assertSellerOwnerPay(t *testing.T, f *resaleFixture, want walletledger.OwnerPay) {
	t.Helper()
	got := ownerRead(t, f.base.auth.client, func(tx *ent.Tx) (walletledger.OwnerPay, error) { return f.store.SellerOwnerPay(t.Context(), tx) })
	if got != want {
		t.Fatalf("seller pay for the owner: %+v, want %+v", got, want)
	}
}
