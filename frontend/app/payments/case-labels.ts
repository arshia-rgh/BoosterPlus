// Plain words for service cases, shared by the customer Help tab and the admin
// Payment & cases section (FLOW231). Never print a raw key.

const kinds = new Map([
  ["dispute", "The work isn't right"],
  ["cancellation", "Cancel my order"],
  ["no_show", "The booster missed a session"],
  ["missed_target", "The target wasn't reached"],
  ["payment", "Payment problem"],
]);
export const caseKindOptions = [...kinds.entries()];
export function caseKindLabel(kind: string) {
  return kinds.get(kind) ?? "Other problem";
}

const outcomes = new Map([
  ["retain", "Keep the order as it is"],
  ["continue", "Continue the work"],
  ["rework", "Redo the work"],
  ["cancel", "Cancel the order"],
]);
export const caseOutcomeOptions = [...outcomes.entries()];
export function caseOutcomeLabel(outcome: string) {
  return outcomes.get(outcome) ?? "See the note below";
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
): CustomerCaseStatus {
  switch (state) {
    case "awaiting_customer":
      return {
        chip: "Your turn",
        line: "We need a reply from you.",
        button: "Reply",
        primary: true,
      };
    case "decided":
      return {
        chip: "Your turn",
        line: "Read our decision, then accept it or appeal.",
        button: "See decision",
        primary: true,
      };
    case "appealed":
      return {
        chip: "We're looking",
        line: "We're reviewing your appeal.",
        button: "Open case",
        primary: false,
      };
    case "closed":
      return { chip: "Closed", line: "", button: "View", primary: false };
    default:
      return {
        chip: "We're looking",
        line: account
          ? "We're looking into it. Account access is paused meanwhile."
          : "We're looking into it. Work is paused meanwhile.",
        button: "Open case",
        primary: false,
      };
  }
}

/** Staff chip for the selected case and the case select options. */
export function staffCaseChip(state: string) {
  switch (state) {
    case "awaiting_customer":
      return "Waiting for customer";
    case "decided":
      return "Decision sent";
    case "appealed":
      return "Appeal to review";
    case "closed":
      return "Closed";
    default:
      return "Reply needed";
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
) {
  switch (record.state) {
    case "awaiting_customer":
      return "Waiting for the customer.";
    case "appealed":
      return "The customer appealed. Reply needed from you.";
    case "closed":
      return "This case is closed.";
    case "decided":
      if (record.appeal_until && appealOpen(record.appeal_until, now))
        return `Decision sent; waiting for the customer or the appeal window to end on ${deadline(record.appeal_until)}.`;
      return record.policy
        ? "Decision sent. The appeal window has ended, so you can close the case."
        : "Decision sent; waiting for the customer.";
    default:
      return "Reply needed from you.";
  }
}

/** Case update action names; never `replaceAll("_", " ")`. */
export function caseEventLabel(action: string) {
  switch (action) {
    case "opened":
      return "Opened";
    case "reply":
    case "replied":
      return "Replied";
    case "requested_information":
      return "Asked for details";
    case "decide":
    case "decided":
      return "Decision";
    case "accept":
    case "accepted":
      return "Accepted";
    case "appeal":
    case "appealed":
      return "Appealed";
    case "finalize":
    case "closed":
      return "Closed";
    default:
      return "Update";
  }
}

export function appealsLine(count: number) {
  if (count < 1) return "";
  return count === 1
    ? "You've appealed once."
    : `You've appealed ${String(count)} times.`;
}

const deadlineFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
/** "Mon 9 Nov, 12:44". */
export function deadline(value: string) {
  return deadlineFormat.format(new Date(value)).replace(/^(\w+),/, "$1");
}
const dayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
});
/** "6 Nov". */
export function shortDay(value: string) {
  return dayFormat.format(new Date(value));
}

/** "At least 10 characters" style issues, with the designer's wording. */
export function textIssues(
  path: string,
  value: string,
  min: number,
  max: number,
) {
  if (value.includes("\0") || Array.from(value.trim()).length < min)
    return [{ path, message: `Write at least ${String(min)} characters.` }];
  if (Array.from(value).length > max)
    return [
      {
        path,
        message: `Keep this under ${max.toLocaleString("en-US")} characters.`,
      },
    ];
  return [];
}
