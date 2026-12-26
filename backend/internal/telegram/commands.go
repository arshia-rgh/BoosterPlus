package telegram

import (
	"cmp"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
)

const (
	testKind     = "bot.test"
	commandLimit = 15 * time.Second
	maxPause     = 7 * 24 * time.Hour
	maxData      = 64 // Telegram's limit for a button, in bytes.
)

type chat struct {
	ID int64 `json:"id"`
}
type incoming struct {
	ID   int64  `json:"message_id"`
	Chat chat   `json:"chat"`
	From chat   `json:"from"`
	Text string `json:"text"`
	// SenderChat is set for an anonymous administrator or a channel; From is then made up.
	SenderChat *chat `json:"sender_chat"`
	MovedTo    int64 `json:"migrate_to_chat_id"`
}
type update struct {
	ID       int64     `json:"update_id"`
	Message  *incoming `json:"message"`
	Callback *struct {
		ID      string    `json:"id"`
		From    chat      `json:"from"`
		Message *incoming `json:"message"`
		Data    string    `json:"data"`
	} `json:"callback_query"`
}

// poll waits up to 50 seconds for messages. During a release two workers can
// poll at once and Telegram answers one of them 409; it tries again.
func (b *Bot) poll(ctx context.Context, offset *int64) time.Duration {
	var updates []update
	err := b.client.call(ctx, pollLimit, "getUpdates", map[string]any{"offset": *offset, "limit": 10, "timeout": pollSeconds, "allowed_updates": []string{"message", "callback_query"}}, &updates)
	if err != nil {
		b.logFailure(ctx, err)
		return max(5*time.Second, retryAfter(err))
	}
	for _, u := range updates {
		*offset = u.ID + 1
		b.answer(ctx, u)
	}
	return 0
}

// answer replies to the owner in the configured chat. Everyone else and every
// other chat gets no answer and leaves no trace in the log.
func (b *Bot) answer(ctx context.Context, u update) {
	owner, chat := b.cfg.OwnerID, b.chat.Load()
	switch {
	case u.Message != nil && u.Message.Chat.ID == chat && u.Message.MovedTo != 0:
		b.moved(ctx, u.Message.MovedTo)
	case u.Message != nil && u.Message.Chat.ID == chat && u.Message.From.ID == owner && u.Message.SenderChat == nil:
		// In a group the owner also talks to people.
		// shortcut: a command for another bot is answered too, if this one is an administrator; compare the name after "@" when the group gets a second bot.
		if chat < 0 && !strings.HasPrefix(u.Message.Text, "/") {
			return
		}
		if reply := b.run(ctx, u.Message.Text); reply.Title != "" {
			b.logFailure(ctx, b.send(ctx, reply))
		}
	case u.Callback != nil && u.Callback.From.ID == owner && u.Callback.Message != nil && u.Callback.Message.Chat.ID == chat:
		data, keep := strings.CutPrefix(u.Callback.Data, "+")
		reply := b.run(ctx, data)
		b.logFailure(ctx, b.client.call(ctx, sendLimit, "answerCallbackQuery", map[string]string{"callback_query_id": u.Callback.ID}, nil))
		if reply.Title == "" {
			return
		}
		if keep {
			b.logFailure(ctx, b.send(ctx, reply))
			return
		}
		out, err := b.format(reply)
		if err == nil {
			out.MessageID = u.Callback.Message.ID
			err = b.client.call(ctx, sendLimit, "editMessageText", out, nil)
		}
		var failed *callError
		if !errors.As(err, &failed) || !failed.unchanged {
			b.logFailure(ctx, err)
		}
	}
}

func (b *Bot) run(ctx context.Context, text string) (reply Message) {
	ctx, cancel := context.WithTimeout(ctx, commandLimit)
	defer cancel()
	name, args, _ := strings.Cut(strings.TrimSpace(text), " ")
	name, _, _ = strings.Cut(strings.ToLower(strings.TrimPrefix(name, "/")), "@")
	args = strings.TrimSpace(args)
	command, ok := b.command(name)
	if !ok {
		return Message{Title: "I do not know that command", Lines: []string{"/help shows all of them."}}
	}
	defer func() {
		if recover() != nil {
			b.logger.ErrorContext(ctx, "telegram command panicked", "command", command.Name)
			reply = command.failure(args)
		}
	}()
	reply, err := command.Handle(ctx, args)
	if err != nil {
		b.logger.ErrorContext(ctx, "telegram command failed", "command", command.Name)
		return command.failure(args)
	}
	return reply
}

