//go:build integration

package integration

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"

	"entgo.io/ent/dialect"
	entsql "entgo.io/ent/dialect/sql"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram/telegramtest"
)

type lockedLog struct {
	mu   sync.Mutex
	text strings.Builder
}

func (l *lockedLog) Write(p []byte) (int, error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.text.Write(p)
}
func (l *lockedLog) String() string {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.text.String()
}

type telegramFixture struct {
	db     *sql.DB
	client *ent.Client
	server *telegramtest.Server
	logs   *lockedLog
}

func telegramBase(t *testing.T) *telegramFixture {
	t.Helper()
	db := queueDB(t)
	f := &telegramFixture{db: db, client: ent.NewClient(ent.Driver(entsql.OpenDB(dialect.MySQL, db))), server: telegramtest.New(t), logs: &lockedLog{}}
	telegram.Enable(true, slog.New(slog.NewJSONHandler(f.logs, nil)))
	t.Cleanup(func() { telegram.Enable(false, nil) })
	t.Cleanup(func() {
		if strings.Contains(f.logs.String(), telegramtest.Token) {
			t.Error("token in log")
		}
	})
	return f
}

// start runs a bot with three kinds of alert until the returned stop.
func (f *telegramFixture) start(t *testing.T) (stop func()) {
	t.Helper()
	bot := telegram.New(f.server.Config(), f.db, func(path string) (string, error) {
		if path == "refused" {
			return "", errors.New("refused")
		}
		return "https://admin.playora.test" + path, nil
	}, slog.New(slog.NewJSONHandler(f.logs, nil)))
	render := func(_ context.Context, e telegram.Event) (telegram.Message, error) {
		var data struct{ Text string }
		if err := json.Unmarshal(e.Data, &data); err != nil {
			return telegram.Message{}, err
		}
		return telegram.Message{Title: data.Text, Link: &telegram.Link{Label: "Open", Path: "/admin/orders/" + e.ID}}, nil
	}
	bot.Alert(telegram.Kind{Name: "test.plain", Label: "Plain", Render: render})
	bot.Alert(telegram.Kind{Name: "test.alone", Label: "Alone", Alone: true, Render: render})
	bot.Alert(telegram.Kind{Name: "test.urgent", Label: "Urgent", Urgent: true, Render: render})
	bot.Alert(telegram.Kind{Name: "test.once", Label: "Once", Alone: true, Once: true, Render: render})
	bot.Alert(telegram.Kind{Name: "test.bad_link", Label: "Bad link", Urgent: true, Render: func(context.Context, telegram.Event) (telegram.Message, error) {
		return telegram.Message{Title: "Never", Link: &telegram.Link{Label: "Open", Path: "refused"}}, nil
	}})
	bot.Alert(telegram.Kind{Name: "test.bad_button", Label: "Bad button", Alone: true, Render: func(context.Context, telegram.Event) (telegram.Message, error) {
		return telegram.Message{Title: "Never", Buttons: [][]telegram.Button{{{Label: "Long", Data: strings.Repeat("x", 65)}}}}, nil
	}})
	bot.Alert(telegram.Kind{Name: "test.slow", Label: "Slow", Render: func(ctx context.Context, _ telegram.Event) (telegram.Message, error) {
		<-ctx.Done()
		return telegram.Message{}, ctx.Err()
	}})
	ctx, cancel := context.WithCancel(t.Context())
	done := make(chan struct{})
	go func() { defer close(done); bot.Run(ctx) }()
	stop = func() { cancel(); <-done }
	t.Cleanup(stop)
	return stop
}

