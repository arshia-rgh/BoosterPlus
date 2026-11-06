import type { Work } from "./model";
import { stateOption } from "../orders/model";

/** A short next step for assignment lists, which load no readiness. */
export function workNextStep(work: Pick<Work, "state" | "completion_pending">) {
  if (work.completion_pending)
    return "Sent for approval. We'll tell you if anything else is needed.";
  switch (work.state) {
    case "on_hold":
      return "On hold. Open it to see the reason and what resuming needs.";
    case "queued":
      return "Open it to see whether you can start.";
    case "in_progress":
      return "You're working on this. Keep the customer updated.";
    case "completed":
      return "Approved. Your pay is released separately.";
    case "cancelled":
      return "This job was cancelled. No more work is needed.";
    default:
      return "This job is closed. No action is needed.";
  }
}

export function workStatus(work: Pick<Work, "state" | "completion_pending">) {
  return work.completion_pending
    ? "Awaiting approval"
    : stateOption(work.state);
}
