package telegram_test

import (
	"bytes"
	"context"
	"errors"
	"log/slog"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram/telegramtest"
)

type buffer struct {
	mu   sync.Mutex
	text bytes.Buffer
}

func (b *buffer) Write(p []byte) (int, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.text.Write(p)
}
func (b *buffer) String() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.text.String()
}

func TestNewConfig(t *testing.T) {
	t.Parallel()
	// An owner's number that was left behind must not stop the site.
	for _, owner := range []string{"", "700000001"} {
		if cfg, err := telegram.NewConfig("", "", owner, ""); cfg != nil || err != nil {
			t.Fatal("no token and no chat must mean no bot", err)
		}
	}
	for _, good := range []struct {
		chat, owner string
		id          int64
	}{{"700000001", "", telegramtest.Owner}, {"700000001", "700000001", telegramtest.Owner}, {"-100200300", "700000001", -100200300}} {
		if cfg, err := telegram.NewConfig(telegramtest.Token, good.chat, good.owner, ""); err != nil || cfg.ChatID != good.id || cfg.OwnerID != telegramtest.Owner || cfg.API != "" {
			t.Error(good.chat, good.owner, err)
		}
	}
	token := telegramtest.Token
	for _, bad := range []struct{ token, chat, owner, names string }{
		{token, "", "", "TELEGRAM_CHAT_ID"}, {"", "700000001", "", "TELEGRAM_CHAT_ID"},
		{"not-a-token", "700000001", "", "TELEGRAM_CHAT_ID"}, {token + "/x", "700000001", "", "TELEGRAM_CHAT_ID"},
		{token, "0", "700000001", "TELEGRAM_CHAT_ID"}, {token, "someone", "", "TELEGRAM_CHAT_ID"},
		// A group without its owner, and an owner who could never be the one that asks.
		{token, "-100200300", "", "TELEGRAM_OWNER_ID"}, {token, "-100200300", "-100200300", "TELEGRAM_OWNER_ID"}, {token, "-100200300", "0", "TELEGRAM_OWNER_ID"},
		{token, "-100200300", "someone", "TELEGRAM_OWNER_ID"}, {token, "700000001", "700000009", "TELEGRAM_OWNER_ID"}, {token, "700000001", "someone", "TELEGRAM_OWNER_ID"},
	} {
		cfg, err := telegram.NewConfig(bad.token, bad.chat, bad.owner, "")
		if err == nil || cfg != nil || !strings.Contains(err.Error(), bad.names) {
			t.Errorf("chat %q, owner %q: %v", bad.chat, bad.owner, err)
			continue
		}
		for _, value := range []string{bad.token, bad.chat, bad.owner} {
			if len(value) > 1 && strings.Contains(err.Error(), value) {
				t.Error("the error repeats a setting:", err)
			}
		}
	}
}

func TestTelegramAddress(t *testing.T) {
	t.Parallel()
	for api, want := range map[string]string{"https://relay.example/": "https://relay.example", "https://relay.example:8443/tg": "https://relay.example:8443/tg"} {
		if cfg, err := telegram.NewConfig(telegramtest.Token, "700000001", "", api); err != nil || cfg.API != want {
			t.Error(api, err)
		}
	}
	for _, api := range []string{"http://relay.example", "https://user:hidden@relay.example", "https://hidden@relay.example", "https://", "https://:443", "relay.example", "https://relay.example?hidden=1", "https://relay.example#hidden", "https://relay.example?", "https://relay .example/hidden"} {
		cfg, err := telegram.NewConfig(telegramtest.Token, "700000001", "", api)
		if err == nil || cfg != nil || strings.Contains(err.Error(), "hidden") || strings.Contains(err.Error(), telegramtest.Token) {
			t.Error("address:", api, err)
		}
	}
}

// Queue without a configured bot touches nothing, not even the transaction.
func TestQueueIsOffByDefault(t *testing.T) {
	t.Parallel()
	if err := telegram.Queue(t.Context(), nil, "payment.topup", "event", nil); err != nil {
		t.Fatal(err)
	}
}

