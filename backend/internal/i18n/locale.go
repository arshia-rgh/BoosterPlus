// Package i18n selects supported presentation languages without changing business data.
package i18n

import (
	"context"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"

	"golang.org/x/text/language"
)

type localeKey struct{}

// Normalize maps supported language variants to a catalog, otherwise English.
// Traditional Chinese is deliberately not matched to Simplified Chinese.
func Normalize(value string) string {
	locale, ok := supported(value)
	if !ok {
		return "en"
	}
	return locale
}

func supported(value string) (string, bool) {
	if len(value) > 100 || strings.TrimSpace(value) == "" || strings.Contains(value, "_") {
		return "", false
	}
	tag, err := language.Parse(value)
	if err != nil {
		return "", false
	}
	base, script, region := tag.Raw()
	switch base.String() {
	case "en", "ar", "fr", "id", "ja", "ru":
		return base.String(), true
	case "zh":
		if script.String() == "Hant" || region.String() == "TW" || region.String() == "HK" || region.String() == "MO" {
			return "", false
		}
		if script.String() != "Zzzz" && script.String() != "Hans" {
			return "", false
		}
		return "zh-Hans", true
	default:
		return "", false
	}
}

// Request uses explicit URL choice, then the saved cookie, then browser preference.
// An unsupported explicit choice falls back to English, never another Chinese script.
func Request(r *http.Request) string {
	if values, ok := r.URL.Query()["lang"]; ok && len(values) > 0 && values[0] != "" {
		return Normalize(values[0])
	}
	if cookie, err := r.Cookie("playora_locale"); err == nil && cookie.Value != "" {
		value, err := url.PathUnescape(cookie.Value)
		if err != nil {
			return "en"
		}
		return Normalize(value)
	}
	header := strings.Join(r.Header.Values("Accept-Language"), ",")
	return browserLocale(header)
}

// Match one range so an unrecognized tag or invalid quality cannot discard its neighbors.
var languageWeight = regexp.MustCompile(`^[qQ]=(0|1|0\.[0-9]{0,3}|1\.0{0,3})$`)

func browserLocale(header string) string {
	if len(header) > 4096 {
		return "en"
	}
	best, highest := "en", 0.0
	for entry := range strings.SplitSeq(header, ",") {
		tag, quality, hasWeight := strings.Cut(entry, ";")
		weight := 1.0
		if hasWeight {
			match := languageWeight.FindStringSubmatch(strings.TrimSpace(quality))
			if match == nil {
				continue
			}
			var err error
			weight, err = strconv.ParseFloat(match[1], 64)
			if err != nil {
				continue
			}
		}
		if weight > highest {
			if locale, ok := supported(strings.TrimSpace(tag)); ok {
				best, highest = locale, weight
			}
		}
	}
	return best
}

// WithLocale carries presentation language within this request only.
func WithLocale(ctx context.Context, locale string) context.Context {
	return context.WithValue(ctx, localeKey{}, Normalize(locale))
}

// Locale returns a request language; background jobs and old payloads default to English.
func Locale(ctx context.Context) string {
	locale, ok := ctx.Value(localeKey{}).(string)
	if !ok {
		return "en"
	}
	return Normalize(locale)
}

// Direction is the HTML base direction for a supported presentation language.
func Direction(locale string) string {
	if Normalize(locale) == "ar" {
		return "rtl"
	}
	return "ltr"
}
