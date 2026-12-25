# Playora internationalization

This guide governs application copy in the storefront, customer account, admin
workspace, booster workspace, and repository-owned messages. The implementation
uses `i18next` 27.1.1 and `react-i18next` 18.0.1 with React Router's server loaders.
There is one frontend translation system. Go-owned email copy uses the existing
pinned `golang.org/x/text` catalog package.

The work is isolated on `feat/playora-i18n`, starting from committed local main
`d9a067d9d7d8559104064316f1cf89c402945361`. On 4 December 2026 the owner asked to
bring it up to date with main, review it with native speakers and the redesign
reviewers, then merge and deploy it; main `091aab43` (build 43 through BADGE247)
was merged in. Main won on behaviour, markup and English wording; the branch's
translation layer was re-applied on top. Its worktree is
`/Users/arshia/.codex/worktrees/playora-i18n/boosting`. It does not include the
other developer's uncommitted work.

## Languages

| Catalog/browser locale | Selector name | Direction |
| --- | --- | --- |
| `en` | English | LTR |
| `ar` | العربية | RTL |
| `fr` | Français | LTR |
| `id` | Bahasa Indonesia | LTR |
| `ja` | 日本語 | LTR |
| `zh-Hans` | 简体中文 | LTR |
| `ru` | Русский | LTR |

English is the source and fallback. Arabic copy is Modern Standard Arabic.
**Chinese means Simplified Chinese (`zh-Hans`)**, not Traditional Chinese.
Supported regional variants such as `en-GB`, `fr-CA`, `ar-EG`, `id-ID`, `ja-JP`
and `ru-RU` normalize to their base catalog. `zh`, `zh-CN`, `zh-SG`, and
Simplified Chinese tags select `zh-Hans`. Both runtimes recognize language
tags with Unicode extensions, such as `fr-FR-u-nu-latn`. Explicit Chinese
scripts other than `Hans` and the regions TW, HK and MO fall back to English
for an explicit selection. Browser negotiation skips those candidates.

## Locations and ownership

- `frontend/app/i18n/locales/<locale>/<namespace>.json`: all frontend catalogs.
- `frontend/app/i18n/locale.ts`: supported locales, normalization, detection,
  internal-link locale preservation and root-loader revalidation.
- `frontend/app/i18n/request.server.ts`: the server's root data for a request.
- `frontend/app/i18n/route-namespaces.ts`: route families and required namespaces.
- `frontend/app/i18n/root-data.ts`: the browser adds catalogs on a path change.
- `frontend/app/i18n/runtime.ts`: independent i18next instances and lazy catalog
  imports; no mutable global server language.
- `frontend/app/i18n/provider.tsx`: React context and `useI18n`.
- `frontend/app/i18n/format.ts`: locale-aware, exact presentation formatting.
- `frontend/app/i18n/message.ts`: deferred messages for retained notices/errors.
- `frontend/app/i18n/selector.tsx`: accessible native-name language selector.
- `backend/internal/i18n/`: Go locale resolution and embedded email catalogs.
- `backend/internal/emailtemplate/`: HTML/text email rendering and preview.

Namespaces follow product areas: `home`, `site`, `catalog`, `catalogAdmin`,
`shop`, `resale`, `submissions`, `discounts`, `reviews`, `orders`, `fulfillment`,
`earnings`, `payments`, `wallet`, `support`, `account`, `identity`, `availability`,
`privacy`, `news`, `admin`, `operations`, `reports`, `media`, `artwork`, and
`experience`. Shared controls use `ui`; document metadata uses `metadata`;
small cross-cutting copy uses `common`. Known repository-owned server validation
messages belong in the shared server-message registry/catalog, while API
responses retain their original paths, codes and contract.

The root loader loads only English plus the selected locale, and only the
current route family's catalogs. Public discovery does not receive unrelated
staff/finance catalogs. Transaction routes load the namespaces needed by their
kept-mounted sections and dialogs. The exact same resources initialize SSR and
hydration.