func (f *telegramFixture) queue(t *testing.T, commit bool, kind string, events ...string) {
	t.Helper()
	tx, err := f.client.Tx(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	for _, event := range events {
		id, text, _ := strings.Cut(event, "=")
		if err = telegram.Queue(t.Context(), tx, kind, id, map[string]string{"Text": text}); err != nil {
			t.Fatal(errors.Join(err, tx.Rollback()))
		}
	}
	finish := tx.Rollback
	if commit {
		finish = tx.Commit
	}
	if err = finish(); err != nil {
		t.Fatal(err)
	}
}

func (f *telegramFixture) count(t *testing.T, query string) (n int) {
	t.Helper()
	if err := f.db.QueryRowContext(t.Context(), query).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

func (f *telegramFixture) sentAfter(t *testing.T, before int, limit time.Duration, texts ...string) {
	t.Helper()
	waitFor(t, limit, "messages "+strings.Join(texts, " | "), func() bool { return len(f.server.Sent()) >= before+len(texts) })
	for i, text := range texts {
		if got := f.server.Sent()[before+i]; !strings.HasPrefix(got.Text, text) || got.ChatID != f.server.Chat() {
			t.Fatalf("message %d = %q, want %q", i, got.Text, text)
		}
	}
}

// Migration 72 and the readiness check that both processes run at start.
func TestTelegramMigrationStartupReadiness(t *testing.T) {
	ctx, db := t.Context(), testDB(t)
	r := runner(t, db)
	if err := r.Apply(ctx, 71); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("schema71 must not start a schema72 application")
	}
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal("migrated schema must pass actual API/worker startup readiness:", err)
	}
	if err := r.Down(ctx, 1); err == nil || !strings.Contains(err.Error(), "forward-only") {
		t.Fatal("rollback must be refused:", err)
	}
	executeSQL(t, db, "DROP INDEX wallet_entry_kind_time ON wallet_entries")
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("readiness must require the wallet index")
	}
	executeSQL(t, db, "CREATE INDEX wallet_entry_kind_time ON wallet_entries (kind,created_at)")
	executeSQL(t, db, "ALTER TABLE telegram_settings DROP COLUMN value")
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("readiness must still reject schema drift")
	}
}

