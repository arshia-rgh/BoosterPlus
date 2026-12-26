// Package telegram is the owner's Telegram bot: alerts queued with the event
// they report and sent to one chat, and commands answered to the owner only.
package telegram

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"log/slog"
	"regexp"
	"strings"
	"sync"
	"sync/atomic"
	"time"
	_ "time/tzdata" // The runtime image has no time zone files.
	"unicode/utf8"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
)

var (
	namePattern = regexp.MustCompile(`^[a-z0-9][a-z0-9_.]{0,31}$`)
	queueing    atomic.Pointer[slog.Logger] // nil while the bot is off
	skipped     atomic.Int64
)

// Tehran is the time zone of every time and day the bot shows.
var Tehran = mustLocation("Asia/Tehran")

func mustLocation(name string) *time.Location {
	zone, err := time.LoadLocation(name)
	if err != nil {
		panic(err)
	}
	return zone
}

// Enable lets Queue store alerts. The API and the worker call it with whether
// the bot is configured, before anything that could queue one starts.
// logger gets a line for each alert that Queue skips.
func Enable(configured bool, logger *slog.Logger) {
	if !configured {
		logger = nil
	}
	queueing.Store(logger)
}

type alert struct {
	Kind string          `json:"kind"`
	ID   string          `json:"id"`
	At   time.Time       `json:"at"`
	Data json.RawMessage `json:"data"`
}

// Queue stores an alert inside the event's own transaction: a rolled-back event
// sends nothing. The same kind and eventID are stored once, and a repeat with
// other data keeps the first. Without a configured bot it does nothing. data
// holds references and amounts, never personal data.
//
// An error is only ever the transaction's own: a malformed or too large alert
// is logged and skipped, because an alert must never fail the event it reports.
func Queue(ctx context.Context, tx *ent.Tx, kind, eventID string, data any) error {
	logger := queueing.Load()
	if logger == nil {
		return nil
	}
	return queue(ctx, logger, kind, eventID, data, func(key string, payload json.RawMessage) (string, error) {
		return jobs.EnqueueEntTx(ctx, tx, jobs.TelegramAlert, key, payload)
	})
}

// Skipped counts the alerts Queue refused in this process. The test of every
// place that queues one checks that it did not grow.
func Skipped() int64 { return skipped.Load() }

func queue(ctx context.Context, logger *slog.Logger, kind, eventID string, data any, enqueue func(string, json.RawMessage) (string, error)) error {
	raw, err := json.Marshal(data)
	payload, payloadErr := json.Marshal(alert{Kind: kind, ID: eventID, At: time.Now().UTC(), Data: raw})
	var reason string
	switch {
	case !namePattern.MatchString(kind):
		reason = "kind"
	case eventID == "" || !utf8.ValidString(eventID):
		reason = "event id"
	case err != nil || payloadErr != nil:
		reason = "data"
	default:
		_, err = enqueue("tg:"+kind+":"+eventID, payload)
		if errors.Is(err, jobs.ErrConflict) {
			return nil // The event was already reported; its time or data differs.
		}
		if !errors.Is(err, jobs.ErrInvalid) {
			return err
		}
		reason = "size"
	}
	skipped.Add(1)
	logger.ErrorContext(ctx, "telegram alert skipped", "kind", kind, "reason", reason)
	return nil
}

// Event is one queued alert.
type Event struct {
	ID   string
	At   time.Time
	Data json.RawMessage
}

// Kind is one sort of alert.
type Kind struct {
	Name  string
	Label string
	// Unmutable alerts ignore a pause: only for a broken site.
	Unmutable bool
	// Urgent alerts wait for a person: they never join a group of ordinary ones.
	Urgent bool
	// Alone alerts are never merged into one message with others and get no line
	// when they are late: they say themselves what time they are about.
	Alone bool
	// Once drops an alert whose send had an unknown outcome instead of risking
	// a second copy. Without it such an alert is sent again.
	Once bool
	// Render runs in the worker and may read the database for at most 5 seconds.
	// A Message without a title sends nothing.
	Render func(context.Context, Event) (Message, error)
}

// Command is one thing the owner can ask. A button runs it too.
type Command struct {
	Name string
	// Help is the text in the command menu, such as "Send a test alert"; /help
	// shows it too. Empty hides the command.
	Help   string
	Handle func(ctx context.Context, args string) (Message, error)
	// Failed replaces the title "The command failed" and the line "Try again in
	// a minute." after an error. The time and the button "Try again" are added.
	Failed Message
}

