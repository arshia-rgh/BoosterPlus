// Package httpapi provides bounded HTTP transport and operational endpoints.
package httpapi

import (
	"context"
	"crypto/rand"
	"database/sql"
	"database/sql/driver"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"runtime/debug"
	"strconv"
	"strings"
	"time"

	"github.com/go-sql-driver/mysql"
)

// Ready checks critical dependencies without changing application state.
type Ready func(context.Context) error

// New builds the API. Business routes are added in their implementation phases.
func New(ready Ready, logger *slog.Logger, production bool, register ...func(*http.ServeMux)) http.Handler {
	mux := http.NewServeMux()
	for _, routes := range register {
		routes(mux)
	}
	mux.HandleFunc("GET /health/live", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(r.Context(), logger, w, http.StatusOK, map[string]string{"status": "ok"})
	})
	mux.HandleFunc("GET /health/ready", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := ready(ctx); err != nil {
			writeJSON(ctx, logger, w, http.StatusServiceUnavailable, map[string]string{"status": "not_ready"})
			return
		}
		writeJSON(ctx, logger, w, http.StatusOK, map[string]string{"status": "ok"})
	})
	mux.HandleFunc("GET /api/v1/status", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(r.Context(), logger, w, http.StatusOK, map[string]string{"service": "booster-plus", "release": "0.1.0", "catalog": "prelaunch"})
	})
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/health/live", "/health/ready", "/api/v1/status":
			w.Header().Set("Allow", "GET, HEAD")
			problem(r.Context(), logger, w, http.StatusMethodNotAllowed, "Method not allowed")
		default:
			problem(r.Context(), logger, w, http.StatusNotFound, "Not found")
		}
	})
	return security(mux, logger, production)
}

type response struct {
	http.ResponseWriter
	status int
}

func (w *response) WriteHeader(status int) {
	if w.status == 0 {
		w.status = status
		w.ResponseWriter.WriteHeader(status)
	}
}
func (w *response) Write(data []byte) (int, error) {
	if w.status == 0 {
		w.WriteHeader(http.StatusOK)
	}
	return w.ResponseWriter.Write(data)
}
func (w *response) Unwrap() http.ResponseWriter { return w.ResponseWriter }

// outcome is what handlers report about a request for its single log line.
type outcome struct {
	portal, rejected string
	cause            error
}

type outcomeKey struct{}

func outcomeOf(ctx context.Context) *outcome {
	o, ok := ctx.Value(outcomeKey{}).(*outcome)
	if !ok || o == nil {
		return &outcome{}
	}
	return o
}

// Fail records why a request failed. The access middleware logs its class once
// when the response status is 500 or above; the error text is never logged.
func Fail(ctx context.Context, err error) {
	if o := outcomeOf(ctx); o.cause == nil {
		o.cause = err
	}
}

// Portal records the audience (customer, admin or booster) for the access line.
func Portal(ctx context.Context, portal string) { outcomeOf(ctx).portal = portal }

// Reject records why a provider callback was refused, as a short fixed reason
// such as "signature" or "store". The middleware logs it once; never pass
// request bodies, headers or signatures.
func Reject(ctx context.Context, reason string) { outcomeOf(ctx).rejected = reason }

// Class maps an error to a bounded, data-free label: driver messages can carry
// SQL text or personal data, so only error numbers and Go type names are used.
func Class(err error) string {
	var mysqlErr *mysql.MySQLError
	var netErr net.Error
	switch {
	case err == nil:
		return "unreported"
	case errors.Is(err, context.Canceled):
		return "canceled"
	case errors.Is(err, context.DeadlineExceeded):
		return "deadline"
	case errors.As(err, &mysqlErr):
		return "mysql_" + strconv.Itoa(int(mysqlErr.Number))
	case errors.Is(err, driver.ErrBadConn), errors.Is(err, mysql.ErrInvalidConn), errors.Is(err, sql.ErrConnDone):
		return "db_connection"
	case errors.Is(err, sql.ErrTxDone):
		return "db_tx_done"
	case errors.As(err, &netErr) && netErr.Timeout():
		return "net_timeout"
	case errors.As(err, &netErr):
		return "net"
	}
	for {
		// errors.Join hides its members from errors.Unwrap; follow the first (Join drops nils).
		if joined, ok := err.(interface{ Unwrap() []error }); ok && len(joined.Unwrap()) > 0 {
			err = joined.Unwrap()[0]
		} else if next := errors.Unwrap(err); next != nil {
			err = next
		} else {
			return fmt.Sprintf("other:%T", err)
		}
	}
}

func security(next http.Handler, logger *slog.Logger, production bool) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		result := &outcome{}
		// The mux sets r.Pattern on this request, so the deferred log sees the route.
		r = r.WithContext(context.WithValue(ctx, outcomeKey{}, result))
		started := time.Now()
		requestID := rand.Text()
		w.Header().Set("X-Request-ID", requestID)
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		if production {
			w.Header().Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
		}
		wrapped := &response{ResponseWriter: w}
		defer func() {
			fields := []any{"request_id", requestID, "method", r.Method, "route", r.Pattern, "portal", result.portal}
			if value := recover(); value != nil {
				// The panic value may hold request data; its type and the stack do not.
				logger.ErrorContext(ctx, "request panic", append(fields, "panic_type", fmt.Sprintf("%T", value), "stack", trimmedStack())...)
				if wrapped.status == 0 {
					problem(ctx, logger, wrapped, http.StatusInternalServerError, "Internal server error")
				}
			} else if wrapped.status >= http.StatusInternalServerError {
				logger.ErrorContext(ctx, "request failed", append(fields, "status", wrapped.status, "error_class", Class(result.cause))...)
			}
			if result.rejected != "" {
				logger.WarnContext(ctx, "webhook rejected", append(fields, "status", wrapped.status, "reason", result.rejected)...)
			}
			logger.InfoContext(ctx, "request completed", append(fields, "status", wrapped.status, "duration_ms", time.Since(started).Milliseconds())...)
		}()
		limit := int64(1 << 20)
		if r.Method == http.MethodPut && (strings.HasPrefix(r.URL.Path, "/api/v1/media/") || strings.HasPrefix(r.URL.Path, "/api/v1/admin/media/") || strings.HasPrefix(r.URL.Path, "/api/v1/admin/artwork/")) && strings.HasSuffix(r.URL.Path, "/bytes") {
			limit = 4 << 20
		}
		r.Body = http.MaxBytesReader(w, r.Body, limit)
		next.ServeHTTP(wrapped, r)
	})
}

// trimmedStack keeps the frames nearest the panic and drops the goroutine header.
func trimmedStack() string {
	stack := string(debug.Stack())
	if _, rest, ok := strings.Cut(stack, "\n"); ok {
		stack = rest
	}
	if len(stack) > 4096 {
		stack = stack[:4096]
	}
	return stack
}

func writeJSON(ctx context.Context, logger *slog.Logger, w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		logger.ErrorContext(ctx, "response write failed")
	}
}

func problem(ctx context.Context, logger *slog.Logger, w http.ResponseWriter, status int, title string) {
	w.Header().Set("Content-Type", "application/problem+json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(map[string]any{"type": "about:blank", "title": title, "status": status}); err != nil {
		logger.ErrorContext(ctx, "problem response write failed")
	}
}
