package telegram

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
)

const (
	batchSize  = 20
	groupAbove = 3
	// batchLimit keeps claim, render and send inside the 30-second job lease.
	batchLimit = 20 * time.Second
	// One slow Render must not use up the time of the alerts beside it.
	alertLimit  = 5 * time.Second
	renderLimit = 8 * time.Second
	// A send that starts later could be cut off with an unknown outcome.
	sendRoom  = 5 * time.Second
	lateAfter = 2 * time.Minute
	// maxText stays under Telegram's 4096 characters; bytes never count fewer.
	maxText = 3800
)

type keyboard struct {
	Rows [][]key `json:"inline_keyboard"`
}
type key struct {
	Text string `json:"text"`
	URL  string `json:"url,omitempty"`
	Data string `json:"callback_data,omitempty"`
}
type outgoing struct {
	ChatID    int64  `json:"chat_id"`
	MessageID int64  `json:"message_id,omitempty"`
	Text      string `json:"text"`
	ParseMode string `json:"parse_mode"`
	Preview   struct {
		Disabled bool `json:"is_disabled"`
	} `json:"link_preview_options"`
	Markup *keyboard `json:"reply_markup,omitempty"`
}

func (b *Bot) format(m Message) (outgoing, error) {
	out := outgoing{ChatID: b.chat.Load(), ParseMode: "HTML"}
	out.Preview.Disabled = true
	var text strings.Builder
	text.WriteString("<b>" + html.EscapeString(m.Title) + "</b>")
	size := len(m.Title)
	for _, line := range m.Lines {
		if size += len(line) + 1; size > maxText {
			text.WriteString("\n…")
			break
		}
		text.WriteString("\n" + html.EscapeString(line))
	}
	out.Text = text.String()
	var rows [][]key
	for _, row := range m.Buttons {
		keys := make([]key, 0, len(row))
		for _, button := range row {
			keys = append(keys, key{Text: button.Label, Data: button.Data})
		}
		rows = append(rows, keys)
	}
	if m.Link != nil {
		address, err := b.link(m.Link.Path)
		if err != nil {
			return outgoing{}, errors.New("telegram link invalid")
		}
		rows = append(rows, []key{{Text: m.Link.Label, URL: address}})
	}
	if rows != nil {
		out.Markup = &keyboard{rows}
	}
	return out, nil
}

func (b *Bot) send(ctx context.Context, m Message) error {
	out, err := b.format(m)
	if err != nil {
		return err
	}
	return b.chatCall(ctx, "sendMessage", func(chat int64) any { out.ChatID = chat; return out })
}

// chatCall calls a method for the chat, and once more when Telegram answers
// that the group has a new number. Every worker learns that again, because the
// settings keep the old one until somebody changes them.
func (b *Bot) chatCall(ctx context.Context, method string, in func(chat int64) any) error {
	err := b.client.call(ctx, sendLimit, method, in(b.chat.Load()), nil)
	var failed *callError
	if errors.As(err, &failed) && b.moved(ctx, failed.movedTo) {
		return b.client.call(ctx, sendLimit, method, in(b.chat.Load()), nil)
	}
	return err
}

// moved follows a group to its new number and reports whether there is one.
func (b *Bot) moved(ctx context.Context, to int64) bool {
	if to >= 0 || b.cfg.ChatID > 0 {
		return false
	}
	if b.chat.Swap(to) != to {
		b.logger.WarnContext(ctx, "telegram group has a new number: change TELEGRAM_CHAT_ID")
	}
	return true
}

type due struct {
	jobs    []*jobs.Job
	kind    Kind
	at      time.Time
	message Message
}

// deliver sends the alerts that are due and returns how long to wait. A failed
// send goes back to the queue, whose retry window for alerts is about three hours.
func (b *Bot) deliver(parent context.Context) time.Duration {
	// A stopping worker finishes the message it is sending, so that its outcome is known.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(parent), batchLimit)
	defer cancel()
	lastSend := time.Now().Add(batchLimit - sendRoom)
	claimed := b.claim(parent)
	if len(claimed) == 0 {
		return time.Second
	}
	until, err := b.paused(ctx)
	if err != nil {
		b.logger.ErrorContext(ctx, "telegram pause not read")
		b.finish(ctx, claimed, false)
		return 5 * time.Second
	}
	rendering, stopRendering := context.WithTimeout(ctx, renderLimit)
	defer stopRendering()
	var messages, urgent, ordinary []due
	for _, job := range claimed {
		one, renderErr := b.render(rendering, job, !until.IsZero())
		if renderErr != nil {
			b.logger.ErrorContext(ctx, "telegram alert not rendered", "job_id", job.ID)
		}
		switch {
		case renderErr != nil || one.message.Title == "":
			b.finish(ctx, one.jobs, renderErr == nil)
		case one.kind.Alone:
			messages = append(messages, one)
		case one.kind.Urgent:
			urgent = append(urgent, one)
		default:
			ordinary = append(ordinary, one)
		}
	}
	messages = append(messages, b.group(urgent, "Needs you: %d things")...)
	messages = append(messages, b.group(ordinary, "%d alerts")...)
	var failure error
	for _, one := range messages {
		if failure != nil || parent.Err() != nil || time.Now().After(lastSend) {
			b.finish(ctx, one.jobs, false)
			continue
		}
		sendErr := b.send(ctx, one.message)
		b.logFailure(context.WithoutCancel(ctx), sendErr, "job_id", one.jobs[0].ID) // Also when the batch ran out of time.
		b.finish(ctx, one.jobs, sendErr == nil || one.kind.Once && uncertain(sendErr))
		if !refused(sendErr) {
			failure = sendErr
		}
	}
	if failure != nil {
		return max(5*time.Second, retryAfter(failure))
	}
	if b.chat.Load() < 0 {
		return 3 * time.Second // Telegram allows 20 messages a minute in a group; this also collects more into one message.
	}
	return time.Second // Telegram allows about one message a second in a chat.
}