func TestTelegramCommands(t *testing.T) {
	f := telegramBase(t)
	const stranger = int64(912345678) // Long, so that no time stamp in the log holds it by chance.
	for _, text := range []string{"/start", "/help", "/test", "/mute 2h", "/unmute"} {
		f.server.Say(stranger, text)
		f.server.SayIn(-stranger, "group", telegramtest.Owner, text)
	}
	f.server.Press(stranger, 7, "mute 1h")
	stop := f.start(t)
	n := 0
	ask := func(text string, want ...string) telegramtest.Sent {
		t.Helper()
		f.server.Say(telegramtest.Owner, text)
		f.sentAfter(t, n, 10*time.Second, "<b>")
		got := f.server.Sent()[n]
		n++
		for _, part := range want {
			if !strings.Contains(got.Text, part) {
				t.Fatalf("%s answered %q without %q", text, got.Text, part)
			}
		}
		return got
	}
	// The approved texts, whole: a changed word must be a decision.
	const state = "All 7 alerts are on. Times are Tehran time."
	if got := ask("/start"); got.Text != "<b>PLAYORA alerts are connected</b>\nYou get a message about top-ups and orders, when something needs you, and when something breaks.\nNothing here can change orders, money or accounts.\n\n"+state+"\n/help shows all commands." {
		t.Fatal(got.Text)
	}
	if setting := f.count(t, "SELECT COUNT(*) FROM telegram_settings"); setting != 0 {
		t.Fatal("a stranger changed a setting")
	}
	if got := ask("/help"); got.Text != "<b>Commands</b>\n/mute: mute alerts for some time\n/unmute: end the mute\n/test: send a test alert\n\n"+state {
		t.Fatal(got.Text)
	}
	if got := ask("/test"); got.Text != "<b>Test alert: it works</b>\nAlerts reach this chat. Most of them have a button like this one.\n\n"+state || got.Markup.Rows[0][0].Text != "Open admin" {
		t.Fatal(got.Text, got.Markup)
	}
	if f.count(t, "SELECT COUNT(*) FROM jobs WHERE kind='telegram.alert' AND idempotency_key LIKE 'tg:bot.test:%'") != 1 {
		t.Fatal("the test alert must travel through the queue")
	}
	if got := ask("/unmute"); got.Text != "<b>Alerts were not muted</b>\nAll 7 alerts are on." {
		t.Fatal(got.Text)
	}
	if got := ask("/mute"); got.Text != "<b>Mute alerts for how long?</b>\nThis also stops “Needs you” alerts. “Problem” alerts still come." || len(got.Markup.Rows) != 1 || len(got.Markup.Rows[0]) != 3 || got.Markup.Rows[0][0].Data != "mute 1h" {
		t.Fatal(got.Text, got.Markup)
	}
	if got := ask("/mute soon"); got.Text != "<b>I do not know that time</b>\nWrite for example /mute 30m, /mute 2h or /mute 3d. The longest is 7 days." || len(got.Markup.Rows[0]) != 3 {
		t.Fatal(got.Text)
	}
	if got := ask("/mute 2h", "<b>Alerts are muted until "); !strings.HasSuffix(got.Text, "</b>\n“Needs you” alerts are muted too. “Problem” alerts still come.\nAlerts from this time are not sent later.") || got.Markup.Rows[0][0].Text != "Unmute now" {
		t.Fatal(got.Text)
	}
	ask("/mute", "<b>Alerts are muted until ", "</b>\nChoose a new time, counted from now.")
	ask("/help", "\n\nAlerts are muted until ")
	// Muted alerts are dropped, not kept; the test alert still arrives.
	f.queue(t, true, "test.plain", "muted=While muted")
	waitFor(t, 10*time.Second, "the muted alert to be dropped", func() bool {
		return f.count(t, "SELECT COUNT(*) FROM jobs WHERE state='complete' AND idempotency_key='tg:test.plain:muted'") == 1
	})
	ask("/test", "<b>Test alert: it works</b>", "\n\nAlerts are muted until ")
	// One alert switched off, as /alerts will do it.
	executeSQL(t, f.db, "INSERT INTO telegram_settings(name,value,updated_at) VALUES('off:test.slow','1',UTC_TIMESTAMP(6))")
	f.server.Press(telegramtest.Owner, 77, "unmute")
	f.sentAfter(t, n, 10*time.Second, "<b>Unmuted: 6 of 7 alerts are on</b>")
	if got := f.server.Sent()[n]; got.Method != "editMessageText" || got.MessageID != 77 || got.Markup.Rows != nil {
		t.Fatalf("a button must edit its message: %+v", got)
	}
	n++
	executeSQL(t, f.db, "RENAME TABLE telegram_settings TO telegram_settings_away")
	ask("/mute", "<b>Mute failed</b>\nTry again in a minute. /help shows if alerts are muted.\nLast try: ")
	ask("/unmute", "<b>Unmute failed</b>\n")
	executeSQL(t, f.db, "RENAME TABLE telegram_settings_away TO telegram_settings")
	f.queue(t, true, "test.plain", "after=After the pause")
	f.sentAfter(t, n, 10*time.Second, "<b>After the pause</b>")
	stop()
	if got := len(f.server.Sent()); got != n+1 {
		t.Fatalf("sent %d messages, want %d", got, n+1)
	}
	// A failed command leaves its registered name, never what was typed or by whom.
	logs := f.logs.String()
	for _, trace := range []string{"912345678", "soon", "2h", "/mute", "/unmute"} {
		if strings.Contains(logs, trace) {
			t.Fatal("a stranger or a text left a trace:", logs)
		}
	}
	if strings.Count(logs, "\n") != 2 || !strings.Contains(logs, `"command":"mute"`) || !strings.Contains(logs, `"command":"unmute"`) {
		t.Fatal("only the two failed commands leave a line:", logs)
	}
}

