import { createTranslator, type Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { createFormatters } from "../i18n/format";
import type { NextStep } from "../fulfillment/model";
import {
  isBoost,
  joinLabels,
  liveState,
  reasonLine,
  row,
  sentences,
  shortDateTime,
  wasReassigned,
  wasSentBack,
  type Clarity,
  type ClarityAction,
  type ClarityOrder,
  type ClarityWork,
} from "./order-clarity-shared";

function customerMessages(t: Translator, locale: Locale) {
  const { formatNumber } = createFormatters(locale);

  const openMessages: ClarityAction = {
    label: t("orders:clarity.openMessages", { defaultValue: "Open messages" }),
    section: "messages",
    params: { channel: "support" },
  };
  const openHelp: ClarityAction = {
    label: t("orders:clarity.openHelp", { defaultValue: "Open Help" }),
    section: "help",
  };

  function sharedChat(work: ClarityWork): Record<string, string> {
    return { channel: work?.coordination_id ? "coordination" : "support" };
  }

  function newRequest(order: ClarityOrder): ClarityAction {
    return {
      label: t("orders:clarity.startANewRequest", {
        defaultValue: "Start a new request",
      }),
      href: order.slug ? `/games/${order.slug}` : "/games",
    };
  }

  function reviewAction(order: ClarityOrder): ClarityAction {
    return {
      label: t("orders:clarity.leaveAReview", {
        defaultValue: "Leave a review",
      }),
      // Card #572: the review has its own page; it opens an existing one.
      href: `/reviews/new?order=${encodeURIComponent(order.id)}`,
    };
  }

  function closedRow(order: ClarityOrder, state: string): Clarity | null {
    if (order.kind === "shop" && order.shop_resolution === "failed")
      return row(
        "Closed",
        t("orders:clarity.weCouldnTDeliverThisItem", {
          defaultValue: "We couldn't deliver this item.",
        }),
        t("orders:clarity.theReasonAndYourRefundAreBelow", {
          defaultValue: "The reason and your refund are below.",
        }),
        {
          label: t("orders:clarity.seeDetails", {
            defaultValue: "See details",
          }),
          section: "overview",
          focus: "order-shop-outcome",
        },
      );
    switch (state) {
      case "completed":
        if (!order.reviewed && order.reviewable === false)
          return row(
            "Finished",
            t("orders:clarity.yourOrderIsFinished", {
              defaultValue: "Your order is finished.",
            }),
            "",
          );
        // J7: never ask for a review that already exists.
        return order.reviewed
          ? row(
              "Finished",
              t("orders:clarity.yourOrderIsFinished", {
                defaultValue: "Your order is finished.",
              }),
              t("orders:clarity.seeTheProofAndYourReview", {
                defaultValue: "See the proof and your review.",
              }),
            )
          : row(
              "Finished",
              t("orders:clarity.yourOrderIsFinished", {
                defaultValue: "Your order is finished.",
              }),
              t("orders:clarity.seeTheProofAndLeaveAReview", {
                defaultValue: "See the proof and leave a review.",
              }),
              reviewAction(order),
            );
      case "cancelled":
        return row(
          "Closed",
          t("orders:clarity.thisOrderWasCancelled", {
            defaultValue: "This order was cancelled.",
          }),
          sentences(
            reasonLine(order.note, t),
            t("orders:clarity.refundNewsIsUnderHelp", {
              defaultValue: "Refund updates are under Help.",
            }),
          ),
          openHelp,
        );
      case "rejected":
        return row(
          "Closed",
          t("orders:clarity.weCanTTakeThisRequest", {
            defaultValue: "We can't take this request.",
          }),
          reasonLine(order.note, t),
          newRequest(order),
        );
      case "expired":
        return row(
          "Closed",
          t("orders:clarity.thisPriceExpired", {
            defaultValue: "This price expired.",
          }),
          "",
          newRequest(order),
        );
    }
    return null;
  }

  function beforePayment(order: ClarityOrder, state: string): Clarity | null {
    switch (state) {
      case "submitted":
        return row(
          "PLAYORA's turn",
          t("orders:clarity.weReReviewingYourRequest", {
            defaultValue: "We're reviewing your request.",
          }),
          t("orders:clarity.weLlSendAPriceOrAskAQuestion", {
            defaultValue: "We'll send a price or ask a question.",
          }),
          openMessages,
        );
      case "needs_information":
        return row(
          "Your turn",
          t("orders:clarity.weNeedMoreFromYou", {
            defaultValue: "We need more from you.",
          }),
          order.note ?? "",
          {
            label: t("orders:clarity.updateYourRequest", {
              defaultValue: "Update your request",
            }),
            section: "overview",
            focus: "order-request",
          },
        );
      case "quoted":
        return row(
          "Your turn",
          t("orders:clarity.yourPriceIsReady", {
            defaultValue: "Your price is ready.",
          }),
          order.quote_expires_at
            ? t("orders:clarity.acceptBefore", {
                defaultValue: "Accept it before {{date}}.",
                date: shortDateTime(order.quote_expires_at, locale),
              })
            : "",
          {
            label: t("orders:clarity.reviewPrice", {
              defaultValue: "Review price",
            }),
            section: "overview",
            focus: "order-quote",
          },
        );
      case "awaiting_payment":
        return row(
          "Your turn",
          t("orders:clarity.payToStartYourOrder", {
            defaultValue: "Pay to start your order.",
          }),
          t("orders:clarity.workBeginsAfterPayment", {
            defaultValue: "Work begins after payment.",
          }),
          {
            label: t("orders:clarity.payNow", { defaultValue: "Pay now" }),
            section: "payment",
          },
        );
    }
    return null;
  }

  function deliveryRow(order: ClarityOrder, state: string): Clarity {
    if (state === "on_hold") return pausedRow(order.note);
    if (order.kind === "account" && state === "in_progress")
      return row(
        "In progress",
        t("orders:clarity.accountDeliveryIsInProgress", {
          defaultValue: "Account delivery is in progress.",
        }),
        t("orders:clarity.seeDeliveryForAccessUpdatesAndYourNextStep", {
          defaultValue: "See Delivery for access updates and your next step.",
        }),
        {
          label: t("orders:clarity.seeDelivery", {
            defaultValue: "See delivery",
          }),
          section: "delivery",
        },
      );
    return order.kind === "shop"
      ? row(
          "PLAYORA's turn",
          t("orders:clarity.weReDeliveringYourItem", {
            defaultValue: "We're delivering your item.",
          }),
          "",
          {
            label: t("orders:clarity.seeDelivery", {
              defaultValue: "See delivery",
            }),
            section: "delivery",
          },
        )
      : row(
          "PLAYORA's turn",
          t("orders:clarity.weReTransferringYourAccount", {
            defaultValue: "We're transferring your account.",
          }),
          t("orders:clarity.followYourHandoverAndConfirmReceiptInDelivery", {
            defaultValue:
              "Follow your handover and confirm receipt in Delivery.",
          }),
          {
            label: t("orders:clarity.seeDelivery", {
              defaultValue: "See delivery",
            }),
            section: "delivery",
          },
        );
  }

  /** An open help request leads, matching the Help tab's turn and line. */
  function caseRow(state: string): Clarity {
    switch (state) {
      case "decided":
        return row(
          "Your turn",
          t("orders:clarity.readOurDecisionOnYourHelpRequest", {
            defaultValue: "Read our decision on your help request.",
          }),
          "",
          {
            label: t("orders:clarity.seeDecision", {
              defaultValue: "See decision",
            }),
            section: "help",
          },
          true,
        );
      case "awaiting_customer":
        return row(
          "Your turn",
          t("orders:clarity.weNeedAReplyAboutYourHelpRequest", {
            defaultValue: "We need a reply about your help request.",
          }),
          "",
          {
            label: t("orders:clarity.reply", { defaultValue: "Reply" }),
            section: "help",
          },
          true,
        );
      default:
        return row(
          "PLAYORA's turn",
          t("orders:clarity.workIsPausedWhileWeLookIntoYourHelpRequest", {
            defaultValue:
              "Work is paused while we look into your help request.",
          }),
          "",
          openHelp,
          true,
        );
    }
  }

  function pausedRow(note: string | undefined): Clarity {
    const reason = sentences(
      reasonLine(note, t),
      t("orders:clarity.ifThisAsksYouForSomethingReplyInMessages", {
        defaultValue: "If this asks you for something, reply in Messages.",
      }),
    );
    return row(
      "Paused",
      t("orders:clarity.yourOrderIsPaused", {
        defaultValue: "Your order is paused.",
      }),
      reason,
      {
        label: t("orders:clarity.messageUs", { defaultValue: "Message us" }),
        section: "messages",
        params: { channel: "support" },
      },
    );
  }

  /** Customer tasks from the server's next step. Pay never appears here. */
  function nextStepRow(
    next: NextStep | undefined,
    state: string,
    work: NonNullable<ClarityWork>,
  ): Clarity | null {
    const chat = sharedChat(work);
    const form = (label: string): ClarityAction => ({
      label,
      section: "messages",
      params: chat,
    });
    if (next?.case_open) return caseRow("open");
    switch (next?.code) {
      case "add_details":
        return row(
          "Your turn",
          t("orders:clarity.addNamedDetails", {
            defaultValue: "Add your {{fields}}.",
            fields: joinLabels(next.fields ?? [], t, locale),
          }),
          state === "on_hold"
            ? t("orders:clarity.cannotContinueWithoutDetails", {
                defaultValue: "Your booster can't continue without them.",
              })
            : t("orders:clarity.cannotStartWithoutDetails", {
                defaultValue: "Your booster can't start without them.",
              }),
          {
            label: t("orders:clarity.addDetails", {
              defaultValue: "Add details",
            }),
            section: "progress",
            focus: "order-game-id",
          },
          true,
        );
      case "complete_access_form":
        return wasReassigned(work) && work.mode === "account"
          ? row(
              "Your turn",
              t("orders:clarity.yourBoosterChanged", {
                defaultValue: "Your booster changed.",
              }),
              t("orders:clarity.changeYourGamePasswordNowThenShareTheNewSign", {
                defaultValue:
                  "Change your game password now, then share the new sign-in using the private form.",
              }),
              form(
                t("orders:clarity.shareSignIn", {
                  defaultValue: "Share sign-in",
                }),
              ),
              true,
            )
          : row(
              "Your turn",
              t("orders:clarity.shareYourGameSignInUsingThePrivateForm", {
                defaultValue: "Share your game sign-in using the private form.",
              }),
              t("orders:clarity.neverSendItAsANormalMessage", {
                defaultValue: "Never send it as a normal message.",
              }),
              form(t("orders:clarity.openForm", { defaultValue: "Open form" })),
              true,
            );
      case "await_access_form":
        // Nothing to press until the form exists.
        return wasReassigned(work) && work.mode === "account"
          ? row(
              "Your turn",
              t("orders:clarity.yourBoosterChanged", {
                defaultValue: "Your booster changed.",
              }),
              t("orders:clarity.changeYourGamePasswordNowWeLlSendAPrivate", {
                defaultValue:
                  "Change your game password now. We'll send a private form for the new sign-in; don't send it in chat.",
              }),
              undefined,
              true,
            )
          : row(
              "PLAYORA's turn",
              t("orders:clarity.weLlAskForYourGameSignInSoon", {
                defaultValue: "We'll ask for your game sign-in soon.",
              }),
              "",
              undefined,
              true,
            );
      case "propose_session":
        return row(
          "Your turn",
          t("orders:clarity.suggestATimeToPlay", {
            defaultValue: "Suggest a time to play.",
          }),
          t("orders:clarity.workStartsOnceATimeIsConfirmed", {
            defaultValue: "Work starts once a time is confirmed.",
          }),
          {
            label: t("orders:clarity.suggestATime", {
              defaultValue: "Suggest a time",
            }),
            section: "progress",
            focus: "order-sessions",
          },
          true,
        );
      case "session_proposed":
        return row(
          "Booster's turn",
          t("orders:clarity.confirmingTime", {
            defaultValue: "{{booster}} is confirming your suggested time.",
            booster:
              work.alias ||
              t("orders:clarity.yourBooster", { defaultValue: "Your booster" }),
          }),
          "",
          undefined,
          true,
        );
    }
    return null;
  }

  function customerClarity(order: ClarityOrder, work: ClarityWork): Clarity {
    const state = liveState(order, work);
    const closed = closedRow(order, state);
    if (closed) return closed;
    const early = beforePayment(order, state);
    if (early) return early;
    if (order.case_check === "pending")
      return row(
        "PLAYORA's turn",
        t("orders:clarity.checkingHelpRequestStatus", {
          defaultValue: "Checking help request status…",
        }),
      );
    if (order.case_check === "failed")
      return row(
        "PLAYORA's turn",
        t("orders:clarity.helpRequestStatusCouldNotLoad", {
          defaultValue: "Help request status couldn't load.",
        }),
        t("orders:clarity.refreshThePageToCheckAgain", {
          defaultValue: "Refresh the page to check again.",
        }),
        openHelp,
      );
    // With or without a booster: the case, not the work, decides the turn.
    if (order.case_state && order.case_state !== "closed")
      return caseRow(order.case_state);
    if (!isBoost(order)) return deliveryRow(order, state);
    if (!work) {
      // J1: a failed read says so; it never claims there is no booster.
      if (order.work_unavailable)
        return row(
          "PLAYORA's turn",
          t("orders:clarity.progressCannotLoadRightNow", {
            defaultValue: "Progress can't load right now.",
          }),
          t("orders:clarity.refreshThePageOrTryAgainInAMoment", {
            defaultValue: "Refresh the page, or try again in a moment.",
          }),
        );
      if (state === "on_hold") return pausedRow(order.note);
      const fields = order.detail_fields ?? [];
      return row(
        "PLAYORA's turn",
        t("orders:clarity.paidWeReChoosingYourBooster", {
          defaultValue: "Paid. We're choosing your booster.",
        }),
        fields.length
          ? t("orders:clarity.detailsAfterAssignment", {
              defaultValue:
                "Once a booster is assigned, we'll ask for your {{fields}}.",
              fields: joinLabels(fields, t, locale),
            })
          : "",
        openMessages,
      );
    }
    const chat = sharedChat(work);
    const alias =
      work.alias ||
      t("orders:clarity.yourBooster", { defaultValue: "Your booster" });
    if (work.completion_pending)
      return row(
        "PLAYORA's turn",
        t("orders:clarity.reportedFinished", {
          defaultValue: "{{booster}} says it's finished.",
          booster: alias,
        }),
        t("orders:clarity.weReCheckingTheWork", {
          defaultValue: "We're checking the work.",
        }),
        {
          label: t("orders:clarity.seeProof", { defaultValue: "See proof" }),
          section: "messages",
          params: chat,
        },
      );
    const task = nextStepRow(work.next, state, work);
    if (task) return task;
    if (state === "in_progress") {
      if (wasSentBack(work))
        return row(
          "Booster's turn",
          t("orders:clarity.finishMoreWork", {
            defaultValue: "We asked {{booster}} to finish more work.",
            booster: alias,
          }),
          work.note,
          { ...openMessages, params: chat },
        );
      return row(
        "Booster's turn",
        t("orders:clarity.customerProgress", {
          defaultValue: "{{booster}} is working on your order: {{percent}}.",
          booster: alias,
          percent: formatNumber(work.progress / 100, {
            style: "percent",
            maximumFractionDigits: 2,
          }),
        }),
        t("orders:clarity.updatesAppearHere", {
          defaultValue: "Updates appear here.",
        }),
        { ...openMessages, params: chat },
      );
    }
    if (state === "on_hold") return pausedRow(work.note);
    // Ready and pay-pending read the same: two rows would reveal pay by inference.
    return row(
      "PLAYORA's turn",
      t("orders:clarity.weReGettingYourBoosterReady", {
        defaultValue: "We're getting your booster ready.",
      }),
      t("orders:clarity.nothingNeededFromYou", {
        defaultValue: "Nothing needed from you.",
      }),
      {
        label: t("orders:clarity.messageBooster", {
          defaultValue: "Message booster",
        }),
        section: "messages",
        params: chat,
      },
    );
  }

  return { customerClarity };
}
export function customerClarity(
  order: ClarityOrder,
  work: ClarityWork,
  t: Translator = createTranslator(),
  locale: Locale = "en",
): Clarity {
  return customerMessages(t, locale).customerClarity(order, work);
}