// Commands that need no database: strangers, groups and the owner; a failing,
// a panicking and an unknown command; and a log without token or text.
func TestOnlyTheOwnerIsAnswered(t *testing.T) {
	t.Parallel()
	server, logs := telegramtest.New(t), &buffer{}
	bot := telegram.New(server.Config(), nil, nil, slog.New(slog.NewJSONHandler(logs, nil)))
	bot.Command(telegram.Command{Name: "echo", Handle: func(_ context.Context, args string) (telegram.Message, error) {
		return telegram.Message{Title: "Echo " + args}, nil
	}})
	bot.Command(telegram.Command{Name: "broken", Handle: func(context.Context, string) (telegram.Message, error) {
		return telegram.Message{}, errors.New("private-detail")
	}})
	bot.Command(telegram.Command{Name: "panics", Handle: func(context.Context, string) (telegram.Message, error) { panic("private-detail") }})
	const stranger = int64(5)
	server.Say(stranger, "/echo private-stranger")
	server.SayIn(-100, "group", telegramtest.Owner, "/echo private-group")
	server.SayIn(telegramtest.Owner, "private", stranger, "/echo private-forged")
	server.Press(stranger, 9, "echo private-press")
	server.Say(telegramtest.Owner, "/echo@playora_bot one")
	server.Press(telegramtest.Owner, 9, "echo two")
	server.Press(telegramtest.Owner, 9, "+echo three")
	server.Say(telegramtest.Owner, "/broken now")
	server.Say(telegramtest.Owner, "/panics")
	server.Say(telegramtest.Owner, "private-chatter")
	server.Say(telegramtest.Owner, "")
	runBot(t, bot, func() bool { return len(server.Sent()) >= 7 && server.Menu() != nil })
	const failed = "<b>The command failed</b>\nTry again in a minute.\nLast try: "
	const unknown = "<b>I do not know that command</b>\n/help shows all of them."
	want := []string{"<b>Echo one</b>", "<b>Echo two</b>", "<b>Echo three</b>", failed, failed, unknown, unknown}
	got := server.Sent()
	if len(got) != len(want) {
		t.Fatalf("sent %d messages: %+v", len(got), got)
	}
	for i, message := range got {
		if !strings.HasPrefix(message.Text, want[i]) || message.ChatID != telegramtest.Owner || message.ParseMode != "HTML" {
			t.Errorf("%d: %+v, want %q", i, message, want[i])
		}
	}
	if again := got[3].Markup.Rows; len(again) != 1 || again[0][0].Text != "Try again" || again[0][0].Data != "broken now" {
		t.Errorf("a failed command must offer the same command again: %+v", again)
	}
	if got[1].Method != "editMessageText" || got[1].MessageID != 9 || server.Calls("answerCallbackQuery") != 2 {
		t.Errorf("a button must edit its message: %+v", got[1])
	}
	if got[2].Method != "sendMessage" {
		t.Errorf("a button with + must leave its message: %+v", got[2])
	}
	if menu := server.Menu(); len(menu) != 4 || menu[0].Command != "mute" || menu[3] != (telegramtest.MenuEntry{Command: "help", Description: "All commands"}) {
		t.Errorf("the menu lists the commands that have a help text: %+v", menu)
	}
	if text := logs.String(); strings.Contains(text, "private-") || strings.Contains(text, telegramtest.Token) || !strings.Contains(text, "telegram command failed") {
		t.Error("log:", text)
	}
}

