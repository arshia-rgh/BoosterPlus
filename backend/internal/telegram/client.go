package telegram

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptrace"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"sync/atomic"
	"time"
)

const (
	pollSeconds = 50
	pollLimit   = (pollSeconds + 10) * time.Second
	sendLimit   = 10 * time.Second
	maxResponse = 4 << 20
)

var tokenPattern = regexp.MustCompile(`^[0-9]{6,16}:[A-Za-z0-9_-]{30,64}$`)

// Config holds the bot's secret token, the one chat it sends to and answers in,
// and the one person it answers. Never log this value.
type Config struct {
	Token   string
	ChatID  int64 // a group's number is negative
	OwnerID int64 // in a private chat the same as ChatID
	// API is Telegram's address or a relay's; empty means Telegram's.
	API string
}

// NewConfig validates the settings without repeating any in an error. No token
// and no chat means no bot. A group needs the owner's own number, or everybody
// in it could ask. An api address must be https without credentials: the token
// travels through it.
func NewConfig(token, chat, owner, api string) (*Config, error) {
	if token == "" && chat == "" {
		return nil, nil
	}
	id, err := strconv.ParseInt(chat, 10, 64)
	if err != nil || id == 0 || !tokenPattern.MatchString(token) {
		return nil, errors.New("TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID must be a bot token and a chat id, or both empty")
	}
	ownerID := id
	if id < 0 || owner != "" {
		ownerID, err = strconv.ParseInt(owner, 10, 64)
	}
	if err != nil || ownerID <= 0 || id > 0 && ownerID != id {
		return nil, errors.New("TELEGRAM_OWNER_ID must be the owner's own Telegram number, which a group needs; with a private chat it is the chat id or empty")
	}
	if api != "" {
		address, parseErr := url.Parse(api)
		if parseErr != nil || address.Scheme != "https" || address.Hostname() == "" || address.User != nil || strings.ContainsAny(api, "?#") {
			return nil, errors.New("TELEGRAM_API_URL must be an https address without credentials, or empty")
		}
	}
	return &Config{Token: token, ChatID: id, OwnerID: ownerID, API: strings.TrimRight(api, "/")}, nil
}

// callError says which method failed and how. Telegram puts the token in the
// request address, so a transport error must never be wrapped here.
type callError struct {
	method     string
	code       int   // 0: no answer
	uncertain  bool  // the request left, but its outcome is unknown
	unchanged  bool  // an edited message already said this
	movedTo    int64 // the group's new number, after Telegram made it a supergroup
	retryAfter time.Duration
}

func (e *callError) Error() string {
	return fmt.Sprintf("telegram %s failed with code %d", e.method, e.code)
}

type client struct {
	base string
	http *http.Client
}

func newClient(cfg Config) *client {
	api := cfg.API
	if api == "" {
		api = "https://api.telegram.org"
	}
	return &client{base: api + "/bot" + cfg.Token + "/", http: &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
}

func (c *client) call(ctx context.Context, limit time.Duration, method string, in, out any) (result error) {
	ctx, cancel := context.WithTimeout(ctx, limit)
	defer cancel()
	failed := &callError{method: method}
	body, err := json.Marshal(in)
	if err != nil {
		return failed
	}
	var sent atomic.Bool
	ctx = httptrace.WithClientTrace(ctx, &httptrace.ClientTrace{WroteHeaders: func() { sent.Store(true) }})
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, c.base+method, bytes.NewReader(body))
	if err != nil {
		return failed
	}
	request.Header.Set("Content-Type", "application/json")
	response, err := c.http.Do(request)
	if err != nil {
		failed.uncertain = sent.Load()
		return failed
	}
	defer func() {
		if response.Body.Close() != nil && result == nil {
			result = failed
		}
	}()
	failed.code = response.StatusCode
	var answer struct {
		OK          bool            `json:"ok"`
		Result      json.RawMessage `json:"result"`
		Description string          `json:"description"`
		Parameters  struct {
			RetryAfter int64 `json:"retry_after"`
			MovedTo    int64 `json:"migrate_to_chat_id"`
		} `json:"parameters"`
	}
	decodeErr := json.NewDecoder(io.LimitReader(response.Body, maxResponse)).Decode(&answer)
	failed.retryAfter = time.Duration(min(max(answer.Parameters.RetryAfter, 0), 3600)) * time.Second
	failed.movedTo = answer.Parameters.MovedTo
	failed.unchanged = strings.Contains(answer.Description, "message is not modified")
	failed.uncertain = decodeErr != nil && response.StatusCode == http.StatusOK
	if decodeErr != nil || response.StatusCode != http.StatusOK || !answer.OK {
		return failed
	}
	if out != nil && json.Unmarshal(answer.Result, out) != nil {
		return failed
	}
	return nil
}
