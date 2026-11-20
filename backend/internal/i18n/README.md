# Server presentation languages

This package uses the repository's existing pinned `golang.org/x/text v0.42.0`
(`language`, `message` and a private `catalog.Builder`). No module version changes
are required. The Go project's documentation describes the
[language parser](https://pkg.go.dev/golang.org/x/text@v0.42.0/language) and
[message catalogs and positional arguments](https://pkg.go.dev/golang.org/x/text@v0.42.0/message).

`Request` resolves nonempty `?lang`, then `playora_locale`, then weighted
`Accept-Language`, then English. Unsupported explicit choices use English.
Unsupported browser candidates are skipped. Only `en`, `ar`, `fr`, `id`, `ja`,
`zh-Hans` and `ru` catalogs exist. Chinese without a script and CN/SG variants use
Simplified Chinese; Hant, TW, HK and MO never select Simplified Chinese.

`WithLocale`/`Locale` keep language in the current request context. No preference
is stored on a user, session or subscription. Identity requests store the chosen
language only inside the existing encrypted expiring email payload. Older
payloads without language use English. Staff-approved recovery notices and all
scheduled activity/availability mail continue in English. Locale never grants
authority, changes a portal, changes an address or changes delivery eligibility.

Keep every JSON catalog's keys and positional argument slots complete. Use `%s`
string arguments for verification codes: these must retain their original ASCII
digits. Do not feed stored, published, financial or user-authored text into
`Text`. English verification wording is retained for existing consumers. New
catalog entries need all seven translations and the scoped catalog tests.

The shared email renderer escapes text, retains destination validation and adds
`lang`/`dir`. Arabic codes and addresses are isolated LTR in HTML and plain text.
Use `RenderLocale` for explicitly localized mail; `Render` remains English.
`go run ./internal/emailtemplate/preview` from `backend/` creates synthetic
HTML/text previews under `.cache/email-preview/` with no SMTP or database access.