// Message is plain text; the package escapes and formats it.
type Message struct {
	Title string
	Lines []string
	// Short is the line used when many alerts arrive together. When empty it is
	// Title, without "Needs you: ".
	Short   string
	Link    *Link
	Buttons [][]Button
}

// Link opens an admin page. Path is the admin route, for example "/admin/orders/<id>".
type Link struct{ Label, Path string }

// Button runs a command: Data is "stats 7d", at most 64 bytes. The answer
// replaces the message, or is a new one when Data starts with "+": "+todo".
type Button struct{ Label, Data string }

type task struct {
	interval time.Duration
	run      func(context.Context) error
}

// Bot runs in the one worker process.
type Bot struct {
	cfg      *Config
	client   *client
	chat     atomic.Int64 // cfg.ChatID, until Telegram gives the group a new number
	db       *sql.DB
	store    *jobs.Store
	link     func(path string) (string, error)
	logger   *slog.Logger
	kinds    []Kind
	commands []Command
	builtin  int // how many of commands are the bot's own
	tasks    []task
}

// New builds the bot; a nil cfg makes one that only registers. link turns an
// admin route into an address.
func New(cfg *Config, db *sql.DB, link func(path string) (string, error), logger *slog.Logger) *Bot {
	b := &Bot{cfg: cfg, db: db, store: jobs.New(db), link: link, logger: logger}
	if cfg != nil {
		b.client = newClient(*cfg)
		b.chat.Store(cfg.ChatID)
	}
	b.registerBuiltin()
	return b
}

// Alert registers a kind before Run. A bad or repeated name is a programming mistake.
func (b *Bot) Alert(k Kind) {
	if _, exists := b.kind(k.Name); exists || !namePattern.MatchString(k.Name) || k.Render == nil {
		panic("telegram: invalid or repeated alert kind " + k.Name)
	}
	b.kinds = append(b.kinds, k)
}

// Command registers a command before Run. Telegram refuses a menu with a dot in a name.
func (b *Bot) Command(c Command) {
	if _, exists := b.command(c.Name); exists || !namePattern.MatchString(c.Name) || strings.Contains(c.Name, ".") || c.Handle == nil {
		panic("telegram: invalid or repeated command " + c.Name)
	}
	b.commands = append(b.commands, c)
}

// Every registers work repeated while the bot runs, first at start.
func (b *Bot) Every(interval time.Duration, run func(context.Context) error) {
	b.tasks = append(b.tasks, task{interval, run})
}

func (b *Bot) kind(name string) (Kind, bool) {
	for _, k := range b.kinds {
		if k.Name == name {
			return k, true
		}
	}
	return Kind{}, false
}

func (b *Bot) command(name string) (Command, bool) {
	for _, c := range b.commands {
		if c.Name == name {
			return c, true
		}
	}
	return Command{}, false
}

// Run delivers alerts and answers commands until ctx ends, in loops of its own:
// Telegram never holds a job lane. Without a configuration it only clears
// alerts left from when there was one, so that they are never sent later. It
// repeats that, because an API process that still had one may add some.
func (b *Bot) Run(ctx context.Context) {
	if b.cfg == nil {
		b.repeat(ctx, "leftovers", func(ctx context.Context) time.Duration {
			if _, err := b.db.ExecContext(ctx, "UPDATE jobs SET state='complete',owner=NULL,lease_until=NULL WHERE kind=? AND state IN ('pending','running')", jobs.TelegramAlert); err != nil && ctx.Err() == nil {
				b.logger.ErrorContext(ctx, "telegram leftovers not cleared")
			}
			return time.Minute
		})
		return
	}
	var loops sync.WaitGroup
	loops.Go(func() { b.repeat(ctx, "alerts", b.deliver) })
	loops.Go(func() {
		var offset, menuChat int64
		var menuAgain time.Time
		b.repeat(ctx, "commands", func(ctx context.Context) time.Duration {
			// Before the first poll, because Telegram answers it with a group's new
			// number: a command that waits there would be ignored without that.
			if chat := b.chat.Load(); chat != menuChat || time.Now().After(menuAgain) {
				menuChat, menuAgain = chat, time.Now().Add(b.menu(ctx))
			}
			return b.poll(ctx, &offset)
		})
	})
	for _, t := range b.tasks {
		loops.Go(func() {
			b.repeat(ctx, "task", func(ctx context.Context) time.Duration {
				if err := t.run(ctx); err != nil && ctx.Err() == nil {
					b.logger.ErrorContext(ctx, "telegram task failed")
				}
				return t.interval
			})
		})
	}
	loops.Wait()
}

