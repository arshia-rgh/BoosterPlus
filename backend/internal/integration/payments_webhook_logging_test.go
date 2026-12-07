//go:build integration

package integration

import (
	"bytes"
	"context"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/httpapi"
)

// A refused NOWPayments callback is logged with a fixed reason and its route,
// never with its payload or signature; a store failure also logs its class.
func TestNowPaymentsWebhookRejectionsAreLogged(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	var logs bytes.Buffer
	handler := httpapi.New(f.base.auth.db.PingContext, slog.New(slog.NewJSONHandler(&logs, nil)), false, f.base.auth.service.Register, f.store.Register)
	body, sig := paymentSignal(t, "318")
	webhook := func(signatures ...string) int {
		r := httptest.NewRequestWithContext(ctx, http.MethodPost, "/api/v1/webhooks/payments/nowpayments", bytes.NewReader(body))
		r.Header.Set("Content-Type", "application/json")
		for _, value := range signatures {
			r.Header.Add("X-Nowpayments-Sig", value)
		}
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		return w.Code
	}
	if code := webhook(sig, sig); code != http.StatusBadRequest || !strings.Contains(logs.String(), `"reason":"signature"`) || strings.Contains(logs.String(), `"msg":"request failed"`) {
		t.Fatal("signature rejection not logged", code, logs.String())
	}
	oversized := httptest.NewRequestWithContext(ctx, http.MethodPost, "/api/v1/webhooks/payments/nowpayments", strings.NewReader(strings.Repeat("x", 300<<10)))
	oversized.Header.Set("X-Nowpayments-Sig", sig)
	logs.Reset()
	recorder := httptest.NewRecorder()
	handler.ServeHTTP(recorder, oversized)
	if recorder.Code != http.StatusBadRequest || !strings.Contains(logs.String(), `"reason":"body"`) {
		t.Fatal("oversized callback not logged as a body rejection", recorder.Code, logs.String())
	}
	if _, err := f.base.auth.db.ExecContext(ctx, "RENAME TABLE payment_signals TO payment_signals_unavailable"); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, e := f.base.auth.db.ExecContext(context.WithoutCancel(ctx), "RENAME TABLE payment_signals_unavailable TO payment_signals"); e != nil {
			t.Error(e)
		}
	})
	if code := webhook(sig); code != http.StatusServiceUnavailable {
		t.Fatal("unpersisted inbox acknowledged", code)
	}
	for _, want := range []string{`"msg":"webhook rejected"`, `"reason":"store"`, `"route":"POST /api/v1/webhooks/payments/nowpayments"`, `"msg":"request failed"`, `"error_class":"mysql_1146"`} {
		if !strings.Contains(logs.String(), want) {
			t.Fatal("missing", want, logs.String())
		}
	}
	if strings.Contains(logs.String(), sig) || strings.Contains(logs.String(), `"payment_id"`) || strings.Contains(logs.String(), "payment_signals") {
		t.Fatal("webhook signature, payload or SQL text logged", logs.String())
	}
}
