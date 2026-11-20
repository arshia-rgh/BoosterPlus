package identity

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"mime"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/mail"

	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/i18n"
)

func TestVerificationMailRetainsLocaleInEncryptedPayload(t *testing.T) {
	for _, locale := range []string{"en", "ar", "fr", "id", "ja", "zh-Hans", "ru"} {
		value := verificationMessage(locale, "customer", "reauth", "123456")
		raw, err := json.Marshal(value)
		if err != nil {
			t.Fatal(err)
		}
		service := &Service{config: Config{Key: []byte("synthetic-localization-key-12345")}}
		encrypted, err := service.seal("message:synthetic", raw)
		if err != nil {
			t.Fatal(err)
		}
		if bytes.Contains(encrypted, []byte("123456")) {
			t.Fatal("code remained plaintext")
		}
		decrypted, err := service.open("message:synthetic", encrypted)
		if err != nil {
			t.Fatal(err)
		}
		var restored Message
		if err = json.Unmarshal(decrypted, &restored); err != nil {
			t.Fatal(err)
		}
		if restored.Locale != locale || restored.View.Code != "123456" || !strings.Contains(restored.Body, "123456") || strings.Contains(restored.View.Preview, "123456") {
			t.Fatalf("invalid queued presentation: %+v", restored)
		}
		if locale != "en" && (restored.Subject == "Your PLAYORA verification code" || strings.Contains(restored.Body, "verify your identity again in the customer portal")) {
			t.Fatalf("untranslated request context: %s", locale)
		}
		restored.To = "recipient@example.test"
		if _, err = (&SMTP{from: "sender@example.test"}).compose(restored); err != nil {
			t.Fatalf("%s MIME failed: %v", locale, err)
		}
	}
}

func TestSecurityRecoveryUsesEnglishAndLegacyMessagesStillCompose(t *testing.T) {
	if got := emailChangeMessage("ar", "recovery.approved"); got.Locale != "en" || got.Subject != "PLAYORA account email changed" {
		t.Fatal("staff locale reached a customer recovery notice")
	}
	if got := emailChangeMessage("fr", "email.changed"); got.Locale != "fr" || got.Subject == "PLAYORA account email changed" {
		t.Fatal("customer locale lost")
	}
	var old Message
	if err := json.Unmarshal([]byte(`{"To":"recipient@example.test","Subject":"Legacy","Body":"Old body"}`), &old); err != nil {
		t.Fatal(err)
	}
	if _, err := (&SMTP{from: "sender@example.test"}).compose(old); err != nil {
		t.Fatal(err)
	}
}

func TestEnglishVerificationExplainsEachRequest(t *testing.T) {
	for purpose, action := range map[string]string{
		"login": "sign in", "reauth": "verify your identity again",
		"email_change": "change your email address", "recovery": "recover your account",
	} {
		for _, portal := range []string{"customer", "admin", "booster"} {
			body := verificationMessage("en", portal, purpose, "123456").Body
			if !strings.Contains(body, "your request to "+action+" in the "+portal+" portal") ||
				!strings.Contains(body, "expires in 10 minutes") || strings.Count(body, "123456") != 1 {
				t.Errorf("incorrect code instructions for %s/%s: %q", portal, purpose, body)
			}
		}
	}
}

func TestRequestLanguageReachesIdentityPresentationWithoutChangingPortal(t *testing.T) {
	service := &Service{config: Config{Key: []byte("synthetic-localization-key-12345")}}
	r := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/api/v1/auth/portals/booster/session", nil)
	r.Header.Set("Cookie", "playora_locale=ja")
	r.Header.Set("Accept-Language", "fr")
	out := httptest.NewRecorder()
	service.handle(func(w http.ResponseWriter, request *http.Request, state requestState) error {
		if i18n.Locale(request.Context()) != "ja" || state.portal != PortalBooster || state.principal != nil {
			t.Fatal("locale lost or identity authority changed")
		}
		w.WriteHeader(http.StatusNoContent)
		return nil
	})(out, r)
	if out.Code != http.StatusNoContent || !strings.Contains(out.Header().Get("Vary"), "Accept-Language") {
		t.Fatal("request failed or language cache variation missing")
	}
}

func TestLocalizedMIMEContainsEquivalentBodiesAndPreservesSubject(t *testing.T) {
	for _, locale := range []string{"en", "ar", "fr", "id", "ja", "zh-Hans", "ru"} {
		value := verificationMessage(locale, "customer", "login", "123456")
		value.To = "recipient@example.test"
		value.Body += "\nCustom authored footer <unchanged>"
		composed, err := (&SMTP{from: "sender@example.test"}).compose(value)
		if err != nil {
			t.Fatal(err)
		}
		var wire bytes.Buffer
		if _, err = composed.WriteTo(&wire); err != nil {
			t.Fatal(err)
		}
		parsed, err := mail.ReadMessage(&wire)
		if err != nil {
			t.Fatal(err)
		}
		subject, err := new(mime.WordDecoder).DecodeHeader(parsed.Header.Get("Subject"))
		if err != nil || subject != value.Subject {
			t.Fatalf("%s subject changed: %v", locale, err)
		}
		kind, params, err := mime.ParseMediaType(parsed.Header.Get("Content-Type"))
		if err != nil || kind != "multipart/alternative" {
			t.Fatal("plain/HTML fallback missing", err)
		}
		reader := multipart.NewReader(parsed.Body, params["boundary"])
		bodies := map[string]string{}
		for {
			part, e := reader.NextPart()
			if errors.Is(e, io.EOF) {
				break
			}
			if e != nil {
				t.Fatal(e)
			}
			kind, _, e = mime.ParseMediaType(part.Header.Get("Content-Type"))
			if e != nil {
				t.Fatal(e)
			}
			body, e := io.ReadAll(part)
			if e != nil {
				t.Fatal(e)
			}
			if e = part.Close(); e != nil {
				t.Fatal(e)
			}
			bodies[kind] = string(body)
		}
		for _, kind := range []string{"text/plain", "text/html"} {
			body := bodies[kind]
			if strings.Count(body, "123456") != 1 || !strings.Contains(body, "support@playoragames.com") || !strings.Contains(body, "Custom authored footer") {
				t.Fatalf("%s %s lost code, support, or custom text", locale, kind)
			}
			if locale != "en" && strings.Contains(body, "Need a hand?") {
				t.Fatalf("%s %s footer untranslated", locale, kind)
			}
		}
		if locale == "ar" && !strings.Contains(bodies["text/plain"], "\u2066123456\u2069") {
			t.Fatal("RTL plain-text code not isolated")
		}
	}
}