After that the browser keeps what it has (`frontend/app/i18n/root-data.ts`). On
a path change the root's client loader works out the next route family's
catalogs with the same `routeNamespaces` map (`route-namespaces.ts`), loads only
the missing ones from their hashed static files (`assets/locale-*.js`) and adds
them to the root data; the rest of the root data is not fetched again. It asks
the server for the root data again only when the language may have changed (a
storefront path naming another language, or a staff page whose `lang` query
changed) or when a catalog file fails to load. Ordinary filter/section query
changes still do nothing. The storefront build therefore also publishes the
staff catalogs as static files; they hold interface wording only.

When adding a route or embedding another product
area, update `routeNamespaces` and its coverage tests. Check nested dialogs,
permission-dependent panels, image failures and order history. Shared controls
such as money inputs and image fallbacks read from `ui` on every route.

## Detection, persistence and URLs

**Storefront (customer host).** The language is part of the path. English is
unprefixed; the others use lowercase prefixes `/ar`, `/fr`, `/id`, `/ja`,
`/zh-hans` and `/ru` (hreflang stays `zh-Hans`). The page language comes from
the path alone. `server.mjs` serves one React Router handler per prefix, with the
prefix as its `basename`, so `Link`, `navigate` and loader redirects keep the
language and `useLocation().pathname` stays unprefixed. A loader's
`request.url` still carries the prefix (and `.data` on a client navigation), so
a loader reads its path with `routePath(new URL(request.url))` from
`app/i18n/locale.ts` and throws redirect targets without the prefix: React
Router adds the basename once. Comparing the raw pathname with a canonical path
loops in every language but English (card 13). The routing lives in
`frontend/customer-routing.mjs` (`serveCustomer`); the storefront dev server
runs the same code over its dev build (`scripts/dev-language-prefixes.mjs`,
card 14), so `/ar/…` previews render as in production. `serveCustomer` also
redirects:

- `?lang=xx` → 301 to `/xx/<path>`, keeping the other query fields in order;
  `?lang=en` or an unsupported value → 301 to the unprefixed path. A path
  prefix wins over `?lang`.
- `/en/…` is how links choose English: a 302 to the unprefixed path that sets
  `playora_locale=en` and is never cached, so it also works in a new tab,
  before hydration and without JavaScript. A wrong-case prefix → 301 to
  lowercase; `/<prefix>/` → 301 to `/<prefix>`.
- An unprefixed HTML GET or HEAD with a saved non-English `playora_locale`
  cookie, arriving from outside the site (not `Sec-Fetch-Site: same-origin`,
  so Back to an English page stays English) → 302 to the prefixed path
  (`Cache-Control: private, no-store`, `Vary: Cookie`). Data (`.data`), XML and
  text paths are never redirected, and `/api` is untouched.

A first visit to an unprefixed public page with no saved choice and a
non-English `Accept-Language` stays in English and shows one suggestion line in
the browser's language (`LanguageSuggestion`, on browse and home). Browser
language never redirects.

**Admin and booster hosts.** They keep the query scheme. Precedence: a
nonempty `?lang=`, then the host-only `playora_locale` cookie, then supported
`Accept-Language` candidates in weighted order, then English. An unsupported
explicit or saved value falls back to English. No account setting, database
column or session field stores language.

**Changing language.** The header language button (`HeaderLanguage`, storefront
and booster headers) opens a list of real links, one per language. It is hidden
where the signed-in header has no room (storefront below 480 px, booster
workspace below 768 px); the Menu sheet or footer select covers those widths. The footer,
the storefront Menu below 1024 px, sign-in pages and **Language and times**
keep the select. Admin uses its account menu. Every control writes a one-year,
`SameSite=Lax`, path `/` cookie (`Secure` on HTTPS). On the storefront the
change is a full page load to the other prefix; unsaved forms keep their
leave-page warning. On staff hosts it replaces only the `lang` query, keeping
the record, unsaved form and navigation state mounted.

