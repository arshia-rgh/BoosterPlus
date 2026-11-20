import { createTranslator, type Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { createFormatters } from "../i18n/format";
import type { Blocker } from "../fulfillment/model";
import {
  checkingClarity,
  payBlocker,
  primaryBlocker,
  reasonLine,
  row,
  sentences,
  waitingToStart,
  wasSentBack,
  joinLabels,
  type Clarity,
  type ClarityAction,
  type ClarityReadiness,
} from "./order-clarity-shared";
import type { Work } from "../fulfillment/model";

function boosterMessages(t: Translator, locale: Locale) {
  const { formatNumber } = createFormatters(locale);

  const reviewPay = (work: Work): ClarityAction | undefined =>
    work.earnings_id
      ? {
          label: t("orders:clarity.reviewPay", { defaultValue: "Review pay" }),
          href: `/booster/earnings/${work.earnings_id}`,
        }
      : undefined;
  const updateProgress: ClarityAction = {
    label: t("orders:clarity.updateProgress", {
      defaultValue: "Update progress",
    }),
    section: "progress",
  };
  const messageCustomer: ClarityAction = {
    label: t("orders:clarity.messageCustomer", {
      defaultValue: "Message customer",
    }),
    section: "messages",
  };

  /** One booster sentence for a blocker. The Start line reuses it word for word. */
  function boosterBlocker(blocker: Blocker, work: Work): Clarity {
    switch (blocker.requirement) {
      case "pay_agreement":
        return blocker.state === "declined"
          ? row(
              "PLAYORA's turn",
              t("orders:clarity.youDeclinedThisPay", {
                defaultValue: "You declined this pay.",
              }),
              t("orders:clarity.weLlFollowUp", {
                defaultValue: "We'll follow up.",
              }),
              undefined,
              true,
            )
          : row(
              "Your turn",
              t("orders:clarity.acceptYourPayFirst", {
                defaultValue: "Accept your pay first.",
              }),
              "",
              reviewPay(work),
              true,
            );
      case "service_hold":
        return row(
          "PLAYORA's turn",
          t("orders:clarity.weReLookingIntoAProblemWithThisOrder", {
            defaultValue: "We're looking into a problem with this order.",
          }),
          t("orders:clarity.weLlUpdateYouHere", {
            defaultValue: "We'll update you here.",
          }),
          undefined,
          true,
        );
      case "details":
        return row(
          "Customer's turn",
          work.state === "on_hold"
            ? t("orders:clarity.cannotResumeDetails", {
                defaultValue:
                  "Can't resume yet: waiting for the customer to add their {{fields}}.",
                fields: joinLabels(blocker.fields ?? [], t, locale),
              })
            : t("orders:clarity.cannotStartDetails", {
                defaultValue:
                  "Can't start yet: waiting for the customer to add their {{fields}}.",
                fields: joinLabels(blocker.fields ?? [], t, locale),
              }),
          t("orders:clarity.weVeAskedThemOnTheirOrderPage", {
            defaultValue: "We've asked them on their order page.",
          }),
          messageCustomer,
          true,
        );
      case "game_access":
        if (blocker.state === "form_sent")
          return row(
            "Customer's turn",
            t("orders:clarity.waitingForTheCustomerToShareSignIn", {
              defaultValue: "Waiting for the customer to share sign-in.",
            }),
            "",
            undefined,
            true,
          );
        if (blocker.state === "expired")
          return row(
            "PLAYORA's turn",
            t("orders:clarity.theGameSignInExpired", {
              defaultValue: "The game sign-in expired.",
            }),
            work.coordination_id
              ? t(
                  "orders:clarity.supportNeedsToRequestItAgainToRemindThemUse",
                  {
                    defaultValue:
                      "Support needs to request it again. To remind them, use the shared chat; the customer reads it too.",
                  },
                )
              : t("orders:clarity.supportNeedsToRequestItAgain", {
                  defaultValue: "Support needs to request it again.",
                }),
            work.coordination_id
              ? {
                  label: t("orders:clarity.openTheSharedChat", {
                    defaultValue: "Open the shared chat",
                  }),
                  section: "messages",
                }
              : undefined,
            true,
          );
        return row(
          "PLAYORA's turn",
          t("orders:clarity.noGameSignInYet", {
            defaultValue: "No game sign-in yet.",
          }),
          t("orders:clarity.weLlGetItFromTheCustomerPleaseDonT", {
            defaultValue:
              "We'll get it from the customer. Please don't ask in chat.",
          }),
          undefined,
          true,
        );
      case "confirmed_session":
        return blocker.state === "proposed"
          ? row(
              "Your turn",
              t("orders:clarity.confirmTheSuggestedTime", {
                defaultValue: "Confirm the suggested time.",
              }),
              "",
              {
                label: t("orders:clarity.openSessions", {
                  defaultValue: "Open sessions",
                }),
                section: "sessions",
              },
              true,
            )
          : row(
              "Customer's turn",
              t("orders:clarity.noPlayTimeSuggestedYet", {
                defaultValue: "No play time suggested yet.",
              }),
              t("orders:clarity.keepYourAvailabilityUpToDate", {
                defaultValue: "Keep your availability up to date.",
              }),
              {
                label: t("orders:clarity.setAvailability", {
                  defaultValue: "Set availability",
                }),
                href: "/booster/calendar",
              },
              true,
            );
    }
  }

  const isYours = (blocker: Blocker) =>
    (blocker.requirement === "pay_agreement" && blocker.state !== "declined") ||
    (blocker.requirement === "confirmed_session" &&
      blocker.state === "proposed");

  const boosterPrimaryBlocker = (blockers: readonly Blocker[]) =>
    primaryBlocker(blockers, isYours);

  function boosterClarity(work: Work, readiness: ClarityReadiness): Clarity {
    const state = work.state;
    if (state === "completed" && work.pay_released)
      return row(
        "Finished",
        t("orders:clarity.approved", { defaultValue: "Approved." }),
        t("orders:clarity.yourPayHasBeenReleased", {
          defaultValue: "Your pay has been released.",
        }),
      );
    if (state === "completed")
      return row(
        "Finished",
        t("orders:clarity.approved", { defaultValue: "Approved." }),
        t("orders:clarity.yourPayIsReleasedSeparately", {
          defaultValue: "Your pay is released separately.",
        }),
        {
          label: t("orders:clarity.seeEarnings", {
            defaultValue: "See earnings",
          }),
          href: work.earnings_id
            ? `/booster/earnings/${work.earnings_id}`
            : "/booster/earnings",
        },
      );
    if (state === "cancelled")
      return row(
        "Closed",
        t("orders:clarity.thisJobWasCancelled", {
          defaultValue: "This job was cancelled.",
        }),
        t("orders:clarity.noMoreWorkIsNeeded", {
          defaultValue: "No more work is needed.",
        }),
      );
    if (state !== "queued" && state !== "in_progress" && state !== "on_hold")
      return row(
        "Closed",
        t("orders:clarity.thisJobIsClosed", {
          defaultValue: "This job is closed.",
        }),
        t("orders:clarity.noActionIsNeeded", {
          defaultValue: "No action is needed.",
        }),
      );
    if (work.completion_pending)
      return row(
        "PLAYORA's turn",
        t("orders:clarity.sentForApproval", {
          defaultValue: "Sent for approval.",
        }),
        t("orders:clarity.weLlTellYouIfAnythingElseIsNeeded", {
          defaultValue: "We'll tell you if anything else is needed.",
        }),
        {
          label: t("orders:clarity.seeProof", { defaultValue: "See proof" }),
          section: "messages",
        },
      );
    if (state === "in_progress") {
      const pay = payBlocker(readiness);
      if (pay) return boosterBlocker(pay, work);
      if (wasSentBack(work))
        return row(
          "Your turn",
          t("orders:clarity.moreWorkIsNeeded", {
            defaultValue: "More work is needed.",
          }),
          work.note,
          updateProgress,
        );
      return row(
        "Your turn",
        t("orders:clarity.boosterProgress", {
          defaultValue: "You're working on this: {{percent}}.",
          percent: formatNumber(work.progress / 100, {
            style: "percent",
            maximumFractionDigits: 2,
          }),
        }),
        t("orders:clarity.keepTheCustomerUpdated", {
          defaultValue: "Keep the customer updated.",
        }),
        updateProgress,
      );
    }
    if (!readiness) return checkingClarity(t);
    const first = boosterPrimaryBlocker(readiness.blockers);
    if (first && waitingToStart(state)) return boosterBlocker(first, work);
    return state === "on_hold"
      ? row(
          "Your turn",
          t("orders:clarity.onHold", { defaultValue: "On hold." }),
          sentences(
            reasonLine(work.note, t),
            t("orders:clarity.whenYouReReadyResume", {
              defaultValue: "When you're ready, resume.",
            }),
          ),
          {
            label: t("orders:clarity.resumeWork", {
              defaultValue: "Resume work",
            }),
            section: "progress",
          },
        )
      : row(
          "Your turn",
          t("orders:clarity.readyToStart", { defaultValue: "Ready to start." }),
          t("orders:clarity.everythingYouNeedIsInPlace", {
            defaultValue: "Everything you need is in place.",
          }),
          {
            label: t("orders:clarity.startWork", {
              defaultValue: "Start work",
            }),
            section: "progress",
          },
        );
  }

  return { boosterClarity, boosterBlocker };
}
export function boosterClarity(
  work: Work,
  readiness: ClarityReadiness,
  t: Translator = createTranslator(),
  locale: Locale = "en",
): Clarity {
  return boosterMessages(t, locale).boosterClarity(work, readiness);
}
export function boosterBlocker(
  blocker: Blocker,
  work: Work,
  t: Translator = createTranslator(),
  locale: Locale = "en",
): Clarity {
  return boosterMessages(t, locale).boosterBlocker(blocker, work);
}
export const boosterPrimaryBlocker = (blockers: readonly Blocker[]) =>
  primaryBlocker(
    blockers,
    (blocker) =>
      (blocker.requirement === "pay_agreement" &&
        blocker.state !== "declined") ||
      (blocker.requirement === "confirmed_session" &&
        blocker.state === "proposed"),
  );