// failure answers a command that did not work. The seconds make every try look new.
func (c Command) failure(args string) Message {
	m := Message{Title: cmp.Or(c.Failed.Title, "The command failed"), Lines: slices.Clone(c.Failed.Lines)}
	if len(m.Lines) == 0 {
		m.Lines = []string{"Try again in a minute."}
	}
	m.Lines = append(m.Lines, "Last try: "+time.Now().In(Tehran).Format("15:04:05"))
	again := strings.TrimSpace(c.Name + " " + args)
	if len(again) > maxData {
		again = c.Name
	}
	m.Buttons = [][]Button{{{"Try again", again}}}
	return m
}

func (b *Bot) registerBuiltin() {
	b.Alert(Kind{Name: testKind, Label: "Test alert", Unmutable: true, Alone: true, Render: func(ctx context.Context, _ Event) (Message, error) {
		state, err := b.state(ctx)
		return Message{Title: "Test alert: it works", Lines: []string{"Alerts reach this chat. Most of them have a button like this one.", "", state}, Link: &Link{"Open admin", "/admin"}}, err
	}})
	b.Command(Command{Name: "start", Handle: b.start})
	unclear := []string{"Try again in a minute. /help shows if alerts are muted."}
	b.Command(Command{Name: "mute", Help: "Mute alerts for some time", Handle: b.mute, Failed: Message{Title: "Mute failed", Lines: unclear}})
	b.Command(Command{Name: "unmute", Help: "End the mute", Handle: b.unmute, Failed: Message{Title: "Unmute failed", Lines: unclear}})
	b.Command(Command{Name: "test", Help: "Send a test alert", Handle: b.test})
	b.Command(Command{Name: "help", Help: "All commands", Handle: b.help})
	b.builtin = len(b.commands)
}

// listed returns the commands people see, the bot's own ones last.
func (b *Bot) listed() (commands []Command) {
	for _, c := range slices.Concat(b.commands[b.builtin:], b.commands[:b.builtin]) {
		if c.Help != "" {
			commands = append(commands, c)
		}
	}
	return commands
}

// menu fills the command menu beside the text field, for the owner only, and
// returns when to do it again.
func (b *Bot) menu(ctx context.Context) time.Duration {
	type entry struct {
		Command     string `json:"command"`
		Description string `json:"description"`
	}
	var entries []entry
	for _, c := range b.listed() {
		entries = append(entries, entry{c.Name, c.Help})
	}
	if err := b.chatCall(ctx, "setMyCommands", func(chat int64) any {
		scope := map[string]any{"type": "chat", "chat_id": chat}
		if chat < 0 {
			scope["type"], scope["user_id"] = "chat_member", b.cfg.OwnerID
		}
		return map[string]any{"commands": entries, "scope": scope}
	}); err != nil {
		b.logFailure(ctx, err)
		return max(time.Minute, retryAfter(err))
	}
	return 24 * time.Hour
}

// only returns text when every command it names is registered.
func (b *Bot) only(text string, names ...string) string {
	for _, name := range names {
		if _, ok := b.command(name); !ok {
			return ""
		}
	}
	return text
}

// alertsOn says how many alerts are switched on, empty when there are none to switch.
func (b *Bot) alertsOn(ctx context.Context) (string, error) {
	kinds, on := b.Kinds(), 0
	for _, k := range kinds {
		is, err := b.KindOn(ctx, k.Name)
		if err != nil {
			return "", err
		}
		if is {
			on++
		}
	}
	switch {
	case len(kinds) == 0:
		return "", nil
	case on == len(kinds):
		return fmt.Sprintf("All %d alerts are on", on), nil
	default:
		return fmt.Sprintf("%d of %d alerts are on", on, len(kinds)), nil
	}
}

// state is the line that says what the owner gets now.
func (b *Bot) state(ctx context.Context) (string, error) {
	until, err := b.paused(ctx)
	if err != nil {
		return "", err
	}
	if !until.IsZero() {
		return "Alerts are muted until " + clock(until) + ".", nil
	}
	on, err := b.alertsOn(ctx)
	if on != "" {
		on += ". "
	}
	return on + "Times are Tehran time.", err
}

