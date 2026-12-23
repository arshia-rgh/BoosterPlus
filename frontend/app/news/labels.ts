import { createTranslator, type Translator } from "../i18n/runtime";
import { formatDate } from "../ui/format";
import type { Locale } from "../i18n/locale";
import { kinds } from "./model";
/** A publication time: always UTC, as it is entered, and it says so. */
export function utcTime(value: string, t: Translator, locale: Locale) {
  return t("news:messages.utcTime", {
    defaultValue: "{{time}} UTC",
    time: formatDate(value, { style: "date-time", timeZone: "UTC", locale }),
  });
}
export function articleKinds(t: Translator = createTranslator("en")) {
  return kinds.map(
    ([key, label]) => [key, kindLabel(key, t) || label] as const,
  );
}
export function kindLabel(
  kind: string,
  t: Translator = createTranslator("en"),
) {
  return (
    new Map([
      ["update", t("news:kinds.update", { defaultValue: "Updates" })],
      ["patch", t("news:kinds.patch", { defaultValue: "Patch notes" })],
      ["guide", t("news:kinds.guide", { defaultValue: "Guides" })],
    ]).get(kind) ?? kind
  );
}
/** One article's type as visitors read it; staff keep `kindLabel`. */
export function publicKind(
  kind: string,
  t: Translator = createTranslator("en"),
) {
  return (
    new Map([
      ["update", t("news:publicKinds.update", { defaultValue: "News" })],
      ["patch", t("news:publicKinds.patch", { defaultValue: "Patch notes" })],
      ["guide", t("news:publicKinds.guide", { defaultValue: "Guide" })],
    ]).get(kind) ?? kind
  );
}
export function blockLabel(
  kind: string,
  t: Translator = createTranslator("en"),
) {
  return (
    new Map([
      ["paragraph", t("news:blocks.paragraph", { defaultValue: "paragraph" })],
      ["heading", t("news:blocks.heading", { defaultValue: "heading" })],
      ["quote", t("news:blocks.quote", { defaultValue: "quote" })],
      ["code", t("news:blocks.code", { defaultValue: "code" })],
      ["link", t("news:blocks.link", { defaultValue: "link" })],
      ["image", t("news:blocks.image", { defaultValue: "image" })],
      ["gallery", t("news:blocks.gallery", { defaultValue: "gallery" })],
      ["list", t("news:blocks.list", { defaultValue: "list" })],
      ["table", t("news:blocks.table", { defaultValue: "table" })],
      ["video", t("news:blocks.video", { defaultValue: "video" })],
    ]).get(kind) ?? kind
  );
}
/** Sentence-case block name for menus and block legends ("Image row"). */
export function blockTitle(
  kind: string,
  t: Translator = createTranslator("en"),
) {
  return (
    new Map([
      [
        "paragraph",
        t("news:blockTitles.paragraph", { defaultValue: "Paragraph" }),
      ],
      ["heading", t("news:blockTitles.heading", { defaultValue: "Heading" })],
      ["quote", t("news:blockTitles.quote", { defaultValue: "Quote" })],
      ["code", t("news:blockTitles.code", { defaultValue: "Code" })],
      ["link", t("news:blockTitles.link", { defaultValue: "Link" })],
      ["image", t("news:blockTitles.image", { defaultValue: "Image" })],
      ["gallery", t("news:blockTitles.gallery", { defaultValue: "Image row" })],
      ["list", t("news:blockTitles.list", { defaultValue: "List" })],
      ["table", t("news:blockTitles.table", { defaultValue: "Table" })],
      ["video", t("news:blockTitles.video", { defaultValue: "Video" })],
    ]).get(kind) ?? kind
  );
}
export function stateLabel(
  state: string,
  t: Translator = createTranslator("en"),
) {
  return (
    new Map([
      ["draft", t("news:states.draft", { defaultValue: "draft" })],
      ["scheduled", t("news:states.scheduled", { defaultValue: "scheduled" })],
      ["published", t("news:states.published", { defaultValue: "published" })],
      [
        "unpublished",
        t("news:states.unpublished", { defaultValue: "unpublished" }),
      ],
      ["archived", t("news:states.archived", { defaultValue: "archived" })],
      ["pending", t("news:states.pending", { defaultValue: "pending" })],
      ["running", t("news:states.running", { defaultValue: "running" })],
      ["complete", t("news:states.complete", { defaultValue: "complete" })],
      ["failed", t("news:states.failed", { defaultValue: "failed" })],
      ["cancelled", t("news:states.cancelled", { defaultValue: "cancelled" })],
      ["blocked", t("news:states.blocked", { defaultValue: "blocked" })],
      ["checking", t("news:states.checking", { defaultValue: "checking" })],
      ["skipped", t("news:states.skipped", { defaultValue: "skipped" })],
    ]).get(state) ?? state
  );
}
export function actionLabel(
  action: string,
  t: Translator = createTranslator("en"),
) {
  return (
    new Map([
      ["published", t("news:actions.published", { defaultValue: "published" })],
      [
        "scheduled_published",
        t("news:actions.scheduled_published", {
          defaultValue: "scheduled published",
        }),
      ],
      ["created", t("news:actions.created", { defaultValue: "created" })],
      ["saved", t("news:actions.saved", { defaultValue: "saved" })],
      [
        "unschedule",
        t("news:actions.unschedule", { defaultValue: "unschedule" }),
      ],
      ["create", t("news:actions.create", { defaultValue: "create" })],
      ["draft", t("news:actions.draft", { defaultValue: "draft" })],
      ["publish", t("news:actions.publish", { defaultValue: "publish" })],
      ["schedule", t("news:actions.schedule", { defaultValue: "schedule" })],
      [
        "cancel_schedule",
        t("news:actions.cancel_schedule", { defaultValue: "cancel schedule" }),
      ],
      ["unpublish", t("news:actions.unpublish", { defaultValue: "unpublish" })],
      ["archive", t("news:actions.archive", { defaultValue: "archive" })],
      ["restore", t("news:actions.restore", { defaultValue: "restore" })],
      [
        "scheduled_publish",
        t("news:actions.scheduled_publish", {
          defaultValue: "scheduled publish",
        }),
      ],
      [
        "schedule_blocked",
        t("news:actions.schedule_blocked", {
          defaultValue: "schedule blocked",
        }),
      ],
      [
        "schedule_cancelled",
        t("news:actions.schedule_cancelled", {
          defaultValue: "schedule cancelled",
        }),
      ],
    ]).get(action) ?? action
  );
}
/** Sentence case for a lower-case label ("draft" → "Draft"), per locale. */
export function upperFirst(text: string, locale: string) {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}