Cookies are host-scoped. Links to another portal carry the source page's path
language, or the saved preference (English included); a language already on
the destination link wins. Use the existing `Link`, `Anchor` and routing
wrappers, not hand-built locale URLs. External links, API paths and
fragment-only links stay unchanged. Do not localize opaque request keys or
rebuild business parameters.

**Indexing.** Canonicals are the page's own prefixed URL on the trusted origin.
Alternate links cover all seven languages, with `x-default` on the unprefixed
English URL. The sitemap index lists `/<prefix>/sitemap-pages.xml` and the news
sitemaps per language; each sitemap takes its language from its path and keeps
one URL per item, with language alternates while they fit the 50 MiB limit.
Private routes stay noindex. Language routing never makes private or
unavailable content indexable and does not translate authored article or game
names.

## Adding, changing and removing copy

1. Choose the existing product namespace. Use a stable descriptive key, not the
   English sentence, a database ID or the current position in a translated list.
2. Write a complete English message with named placeholders. Include associated
   labels, help, validation, loading/empty states, notices and accessibility text.
3. Add meaningful translations in all six other locale files. Preserve meaning,
   placeholders, allowed rich tags and the correct plural forms. A repeated
   brand or technical identifier is legitimate; copied English prose is not.
4. Use the current context's translator at render time. Pass it explicitly into
   pure helpers. Never change a global language, translate protocol values, or
   use translated text as a React key, enum, route, comparison state or selector.
5. If changing copy, update every locale in the same change. Split a key if two
   contexts need different meanings, grammatical forms or capitalization.
6. If removing copy, remove every locale's key, including its plural forms, and
   update dynamic key registries. Check actual callers before deleting shared
   messages.
7. Run catalog, source, behavioral and layout checks. Update this guide if the
   architecture or conventions change.

When help points to a menu, use the menu's own translated labels. The staff
sign-in help and owner navigation both read `ui:workspaceNavigation` for
People, Staff and Boosters. Read interpolated sentences with each real role
name, since a standalone menu label can need a different grammatical case
in running text.

Examples use the actual APIs:

```tsx
const { t, locale, formatNumber, formatMoney, formatDate } = useI18n("reviews");

<h2>{t("public.customerReviews", { defaultValue: "Customer reviews" })}</h2>

<p>{t("pages.reviewSummary", {
  defaultValue: "{{game}} · {{rating}}/5 · {{state}}",
  game: review.game,
  rating: formatNumber(review.rating),
  state: stateLabel(review.state, t),
})}</p>

<p>{t("public.publishedCount", {
  count: count,
  countLabel: formatNumber(count),
  defaultValue_one: "{{countLabel}} published review",
  defaultValue_other: "{{countLabel}} published reviews",
})}</p>

<time dateTime={record.created_at}>{formatDate(record.created_at)}</time>
<span>{formatMoney(record.amount_minor, record.currency)}</span>
```

Keep `count` numeric for plural selection; format a separate `countLabel` for
interpolation. Supply every category returned by `Intl.PluralRules(locale)`:
Arabic has six, Russian four and French includes `many`. Russian `one` also
covers 21, 31, etc.; do not translate it as a fixed "one". A category without a
visible digit must still preserve any other named placeholders.

For rich messages use `Trans` from `react-i18next`, passing both `i18n` and `t`
from `useI18n`. Supply explicit React components for named tags. Translations
are text, not executable HTML; do not insert them with `dangerouslySetInnerHTML`.
Use complete messages around links/emphasis instead of fragments whose word
order assumes English.

Pure helpers accept `Translator` and the locale. Metadata uses
`metadataTranslator(args)` with root-loader resources. An optional translator
may provide an English `defaultValue` for legacy/providerless callers; production
screens must pass their current translator. Missing translations fall back to
English. Development diagnostics and catalog checks expose missing entries;
unknown keys without a readable fallback display the generic unavailable text,
not an implementation key. Fallback is recovery, never translation completion.