func (b *Bot) start(ctx context.Context, _ string) (Message, error) {
	state, err := b.state(ctx)
	return Message{Title: "PLAYORA alerts are connected", Lines: []string{
		"You get a message about top-ups and orders, when something needs you, and when something breaks." + b.only(" /alerts shows which ones are on.", "alerts"),
		"Nothing here can change orders, money or accounts.",
		"",
		state,
		"/help shows all commands.",
	}}, err
}

func (b *Bot) help(ctx context.Context, _ string) (Message, error) {
	m := Message{Title: "Commands"}
	for _, c := range b.listed() {
		if c.Name != "help" {
			m.Lines = append(m.Lines, "/"+c.Name+": "+strings.ToLower(c.Help[:1])+c.Help[1:])
		}
	}
	state, err := b.state(ctx)
	m.Lines = append(m.Lines, "", state)
	return m, err
}

// test sends its answer through the queue, the way every alert travels.
func (b *Bot) test(ctx context.Context, _ string) (Message, error) {
	tx, err := b.db.BeginTx(ctx, nil)
	if err != nil {
		return Message{}, err
	}
	defer func() { _ = tx.Rollback() }() //nolint:errcheck // After Commit this is a no-op; before it the first error is returned.
	if err = queue(ctx, b.logger, testKind, uuid.NewString(), nil, func(key string, payload json.RawMessage) (string, error) {
		return jobs.EnqueueTx(ctx, tx, jobs.TelegramAlert, key, payload)
	}); err != nil {
		return Message{}, err
	}
	return Message{}, tx.Commit()
}

func (b *Bot) mute(ctx context.Context, args string) (Message, error) {
	choices := [][]Button{{{"1 hour", "mute 1h"}, {"8 hours", "mute 8h"}, {"24 hours", "mute 24h"}}}
	if args == "" {
		until, err := b.paused(ctx)
		if !until.IsZero() {
			return Message{Title: "Alerts are muted until " + clock(until), Lines: []string{"Choose a new time, counted from now."}, Buttons: choices}, err
		}
		return Message{Title: "Mute alerts for how long?", Lines: []string{"This also stops “Needs you” alerts. “Problem” alerts still come."}, Buttons: choices}, err
	}
	length, ok := pauseLength(args)
	if !ok {
		return Message{Title: "I do not know that time", Lines: []string{"Write for example /mute 30m, /mute 2h or /mute 3d. The longest is 7 days."}, Buttons: choices}, nil
	}
	until := time.Now().Add(length)
	return Message{Title: "Alerts are muted until " + clock(until), Lines: []string{
		"“Needs you” alerts are muted too. “Problem” alerts still come.",
		"Alerts from this time are not sent later." + b.only(" /todo shows what is waiting, /stats shows the numbers.", "todo", "stats"),
	}, Buttons: [][]Button{{{"Unmute now", "unmute"}}}}, b.SetSetting(ctx, pausedUntil, until.UTC().Format(time.RFC3339))
}

func (b *Bot) unmute(ctx context.Context, _ string) (m Message, err error) {
	until, err := b.paused(ctx)
	if err != nil {
		return m, err
	}
	on, err := b.alertsOn(ctx)
	if err != nil {
		return m, err
	}
	if until.IsZero() {
		m.Title = "Alerts were not muted"
		if on != "" {
			m.Lines = []string{on + "."}
		}
		return m, nil
	}
	m.Title = "Unmuted"
	if on != "" {
		m.Title += ": " + strings.Replace(on, "All", "all", 1)
	}
	if todo := b.only("/todo shows what is waiting for you.", "todo"); todo != "" {
		m.Lines = []string{todo}
	}
	return m, b.SetSetting(ctx, pausedUntil, "")
}

// pauseLength reads a whole number of minutes, hours or days: 30m, 2h, 3d.
func pauseLength(text string) (time.Duration, bool) {
	units := map[byte]time.Duration{'m': time.Minute, 'h': time.Hour, 'd': 24 * time.Hour}
	text = strings.ToLower(text)
	unit := units[text[len(text)-1]]
	count, err := strconv.ParseUint(text[:len(text)-1], 10, 16)
	length := time.Duration(count) * unit // At most 65535 days, which fits.
	return length, err == nil && length > 0 && length <= maxPause
}