// group makes one message of more than three alerts, the oldest first: after
// an outage the queue's own order follows the retries.
func (b *Bot) group(alerts []due, title string) []due {
	slices.SortStableFunc(alerts, func(one, other due) int { return one.at.Compare(other.at) })
	if len(alerts) <= groupAbove {
		for i := range alerts {
			if time.Since(alerts[i].at) > lateAfter {
				alerts[i].message.Lines = append(alerts[i].message.Lines, "Happened at "+clock(alerts[i].at))
			}
		}
		return alerts
	}
	whole := due{message: Message{Title: fmt.Sprintf(title, len(alerts))}}
	if _, ok := b.command("todo"); ok && alerts[0].kind.Urgent {
		whole.message.Buttons = [][]Button{{{"Show what is waiting", "+todo"}}}
	} else {
		whole.message.Link = &Link{"Open overview", "/admin"}
	}
	for _, one := range alerts {
		whole.jobs = append(whole.jobs, one.jobs...)
		whole.message.Lines = append(whole.message.Lines, clock(one.at)+"  "+shortLine(one.message))
	}
	return []due{whole}
}

func (b *Bot) claim(ctx context.Context) (claimed []*jobs.Job) {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	for len(claimed) < batchSize {
		job, err := b.store.Claim(ctx, jobs.TelegramAlert)
		if err != nil && ctx.Err() == nil {
			b.logger.ErrorContext(ctx, "telegram alerts not claimed")
		}
		if err != nil || job == nil {
			break
		}
		claimed = append(claimed, job)
	}
	return claimed
}

// render returns an empty message for an alert that must not be sent.
func (b *Bot) render(ctx context.Context, job *jobs.Job, paused bool) (one due, err error) {
	ctx, cancel := context.WithTimeout(ctx, alertLimit)
	defer cancel()
	one.jobs = []*jobs.Job{job}
	defer func() {
		if recover() != nil {
			err = errors.New("telegram alert panicked")
		}
	}()
	var stored alert
	if json.Unmarshal(job.Payload, &stored) != nil {
		return one, errors.New("telegram alert payload invalid")
	}
	kind, ok := b.kind(stored.Kind)
	if !ok {
		return one, errors.New("telegram alert kind unknown")
	}
	one.kind, one.at = kind, stored.At
	if paused && !kind.Unmutable {
		return one, nil
	}
	on, err := b.KindOn(ctx, kind.Name)
	if err != nil || !on {
		return one, err
	}
	if kind.Once && job.Attempts > 1 {
		abandoned, readErr := b.abandoned(ctx, job)
		if readErr != nil || abandoned {
			return one, readErr
		}
	}
	one.message, err = kind.Render(ctx, Event{ID: stored.ID, At: stored.At, Data: stored.Data})
	return one, err
}

// abandoned reports that an earlier attempt ended without a known outcome: the
// worker died while it held the alert, perhaps after Telegram accepted it.
func (b *Bot) abandoned(ctx context.Context, job *jobs.Job) (bool, error) {
	var count int
	err := b.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM job_attempts WHERE job_id=? AND outcome='lease_expired'", job.ID).Scan(&count)
	return count > 0, err
}

// finish acknowledges jobs even when the batch ran out of time, so that a
// delivered alert is not sent again.
func (b *Bot) finish(ctx context.Context, done []*jobs.Job, ok bool) {
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
	defer cancel()
	for _, job := range done {
		acknowledge := b.store.Fail
		if ok {
			acknowledge = b.store.Complete
		}
		if err := acknowledge(ctx, job); err != nil {
			b.logger.ErrorContext(ctx, "telegram alert not acknowledged", "job_id", job.ID)
		}
	}
}

func uncertain(err error) bool {
	var failed *callError
	return errors.As(err, &failed) && failed.uncertain
}

func retryAfter(err error) time.Duration {
	var failed *callError
	if errors.As(err, &failed) && failed.code == http.StatusTooManyRequests {
		return failed.retryAfter
	}
	return 0
}

// refused reports that only this message is at fault: others can still be sent.
func refused(err error) bool {
	var failed *callError
	return !errors.As(err, &failed) || failed.code == http.StatusBadRequest
}
