import { useEffect, useRef, type ReactNode } from "react";
import { OwnedTerm } from "../i18n/owned-term";
import { useI18n } from "../i18n/provider";
import { Link, useLocation, type Location } from "../portal-router";
import { Disclosure } from "../ui/primitives/disclosure";
import { tabRow } from "../ui/primitives/tabs";
import type { Translator } from "../i18n/runtime";
import type { ListTone } from "../ui/list-rows";
import { readSection, sectionLocation } from "../ui/record-section";
import { optionsFor } from "../catalog/model";
import { reviewAnswer, stateSchema, type Review, type Revision } from "./model";
import "../ui/primitives/surfaces.css";
import "../ui/primitives/tabs.css";
import "./parts.css";

/** What the staff record and the customer's own record share (card #572). */

const sections = ["overview", "policy", "history"] as const;
export type Section = (typeof sections)[number];

export function useSection(): Section {
  const { pathname, search } = useLocation();
  const asked = readSection(pathname, search);
  return sections.find((section) => section === asked) ?? "overview";
}

/** The buyer's one filter for hidden and rejected reviews. */
export const changesRequested = "changes_requested";

type State = Review["review"]["state"];

/** The buyer's words for a review's state; staff keep their own (model.ts). */
export function customerState(
  state: State,
  t: Translator,
  closed = false,
): [string, ListTone] {
  switch (state) {
    case "published":
      return [t("mine.published", { defaultValue: "Published" }), "done"];
    case "pending":
      return [t("mine.inReview", { defaultValue: "In review" }), "working"];
    case "withdrawn":
      return [t("mine.withdrawn", { defaultValue: "Withdrawn" }), "closed"];
    default:
      return closed
        ? [t("mine.notPublished", { defaultValue: "Not published" }), "closed"]
        : [
            t("mine.changesRequested", { defaultValue: "Changes requested" }),
            "action",
          ];
  }
}

/** The list this record was opened from, with its filter and page. */
export function useReviewList(base: string) {
  const location: Location<unknown> = useLocation();
  const raw =
    location.state &&
    typeof location.state === "object" &&
    "reviewSearch" in location.state &&
    typeof location.state.reviewSearch === "string"
      ? location.state.reviewSearch
      : "";
  const input = new URLSearchParams(raw),
    query = new URLSearchParams();
  const status = input.get("state"),
    after = input.get("after");
  if (
    status !== null &&
    (status === "" ||
      status === changesRequested ||
      stateSchema.safeParse(status).success)
  )
    query.set("state", status);
  if (after && /^[a-zA-Z0-9_-]{1,180}$/.test(after)) query.set("after", after);
  // The pager's own trail, which its Previous link needs.
  const offset = input.get("offset"),
    pages = input.get("pages");
  if (after && offset && /^\d{1,9}$/.test(offset)) query.set("offset", offset);
  if (after && pages) query.set("pages", pages);
  return base + (query.size ? `?${query.toString()}` : "");
}

/** The record's sections as link tabs; each one keeps the list to return to. */
export function ReviewTabs({ overview }: { overview: string }) {
  const { t } = useI18n("reviews");
  const location: Location<unknown> = useLocation();
  const { pathname, search, state } = location;
  const current = useSection();
  const labels = {
    overview,
    policy: t("pages.acceptedPolicy", { defaultValue: "Accepted policy" }),
    history: t("pages.history", { defaultValue: "History" }),
  };
  return (
    <nav
      ref={tabRow}
      className="tabs-list review-tabs"
      aria-label={t("pages.reviewSections", {
        defaultValue: "Review sections",
      })}
    >
      {(["overview", "policy", "history"] as const).map((section) => (
        <Link
          key={section}
          className="tab"
          to={sectionLocation(pathname, search, section)}
          state={state}
          preventScrollReset
          aria-current={section === current ? "page" : undefined}
        >
          {/* eslint-disable-next-line security/detect-object-injection -- section is one of the three literals above. */}
          {labels[section]}
        </Link>
      ))}
    </nav>
  );
}

/** A section's content takes focus when its tab is chosen. */
export function SectionPanel({ children }: { children: ReactNode }) {
  const current = useSection();
  const shown = useRef(current);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (shown.current === current) return;
    shown.current = current;
    panel.current?.focus({ preventScroll: true });
  }, [current]);
  return (
    <div ref={panel} tabIndex={-1} className="review-section">
      {children}
    </div>
  );
}

/** The buyer's answers to the game's own feedback questions. */
export function Answers({
  value,
}: {
  value: Pick<Review, "answers" | "policy">;
}) {
  const { t, locale } = useI18n("reviews");
  const answered = value.policy.policy.fields.flatMap((field) => {
    const answer = value.answers[field.key];
    if (answer === undefined) return [];
    // A choice is stored as its key; people read its label.
    const options = optionsFor(field, value.policy);
    const label = (key: string) =>
      options.find((option) => option.key === key)?.label ?? key;
    return [
      {
        field,
        answer:
          typeof answer === "string"
            ? label(answer)
            : Array.isArray(answer)
              ? answer.map(label)
              : answer,
      },
    ];
  });
  if (!answered.length) return null;
  return (
    <dl className="review-answers">
      {answered.map(({ field, answer }) => (
        <div key={field.key}>
          <dt dir="auto">{field.label}</dt>
          <dd dir="auto">{reviewAnswer(answer, t, locale)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Quoted words keep their own direction inside our sentence. */
export const isolated = (text: string) => `\u2068${text}\u2069`;

/** One revision's full record: its text, answers, reply, note and policy. */
export function RevisionText({ row }: { row: Revision }) {
  const { t, formatNumber } = useI18n("reviews");
  return (
    <Disclosure
      className="review-revision"
      summary={
        <>
          {t("pages.showText", { defaultValue: "Show text" })}
          <span className="ui-visually-hidden">
            {" · "}
            {t("pages.revisionNumber", {
              defaultValue: "Revision {{number}}",
              number: formatNumber(row.version),
            })}
          </span>
        </>
      }
    >
      <p className="preserve-lines" dir="auto">
        {row.body}
      </p>
      <Answers value={row} />
      {row.response && (
        <p className="preserve-lines" dir="auto">
          {t("pages.response", {
            defaultValue: "PLAYORA response: {{response}}",
            response: isolated(row.response),
          })}
        </p>
      )}
      {row.internal_reason && (
        <p className="preserve-lines" dir="auto">
          {t("pages.internalNote", {
            defaultValue: "Internal note: {{note}}",
            note: isolated(row.internal_reason),
          })}
        </p>
      )}
      <p className="review-revision-label">
        {t("pages.acceptedPublicationPolicy", {
          defaultValue: "Accepted publication policy",
        })}
      </p>
      <p className="preserve-lines" dir="auto">
        <OwnedTerm value={row.policy.policy.content} accepted />
      </p>
    </Disclosure>
  );
}