// repeat calls step until ctx ends, waiting as long as step says. A panic in
// one step never stops the worker or the loop.
func (b *Bot) repeat(ctx context.Context, name string, step func(context.Context) time.Duration) {
	for ctx.Err() == nil {
		wait := func() (wait time.Duration) {
			defer func() {
				if recover() != nil {
					b.logger.ErrorContext(ctx, "telegram loop panicked", "loop", name)
					wait = 10 * time.Second
				}
			}()
			return step(ctx)
		}()
		select {
		case <-ctx.Done():
		case <-time.After(wait):
		}
	}
}

// logFailure writes the method and code only: never a message, an address or the token.
func (b *Bot) logFailure(ctx context.Context, err error, about ...any) {
	if err == nil || ctx.Err() != nil {
		return
	}
	var failed *callError
	if !errors.As(err, &failed) {
		b.logger.ErrorContext(ctx, "telegram message invalid", about...)
		return
	}
	b.logger.WarnContext(ctx, "telegram call failed", append([]any{"method", failed.method, "code", failed.code}, about...)...)
}

const (
	pausedUntil = "paused_until"
	kindOff     = "off:"
)

// Kinds lists the registered alert kinds that can be switched off.
func (b *Bot) Kinds() []Kind {
	kinds := make([]Kind, 0, len(b.kinds))
	for _, k := range b.kinds {
		if !k.Unmutable {
			kinds = append(kinds, k)
		}
	}
	return kinds
}

// KindOn reports whether alerts of a kind are sent.
func (b *Bot) KindOn(ctx context.Context, name string) (bool, error) {
	value, err := b.Setting(ctx, kindOff+name)
	return value == "", err
}

// SwitchKind turns alerts of a kind on or off.
func (b *Bot) SwitchKind(ctx context.Context, name string, on bool) error {
	if on {
		return b.SetSetting(ctx, kindOff+name, "")
	}
	return b.SetSetting(ctx, kindOff+name, "1")
}

// Setting reads a remembered value, empty when it was never set.
func (b *Bot) Setting(ctx context.Context, name string) (string, error) {
	var value string
	err := b.db.QueryRowContext(ctx, "SELECT value FROM telegram_settings WHERE name=?", name).Scan(&value)
	if errors.Is(err, sql.ErrNoRows) {
		return "", nil
	}
	return value, err
}

// SetSetting remembers a value of at most 255 characters.
func (b *Bot) SetSetting(ctx context.Context, name, value string) error {
	_, err := b.db.ExecContext(ctx, "INSERT INTO telegram_settings(name,value,updated_at) VALUES(?,?,UTC_TIMESTAMP(6)) ON DUPLICATE KEY UPDATE value=VALUES(value),updated_at=VALUES(updated_at)", name, value)
	return err
}

// paused returns the end of the current pause, or the zero time.
func (b *Bot) paused(ctx context.Context) (time.Time, error) {
	value, err := b.Setting(ctx, pausedUntil)
	if err != nil || value == "" {
		return time.Time{}, err
	}
	until, err := time.Parse(time.RFC3339, value)
	if err != nil || !until.After(time.Now()) {
		return time.Time{}, nil //nolint:nilerr // An unreadable pause must not hide alerts.
	}
	return until, nil
}

// clock shows a time in Tehran, with the date when it is not today.
func clock(at time.Time) string {
	at, now := at.In(Tehran), time.Now().In(Tehran)
	if at.YearDay() == now.YearDay() && at.Year() == now.Year() {
		return at.Format("15:04")
	}
	return at.Format("2 Jan, 15:04")
}

func shortLine(m Message) string {
	if m.Short != "" {
		return m.Short
	}
	if rest, ok := strings.CutPrefix(m.Title, "Needs you: "); ok && rest != "" {
		return strings.ToUpper(rest[:1]) + rest[1:]
	}
	return m.Title
}
