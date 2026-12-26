package telegram

import (
	"context"
	"log/slog"
	"strings"
	"testing"
	"time"
)

func TestPauseLength(t *testing.T) {
	t.Parallel()
	for text, want := range map[string]time.Duration{"30m": 30 * time.Minute, "2h": 2 * time.Hour, "2H": 2 * time.Hour, "7d": 7 * 24 * time.Hour, "0h": 0, "8d": 0, "99999h": 0, "-1h": 0, "2": 0, "h": 0, "1.5h": 0, "2 h": 0, "é": 0, "1h30m": 0} {
		got, ok := pauseLength(text)
		if ok != (want > 0) || ok && got != want {
			t.Errorf("%q = %v %v, want %v", text, got, ok, want)
		}
	}
}

func TestFormatEscapesAndBoundsText(t *testing.T) {
	t.Parallel()
	b := New(&Config{ChatID: 1}, nil, func(path string) (string, error) { return "https://admin.example" + path, nil }, slog.New(slog.DiscardHandler))
	out, err := b.format(Message{Title: "A <b> & c", Lines: []string{"", "  <script>"}, Link: &Link{"Open", "/admin/orders/1?section=payment"}, Buttons: [][]Button{{{"1 hour", "mute 1h"}}}})
	if err != nil || out.Text != "<b>A &lt;b&gt; &amp; c</b>\n\n  &lt;script&gt;" {
		t.Fatal(out.Text, err)
	}
	if len(out.Markup.Rows) != 2 || out.Markup.Rows[0][0].Data != "mute 1h" || out.Markup.Rows[1][0].URL != "https://admin.example/admin/orders/1?section=payment" {
		t.Fatalf("%+v", out.Markup)
	}
	long := Message{Title: "Many"}
	for range 200 {
		long.Lines = append(long.Lines, strings.Repeat("я", 30))
	}
	out, err = b.format(long)
	if err != nil || len([]rune(out.Text)) > 4096 || !strings.HasSuffix(out.Text, "\n…") {
		t.Fatal(len([]rune(out.Text)), err)
	}
}

func TestRegistrationRefusesMistakes(t *testing.T) {
	t.Parallel()
	render := func(context.Context, Event) (Message, error) { return Message{}, nil }
	handle := func(context.Context, string) (Message, error) { return Message{}, nil }
	for name, register := range map[string]func(*Bot){
		"repeated kind":    func(b *Bot) { b.Alert(Kind{Name: testKind, Render: render}) },
		"kind name":        func(b *Bot) { b.Alert(Kind{Name: "Bad Name", Render: render}) },
		"no render":        func(b *Bot) { b.Alert(Kind{Name: "fine"}) },
		"repeated command": func(b *Bot) { b.Command(Command{Name: "help", Handle: handle}) },
		"command name":     func(b *Bot) { b.Command(Command{Name: "with.dot", Handle: handle}) },
		"no handle":        func(b *Bot) { b.Command(Command{Name: "fine"}) },
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			defer func() {
				if recover() == nil {
					t.Fatal("accepted")
				}
			}()
			register(New(nil, nil, nil, slog.New(slog.DiscardHandler)))
		})
	}
}

func TestClockAndShortLine(t *testing.T) {
	t.Parallel()
	now := time.Now()
	if got, want := clock(now), now.In(Tehran).Format("15:04"); got != want {
		t.Errorf("today: %q, want %q", got, want)
	}
	if got := clock(time.Date(2026, 9, 25, 20, 20, 0, 0, time.UTC)); got != "25 Sep, 23:50" {
		t.Errorf("another day: %q", got)
	}
	for title, want := range map[string]string{"Needs you: withdrawal, USD 45.00": "Withdrawal, USD 45.00", "Top-up: USD 12.34": "Top-up: USD 12.34", "Needs you: ": "Needs you: "} {
		if got := shortLine(Message{Title: title}); got != want {
			t.Errorf("%q, want %q", got, want)
		}
	}
}

// Commands of other packages stand before the bot's own, and only what exists is named.
func TestOnlyRegisteredCommandsAreNamed(t *testing.T) {
	t.Parallel()
	b := New(nil, nil, nil, slog.New(slog.DiscardHandler))
	if b.only("x", "todo") != "" || b.only("x", "help") != "x" {
		t.Error("only")
	}
	b.Command(Command{Name: "todo", Help: "What is waiting for you now", Handle: func(context.Context, string) (Message, error) { return Message{}, nil }})
	urgent := make([]due, 4)
	for i, title := range []string{"d", "b", "c", "a"} {
		at := time.Date(2026, 9, 25, 10, int(title[0]-'a'), 0, 0, time.UTC)
		urgent[i] = due{kind: Kind{Urgent: true}, at: at, message: Message{Title: "Needs you: " + title}}
	}
	// "+": the list of alerts must stay when the button is pressed.
	if whole := b.group(urgent, "Needs you: %d things"); len(whole) != 1 || whole[0].message.Buttons[0][0] != (Button{"Show what is waiting", "+todo"}) || whole[0].message.Link != nil {
		t.Errorf("%+v", whole)
	} else if got := strings.Join(whole[0].message.Lines, "|"); got != "25 Sep, 13:30  A|25 Sep, 13:31  B|25 Sep, 13:32  C|25 Sep, 13:33  D" {
		t.Error("the oldest must stand first:", got)
	}
	var names []string
	for _, c := range b.listed() {
		names = append(names, c.Name)
	}
	if got := strings.Join(names, " "); got != "todo mute unmute test help" {
		t.Error(got)
	}
	long := Command{Name: "stats", Failed: Message{Title: "The numbers did not load"}}.failure(strings.Repeat("a", 80))
	if long.Title != "The numbers did not load" || long.Buttons[0][0].Data != "stats" || len(long.Lines) != 2 {
		t.Errorf("%+v", long)
	}
}
