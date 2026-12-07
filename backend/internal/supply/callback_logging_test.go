package supply

import (
	"bytes"
	"context"
	"errors"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/httpapi"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// Refused supplier callbacks log a fixed reason; never the payload or signature.
func TestSupplierCallbackRejectionsAreLogged(t *testing.T) {
	for _, row := range []struct {
		reason, content, body string
		result                error
		status                int
	}{
		{"media_type", "text/plain", `{}`, nil, 415},
		{"body", "application/json", strings.Repeat("x", 300<<10), nil, 413},
		{"signature", "application/json", `{"secret":"private-marker"}`, suppliers.ErrSignature, 403},
		{"evidence", "application/json", `{"secret":"private-marker"}`, suppliers.ErrEvidence, 422},
		{"store", "application/json", `{"secret":"private-marker"}`, errors.New("private-marker"), 503},
	} {
		t.Run(row.reason, func(t *testing.T) {
			var logs bytes.Buffer
			handler := httpapi.New(func(context.Context) error { return nil }, slog.New(slog.NewJSONHandler(&logs, nil)), false, func(mux *http.ServeMux) {
				mux.HandleFunc("POST /api/v1/webhooks/suppliers/test", statusCallback(func(context.Context, []byte, []string) error { return row.result }))
			})
			r := httptest.NewRequestWithContext(t.Context(), http.MethodPost, "/api/v1/webhooks/suppliers/test", strings.NewReader(row.body))
			r.Header.Set("Content-Type", row.content)
			r.Header.Set("Sign", "private-marker")
			w := httptest.NewRecorder()
			handler.ServeHTTP(w, r)
			text := logs.String()
			if w.Code != row.status || !strings.Contains(text, `"msg":"webhook rejected"`) || !strings.Contains(text, `"reason":"`+row.reason+`"`) || strings.Contains(text, "private-marker") {
				t.Fatal(w.Code, text)
			}
			if failed := strings.Contains(text, `"msg":"request failed"`); failed != (row.status >= 500) {
				t.Fatal("server failure line mismatch", text)
			}
		})
	}
}
