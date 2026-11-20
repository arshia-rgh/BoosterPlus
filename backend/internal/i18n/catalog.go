package i18n

import (
	"embed"
	"encoding/json"
	"strings"

	"golang.org/x/text/language"
	"golang.org/x/text/message"
	"golang.org/x/text/message/catalog"
)

//go:embed locales/*.json
var translations embed.FS

var messages = loadCatalog()

func loadCatalog() *catalog.Builder {
	builder := catalog.NewBuilder(catalog.Fallback(language.English))
	for _, locale := range []string{"en", "ar", "fr", "id", "ja", "zh-Hans", "ru"} {
		data, err := translations.ReadFile("locales/" + locale + ".json")
		if err != nil {
			panic("missing embedded language catalog")
		}
		var entries map[string]string
		if err = json.Unmarshal(data, &entries); err != nil {
			panic("invalid embedded language catalog")
		}
		tag := language.MustParse(locale)
		for key, value := range entries {
			if strings.TrimSpace(value) == "" {
				panic("empty embedded translation")
			}
			if err = builder.SetString(tag, key, value); err != nil {
				panic("invalid embedded translation")
			}
		}
	}
	return builder
}

// Text formats repository-owned copy through the pinned Go text catalog.
// Arguments are presentation values only; never use this to translate stored content.
func Text(locale, key string, args ...any) string {
	printer := message.NewPrinter(language.MustParse(Normalize(locale)), message.Catalog(messages))
	return printer.Sprintf(key, args...)
}
