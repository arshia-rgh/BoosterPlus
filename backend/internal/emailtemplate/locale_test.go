package emailtemplate

import (
	"strings"
	"testing"
)

func TestArabicEmailIsLocalizedAndIsolatesCodeAndURL(t *testing.T) {
	html, err := RenderLocale("ar", "موضوع", "123456\nhttps://playora.example.test/orders/id", View{Code: "123456", ActionLabel: "افتح", ActionURL: "https://playora.example.test/orders/id"})
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{`lang="ar"`, `dir="rtl"`, `dir="ltr"`, `aria-label="رمز التحقق"`, "123456", "https://playora.example.test/orders/id"} {
		if !strings.Contains(html, want) {
			t.Errorf("missing %s", want)
		}
	}
	if strings.Contains(html, "YOUR PLAYORA UPDATE") || strings.Contains(html, "Need a hand?") || strings.Count(html, "123456") != 1 {
		t.Fatal("untranslated chrome or repeated code")
	}
}

func TestLegacyAndUnsupportedEmailLocalesUseEnglish(t *testing.T) {
	for _, locale := range []string{"", "zh-TW", "invalid"} {
		html, err := RenderLocale(locale, "Update", "Custom authored footer", View{})
		if err != nil || !strings.Contains(html, `lang="en"`) || !strings.Contains(html, "Custom authored footer") {
			t.Fatalf("fallback or authored text changed: %v", err)
		}
	}
}

func TestLocalizedRenderingKeepsSafetyAndEnglishBackgroundDefaults(t *testing.T) {
	for _, locale := range []string{"en", "ar", "fr", "id", "ja", "zh-Hans", "ru"} {
		if _, err := RenderLocale(locale, "Subject\r\nBcc: injected", "Body", View{}); err == nil {
			t.Fatalf("%s accepted header injection", locale)
		}
		if _, err := RenderLocale(locale, "Subject", "Body", View{ActionLabel: "Action", ActionURL: "javascript:alert(1)"}); err == nil {
			t.Fatalf("%s accepted unsafe action", locale)
		}
		html, err := RenderLocale(locale, "Subject", "<script>private</script>", View{})
		if err != nil || strings.Contains(html, "<script>") || !strings.Contains(html, "&lt;script&gt;") {
			t.Fatalf("%s escaping changed", locale)
		}
	}
	if FooterLocale("") != Footer || PlainText("", "Authored footer", View{}) != "Authored footer\n\n"+Footer {
		t.Fatal("English background email footer changed")
	}
	if got := PlainText("ar", "123456\nhttps://playora.example.test/orders/id", View{Code: "123456", ActionURL: "https://playora.example.test/orders/id"}); !strings.Contains(got, "\u2066https://playora.example.test/orders/id\u2069") {
		t.Fatal("RTL plain-text URL not isolated")
	}
}
