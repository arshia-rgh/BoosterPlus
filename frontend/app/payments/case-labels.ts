import type { Locale } from "../i18n/locale";
import type { Translator } from "../i18n/runtime";
const copy = (t: Translator | undefined, key: string, value: string) =>
  t ? t(key, { defaultValue: value }) : value;
// Plain words for service cases, shared by the customer Help tab and the admin
// Payment & cases section (FLOW231). Never print a raw key.

const kinds = (t?: Translator) =>
  new Map([
    [
      "dispute",
      copy(t, "payments:caseLabels.theWorkIsnTRight", "The work isn't right"),
    ],
    [
      "cancellation",
      copy(t, "payments:caseLabels.cancelMyOrder", "Cancel my order"),
    ],
    [
      "no_show",
      copy(
        t,
        "payments:caseLabels.theBoosterMissedASession",
        "The booster missed a session",
      ),
    ],
    [
      "missed_target",
      copy(
        t,
        "payments:caseLabels.theTargetWasnTReached",
        "The target wasn't reached",
      ),
    ],
    [
      "payment",
      copy(t, "payments:caseLabels.paymentProblem", "Payment problem"),
    ],
  ]);
export const getCaseKindOptions = (t?: Translator) => [...kinds(t).entries()];
export const caseKindOptions = getCaseKindOptions();
export function caseKindLabel(kind: string, t?: Translator) {
  return (
    kinds(t).get(kind) ??
    copy(t, "payments:caseLabels.otherProblem", "Other problem")
  );
}

const outcomes = (t?: Translator) =>
  new Map([
    [
      "retain",
      copy(
        t,
        "payments:caseLabels.keepTheOrderAsItIs",
        "Keep the order as it is",
      ),
    ],
    [
      "continue",
      copy(t, "payments:caseLabels.continueTheWork", "Continue the work"),
    ],
    ["rework", copy(t, "payments:caseLabels.redoTheWork", "Redo the work")],
    [
      "cancel",
      copy(t, "payments:caseLabels.cancelTheOrder", "Cancel the order"),
    ],
  ]);
export const getCaseOutcomeOptions = (t?: Translator) => [
  ...outcomes(t).entries(),
];
export const caseOutcomeOptions = getCaseOutcomeOptions();
export function caseOutcomeLabel(outcome: string, t?: Translator) {
  return (
    outcomes(t).get(outcome) ??
    copy(t, "payments:caseLabels.seeTheNoteBelow", "See the note below")
  );
}

export type CustomerCaseStatus = {
  chip: string;
  line: string;
  button: string;
  primary: boolean;
};
/** One chip, one "what's needed" line and one action per customer state. */
export function customerCaseStatus(
  state: string,
  account = false,
  t?: Translator,
): CustomerCaseStatus {
  switch (state) {
    case "awaiting_customer":
      return {
        chip: copy(t, "payments:caseLabels.yourTurn", "Your turn"),
        line: copy(
          t,
          "payments:caseLabels.weNeedAReplyFromYou",
          "We need a reply from you.",
        ),
        button: copy(t, "payments:caseLabels.reply", "Reply"),
        primary: true,
      };
    case "decided":
      return {
        chip: copy(t, "payments:caseLabels.yourTurn", "Your turn"),
        line: copy(
          t,
          "payments:caseLabels.readOurDecisionThenAcceptItOr",
          "Read our decision, then accept it or appeal.",
        ),
        button: copy(t, "payments:caseLabels.seeDecision", "See decision"),
        primary: true,
      };
    case "appealed":
      return {
        chip: copy(t, "payments:caseLabels.weReLooking", "We're looking"),
        line: copy(
          t,
          "payments:caseLabels.weReReviewingYourAppeal",
          "We're reviewing your appeal.",
        ),
        button: copy(t, "payments:caseLabels.openCase", "Open case"),
        primary: false,
      };
    case "closed":
      return {
        chip: copy(t, "payments:caseLabels.closed", "Closed"),
        line: "",
        button: copy(t, "payments:caseLabels.view", "View"),
        primary: false,
      };
    default:
      return {
        chip: copy(t, "payments:caseLabels.weReLooking", "We're looking"),
        line: account
          ? copy(
              t,
              "payments:caseLabels.weReLookingIntoItAccountAccessIs",
              "We're looking into it. Account access is paused meanwhile.",
            )
          : copy(
              t,
              "payments:caseLabels.weReLookingIntoItWorkIsPaused",
              "We're looking into it. Work is paused meanwhile.",
            ),
        button: copy(t, "payments:caseLabels.openCase", "Open case"),
        primary: false,
      };
  }
}

/** Staff chip for the selected case and the case select options. */
export function staffCaseChip(state: string, t?: Translator) {
  switch (state) {
    case "awaiting_customer":
      return copy(
        t,
        "payments:caseLabels.waitingForCustomer",
        "Waiting for customer",
      );
    case "decided":
      return copy(t, "payments:caseLabels.decisionSent", "Decision sent");
    case "appealed":
      return copy(t, "payments:caseLabels.appealToReview", "Appeal to review");
    case "closed":
      return copy(t, "payments:caseLabels.closed", "Closed");
    default:
      return copy(t, "payments:caseLabels.replyNeeded", "Reply needed");
  }
}

