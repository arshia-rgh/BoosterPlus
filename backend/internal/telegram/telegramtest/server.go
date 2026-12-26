// Package telegramtest is a fake Telegram server for tests. No test may reach
// the real one.
package telegramtest

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram"
)

// Owner is the made-up private chat of the configured owner.
const Owner = int64(700000001)

// Token is made up and only this fake server accepts it.
var Token = "100000001:" + strings.Repeat("Synthetic-", 4)

// Sent is one message Telegram accepted: a new one, or an edited one.
type Sent struct {
	Method    string
	ChatID    int64  `json:"chat_id"`
	MessageID int64  `json:"message_id"`
	Text      string `json:"text"`
	ParseMode string `json:"parse_mode"`
	Markup    struct {
		Rows [][]struct {
			Text string `json:"text"`
			URL  string `json:"url"`
			Data string `json:"callback_data"`
		} `json:"inline_keyboard"`
	} `json:"reply_markup"`
}

// MenuEntry is one command in the menu of the owner's chat.
type MenuEntry struct{ Command, Description string }

// Server records what the bot sends and hands it what people write.
type Server struct {
	http    *httptest.Server
	mu      sync.Mutex
	updates []map[string]any
	offset  int
	sent    []Sent
	menu    []MenuEntry
	calls   map[string]int
	fail    map[string]failure
}
type failure struct{ status, retryAfter int }

// Hang as a status accepts the request and never answers it; Slow answers it
// well, but a second late.
const (
	Hang = -1
	Slow = -2
)

// New starts a server that stops with the test.
func New(t testing.TB) *Server {
	t.Helper()
	s := &Server{calls: map[string]int{}, fail: map[string]failure{}}
	s.http = httptest.NewServer(http.HandlerFunc(s.serve))
	t.Cleanup(s.http.Close)
	return s
}

// Config points a bot at this server.
func (s *Server) Config() *telegram.Config {
	return &telegram.Config{Token: Token, ChatID: Owner, API: s.http.URL}
}

// Fail makes a method answer with a status until it is called with 0.
func (s *Server) Fail(method string, status, retryAfter int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.fail[method] = failure{status, retryAfter}
}

// Say sends the bot a text from a person's private chat.
func (s *Server) Say(person int64, text string) { s.SayIn(person, "private", person, text) }

// SayIn sends the bot a text from any chat.
func (s *Server) SayIn(chat int64, kind string, person int64, text string) {
	s.update("message", map[string]any{"message_id": 1, "chat": map[string]any{"id": chat, "type": kind}, "from": map[string]any{"id": person}, "text": text})
}

// Press presses a button on a message in the owner's chat.
func (s *Server) Press(person, message int64, data string) {
	s.update("callback_query", map[string]any{"id": "press", "from": map[string]any{"id": person}, "data": data, "message": map[string]any{"message_id": message, "chat": map[string]any{"id": Owner, "type": "private"}}})
}

func (s *Server) update(field string, value any) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.updates = append(s.updates, map[string]any{"update_id": len(s.updates) + 1, field: value})
}

// Sent returns the accepted messages in order.
func (s *Server) Sent() []Sent {
	s.mu.Lock()
	defer s.mu.Unlock()
	return append([]Sent(nil), s.sent...)
}

// Menu returns the owner's command menu.
func (s *Server) Menu() []MenuEntry {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.menu
}

// Calls counts the requests to a method, refused ones included.
func (s *Server) Calls(method string) int {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.calls[method]
}

func (s *Server) serve(w http.ResponseWriter, r *http.Request) {
	method, ok := strings.CutPrefix(r.URL.Path, "/bot"+Token+"/")
	if !ok || r.Method != http.MethodPost {
		answer(w, http.StatusUnauthorized, map[string]any{"ok": false})
		return
	}
	var body json.RawMessage
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		answer(w, http.StatusBadRequest, map[string]any{"ok": false})
		return
	}
	s.mu.Lock()
	s.calls[method]++
	broken := s.fail[method]
	s.mu.Unlock()
	switch broken.status {
	case Hang:
		<-r.Context().Done()
		return
	case Slow:
		time.Sleep(time.Second)
	case 0:
	default:
		answer(w, broken.status, map[string]any{"ok": false, "error_code": broken.status, "parameters": map[string]any{"retry_after": broken.retryAfter}})
		return
	}
	var result any = true
	switch method {
	case "getUpdates":
		var in struct {
			Offset int `json:"offset"`
		}
		if json.Unmarshal(body, &in) != nil {
			answer(w, http.StatusBadRequest, map[string]any{"ok": false})
			return
		}
		result = s.waiting(in.Offset)
	case "setMyCommands":
		var in struct {
			Commands []MenuEntry `json:"commands"`
			Scope    struct {
				Type   string `json:"type"`
				ChatID int64  `json:"chat_id"`
			} `json:"scope"`
		}
		if json.Unmarshal(body, &in) != nil || in.Scope.Type != "chat" || in.Scope.ChatID != Owner {
			answer(w, http.StatusBadRequest, map[string]any{"ok": false})
			return
		}
		s.mu.Lock()
		s.menu = in.Commands
		s.mu.Unlock()
	case "sendMessage", "editMessageText":
		message := Sent{Method: method}
		if json.Unmarshal(body, &message) != nil || message.Text == "" {
			answer(w, http.StatusBadRequest, map[string]any{"ok": false})
			return
		}
		if refusal := s.accept(message); refusal != "" {
			answer(w, http.StatusBadRequest, map[string]any{"ok": false, "error_code": http.StatusBadRequest, "description": refusal})
			return
		}
	}
	answer(w, http.StatusOK, map[string]any{"ok": true, "result": result})
}

// accept records a message, or refuses it the way Telegram does.
func (s *Server) accept(message Sent) (refusal string) {
	for _, row := range message.Markup.Rows {
		for _, button := range row {
			if len(button.Data) > 64 {
				return "Bad Request: BUTTON_DATA_INVALID"
			}
		}
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := len(s.sent) - 1; i >= 0 && message.Method == "editMessageText"; i-- {
		if s.sent[i].MessageID == message.MessageID {
			if reflect.DeepEqual(s.sent[i], message) {
				return "Bad Request: message is not modified: specified new message content and reply markup are exactly the same"
			}
			break
		}
	}
	s.sent = append(s.sent, message)
	return ""
}

// waiting is a short long poll: it answers within 50 ms. As with Telegram, an
// offset confirms the updates before it for good.
func (s *Server) waiting(offset int) []map[string]any {
	for range 5 {
		s.mu.Lock()
		s.offset = max(s.offset, offset, 1)
		if from := s.offset - 1; from < len(s.updates) {
			updates := append([]map[string]any(nil), s.updates[from:]...)
			s.mu.Unlock()
			return updates
		}
		s.mu.Unlock()
		time.Sleep(10 * time.Millisecond)
	}
	return []map[string]any{}
}

func answer(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(body); err != nil {
		return // The bot closed the connection.
	}
}