## Retained notices, validation and server text

Do not store `t(...)` in long-lived notice state: it freezes the previous
language. Store an application message descriptor and resolve it when rendering:

```tsx
const [notice, setNotice] = useState<LocalizedText>("");
setNotice(localizedText("discounts:editor.draftSaved", {
  defaultValue: "Draft saved.",
}));
<p role="status">{resolveLocalizedText(notice, t, locale)}</p>
```

`LocalizedText` also accepts a string for authored or unknown external text.
Descriptors can contain nested messages. Numeric display values are formatted
at resolution; the special `count` retains its numeric plural-selection value.
Use `moneyValue(minor, currency)` inside a retained message so changing
languages also updates the display of its exact amount. Keep opaque identifiers
as strings. `FieldIssue.message` supports descriptors;
custom field renderers must call `fieldError(validation, name, t, locale)`.
Shared validators can accept a `ValidationCopy` function. Pass
`localizedText` when the form will keep the result in state.
`APIError.presentation` holds optional owned presentation text without changing
wire error codes or response schemas. Store asynchronous errors and resolve
them at display, rather than reissuing an upload/payment/request after a language
change. For idempotent actions, retain the original request key and payload
through retries, including any generated subject. Use the current language
when navigating after the response arrives.

Known application-owned server errors are mapped at the client presentation
boundary. Preserve field paths, validation limits, request bodies, permissions,
server outcomes and unknown/third-party text. Never translate JSON keys, enum
values, IDs, addresses, canonical form numbers, tokens or clipboard contents.
For a maximum character count, use the shared `ui:validation.maximumCharacters`
message and pass its numeric `maximum`. Match the server's inclusive limit and
its Unicode counting rules when validating text entered in the browser. For
final pay, assignment and payment cases, use `ui/text-limits.ts`. It counts
code points, includes outer whitespace in the maximum and trims it for the
minimum. An HTML `maxLength` counts UTF-16 units and can block valid input.
Raw audit evidence and user/staff notes remain exact. Published CMS/policy copy,
article bodies, catalog labels and submitted content are authored data; their
surrounding application controls are localized. Do not rewrite accepted terms
or historical consent snapshots.

Go request-triggered verification/security email uses `i18n.WithLocale`/
`i18n.Locale`, `i18n.Text` and `emailtemplate.RenderLocale`. The chosen language
is carried only in the existing encrypted, expiring mail payload. Older payloads
remain English. HTML and plain text preserve code bytes and trusted destinations;
HTML sets `lang` and `dir`, with codes/addresses isolated LTR. Go catalog strings
use the pinned package's positional formatting, and code arguments remain `%s`
to preserve ASCII digits. See `backend/internal/i18n/README.md`.

**Owner-approved exception, 13 November 2026:** scheduled activity/availability
email remains English. Staff-triggered recovery notices also remain English
because the recipient has no durable language preference. No language database
migration was added. Local request language must not be mistaken for another
recipient's preference.

## Formatting and RTL

Use `createFormatters(locale)` outside React and its returned methods from
`useI18n` inside React. `formatMoney` accepts integer minor-unit strings/BigInts,
retains the actual currency and the application's existing two-decimal contract,
and does not round through JavaScript `Number`. `formatMinor` is its exact
currency-free display. `formatDecimal` formats arbitrary decimal strings without
losing historical crypto precision or trailing zeros; its default is ungrouped.
Use canonical original values for submission and copying. Percent helpers in
`ui/price.tsx` format the server's percentage; they never calculate a discount.
Use `ui/price-line-label.ts` and `PriceLineText` to display saved price lines.
The helper recognizes generated labels from their pricing context and keeps
authored quote lines, product titles and coupon codes as entered. A historical
single-line quote can exactly match the default “Quoted scope” row. In that
case, the translated view includes a disclosure with the original English
wording. A positive saving recorded at zero whole percent displays as below
1%; the amount and currency still come from the saved record.

