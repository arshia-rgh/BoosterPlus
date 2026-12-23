//go:build integration

package integration

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// The body search is the same protected read as the address one (card #846).
func TestStaffDirectorySearchBodyMatchesAddressAndKeepsItsGuards(t *testing.T) {
	f := authDB(t, nil)
	_, pending := f.staffLogin(t, "search-admin@example.test", identity.RoleAdmin)
	_, _, token, _ := f.enrollToken(t, pending)
	customerToken, customer := f.login(t, "wanted-person@example.test")
	f.login(t, "someone-else@example.test")
	mux := http.NewServeMux()
	f.service.Register(mux)
	call := func(portal, session, method, path, body, csrf string) *httptest.ResponseRecorder {
		r := httptest.NewRequestWithContext(t.Context(), method, path, strings.NewReader(body))
		r.AddCookie(&http.Cookie{Name: "bp-" + portal + "-session", Value: session, HttpOnly: true, Secure: true, SameSite: http.SameSiteLaxMode})
		r.AddCookie(&http.Cookie{Name: "bp-" + portal + "-browser", Value: strings.Repeat("b", 48), HttpOnly: true, Secure: true, SameSite: http.SameSiteLaxMode})
		r.Header.Set("Origin", "http://localhost")
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("X-Csrf-Token", csrf)
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, r)
		return w
	}
	csrf := func(portal, session string) string {
		var out struct {
			CSRF string `json:"csrf_token"`
		}
		if err := json.Unmarshal(call(portal, session, http.MethodGet, "/api/v1/auth/portals/"+portal+"/session", "", "").Body.Bytes(), &out); err != nil || out.CSRF == "" {
			t.Fatal("session bootstrap", err)
		}
		return out.CSRF
	}
	const path = "/api/v1/admin/users"
	key := csrf("admin", token)
	body := `{"search":"wanted-person@example.test","role":"","state":"active","portal_filter":"customer","after":""}`
	found := call("admin", token, http.MethodPost, path+"/search", body, key)
	var page identity.UserPage
	if err := json.Unmarshal(found.Body.Bytes(), &page); err != nil || found.Code != http.StatusOK || len(page.Users) != 1 || page.Users[0].ID != customer.User.ID {
		t.Fatal("body search", found.Code, err)
	}
	query := url.Values{"search": {"wanted-person@example.test"}, "state": {"active"}, "portal_filter": {"customer"}}
	if same := call("admin", token, http.MethodGet, path+"?"+query.Encode(), "", ""); same.Body.String() != found.Body.String() {
		t.Fatal("body and address searches differ")
	}
	if found.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("search answer may be cached")
	}
	if got := call("admin", token, http.MethodPost, path+"/search", body, ""); got.Code != http.StatusForbidden {
		t.Fatal("search without CSRF", got.Code)
	}
	if got := call("admin", token, http.MethodPost, path+"/search", `{"extra":true}`, key); got.Code != http.StatusBadRequest {
		t.Fatal("unknown filter accepted", got.Code)
	}
	if got := call("customer", customerToken, http.MethodPost, path+"/search", body, csrf("customer", customerToken)); got.Code != http.StatusForbidden && got.Code != http.StatusUnauthorized {
		t.Fatal("customer searched the staff directory", got.Code)
	}
}
