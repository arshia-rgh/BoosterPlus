import { createTranslator, type Translator } from "../i18n/runtime";
import type { Work } from "./model";
import { stateOption } from "../orders/model";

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
  return work.completion_pending
    ? t("fulfillment:copy.awaitingApproval", {
        defaultValue: "Awaiting approval",
      })
    : stateOption(work.state, t);
}