// In a group only the owner is answered, only there and only to a command:
// not other members, not an anonymous administrator, not another chat.
func TestOnlyTheOwnerIsAnsweredInAGroup(t *testing.T) {
	t.Parallel()
	server, logs := telegramtest.New(t), &buffer{}
	server.UseGroup()
	bot := telegram.New(server.Config(), nil, nil, slog.New(slog.NewJSONHandler(logs, nil)))
	bot.Command(telegram.Command{Name: "echo", Handle: func(_ context.Context, args string) (telegram.Message, error) {
		return telegram.Message{Title: "Echo " + args}, nil
	}})
	const member = int64(912345678)
	server.SayIn(telegramtest.Group, "group", member, "/echo private-member")
	server.Press(member, 9, "echo private-press")
	server.SayIn(telegramtest.Group-1, "group", telegramtest.Owner, "/echo private-other-group")
	server.PressIn(telegramtest.Group-1, telegramtest.Owner, 9, "echo private-other-press")
	server.Say(telegramtest.Owner, "/echo private-chat")
	server.PressIn(telegramtest.Owner, telegramtest.Owner, 9, "echo private-chat-press")
	// Telegram gives these a made-up sender. The second would be ignored even with the owner's number.
	for _, from := range []int64{1087968824, telegramtest.Owner} {
		server.Update("message", map[string]any{"message_id": 1, "chat": map[string]any{"id": telegramtest.Group}, "from": map[string]any{"id": from}, "sender_chat": map[string]any{"id": telegramtest.Group}, "text": "/echo private-anonymous"})
	}
	// The owner talks to people here too, and Telegram reports who was added.
	server.SayIn(telegramtest.Group, "group", telegramtest.Owner, "private-chatter")
	server.SayIn(telegramtest.Group, "group", telegramtest.Owner, "")
	server.SayIn(telegramtest.Group, "group", telegramtest.Owner, "/echo@playora_bot one")
	server.Press(telegramtest.Owner, 9, "echo two")
	server.SayIn(telegramtest.Group, "group", telegramtest.Owner, "/nothing")
	runBot(t, bot, func() bool { return len(server.Sent()) >= 3 && server.Menu() != nil })
	got := server.Sent()
	want := []string{"<b>Echo one</b>", "<b>Echo two</b>", "<b>I do not know that command</b>\n/help shows all of them."}
	if len(got) != len(want) || server.Calls("answerCallbackQuery") != 1 {
		t.Fatalf("sent %+v", got)
	}
	for i, message := range got {
		if message.Text != want[i] || message.ChatID != telegramtest.Group {
			t.Errorf("%d: %+v, want %q", i, message, want[i])
		}
	}
	if got[1].Method != "editMessageText" || got[1].MessageID != 9 {
		t.Errorf("a button must edit its message: %+v", got[1])
	}
	if text := logs.String(); strings.Contains(text, "private-") || strings.Contains(text, "912345678") || strings.Contains(text, "telegram call failed") {
		t.Error("log:", text)
	}
}

// A group that becomes a supergroup gets a new number. The bot follows it when
// Telegram says so in the group, and after a restart with the old setting it
// learns it before it reads what waits there. The menu goes along.
func TestTheBotFollowsItsGroup(t *testing.T) {
	t.Parallel()
	const supergroup = int64(-1000000000003)
	for name, running := range map[string]bool{"while it runs": true, "before a restart": false} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			server, logs := telegramtest.New(t), &buffer{}
			server.UseGroup()
			bot := telegram.New(server.Config(), nil, nil, slog.New(slog.NewJSONHandler(logs, nil)))
			move := func() {
				server.Move(supergroup)
				if running {
					server.Update("message", map[string]any{"message_id": 1, "chat": map[string]any{"id": telegramtest.Group}, "from": map[string]any{"id": 5}, "migrate_to_chat_id": supergroup})
				}
				server.SayIn(supergroup, "supergroup", telegramtest.Owner, "/new")
				server.SayIn(telegramtest.Group, "group", telegramtest.Owner, "/old")
			}
			menus := 3 // Refused, accepted, and once more because the number changed meanwhile.
			if running {
				menus = 2 // The old number's and the new one's.
			} else {
				move()
			}
			moved := !running
			runBot(t, bot, func() bool {
				if !moved && server.Menu() != nil {
					moved = true
					move()
				}
				return len(server.Sent()) > 0 && server.Calls("setMyCommands") >= menus
			})
			if got := server.Sent(); len(got) != 1 || got[0].ChatID != supergroup || server.Calls("setMyCommands") != menus {
				t.Fatalf("sent %+v, %d menus, log %s", got, server.Calls("setMyCommands"), logs)
			}
			if text := logs.String(); strings.Count(text, "change TELEGRAM_CHAT_ID") != 1 || strings.Contains(text, "1000000000003") || strings.Contains(text, "telegram call failed") {
				t.Error("log:", text)
			}
		})
	}
}

