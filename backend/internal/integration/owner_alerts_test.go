//go:build integration

package integration

import (
	"context"
	"database/sql"
	"encoding/json"
	"log/slog"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/businessalerts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

// alertFacts reads which events really happened, from the records that the
// events themselves write. Each value is the key its alert must have.
var alertFacts = map[string]string{
	"topup":      "SELECT IF(EXISTS(SELECT 1 FROM wallet_topups t WHERE t.id=e.reference_id),e.reference_id,CONCAT('staff:',e.reference_id)) FROM wallet_entries e WHERE e.kind='topup' AND (EXISTS(SELECT 1 FROM wallet_topups t WHERE t.id=e.reference_id) OR EXISTS(SELECT 1 FROM wallet_topup_credits c WHERE c.record_id=e.reference_id))",
	"customer":   "SELECT id FROM users WHERE portal='customer' AND terms_version<>''",
	"order":      "SELECT DISTINCT e.order_id FROM order_events e JOIN orders o ON o.id=e.order_id WHERE o.kind<>'custom' AND e.action IN ('created','shop_reserved','account_reserved')",
	"quote":      "SELECT DISTINCT e.order_id FROM order_events e JOIN orders o ON o.id=e.order_id WHERE o.kind='custom' AND e.action='created'",
	"paid":       "SELECT DISTINCT order_id FROM order_events WHERE action='payment_verified'",
	"completed":  "SELECT DISTINCT order_id FROM order_events WHERE action IN ('approve_completion','account_acknowledge')",
	"withdrawal": "SELECT target_id FROM auth_audits WHERE action='payments.wallet_withdrawal_requested'",
	"submission": "SELECT CONCAT(submission_id,':',version) FROM submission_events WHERE action='submit'",
	"case":       "SELECT id FROM service_cases",
	// A payment that is under review now was reported with its record's id.
	"payment_review": "SELECT id FROM payment_records WHERE refunded_at IS NULL AND issue NOT IN ('','provider_unavailable','payment_reversed') AND (state='exception' OR issue='overpaid') UNION SELECT CONCAT(id,':terms') FROM wallet_topups WHERE state='terms_review'",
	"topup_refund":   "SELECT id FROM payment_records WHERE refunded_at IS NOT NULL",
}

// privateValues reads everything in the database that must never reach Telegram.
const privateValues = `SELECT email FROM users UNION SELECT display_name FROM users UNION SELECT staff_alias FROM users
 UNION SELECT address FROM wallet_withdrawals UNION SELECT payment_id FROM payment_records UNION SELECT body FROM conversation_messages
 UNION SELECT title FROM account_submissions UNION SELECT public_title FROM account_listings
 UNION SELECT CAST(recipient_values AS CHAR) FROM shop_recipients UNION SELECT CAST(answers AS CHAR) FROM orders UNION SELECT CAST(answers AS CHAR) FROM account_submissions`

func column(ctx context.Context, t *testing.T, db *sql.DB, query string) (out []string) {
	t.Helper()
	rows, err := db.QueryContext(ctx, query)
	if err != nil {
		t.Fatal(query, err)
	}
	defer func() {
		if closeErr := rows.Close(); closeErr != nil {
			t.Error(closeErr)
		}
	}()
	for rows.Next() {
		var value sql.NullString
		if err = rows.Scan(&value); err != nil {
			t.Fatal(err)
		}
		if value.Valid {
			out = append(out, value.String)
		}
	}
	if err = rows.Err(); err != nil {
		t.Fatal(err)
	}
	return out
}

var waitingParts = []string{"delivery", "late", "booster_pay", "seller_pay", "chat", "unconfirmed"}

type ownerAlerts struct {
	db    *sql.DB
	kinds []telegram.Kind
	bot   *telegram.Bot
	check func(context.Context) error
	clock func() time.Time
	// register adds the alerts to another bot.
	register func(*telegram.Bot) func(context.Context) error
	// ahead is how much later than the application's clock the check runs.
	ahead time.Duration
	// seeded are kinds whose records the test wrote or changed straight in the database.
	seeded []string
}

func newOwnerAlerts(t *testing.T, db *sql.DB, client *ent.Client, auth *identity.Service, clock func() time.Time) *ownerAlerts {
	t.Helper()
	keys, err := vault.NewKeyring("v1", map[string][]byte{"v1": vaultKey(t)})
	if err != nil {
		t.Fatal(err)
	}
	work, err := fulfillment.New(client, auth, keys, clock)
	if err != nil {
		t.Fatal(err)
	}
	a := &ownerAlerts{db: db, clock: clock, ahead: 2 * time.Hour}
	now := func() time.Time { return clock().Add(a.ahead) }
	bot := telegram.New(nil, db, nil, slog.New(slog.DiscardHandler))
	a.register = func(bot *telegram.Bot) func(context.Context) error {
		return businessalerts.Register(bot, client, work, payments.New(client, auth, nil, "", false, now), slog.New(slog.DiscardHandler), now)
	}
	a.check = a.register(bot)
	a.bot, a.kinds = bot, bot.Kinds()
	return a
}

// started makes everything that waits count as new, as when the check already
// ran before it began to wait.
func (a *ownerAlerts) started(ctx context.Context, t *testing.T) {
	t.Helper()
	for _, part := range waitingParts {
		if err := a.bot.SetSetting(ctx, "business.checked."+part, a.clock().Add(a.ahead).UTC().Format(time.RFC3339)); err != nil {
			t.Fatal(err)
		}
	}
}

// waiting checks how many alerts of a kind would be sent now for work that
// waits, also when the check runs again, and returns them.
func (a *ownerAlerts) waiting(t *testing.T, kind string, want int) []telegram.Message {
	t.Helper()
	a.started(t.Context(), t)
	for range 3 {
		if err := a.check(t.Context()); err != nil {
			t.Fatal(err)
		}
	}
	list := a.messages(t.Context(), t)[kind]
	if len(list) != want {
		t.Fatalf("%d alerts of kind %s, want %d: %+v", len(list), kind, want, list)
	}
	return list
}

// keys returns the stored alerts of a kind without its prefix.
func (a *ownerAlerts) keys(ctx context.Context, t *testing.T, kind string) []string {
	t.Helper()
	list := column(ctx, t, a.db, "SELECT SUBSTRING(idempotency_key,"+strconv.Itoa(len("tg:"+kind+":")+1)+") FROM jobs WHERE kind='"+jobs.TelegramAlert+"' AND idempotency_key LIKE 'tg:"+kind+":%'")
	slices.Sort(list)
	return list
}

// messages renders every stored alert, the way the worker does.
func (a *ownerAlerts) messages(ctx context.Context, t *testing.T) map[string][]telegram.Message {
	t.Helper()
	out := map[string][]telegram.Message{}
	for _, payload := range column(ctx, t, a.db, "SELECT CAST(payload AS CHAR) FROM jobs WHERE kind='"+jobs.TelegramAlert+"' ORDER BY created_at,id") {
		var stored struct {
			Kind, ID string
			At       time.Time
			Data     json.RawMessage
		}
		if err := json.Unmarshal([]byte(payload), &stored); err != nil {
			t.Fatal(err)
		}
		at := slices.IndexFunc(a.kinds, func(k telegram.Kind) bool { return k.Name == stored.Kind })
		if at < 0 {
			t.Errorf("no kind for alert %s", stored.Kind)
			continue
		}
		m, err := a.kinds[at].Render(ctx, telegram.Event{ID: stored.ID, At: stored.At, Data: stored.Data})
		if err != nil {
			t.Errorf("alert %s not rendered: %v", stored.Kind, err)
			continue
		}
		if m.Title != "" {
			out[stored.Kind] = append(out[stored.Kind], m)
		}
	}
	return out
}

// private returns the words of all personal data in the database.
func (a *ownerAlerts) private(ctx context.Context, t *testing.T) (words []string) {
	t.Helper()
	var add func(any)
	add = func(value any) {
		switch v := value.(type) {
		case string:
			if len(v) > 4 {
				words = append(words, v)
			}
		case []any:
			for _, item := range v {
				add(item)
			}
		case map[string]any:
			for _, item := range v {
				add(item)
			}
		}
	}
	for _, value := range column(ctx, t, a.db, privateValues) {
		var parsed any
		if json.Unmarshal([]byte(value), &parsed) == nil {
			if _, number := parsed.(float64); !number {
				add(parsed)
				continue
			}
		}
		add(value)
	}
	return words
}

func messageText(m telegram.Message) string {
	path, err := url.QueryUnescape(m.Link.Path)
	if err != nil {
		path = m.Link.Path
	}
	return strings.Join(append([]string{m.Title, m.Short, m.Link.Label, path}, m.Lines...), "\n")
}

// watch turns the bot on for a test that uses the application, so that its
// retries, races and rollbacks also prove the alerts. At the end each event
// that really happened has exactly one alert, nothing else has one, every
// alert can be read, and none holds personal data.
func (f *authFixture) watch(t *testing.T) {
	t.Helper()
	skipped := telegram.Skipped()
	telegram.Enable(true, slog.New(slog.DiscardHandler))
	f.alerts = newOwnerAlerts(t, f.db, f.client, f.service, func() time.Time { return time.Unix(f.clock.Load(), 0) })
	a := f.alerts
	t.Cleanup(func() {
		defer telegram.Enable(false, nil)
		if t.Failed() || t.Skipped() {
			return
		}
		ctx, cancel := context.WithTimeout(context.WithoutCancel(t.Context()), time.Minute)
		defer cancel()
		if missing := column(ctx, t, f.db, "SELECT n.name FROM (SELECT 'auth_audits' name UNION SELECT 'order_events' UNION SELECT 'wallet_entries') n WHERE NOT EXISTS(SELECT 1 FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name=n.name)"); len(missing) > 0 {
			t.Log("alerts not checked: the test removed", missing)
			return
		}
		if got := telegram.Skipped(); got != skipped {
			t.Errorf("%d alerts were refused", got-skipped)
		}
		for kind, query := range alertFacts {
			want, got := column(ctx, t, f.db, query), a.keys(ctx, t, kind)
			slices.Sort(want)
			if slices.Contains(a.seeded, kind) {
				continue
			}
			if kind == "payment_review" {
				// A review that is over leaves its alert, so only one way is exact.
				for _, id := range want {
					if !slices.ContainsFunc(got, func(key string) bool { return strings.HasPrefix(key, id) }) {
						t.Errorf("payment %s waits for a review without an alert: %v", id, got)
					}
				}
				continue
			}
			if !slices.Equal(want, got) {
				t.Errorf("alerts of kind %s: %v, want %v", kind, got, want)
			}
		}
		a.started(ctx, t)
		if err := a.check(ctx); err != nil {
			t.Error("check for waiting work", err)
		}
		words := a.private(ctx, t)
		for kind, list := range a.messages(ctx, t) {
			for _, m := range list {
				text := messageText(m)
				for _, word := range words {
					if strings.Contains(text, word) {
						t.Errorf("alert %s shows personal data %q:\n%s", kind, word, text)
					}
				}
				t.Logf("alert %s:\n%s", kind, text)
			}
		}
	})
}