/** True when the case waits on staff, so Review case is the primary action. */
export function staffTurn(
  record: { state: string; appeal_until: string | null; policy: unknown },
  now: number,
) {
  if (["open", "awaiting_staff", "appealed"].includes(record.state))
    return true;
  return (
    record.state === "decided" &&
    !!record.policy &&
    !appealOpen(record.appeal_until, now)
  );
}

export function appealOpen(until: string | null, now: number) {
  return !!until && new Date(until).getTime() > now;
}

export function staffCaseLine(
  record: { state: string; appeal_until: string | null; policy: unknown },
  now: number,
  t?: Translator,
  locale: Locale = "en",
  timeZone?: string,
) {
  switch (record.state) {
    case "awaiting_customer":
      return copy(
        t,
        "payments:caseLabels.waitingForTheCustomer",
        "Waiting for the customer.",
      );
    case "appealed":
      return copy(
        t,
        "payments:caseLabels.theCustomerAppealedReplyNeededFromYou",
        "The customer appealed. Reply needed from you.",
      );
    case "closed":
      return copy(
        t,
        "payments:caseLabels.thisCaseIsClosed",
        "This case is closed.",
      );
    case "decided":
      if (record.appeal_until && appealOpen(record.appeal_until, now))
        return t
          ? t("payments:caseLabels.waitingForAppealDeadline", {
              defaultValue:
                "Decision sent; waiting for the customer or the appeal window to end on {{deadline}}.",
              deadline: deadline(record.appeal_until, locale, timeZone),
            })
          : `Decision sent; waiting for the customer or the appeal window to end on ${deadline(record.appeal_until, locale, timeZone)}.`;
      return record.policy
        ? copy(
            t,
            "payments:caseLabels.decisionSentTheAppealWindowHasEnded",
            "Decision sent. The appeal window has ended, so you can close the case.",
          )
        : copy(
            t,
            "payments:caseLabels.decisionSentWaitingForTheCustomer",
            "Decision sent; waiting for the customer.",
          );
    default:
      return copy(
        t,
        "payments:caseLabels.replyNeededFromYou",
        "Reply needed from you.",
      );
  }
}

/** Case update action names; never `replaceAll("_", " ")`. */
export function caseEventLabel(action: string, t?: Translator) {
  switch (action) {
    case "opened":
      return copy(t, "payments:caseLabels.opened", "Opened");
    case "reply":
    case "replied":
      return copy(t, "payments:caseLabels.replied", "Replied");
    case "requested_information":
      return copy(
        t,
        "payments:caseLabels.askedForDetails",
        "Asked for details",
      );
    case "decide":
    case "decided":
      return copy(t, "payments:caseLabels.decision", "Decision");
    case "accept":
    case "accepted":
      return copy(t, "payments:caseLabels.accepted", "Accepted");
    case "appeal":
    case "appealed":
      return copy(t, "payments:caseLabels.appealed", "Appealed");
    case "finalize":
    case "closed":
      return copy(t, "payments:caseLabels.closed", "Closed");
    default:
      return copy(t, "payments:caseLabels.update", "Update");
  }
}

export function appealsLine(count: number, t?: Translator) {
  if (count < 1) return "";
  if (t)
    return t("payments:caseLabels.appealed", {
      count,
      defaultValue:
        count === 1
          ? "You've appealed once."
          : "You've appealed {{count, number}} times.",
    });
  return count === 1
    ? "You've appealed once."
    : `You've appealed ${String(count)} times.`;
}

/** Uses the caller's locale and timezone without changing the deadline. */
export function deadline(
  value: string,
  locale: Locale = "en",
  timeZone?: string,
) {
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    ...(timeZone ? { timeZone } : {}),
  })
    .format(new Date(value))
    .replace(/^(\w+),/, "$1");
}
export function shortDay(
  value: string,
  locale: Locale = "en",
  timeZone?: string,
) {
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {
    day: "numeric",
    month: "short",
    ...(timeZone ? { timeZone } : {}),
  }).format(new Date(value));
}

/** "At least 10 characters" style issues, with the designer's wording. */
export function textIssues(
  path: string,
  value: string,
  min: number,
  max: number,
  t?: Translator,
) {
  if (value.includes("\0") || Array.from(value.trim()).length < min)
    return [
      {
        path,
        message: t
          ? t("payments:caseLabels.writeAtLeastCharacters", {
              defaultValue: "Write at least {{count, number}} characters.",
              count: min,
            })
          : `Write at least ${String(min)} characters.`,
      },
    ];
  if (Array.from(value).length > max)
    return [
      {
        path,
        message: t
          ? t("payments:caseLabels.keepUnderCharacters", {
              defaultValue: "Keep this under {{count, number}} characters.",
              count: max,
            })
          : `Keep this under ${max.toLocaleString("en-US")} characters.`,
      },
    ];
  return [];
}
