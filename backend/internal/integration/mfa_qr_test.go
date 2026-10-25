//go:build integration

package integration

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"errors"
	"image/png"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/pquerna/otp/totp"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

func TestMFAQRPrivateEnrollmentAndRecovery(t *testing.T) {
	f := authDB(t, nil)
	mux := http.NewServeMux()
	f.service.Register(mux)
	for _, portal := range []identity.Portal{identity.PortalCustomer, identity.PortalAdmin, identity.PortalBooster} {
		t.Run(string(portal), func(t *testing.T) {
			f.clock.Add(3601)
			var token string
			var p *identity.Principal
			if portal == identity.PortalCustomer {
				token, p = f.login(t, "qr-owner@example.test")
			} else {
				role := identity.RoleAdmin
				if portal == identity.PortalBooster {
					role = identity.RoleBooster
				}
				token, p = f.staffLogin(t, "qr-owner@example.test", role)
			}
			cookie := &http.Cookie{Name: "bp-" + string(portal) + "-session", Value: token, Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode}
			browser := &http.Cookie{Name: "bp-" + string(portal) + "-browser", Value: f.browser, Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode}
			bootstrap := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/api/v1/auth/portals/"+string(portal)+"/session", nil)
			bootstrap.AddCookie(cookie)
			bootstrap.AddCookie(browser)
			state := httptest.NewRecorder()
			mux.ServeHTTP(state, bootstrap)
			var session struct {
				CSRF string `json:"csrf_token"`
			}
			if err := json.Unmarshal(state.Body.Bytes(), &session); err != nil || session.CSRF == "" {
				t.Fatal("session bootstrap failed")
			}
			req := httptest.NewRequestWithContext(t.Context(), http.MethodPost, "/api/v1/auth/portals/"+string(portal)+"/mfa/enroll", strings.NewReader("{}"))
			req.Header.Set("Origin", f.cfg.PublicOrigin)
			req.Header.Set("Content-Type", "application/json")
			req.Header.Set("X-Csrf-Token", session.CSRF)
			req.AddCookie(cookie)
			req.AddCookie(browser)
			rec := httptest.NewRecorder()
			mux.ServeHTTP(rec, req)
			if rec.Code != 200 || !strings.Contains(rec.Header().Get("Cache-Control"), "no-store") {
				t.Fatalf("private enrollment response status %d", rec.Code)
			}
			var setup identity.Enrollment
			if err := json.Unmarshal(rec.Body.Bytes(), &setup); err != nil {
				t.Fatal(err)
			}
			uri, err := url.Parse(setup.URL)
			if err != nil || uri.Query().Get("secret") != setup.Secret || !strings.Contains(uri.Query().Get("issuer"), map[identity.Portal]string{identity.PortalCustomer: "Customer", identity.PortalAdmin: "Admin", identity.PortalBooster: "Booster"}[portal]) {
				t.Fatal("portal binding changed")
			}
			raw, err := base64.StdEncoding.DecodeString(strings.TrimPrefix(setup.QRCode, "data:image/png;base64,"))
			if err != nil {
				t.Fatal("QR encoding")
			}
			if _, err = png.Decode(bytes.NewReader(raw)); err != nil {
				t.Fatal("QR format")
			}
			row, err := f.client.User.Get(t.Context(), p.User.ID)
			if err != nil || row.MfaEnabled || len(row.MfaPending) == 0 || row.MfaPendingExpires == nil {
				t.Fatal("QR response changed activation boundary", err)
			}
			code, err := totp.GenerateCode(setup.Secret, time.Unix(f.clock.Load(), 0))
			if err != nil {
				t.Fatal(err)
			}
			verified, err := f.service.VerifyMFA(t.Context(), p, code, "127.0.0.1")
			if err != nil || len(verified.RecoveryCodes) != 10 {
				t.Fatal("enrollment failed", err)
			}
			if _, err = f.service.Authenticate(t.Context(), token, portal); !errors.Is(err, identity.ErrUnauthenticated) {
				t.Fatal("old enrollment session retained")
			}
			current := f.principal(t, verified.Token, portal)
			if _, err = f.service.EnrollMFA(t.Context(), current); !errors.Is(err, identity.ErrConflict) {
				t.Fatal("enabled MFA was replaced")
			}
			row, err = f.client.User.Get(t.Context(), p.User.ID)
			if err != nil || !row.MfaEnabled || len(row.MfaPending) != 0 || len(row.MfaRecoveryHashes) != 10 {
				t.Fatal("recovery persistence changed", err)
			}
			for _, hash := range row.MfaRecoveryHashes {
				for _, plain := range verified.RecoveryCodes {
					if hash == plain {
						t.Fatal("recovery stored in plaintext")
					}
				}
			}
		})
	}
}
