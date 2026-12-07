package identity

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
)

// An unmapped handler error becomes a 500 whose class, route and request ID are
// logged once at the API boundary, without the error text, body or cookies.
func TestUnknownHandlerErrorIsLoggedAtBoundary(t *testing.T) {
	var logs bytes.Buffer
	handler := httpapi.New(func(context.Context) error { return nil }, slog.New(slog.NewJSONHandler(&logs, nil)), false, func(mux *http.ServeMux) {
		mux.HandleFunc("POST /api/v1/orders/{id}", func(w http.ResponseWriter, r *http.Request) {
			respondError(w, r, errors.New("secret-marker"))
		})
	})
	request := httptest.NewRequestWithContext(t.Context(), http.MethodPost, "/api/v1/orders/secret-marker", strings.NewReader(`{"email":"secret-marker"}`))
	request.AddCookie(&http.Cookie{Name: "bp-customer-session", Value: "secret-marker", Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode})
	recorder := httptest.NewRecorder()
	handler.ServeHTTP(recorder, request)
	text := logs.String()
	if recorder.Code != http.StatusInternalServerError || strings.Contains(text, "secret-marker") || strings.Count(text, `"msg":"request failed"`) != 1 {
		t.Fatal(recorder.Code, text)
	}
	for _, want := range []string{`"level":"ERROR"`, `"request_id":"` + recorder.Header().Get("X-Request-ID") + `"`, `"route":"POST /api/v1/orders/{id}"`, `"error_class":"other:*errors.errorString"`} {
		if !strings.Contains(text, want) {
			t.Fatal("missing", want, text)
		}
	}
}