// In a group: alerts, commands and buttons of the owner, not of a member; and
// all of it goes on, with nothing lost, when the group gets a new number.
func TestTelegramGroup(t *testing.T) {
	f := telegramBase(t)
	f.server.UseGroup()
	stop := f.start(t)
	f.queue(t, true, "test.plain", "one=First")
	f.sentAfter(t, 0, 10*time.Second, "<b>First</b>")
	first := time.Now()
	f.queue(t, true, "test.plain", "next=Next")
	f.sentAfter(t, 1, 15*time.Second, "<b>Next</b>")
	if pause := time.Since(first); pause < 2*time.Second {
		t.Fatal("a group takes 20 messages a minute; the next came after", pause)
	}
	const member = int64(912345678)
	f.server.SayIn(telegramtest.Group, "group", member, "/mute 2h")
	f.server.Press(member, 7, "mute 1h")
	f.server.SayIn(telegramtest.Group, "group", telegramtest.Owner, "/test@playora_bot")
	f.sentAfter(t, 2, 15*time.Second, "<b>Test alert: it works</b>")
	f.server.Press(telegramtest.Owner, 7, "mute 1h")
	f.sentAfter(t, 3, 10*time.Second, "<b>Alerts are muted until ")
	f.server.Press(telegramtest.Owner, 7, "unmute")
	f.sentAfter(t, 4, 10*time.Second, "<b>Unmuted: ")
	const supergroup = int64(-1000000000003)
	f.server.Move(supergroup)
	f.queue(t, true, "test.once", "two=Second")
	f.sentAfter(t, 5, 15*time.Second, "<b>Second</b>")
	f.server.SayIn(supergroup, "supergroup", telegramtest.Owner, "/unmute")
	f.sentAfter(t, 6, 10*time.Second, "<b>Alerts were not muted</b>")
	stop()
	// A restart with the old setting learns it again.
	stop = f.start(t)
	f.queue(t, true, "test.plain", "three=Third")
	f.sentAfter(t, 7, 15*time.Second, "<b>Third</b>")
	stop()
	if got := len(f.server.Sent()); got != 8 || f.count(t, "SELECT COUNT(*) FROM jobs WHERE state<>'complete' OR attempts<>1") != 0 {
		t.Fatalf("sent %d messages; every alert must be sent once, at its first try", got)
	}
	if logs := f.logs.String(); strings.Contains(logs, "912345678") || strings.Contains(logs, "telegram call failed") || strings.Count(logs, "change TELEGRAM_CHAT_ID") != 2 {
		t.Fatal(logs)
	}
}