// A refused answer leaves a log line; pressing the same button twice does not.
func TestRefusedAnswersAreLogged(t *testing.T) {
	t.Parallel()
	server, logs := telegramtest.New(t), &buffer{}
	link := func(string) (string, error) { return "", errors.New("private-detail") }
	bot := telegram.New(server.Config(), nil, link, slog.New(slog.NewJSONHandler(logs, nil)))
	for name, reply := range map[string]telegram.Message{
		"fine":   {Title: "Fine"},
		"link":   {Title: "Link", Link: &telegram.Link{Label: "Open", Path: "/private-path"}},
		"button": {Title: "Button", Buttons: [][]telegram.Button{{{Label: "Long", Data: strings.Repeat("private-", 9)}}}},
	} {
		bot.Command(telegram.Command{Name: name, Handle: func(context.Context, string) (telegram.Message, error) { return reply, nil }})
	}
	server.Press(telegramtest.Owner, 9, "fine")
	server.Press(telegramtest.Owner, 9, "fine")
	server.Press(telegramtest.Owner, 9, "button")
	server.Say(telegramtest.Owner, "/link")
	server.Say(telegramtest.Owner, "/fine")
	runBot(t, bot, func() bool { return len(server.Sent()) >= 2 })
	text := logs.String()
	if len(server.Sent()) != 2 || strings.Count(text, `"method":"editMessageText","code":400`) != 1 || strings.Count(text, "telegram message invalid") != 1 || strings.Contains(text, "private-") {
		t.Fatal(server.Sent(), text)
	}
}

// During a release another worker polls too; this one answers once it is alone.
func TestCommandsReturnAfterAConflict(t *testing.T) {
	t.Parallel()
	server, logs := telegramtest.New(t), &buffer{}
	server.Fail("getUpdates", 409, 0)
	server.Say(telegramtest.Owner, "waiting")
	bot := telegram.New(server.Config(), nil, nil, slog.New(slog.NewJSONHandler(logs, nil)))
	runBot(t, bot, func() bool {
		if strings.Contains(logs.String(), `"code":409`) {
			server.Fail("getUpdates", 0, 0)
		}
		return len(server.Sent()) > 0
	})
	if len(server.Sent()) != 1 {
		t.Fatal("no answer after the conflict", logs.String())
	}
}

// Every way a call can fail leaves the token out of the log, and polling goes on.
func TestFailuresNeverLogTheToken(t *testing.T) {
	t.Parallel()
	for name, status := range map[string]int{"conflict": 409, "limited": 429, "refused": 401, "broken": 502} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			server, logs := telegramtest.New(t), &buffer{}
			server.Fail("getUpdates", status, 0)
			bot := telegram.New(server.Config(), nil, nil, slog.New(slog.NewJSONHandler(logs, nil)))
			runBot(t, bot, func() bool { return strings.Contains(logs.String(), "telegram call failed") })
			if strings.Contains(logs.String(), telegramtest.Token) {
				t.Error("token in log")
			}
		})
	}
	t.Run("no connection", func(t *testing.T) {
		t.Parallel()
		logs, cfg := &buffer{}, *telegramtest.New(t).Config()
		cfg.API = "http://127.0.0.1:1"
		bot := telegram.New(&cfg, nil, nil, slog.New(slog.NewJSONHandler(logs, nil)))
		runBot(t, bot, func() bool { return strings.Contains(logs.String(), `"code":0`) })
		if strings.Contains(logs.String(), telegramtest.Token) || strings.Contains(logs.String(), "127.0.0.1") {
			t.Error("address in log")
		}
	})
}

// runBot runs only what needs no database: the delivery loop panics on a nil
// database and is contained, which the log assertion above allows.
func runBot(t *testing.T, bot *telegram.Bot, done func() bool) {
	t.Helper()
	ctx, cancel := context.WithCancel(t.Context())
	stopped := make(chan struct{})
	go func() { defer close(stopped); bot.Run(ctx) }()
	deadline := time.Now().Add(10 * time.Second)
	for !done() && time.Now().Before(deadline) {
		time.Sleep(10 * time.Millisecond)
	}
	cancel()
	select {
	case <-stopped:
	case <-time.After(5 * time.Second):
		t.Fatal("the bot did not stop")
	}
}
