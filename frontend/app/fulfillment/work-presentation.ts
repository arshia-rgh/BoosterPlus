import { createTranslator, type Translator } from "../i18n/runtime";
import { joinSeparators } from "../ui/separators";
import type { RankRoute, Work } from "./model";
import { stateOption } from "../orders/model";
import type { ListTone } from "../ui/list-rows";

/** A short next step for assignment lists, which load no readiness. */
export function workNextStep(
  work: Pick<Work, "state" | "completion_pending">,
  t: Translator = createTranslator("en"),
) {
  if (work.completion_pending)
    return t(
      "fulfillment:copy.sentForApprovalWeLlTellYouIfAnythingElseIsNeeded",
      {
        defaultValue:
          "Sent for approval. We'll tell you if anything else is needed.",
      },
    );
  switch (work.state) {
    case "on_hold":
      return t(
        "fulfillment:copy.onHoldOpenItToSeeTheReasonAndWhatResumingNeeds",
        {
          defaultValue:
            "On hold. Open it to see the reason and what resuming needs.",
        },
      );
    case "queued":
      return t("fulfillment:copy.openItToSeeWhetherYouCanStart", {
        defaultValue: "Open it to see whether you can start.",
      });
    case "in_progress":
      return t("fulfillment:copy.youReWorkingOnThisKeepTheCustomerUpdated", {
        defaultValue: "You're working on this. Keep the customer updated.",
      });
    case "completed":
      return t("fulfillment:copy.approvedYourPayIsReleasedSeparately", {
        defaultValue: "Approved. Your pay is released separately.",
      });
    case "cancelled":
      return t("fulfillment:copy.thisJobWasCancelledNoMoreWorkIsNeeded", {
        defaultValue: "This job was cancelled. No more work is needed.",
      });
    default:
      return t("fulfillment:copy.thisJobIsClosedNoActionIsNeeded", {
        defaultValue: "This job is closed. No action is needed.",
      });
  }
}

export function workStatus(
  work: Pick<Work, "state" | "completion_pending">,
  t: Translator = createTranslator("en"),
) {
  // The Pro boards name the queue's own states (card #567).
  if (work.completion_pending)
    return t("fulfillment:queueState.review", {
      defaultValue: "Awaiting completion review",
    });
  if (work.state === "queued")
    return t("fulfillment:queueState.queued", { defaultValue: "Queued" });
  return stateOption(work.state, t);
}

/**
 * Status mark for assignment lists, as the Pro boards draw it (card #567):
 * work under way and work awaiting review are info, a hold is the
 * booster's move (amber), and queued, completed and closed work is neutral.
 */
export function workTone(
  work: Pick<Work, "state" | "completion_pending">,
): ListTone {
  if (work.completion_pending) return "working";
  if (work.state === "on_hold") return "action";
  if (work.state === "in_progress") return "working";
  return "closed";
}

/**
 * R-093: a service key as words, "rank_boost" → "Rank boost", for the
 * fallback when the backend's `service_name` is absent. Never the raw key.
 */
export function serviceLabel(
  key: string,
  t: Translator = createTranslator("en"),
) {
  // Already a name ("Ranked wins"): leave it as written.
  if (/[A-Z\s]/.test(key)) return key;
  const words = key.replace(/[_-]+/g, " ").trim();
  return words
    ? words.charAt(0).toUpperCase() + words.slice(1)
    : t("fulfillment:workPresentation.boost", { defaultValue: "Boost" });
}

/**
 * R-093 with H3 (round 10): the backend's public `service_name` when it
 * sends one, else the key as words.
 */
export function serviceTitle(
  item: {
    service: string;
    service_name?: string | undefined;
  },
  t: Translator = createTranslator("en"),
) {
  // Y5: package names carry " · " (M5); no phone line starts with one.
  return joinSeparators(
    item.service_name?.trim() || serviceLabel(item.service, t),
  );
}

/**
 * H3: the climb as one line, "Legend 3 stars → Mythic", from the backend's
 * `rank_route` (public labels only). None without a route: it is never
 * rebuilt from `shared`.
 */
export function routeLine(route: RankRoute | undefined, locale = "en") {
  if (!route) return "";
  const end = (side: RankRoute["from"]) =>
    side.units_display ? `${side.label} ${side.units_display}` : side.label;
  // Right to left: isolate each Latin end (FSI…PDI) and point the arrow on.
  return locale === "ar"
    ? `\u2068${end(route.from)}\u2069 ← \u2068${end(route.to)}\u2069`
    : `${end(route.from)} → ${end(route.to)}`;
}