func TestTelegramQueueFollowsTheEvent(t *testing.T) {
	f := telegramBase(t)
	telegram.Enable(false, nil)
	f.queue(t, true, "test.plain", "off=Bot off")
	telegram.Enable(true, slog.New(slog.DiscardHandler))
	f.queue(t, false, "test.plain", "rolled-back=Never")
	if f.count(t, "SELECT COUNT(*) FROM jobs") != 0 {
		t.Fatal("an unconfigured bot or a rolled-back event queued an alert")
	}
	f.queue(t, true, "test.plain", "one=First")
	f.queue(t, true, "test.plain", "one=Reported again with other data", "one=And again")
	stop := f.start(t)
	f.sentAfter(t, 0, 10*time.Second, "<b>First</b>")
	f.queue(t, true, "test.plain", "one=After it was sent")
	time.Sleep(2500 * time.Millisecond)
	if got := f.server.Sent(); len(got) != 1 || got[0].Markup.Rows[0][0].URL != "https://admin.playora.test/admin/orders/one" {
		t.Fatalf("%+v", got)
	}
	// Three wait and arrive one by one; more are one message, except those that stand alone.
	stop()
	f.queue(t, true, "test.plain", "g1=G1", "g2=G2", "g3=G3")
	stop = f.start(t)
	f.sentAfter(t, 1, 10*time.Second, "<b>G1</b>", "<b>G2</b>", "<b>G3</b>")
	stop()
	f.queue(t, true, "test.plain", "h1=H1", "h2=H2", "h3=H3", "h4=H4")
	f.queue(t, true, "test.urgent", "u1=U1")
	f.queue(t, true, "test.alone", "alone=Alone")
	stop = f.start(t)
	f.sentAfter(t, 4, 10*time.Second, "<b>Alone</b>", "<b>U1</b>", "<b>4 alerts</b>")
	if text := f.server.Sent()[6].Text; strings.Count(text, "\n") != 4 || !strings.Contains(text, "  H4") {
		t.Fatal(text)
	}
	stop()
	f.queue(t, true, "test.urgent", "v1=Needs you: v1", "v2=Needs you: v2", "v3=Needs you: v3", "v4=Needs you: v4")
	executeSQL(t, f.db, "UPDATE jobs SET payload=JSON_SET(payload,'$.at','2026-12-25T11:34:00Z') WHERE state='pending'")
	stop = f.start(t)
	f.sentAfter(t, 7, 10*time.Second, "<b>Needs you: 4 things</b>\n25 Dec, 15:04  V")
	if got := f.server.Sent()[7].Markup.Rows[0][0]; got.Text != "Open overview" { // No /todo here.
		t.Fatalf("%+v", got)
	}
	stop()
	// Late, so it says when it happened, in Tehran.
	f.queue(t, true, "test.plain", "late=Late")
	executeSQL(t, f.db, "UPDATE jobs SET payload=JSON_SET(payload,'$.at','2026-12-25T11:34:00Z') WHERE state='pending'")
	stop = f.start(t)
	f.sentAfter(t, 8, 10*time.Second, "<b>Late</b>\nHappened at 25 Dec, 15:04")
	stop()
	// Turned off: what is left is cleared and never sent later.
	f.queue(t, true, "test.plain", "left=Left over")
	off, cancel := context.WithCancel(t.Context())
	stopped := make(chan struct{})
	go func() { defer close(stopped); telegram.New(nil, f.db, nil, slog.New(slog.DiscardHandler)).Run(off) }()
	waitFor(t, 10*time.Second, "leftovers to be cleared", func() bool {
		return f.count(t, "SELECT COUNT(*) FROM jobs WHERE state<>'complete'") == 0
	})
	cancel()
	<-stopped
}

// Telegram down, limited, in conflict or hanging: the job lanes keep working
// and every alert arrives later, once.
func TestTelegramOutageDelaysOnlyAlerts(t *testing.T) {
	f := telegramBase(t)
	f.start(t)
	startLanes(t, f.db, map[string]jobs.Handler{"system.ping": func(context.Context, jobs.Job) error { return nil }})
	sent := 0
	for name, broken := range map[string]struct{ status, retryAfter int }{"down": {http.StatusBadGateway, 0}, "limited": {http.StatusTooManyRequests, 7}, "hanging": {telegramtest.Hang, 0}} {
		calls := f.server.Calls("sendMessage")
		f.server.Fail("sendMessage", broken.status, broken.retryAfter)
		f.server.Fail("getUpdates", http.StatusConflict, 0)
		f.queue(t, true, "test.plain", name+"="+name)
		waitFor(t, 15*time.Second, "a try while "+name, func() bool { return f.server.Calls("sendMessage") > calls })
		tried := time.Now()
		for _, job := range []string{"a", "b", "c", "d"} { // More jobs than general lanes.
			enqueueKind(t, f.db, "system.ping", name+job)
		}
		waitFor(t, 5*time.Second, "other jobs while "+name, func() bool {
			return f.count(t, "SELECT COUNT(*) FROM jobs WHERE kind='system.ping' AND state<>'complete'") == 0
		})
		f.server.Fail("getUpdates", 0, 0)
		if broken.status == telegramtest.Hang {
			waitFor(t, 15*time.Second, "the hanging send to end", func() bool {
				return f.count(t, "SELECT COUNT(*) FROM jobs WHERE state='running'") == 0
			})
		}
		f.server.Fail("sendMessage", 0, 0)
		f.sentAfter(t, sent, 25*time.Second, "<b>"+name+"</b>")
		if wait := time.Since(tried); wait < time.Duration(broken.retryAfter)*time.Second-200*time.Millisecond {
			t.Fatalf("sent %s after Telegram asked for %d s", wait, broken.retryAfter)
		}
		sent++
	}
	// The retry window: 20 attempts, whose waits add up to about three hours.
	if f.count(t, "SELECT MIN(max_attempts) FROM jobs WHERE kind='telegram.alert'") != 20 || f.count(t, "SELECT MAX(max_attempts) FROM jobs WHERE kind='system.ping'") != 5 {
		t.Fatal("only alerts have the long retry window")
	}
}

