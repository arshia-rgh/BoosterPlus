# Playora internationalization implementation plan

**Goal:** Localize the committed Playora product for English, Modern Standard Arabic, French, Indonesian, Japanese, Simplified Chinese and Russian while preserving all business/security invariants.
**Baseline:** local main d9a067d9d7d8559104064316f1cf89c402945361; feature branch feat/playora-i18n; isolated worktree /Users/arshia/.codex/worktrees/playora-i18n/boosting. Never alter the original checkout or integrate into main.
**Architecture:** i18next and react-i18next, separate request/root instances, explicit organized catalogs. Existing paths are preserved; `?lang=…` identifies localized routes. Explicit query > saved cookie > supported Accept-Language > English. Locale resources are server loaded and passed for hydration, internal links retain locale, localized public canonicals and alternates use trusted origins. Monetary values remain exact minor-unit strings and currency codes, with explicit timezones.
**Scope:** storefront, customer, booster, admin, error/validation/a11y/metadata, request-triggered repository-owned emails; preserve authored content, identifiers and third-party text. Scheduled emails remain English by the owner's explicit decision on 13 November 2026; no durable preference migration.

- [x] Audit committed surfaces and establish isolated dependency/test baseline.
- [x] Add shared locale negotiation, request-scoped catalog/provider, native-name picker and locale-preserving routing; test normalization, precedence, fallback, SSR isolation and transitions.
- [x] Add exact locale-aware money, number, percent/date utilities; test precision, actual currency and timezone retention.
- [x] Migrate application-owned messages by domain, with complete seven-locale translations, whole messages, named interpolation and plurals; keep a surface inventory.
- [x] Localize request-triggered emails/error presentation without changing response contracts; test English scheduled fallback.
- [x] Add Arabic logical layout support and bidi isolation; inspect mobile and desktop plus longer/CJK text.
- [x] Add catalog key/syntax/placeholder/hardcoded checks to existing workflow, durable guide and explicit policy in both AGENTS.md and CLAUDE.md, preserving all previous instructions.

## Delivery criteria

Use the normal feature-branch commit checks for formatting, linting, types,
tests, builds and security. Run the scoped browser checks on the production
builds, review the changes independently and repeat checks after corrections.
Leave the verified commit and its worktree available for review. Integration
and publication require a separate owner instruction.

## Review focus
- Concurrent SSR requests must never share mutable locale state.
- Locale selection must retain unsaved drafts and query parameters, preserve explicit choices and portal authentication boundaries.
- BigInt money precision, negative values, actual currency and explicit timezone must survive formatting.
- User/staff-authored content and server errors must not be accidentally translated or displayed as raw keys.
- RTL controls, directional-only icons, mixed-script values and mobile/CJK wrapping must stay usable.