Script font fallbacks (Arabic, Japanese, Chinese), their heading leading and
the right-to-left mirroring rules live in `app/i18n/locale-scripts.css`.
`FoundationHead` links it only when the page language is not English, so the
shared English stylesheet stays within its 9 KiB gzip budget (owner decision
D7). Put any further language-only CSS there, not in the shared sheet.

The currency code may move onto another line at large text sizes. Keep the digits
together, follow the locale's currency order and show the exact API price as soon
as it changes. Failed product artwork keeps its localized accessible description
and shows the Playora mark in the reserved image space.

Use `i18n/date.ts` for compact display dates. Omit the current year in the
displayed zone, use a 24-hour clock, and include the weekday for sessions.
Keep the booking's zone and distinguish both offsets when a clock change repeats
a local hour. `LocalTime` displays viewer-local records. Use `FeedTime` for order
activity and notifications. For a past event under 24 hours old it shows relative
time with the absolute timestamp in its accessible name and tooltip.
Keep original timestamps in `dateTime` attributes and payloads.

Localize the page name and add the single ` — PLAYORA` suffix to standard
document titles. Preserve the storefront homepage's separate search title.

Numbering systems follow the runtime's Intl
locale data, so do not hard-code Arabic digit glyph assumptions into tests.

The root sets `<html lang=... dir=...>`. Use CSS logical properties (`margin-inline`,
`padding-inline`, `inset-inline-start`, `text-align: start`) and flexible wrapping.
Mirror only directional icons with `<Icon directional ... />`. Do not mirror
logos, media playback, clocks, physical image focal coordinates or chart meaning.
Keep IDs, email/URL inputs, codes and canonical numeric inputs LTR; isolate mixed
values with `bdi` or the established code/money styles. Authored text uses
`dir="auto"` where appropriate. Do not introduce forced text transforms or fixed
heights that clip French/Russian/CJK text. Test menus, breadcrumbs, dialogs,
tables, validation summaries and mobile controls with Arabic, not just headings.

Changing locale must retain meaningful component identities: use record IDs,
field keys and stable semantic section IDs, never translated labels as keys.
Do not add language to an upload effect's lifecycle dependencies or reset a
private media grant, payment operation or dirty form merely to update wording.

## Game availability wording (card #372, 8 December 2026)

Owner decisions on #375: "Paused" and "Not open yet" are approved; game names
stay Latin in every language; no promise and no count.

- State words live in `catalog:gameState`: `paused`, `notOpenYet` (one
  game), `notOpenHeading` (the /games heading over the list), and the
  list lines `pausedGames` and `notOpenGames`, used on home and in the Games
  menu. Fill `{{games}}` with `gameNameList` (`Intl.ListFormat`, each name
  isolated). `<label>` marks the state word; the translation owns the space
  after it (none after a full-width colon). Translator note: no
  date, no promise ("coming soon", "will reopen", "Скоро", "即将推出",
  "Segera hadir" are wrong), and no count of games or services.
- `catalog:gameState.notOffered.{boost,shop,accounts}` is one complete
  sentence for each single open service. Never build it from a joined list:
  French and Russian verbs agree with the subject.
- The homepage (card #559, rebuilt to the canvas) uses `home:hero.*` (the
  h1 "Boosts, in‑game items and accounts for {{game}}." with a non-breaking
  hyphen, the rail label, the state words, the portal actions, Pause/Play and
  the "{{game}}: {{state}}" announcement after a game switch), `home:climb.*`
  (the rank ladder, its hints, "Priced in the next step" and the reason a
  climb cannot be ordered: the game is not open, or its boosting is not
  available), `home:offers.*`, `home:services.*`, `home:wallet.*`,
  `home:buying.*`, `home:promises.*`, `home:sell.*` and `home:faq.*`.
  Lists of game names use `Intl.ListFormat`. Game names are `<bdi>`; game art
  never mirrors. Staff pause reasons never render on the homepage.