// A summary is never sent twice: an unknown outcome counts as sent, a clear refusal does not.
func TestTelegramOnceAlertIsNeverRepeated(t *testing.T) {
	f := telegramBase(t)
	f.server.Fail("sendMessage", telegramtest.Hang, 0)
	f.queue(t, true, "test.once", "unknown=Unknown")
	// As if a worker died while it held this one.
	f.queue(t, true, "test.once", "died=Died")
	if job, err := jobs.New(f.db).Claim(t.Context()); err != nil || job != nil {
		t.Fatal("a general lane claimed an alert", job, err)
	}
	executeSQL(t, f.db, "UPDATE jobs SET available_at=DATE_SUB(available_at, INTERVAL 1 HOUR) WHERE idempotency_key='tg:test.once:died'")
	if job, err := jobs.New(f.db).Claim(t.Context(), jobs.TelegramAlert); err != nil || job == nil {
		t.Fatal(err)
	}
	executeSQL(t, f.db, "UPDATE jobs SET lease_until=DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 1 SECOND) WHERE state='running'")
	f.start(t)
	waitFor(t, 20*time.Second, "both to be closed", func() bool {
		return f.count(t, "SELECT COUNT(*) FROM jobs WHERE state='complete'") == 2
	})
	if calls := f.server.Calls("sendMessage"); calls != 1 {
		t.Fatal("tries", calls)
	}
	f.server.Fail("sendMessage", http.StatusBadGateway, 0)
	f.queue(t, true, "test.once", "refused=Refused")
	waitFor(t, 15*time.Second, "a refused try", func() bool { return f.server.Calls("sendMessage") > 1 })
	f.server.Fail("sendMessage", 0, 0)
	f.sentAfter(t, 0, 15*time.Second, "<b>Refused</b>")
}

// Alerts that can never be sent, or are slow to write, hold back no other.
func TestTelegramBadAlertHoldsBackNoOther(t *testing.T) {
	f := telegramBase(t)
	f.queue(t, true, "test.bad_button", "b=")
	f.queue(t, true, "test.bad_link", "l=")
	f.queue(t, true, "test.slow", "s=")
	f.queue(t, true, "test.plain", "good=Good")
	f.queue(t, true, "test.urgent", "urgent=Urgent")
	f.start(t)
	f.sentAfter(t, 0, 10*time.Second, "<b>Urgent</b>", "<b>Good</b>")
	waitFor(t, 5*time.Second, "both to be closed", func() bool {
		return f.count(t, "SELECT COUNT(*) FROM jobs WHERE state='complete' AND attempts=1") == 2
	})
	if f.count(t, "SELECT COUNT(*) FROM jobs WHERE state<>'complete' AND last_error='handler_failed'") != 3 {
		t.Fatal("the bad alerts must stay in the queue")
	}
	if logs := f.logs.String(); !strings.Contains(logs, "telegram message invalid") || !strings.Contains(logs, `"code":400`) || !strings.Contains(logs, "telegram alert not rendered") {
		t.Fatal("a bad alert left no log line:", logs)
	}
}

