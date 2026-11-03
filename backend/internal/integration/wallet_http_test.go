//go:build integration

package integration

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/santhosh-tekuri/jsonschema/v6"

	"github.com/arshia-rgh/BoosterPlus/backend/api"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
)

func TestWalletHTTPAuthorityAndFundingContract(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	policyID := publishWalletPolicy(t, f)
	token, _ := f.base.auth.login(t, "wallet-http@example.test")
	mux := http.NewServeMux()
	f.base.auth.service.Register(mux)
	f.store.Register(mux)
	cookie := &http.Cookie{Name: "bp-customer-session", Value: token, Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode}
	sessionReq := httptest.NewRequestWithContext(ctx, http.MethodGet, "/api/v1/auth/session", nil)
	sessionReq.AddCookie(cookie)
	boot := httptest.NewRecorder()
	mux.ServeHTTP(boot, sessionReq)
	var session struct {
		CSRF string `json:"csrf_token"`
	}
	if err := json.Unmarshal(boot.Body.Bytes(), &session); err != nil || session.CSRF == "" {
		t.Fatal("session bootstrap", err)
	}
	res := boot.Result()
	cookies := append(res.Cookies(), cookie)
	if err := res.Body.Close(); err != nil {
		t.Fatal(err)
	}
	call := func(method, path, origin, csrf, body string) *httptest.ResponseRecorder {
		req := httptest.NewRequestWithContext(ctx, method, path, strings.NewReader(body))
		for _, c := range cookies {
			req.AddCookie(c)
		}
		req.Header.Set("Origin", origin)
		req.Header.Set("X-Csrf-Token", csrf)
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, req)
		return w
	}
	var spec any
	if err := json.Unmarshal(api.Contract, &spec); err != nil {
		t.Fatal(err)
	}
	compiler := jsonschema.NewCompiler()
	if err := compiler.AddResource("wallet.json", spec); err != nil {
		t.Fatal(err)
	}
	check := func(name string, w *httptest.ResponseRecorder) {
		t.Helper()
		if w.Code != 200 || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatal(name, w.Code, w.Body.String())
		}
		schema, err := compiler.Compile("wallet.json#/components/schemas/" + name)
		if err != nil {
			t.Fatal(err)
		}
		var v any
		if err = json.Unmarshal(w.Body.Bytes(), &v); err != nil {
			t.Fatal(err)
		}
		if err = schema.Validate(v); err != nil {
			t.Fatal(name, err)
		}
	}
	const root = "/api/v1/wallet"
	check("WalletBalance", call("GET", root+"/balance", "", "", ""))
	input := payments.WalletTopupInput{PolicyID: policyID, RequestKey: uuid.NewString(), AmountMinor: "1000", SettingsVersion: 1}
	encoded, err := json.Marshal(input)
	if err != nil {
		t.Fatal(err)
	}
	for _, pair := range [][2]string{{"https://foreign.test", session.CSRF}, {"http://localhost", ""}} {
		if w := call("POST", root+"/topups", pair[0], pair[1], string(encoded)); w.Code != 403 {
			t.Fatal("csrf", w.Code)
		}
	}
	if w := call("POST", root+"/topups", "http://localhost", session.CSRF, `{"user_id":"another"}`); w.Code != 422 {
		t.Fatal("injected beneficiary", w.Code)
	}
	created := call("POST", root+"/topups", "http://localhost", session.CSRF, string(encoded))
	check("WalletTopup", created)
	repeated := call("POST", root+"/topups", "http://localhost", session.CSRF, string(encoded))
	check("WalletTopup", repeated)
	var initial, retry payments.WalletTopup
	if json.Unmarshal(created.Body.Bytes(), &initial) != nil || json.Unmarshal(repeated.Body.Bytes(), &retry) != nil || initial.ID != retry.ID {
		t.Fatal("top-up replay created another obligation")
	}
	check("WalletView", call("GET", root+"?topup="+initial.ID, "", "", ""))
	if w := call("GET", "/api/v1/admin/finance/wallet-settings", "", "", ""); w.Code != 401 {
		t.Fatal("customer accessed owner settings", w.Code)
	}
}
