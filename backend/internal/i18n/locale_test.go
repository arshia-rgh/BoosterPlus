package i18n

import (
	"encoding/json"
	"net/http/httptest"
	"regexp"
	"slices"
	"strings"
	"testing"
)

func TestRequestLocalePrecedenceAndUnsupportedChinese(t *testing.T) {
	for _, tc := range []struct{ query, cookie, accept, want string }{
		{"fr", "ar", "ja", "fr"}, {"", "ar", "fr", "ar"}, {"", "", "id-ID;q=0.5,ru-RU;q=0.9", "ru"},
		{"fr-FR-u-nu-latn", "", "", "fr"}, {"", "ja-JP-u-ca-japanese", "", "ja"},
		{"", "", "zh-Latn,fr;q=0.8", "fr"}, {"zh-Latn", "ar", "fr", "en"},
		{"zh", "", "", "zh-Hans"}, {"zh-CN", "", "", "zh-Hans"}, {"zh-SG", "", "", "zh-Hans"},
		{"zh-Hans", "", "", "zh-Hans"}, {"zh-Hant", "fr", "ar", "en"}, {"zh-TW", "", "zh-CN", "en"},
		{"zh-HK", "", "", "en"}, {"zh-Hans-TW", "", "", "en"}, {"", "", "zh-TW,fr;q=0.8", "fr"},
		{"de", "fr", "ar", "en"}, {"", "", "ja;q=0,fr;q=0.5", "fr"}, {"", "", "de,ru;q=0.4", "ru"},
		{"", "", "", "en"}, {"", "", strings.Repeat("fr,", 3000), "en"},
	} {
		r := httptest.NewRequestWithContext(t.Context(), "GET", "/?lang="+tc.query, nil)
		if tc.cookie != "" {
			r.Header.Set("Cookie", "playora_locale="+tc.cookie)
		}
		r.Header.Set("Accept-Language", tc.accept)
		if got := Request(r); got != tc.want {
			t.Errorf("%+v: got %q", tc, got)
		}
	}
}

func TestBrowserPreferencesAndCookies(t *testing.T) {
	for _, tc := range []struct{ cookie, header, want string }{
		{"", "fr,xx;q=0.1", "fr"},
		{"", "fr;Q=0.2,ja;q=0.5", "ja"},
		{"", "ru;q=0.500,ar;q=0.5", "ru"},
		{"", "fr;q=broken,ja;q=0.6", "ja"},
		{"", "fr;q=1.1,ar;q=0.001", "ar"},
		{"", "fr;q=1e0,ja;q=0.125", "ja"},
		{"", "fr;q=0.9999,ja;q=0.5", "ja"},
		{"", "fr;other=1,ja;q=0.5", "ja"},
		{"", "fr;q=1;q=0,ja;q=0.5", "ja"},
		{"", "fr_CA,ja;q=1.", "ja"},
		{"", "ru;q=0,zh-Hant;q=1,*,id;q=0.8", "id"},
		{"", "fr," + strings.Repeat("x", 4093), "fr"},
		{"", "fr," + strings.Repeat("x", 4094), "en"},
		{"playora_locale=", "ja", "ja"},
		{"playora_locale=%66r", "ja", "fr"},
		{"playora_locale=\"%72u\"", "ja", "ru"},
		{"playora_locale=%zz", "ja", "en"},
		{"playora_locale=zh%2DTW", "ja", "en"},
		{"playora_locale=fr; playora_locale=ru", "ja", "fr"},
		{"playora_locale=; playora_locale=fr", "ja", "ja"},
	} {
		r := httptest.NewRequestWithContext(t.Context(), "GET", "/", nil)
		r.Header.Set("Cookie", tc.cookie)
		r.Header.Set("Accept-Language", tc.header)
		if got := Request(r); got != tc.want {
			t.Errorf("cookie=%q header=%.60q: got %q, want %q", tc.cookie, tc.header, got, tc.want)
		}
	}
}

func TestCatalogsAreCompleteAndHaveSafeFormatting(t *testing.T) {
	for _, locale := range []string{"en", "ar", "fr", "id", "ja", "zh-Hans", "ru"} {
		text := Text(locale, "verification.body", "123456", "PORTAL", "PURPOSE")
		if !strings.Contains(text, "123456") || !strings.Contains(text, "PORTAL") || !strings.Contains(text, "PURPOSE") || strings.Contains(text, "%!") {
			t.Fatalf("format failed for %s: %s", locale, text)
		}
		if locale != "en" && Text(locale, "verification.subject") == "Your PLAYORA verification code" {
			t.Errorf("missing translation for %s", locale)
		}
	}
	if Locale(WithLocale(t.Context(), "fr-CA")) != "fr" || Locale(t.Context()) != "en" {
		t.Fatal("context locale did not remain explicit")
	}
	if Direction("ar") != "rtl" || Direction("fr") != "ltr" {
		t.Fatal("incorrect direction")
	}
}

func TestEveryCatalogHasAllKeysAndIdenticalArgumentSlots(t *testing.T) {
	read := func(locale string) map[string]string {
		t.Helper()
		data, err := translations.ReadFile("locales/" + locale + ".json")
		if err != nil {
			t.Fatal(err)
		}
		var entries map[string]string
		if err = json.Unmarshal(data, &entries); err != nil {
			t.Fatal(err)
		}
		return entries
	}
	english := read("en")
	placeholders := regexp.MustCompile(`%\[[0-9]+\]s`)
	for _, locale := range []string{"ar", "fr", "id", "ja", "zh-Hans", "ru"} {
		entries := read(locale)
		if len(entries) != len(english) {
			t.Errorf("%s key count differs", locale)
		}
		for key, source := range english {
			translated, ok := entries[key]
			if !ok || strings.TrimSpace(translated) == "" {
				t.Errorf("missing %s/%s", locale, key)
			}
			expected := placeholders.FindAllString(source, -1)
			actual := placeholders.FindAllString(translated, -1)
			slices.Sort(expected)
			slices.Sort(actual)
			if !slices.Equal(expected, actual) {
				t.Errorf("%s/%s argument slots differ", locale, key)
			}
		}
	}
}
