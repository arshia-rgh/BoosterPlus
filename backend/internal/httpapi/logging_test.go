package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/go-sql-driver/mysql"
)

func logLines(t *testing.T, logs *bytes.Buffer) []map[string]any {
	t.Helper()
	var rows []map[string]any
	for _, line := range strings.Split(strings.TrimSpace(logs.String()), "\n") {
		row := map[string]any{}
		if err := json.Unmarshal([]byte(line), &row); err != nil {
			t.Fatal(err, line)
		}
		rows = append(rows, row)
	}
	return rows
}

func TestServerErrorLoggedOnceWithRouteAndClass(t *testing.T) {
	for _, scenario := range []struct {
		cause error
		class string
	}{
		{fmt.Errorf("load secret-marker: %w", &mysql.MySQLError{Number: 9007, Message: "secret-marker"}), "mysql_9007"},
		{fmt.Errorf("secret-marker: %w", context.Canceled), "canceled"},
		{fmt.Errorf("secret-marker"), "other:*errors.errorString"},
		{nil, "unreported"},
	} {
		t.Run(scenario.class, func(t *testing.T) {
			var logs bytes.Buffer
			handler := New(func(context.Context) error { return nil }, slog.New(slog.NewJSONHandler(&logs, nil)), false, func(mux *http.ServeMux) {
				mux.HandleFunc("POST /api/v1/things/{id}", func(w http.ResponseWriter, r *http.Request) {
					Portal(r.Context(), "admin")
					if scenario.cause != nil {
						Fail(r.Context(), scenario.cause)
					}
					w.WriteHeader(http.StatusInternalServerError)
				})
			})
			request := httptest.NewRequestWithContext(t.Context(), http.MethodPost, "/api/v1/things/secret-marker?token=secret-marker", strings.NewReader(`{"email":"secret-marker"}`))
			request.AddCookie(&http.Cookie{Name: "session", Value: "secret-marker", Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode})
			recorder := httptest.NewRecorder()
			handler.ServeHTTP(recorder, request)
			if strings.Contains(logs.String(), "secret-marker") {
				t.Fatal("private data logged", logs.String())
			}
			var failures []map[string]any
			var completed map[string]any
			for _, row := range logLines(t, &logs) {
				switch row["msg"] {
				case "request failed":
					failures = append(failures, row)
				case "request completed":
					completed = row
				}
			}
			if len(failures) != 1 {
				t.Fatal("want one failure line", logs.String())
			}
			failure := failures[0]
			if failure["level"] != "ERROR" || failure["request_id"] != recorder.Header().Get("X-Request-ID") || failure["route"] != "POST /api/v1/things/{id}" || failure["portal"] != "admin" || failure["error_class"] != scenario.class || failure["status"] != float64(500) {
				t.Fatal(failure)
			}
			if completed["route"] != "POST /api/v1/things/{id}" || completed["portal"] != "admin" {
				t.Fatal("access line lacks route or portal", completed)
			}
		})
	}
}

func TestClientErrorsAndRejectionsAreNotServerFailures(t *testing.T) {
	var logs bytes.Buffer
	handler := New(func(context.Context) error { return nil }, slog.New(slog.NewJSONHandler(&logs, nil)), false, func(mux *http.ServeMux) {
		mux.HandleFunc("POST /api/v1/webhooks/test", func(w http.ResponseWriter, r *http.Request) {
			Fail(r.Context(), fmt.Errorf("secret-marker"))
			Reject(r.Context(), "signature")
			w.WriteHeader(http.StatusBadRequest)
		})
	})
	handler.ServeHTTP(httptest.NewRecorder(), httptest.NewRequestWithContext(t.Context(), http.MethodPost, "/api/v1/webhooks/test", strings.NewReader("secret-marker")))
	text := logs.String()
	if strings.Contains(text, "request failed") || strings.Contains(text, "secret-marker") || !strings.Contains(text, `"msg":"webhook rejected"`) || !strings.Contains(text, `"reason":"signature"`) {
		t.Fatal(text)
	}
}

func TestClassFollowsJoinedErrors(t *testing.T) {
	joined := errors.Join(fmt.Errorf("secret-marker: %w", &json.SyntaxError{}), errors.New("rollback"))
	if got := Class(joined); got != "other:*json.SyntaxError" {
		t.Fatal(got)
	}
	if got := Class(errors.Join(errors.New("x"), &mysql.MySQLError{Number: 1146})); got != "mysql_1146" {
		t.Fatal(got)
	}
}
