package telegram

import (
	"context"
	"fmt"
	"strings"
)

// Switches registers /alerts, which lists every kind that can be switched off.
// Call it after the commands that stand before it in /help.
func (b *Bot) Switches() {
	b.Command(Command{Name: "alerts", Help: "Choose which alerts you get", Handle: b.alerts})
	b.Command(Command{Name: "switch", Handle: b.switchAlert, Failed: Message{Title: "The alert was not changed", Lines: []string{"Try again in a minute. /alerts shows which ones are on."}}})
}

// switchAlert runs "switch topup off". The button names the wanted state, so
// pressing an old one twice changes nothing more.
func (b *Bot) switchAlert(ctx context.Context, args string) (Message, error) {
	name, state, _ := strings.Cut(args, " ")
	if k, ok := b.kind(name); ok && !k.Unmutable && (state == "on" || state == "off") {
		if err := b.SwitchKind(ctx, name, state == "on"); err != nil {
			return Message{}, err
		}
	}
	return b.alerts(ctx, "")
}

func (b *Bot) alerts(ctx context.Context, _ string) (Message, error) {
	var m Message
	var off []string
	var keys []Button
	kinds := b.Kinds()
	for _, k := range kinds {
		on, err := b.KindOn(ctx, k.Name)
		if err != nil {
			return m, err
		}
		if on {
			keys = append(keys, Button{"On · " + k.Label, "switch " + k.Name + " off"})
		} else {
			keys = append(keys, Button{"Off · " + k.Label, "switch " + k.Name + " on"})
			off = append(off, k.Label)
		}
	}
	for len(keys) > 0 {
		row := min(2, len(keys))
		m.Buttons, keys = append(m.Buttons, keys[:row]), keys[row:]
	}
	until, err := b.paused(ctx)
	if err != nil {
		return m, err
	}
	count := fmt.Sprintf("%d of %d", len(kinds)-len(off), len(kinds))
	if len(off) == 0 {
		count = fmt.Sprintf("All %d", len(kinds))
	}
	m.Title = count + " alerts are on"
	if !until.IsZero() {
		m.Title = "Alerts are muted until " + clock(until)
		m.Lines = append(m.Lines, count+" are on after that. /unmute ends it now.")
	}
	if len(off) > 0 {
		m.Lines = append(m.Lines, "Off now: "+strings.Join(off, ", ")+".")
	}
	if len(m.Lines) > 0 {
		m.Lines = append(m.Lines, "")
	}
	m.Lines = append(m.Lines, "Each button shows the state now. Tap to change it.", "“Problem” alerts always come and have no button.")
	return m, nil
}
