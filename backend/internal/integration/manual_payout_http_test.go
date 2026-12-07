//go:build integration

package integration

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/api"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/authmessage"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/httpapi"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
)

// WALLET221 (3 November 2026) retired the manual seller payout route: sale
// proceeds are credited to the seller's wallet. A fully authorized owner request
// must find no route, and the obligation must stay unchanged.
func TestManualPayoutHTTPRouteStaysRetired(t *testing.T) {
	f := resaleDB(t, "buy_first")
	row := manualObligation(t, f, true)
	owner := manualHTTPOwner(t, f)
	_, _, token, _ := f.base.auth.enrollToken(t, owner)
	handler := httpapi.New(f.base.auth.db.PingContext, slog.New(slog.DiscardHandler), false, f.base.auth.service.Register, f.store.Register)
	cookie := &http.Cookie{Name: "bp-admin-session", Value: token, Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode}
	request := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/api/v1/auth/portals/admin/session", nil)
	request.AddCookie(cookie)
	bootstrap := httptest.NewRecorder()
	handler.ServeHTTP(bootstrap, request)
	var session struct {
		CSRF string `json:"csrf_token"`
	}
	if err := json.Unmarshal(bootstrap.Body.Bytes(), &session); err != nil || len(session.CSRF) < 40 {
		t.Fatal("staff session bootstrap", bootstrap.Code, err)
	}
	response := bootstrap.Result()
	cookies := response.Cookies()
	if err := response.Body.Close(); err != nil {
		t.Fatal(err)
	}
	input, err := json.Marshal(manualInput(f, row))
	if err != nil {
		t.Fatal(err)
	}
	post := func(action, body string) int {
		request := httptest.NewRequestWithContext(t.Context(), http.MethodPost, "/api/v1/admin/payouts/"+row.ID+"/"+action, strings.NewReader(body))
		request.AddCookie(cookie)
		for _, c := range cookies {
			request.AddCookie(c)
		}
		request.Header.Set("Content-Type", "application/json")
		request.Header.Set("Origin", "http://localhost")
		request.Header.Set("X-Csrf-Token", session.CSRF)
		recorder := httptest.NewRecorder()
		handler.ServeHTTP(recorder, request)
		return recorder.Code
	}
	// The live sibling route answers, so the 404 below is not an unmounted router.
	if code := post("approve", `{}`); code == http.StatusNotFound {
		t.Fatal("payout routes are not mounted")
	}
	if code := post("manual", string(input)); code != http.StatusNotFound {
		t.Fatal("retired manual payout route answered", code)
	}
	if strings.Contains(string(api.Contract), "/api/v1/admin/payouts/{id}/manual") {
		t.Fatal("API contract still publishes a manual payout route")
	}
	rows, err := f.store.SellerPayouts(t.Context(), f.base.other, f.offer.SubmissionID, false)
	if err != nil || len(rows) != 1 || rows[0].Version != row.Version || rows[0].State != row.State {
		t.Fatal("retired route changed the payout obligation", err)
	}
}

// Deliver only this identity challenge; do not send pending commerce jobs to the email handler.
func manualHTTPOwner(t *testing.T, f *resaleFixture) *identity.Principal {
	t.Helper()
	ctx := t.Context()
	const email = "manual-owner@example.test"
	if _, err := f.base.auth.client.User.Create().SetPortal(string(identity.PortalAdmin)).SetEmail(email).SetRole(identity.RoleOwner).Save(ctx); err != nil {
		t.Fatal(err)
	}
	id, err := f.base.auth.service.RequestEmail(ctx, identity.EmailRequest{Portal: identity.PortalAdmin, Email: email, Purpose: "login", Browser: f.base.auth.browser, IP: "127.0.0.1", AcceptTerms: true})
	if err != nil {
		t.Fatal(err)
	}
	message, err := f.base.auth.client.AuthMessage.Query().Where(authmessage.ChallengeIDEQ(id)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	raw, err := json.Marshal(map[string]string{"message_id": message.ID})
	if err != nil {
		t.Fatal(err)
	}
	sender := &recordingSender{}
	if err = f.base.auth.service.EmailHandler(sender)(ctx, jobs.Job{Payload: raw}); err != nil {
		t.Fatal(err)
	}
	if len(sender.messages) != 1 {
		t.Fatal("missing isolated challenge")
	}
	code := regexp.MustCompile(`\b[0-9]{6}\b`).FindString(sender.messages[0].Body)
	result, err := f.base.auth.service.VerifyEmail(ctx, id, code, f.base.auth.browser, "127.0.0.1", nil, identity.PortalAdmin)
	if err != nil {
		t.Fatal(err)
	}
	return f.base.auth.principal(t, result.Token, identity.PortalAdmin)
}