// A release: the old worker stops while it sends, and two workers overlap.
func TestTelegramRestartAndOverlapSendOnce(t *testing.T) {
	f := telegramBase(t)
	f.server.Fail("sendMessage", telegramtest.Slow, 0)
	stop := f.start(t)
	f.queue(t, true, "test.alone", "stopping=Stopping")
	waitFor(t, 10*time.Second, "the send to begin", func() bool { return f.server.Calls("sendMessage") == 1 })
	stop()
	if len(f.server.Sent()) != 1 || f.count(t, "SELECT COUNT(*) FROM jobs WHERE state='complete' AND attempts=1") != 1 {
		t.Fatal("a stopping worker must finish and record its send")
	}
	f.server.Fail("sendMessage", 0, 0)
	want := map[string]bool{"Stopping": true}
	for i := range 30 {
		name := fmt.Sprintf("n%02d", i)
		want[name] = true
		f.queue(t, true, "test.alone", name+"="+name)
	}
	f.start(t)
	f.start(t)
	waitFor(t, 30*time.Second, "all to be closed", func() bool {
		return f.count(t, "SELECT COUNT(*) FROM jobs WHERE state<>'complete'") == 0
	})
	if len(f.server.Sent()) != len(want) {
		t.Fatalf("sent %d messages, want %d", len(f.server.Sent()), len(want))
	}
	for _, message := range f.server.Sent() {
		title, _, _ := strings.Cut(strings.TrimPrefix(message.Text, "<b>"), "</b>")
		if !want[title] {
			t.Fatal("sent twice:", title)
		}
		delete(want, title)
	}
}

// An alert never fails the event it reports.
func TestTelegramBadAlertNeverFailsTheEvent(t *testing.T) {
	f := telegramBase(t)
	for name, bad := range map[string]struct {
		kind, id string
		data     any
	}{
		"kind":     {"Bad Kind", "id", nil},
		"no id":    {"test.plain", "", nil},
		"broken":   {"test.plain", "\xff", nil},
		"long id":  {"test.plain", strings.Repeat("a", 161), nil},
		"large":    {"test.plain", "large", strings.Repeat("a", 17<<10)},
		"not JSON": {"test.plain", "data", make(chan int)},
	} {
		tx, err := f.client.Tx(t.Context())
		if err != nil {
			t.Fatal(err)
		}
		before := telegram.Skipped()
		if err = telegram.Queue(t.Context(), tx, bad.kind, bad.id, bad.data); err != nil || telegram.Skipped() != before+1 {
			t.Fatal(name, err, telegram.Skipped()-before)
		}
		if _, err = jobs.EnqueueEntTx(t.Context(), tx, "system.ping", "event:"+name, json.RawMessage(`{}`)); err != nil {
			t.Fatal(name, err)
		}
		if err = tx.Commit(); err != nil {
			t.Fatal(name, err)
		}
	}
	if f.count(t, "SELECT COUNT(*) FROM jobs WHERE kind='system.ping'") != 6 || f.count(t, "SELECT COUNT(*) FROM jobs WHERE kind='telegram.alert'") != 0 {
		t.Fatal("the events must stay and the alerts must not")
	}
	if logs := f.logs.String(); strings.Count(logs, "telegram alert skipped") != 6 || strings.Contains(logs, "aaaa") {
		t.Fatal("each skipped alert leaves one log line, without its id or data:", logs)
	}
	// The same event reported by another transaction after this one's snapshot.
	tx, err := f.client.Tx(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if n, countErr := tx.User.Query().Count(t.Context()); countErr != nil || n != 0 {
		t.Fatal(n, countErr)
	}
	f.queue(t, true, "test.plain", "same=First")
	if err = telegram.Queue(t.Context(), tx, "test.plain", "same", map[string]string{"Text": "Second"}); err != nil {
		t.Fatal(errors.Join(err, tx.Rollback()))
	}
	if err = tx.Commit(); err != nil {
		t.Fatal(err)
	}
	if err = telegram.Queue(t.Context(), tx, "test.plain", "closed", nil); err == nil {
		t.Fatal("a database error must reach the caller")
	}
}