- `ui:navigation.footerGameMarks` is the notice that game names and marks
  belong to their owners. The footer shows it (card #456).
- Staff pause reasons are English authored text and render with
  `lang="en" dir="auto"` (`capabilitiesFor(...).authored`). The whole-game
  pause sentence is translated (`catalog:services.temporarilyUnavailable`), so
  it is not marked.
- Catalog game descriptions are authored data. Wild Rift's says "League of
  Legends: Wild Rift" while its name is "Wild Rift"; it goes to the staff copy
  pass. No page shows a closed game's description.

Native-speaker review needed for these strings in all six languages, most of
all: Japanese `未公開` for "Not open yet" (`未提供` overlaps the
not-offered sentences; `準備中` reads as a promise); the singular French
`Pas encore ouvert` and Russian `Пока не открыто` state words next to the
plural headings `Pas encore ouverts` and `Пока не открыты`; Arabic `رفع التصنيف` in the neutral headline, which narrows
"boosts" to rank boosting; Russian `Пока не открыто` and the plural
`Пока не открыты`; Arabic `لم تُفتح بعد` and the `لا يتوفر … ولا …`
sentences; the World of Warcraft and Dota 2 gaming terms (raid, dungeon,
leveling, MMR); the non-affiliation notice, which may also get legal
review; and the switcher strings of card #456: the state sentences
("Boosting is paused for {{game}}." and "… isn't open … yet"), whose word
order around a Latin game name is untested by a native reader in Arabic and
Japanese, and "Build this boost", where Arabic `ابنِ رفع التصنيف هذا` narrows
"boost" to rank boosting as the neutral headline does.

Also needed, in all six languages, for the staff finance strings of card #1076
(`earnings:credit.*`, `earnings:finalEvent.*`, the "Change final pay" strings in
`earnings:finalPay.*`, `earnings:payChip.ownerTurn`, `payments:creditFunding.*`
and the `resale:payoutQueue` marks for a buyer who paid with spending credit),
most of all the sentences that put a booster's name and an amount together.

## Adding another language

1. Add the locale and native name to the frontend locale registry and normalize
   only intentionally supported browser tags. Set its direction explicitly.
2. Add every namespace under its new locale folder, with its Intl plural
   categories, named placeholders and rich-tag structure.
3. Add the corresponding Go catalog/normalization when repository-owned mail
   supports that language. Preserve the scheduled-email exception until a new
   owner decision and a recipient-language design exist.
4. Extend catalog-check locale lists, fixtures, selector, detection, SSR,
   formatting, canonical/hreflang/sitemap and email tests.
5. Verify fonts, wrapping, bidi, language switching and initial hydration on
   mobile and desktop. Traditional Chinese needs a separate `zh-Hant` catalog
   and explicit Hant/TW/HK/MO mapping; do not alias it to Simplified Chinese.

## Verification commands and quality

Run commands from this feature worktree, never from the original shared checkout:

```sh
cd /Users/arshia/.codex/worktrees/playora-i18n/boosting/frontend
npm run i18n:check
npm run i18n:audit
npm run format:check
npm run typecheck
npm run lint
npx vitest run app/i18n
npm run test
npm run build
npm run test:server
npm run test:portals
node --test tests/i18n-rtl-layout.test.mjs
```

The catalog check verifies missing/extra keys, nonempty strings, interpolation
syntax/placeholders, balanced compatible rich tags and each locale's plural
categories. It runs in `frontend/Makefile`'s staged checks and the existing npm
validation workflow. `i18n:audit` checks directly rendered JSX, attributes,
inline filter field labels and hints, route descriptions, and visible or
accessible text in CSS `content` declarations. Supply translated labels
through markup or a translated data attribute such as `content: attr(data-label)`.
The audit has a narrow allowlist for exact brands and technical units. It cannot prove that every
computed string or pure helper is localized: also review dynamic templates,
registry maps, server messages and payload boundaries. Do not exempt whole
product folders or blanket-allow English prose. Use runtime language tests to
check actual labels and original request values together.

For changed Go email behavior, from `backend/`:

```sh
go test -race -count=1 ./internal/i18n ./internal/emailtemplate ./internal/identity
go run ./internal/emailtemplate/preview
```

Run the existing normal staged-change hook when committing. Its focused checks
are not the paused complete repository qualification gate. Do not bypass the
hook or claim a full-suite/live/physical-device result from focused synthetic
checks. Browser fixtures and emulation must be described as such.

Translations must preserve the original meaning, financial commitments, safety
instructions, privacy expectations and uncertainty. No language may invent a
payment, assignment, refund, notification promise or support guarantee. All six
additional languages still need native-speaker editorial review, especially
financial/legal copy, gaming terminology and Arabic grammatical flow. Automated
catalog checks and rendered checks do not establish native-speaker approval.
For a language review, compare financial, identity and consent messages with
their English source and rendered context. Check who pays whom, whether an
action was agreed or completed, and the exact amounts, deadlines and
placeholders. Return corrections to the original reviewer and record the
languages, surfaces, reviewer type and verification scope.

Read each conditional message with actual values. Seller payout instructions
distinguish when a transfer can start from when the seller receives it. Write
a complete message for each payout condition. For supplier quantity limits,
use separate messages for a known maximum and an unspecified maximum. Format
durations with the locale's hour unit and combine translated actions with
`Intl.ListFormat`. Check the grammar of both endpoints of a range, including
1 and 21. Verification emails should name the action the reader requested
while keeping its internal identifier in the request.

For each future feature, check: all owned and accessible copy translated; all
seven catalogs updated; correct plurals and exact formatting; authored/protocol
values preserved; stable state during selection; RTL and long/CJK text usable;
relevant checks passed; guide and audit records updated when scope changes.


## Audited surfaces

| Surface | Catalogs and boundaries |
| --- | --- |
| Public storefront and discovery | Home, navigation, games, package configuration, marketplace, news, contact, policy and review pages. Authored game descriptions, articles and reviews retain their supplied language. |
| Customer workspace | Sign-in, recovery, account, favorites, availability, orders, booking, support, notifications, purchases, deliveries, seller submissions, wallet and privacy. |
| Booster workspace | Sign-in and settings, assignments, scheduling, proof, progress, earnings, wallet and notifications. |
| Admin workspace | Staff navigation, catalog and content editors, shop, supplier routing, account resale, submissions, discounts, fulfillment, support, finance, operations, media, privacy and reports. |
| Shared components | Accessible names, empty states, form issues, dialogs, list/table controls, dates, quantities, currencies and directional navigation. |
| Server-generated copy | Identity verification messages, known API problem and field errors, event descriptions and repository default agreement clauses. Original accepted terms remain available on the record. |
| Indexable documents | Page titles and descriptions, canonical and alternate URLs, public sitemaps and homepage structured data. |

The catalog checker reports current namespace and message counts. The source audit checks directly rendered text, conditional expressions, template strings and visible attributes. It cannot identify the owner of arbitrary API data. Check the producing code when adding a new record type. For fixed field errors, use `fieldIssueMessage` from the shared form helpers and the mappings in `frontend/app/i18n/server-messages.ts`. Match only known application messages. Preserve identifiers and custom explanations.

The local portal fixture runs the production frontend against synthetic records. It checks all seven languages on the three sign-in pages, including opening the mobile storefront Menu. It exercises the storefront and workspace footers, admin account menu and each portal’s account preferences. It also checks initial French language negotiation, selection persistence, query and fragment retention, sign-in drafts, recovery dialogs, Arabic order records and document overflow at desktop and mobile widths. Run it from `frontend/` after building all three apps.

```sh
npm run test:portals
PLAYWRIGHT_ENGINE=webkit npm run test:portals
```
