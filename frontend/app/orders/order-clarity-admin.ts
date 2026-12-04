import { createTranslator, type Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { createFormatters } from "../i18n/format";
import { financeViewPath } from "../payments/finance-views";
import type { Blocker, Work } from "../fulfillment/model";
import {
  checkingClarity,
  heldBy,
  isBoost,
  joinLabels,
  liveState,
  payBlocker,
  primaryBlocker,
  reasonLine,
  row,
  sentences,
  shortDateTime,
  waitingToStart,
  wasReassigned,
  wasSentBack,
  type Clarity,
  type ClarityAction,
  type ClarityOrder,
  type ClarityReadiness,
  type ClarityWork,
} from "./order-clarity-shared";

function adminMessages(t: Translator, locale: Locale) {
  const { formatNumber } = createFormatters(locale);

  const workSection = "fulfillment";
  const messageCustomer: ClarityAction = {
    label: t("orders:clarity.messageCustomer", {
      defaultValue: "Message customer",
    }),
    section: "messages",
    params: { channel: "support" },
  };
  const seeActivity: ClarityAction = {
    label: t("orders:clarity.seeActivity", { defaultValue: "See activity" }),
    section: "history",
  };
  const openCase: ClarityAction = {
    label: t("orders:clarity.openCase", { defaultValue: "Open case" }),
    section: "payment",
  };
  const openDelivery: ClarityAction = {
    label: t("orders:clarity.openDelivery", { defaultValue: "Open delivery" }),
    section: workSection,
  };
  const messageBooster: ClarityAction = {
    label: t("orders:clarity.messageBooster", {
      defaultValue: "Message booster",
    }),
    section: "messages",
    params: { channel: "coordination" },
  };

  function reviewPay(order: Pick<ClarityOrder, "id">, work: ClarityWork) {
    return {
      label: t("orders:clarity.reviewPay", { defaultValue: "Review pay" }),
      href: work?.earnings_id
        ? `/admin/finance/booster-earnings/${work.earnings_id}`
        : `${financeViewPath("booster-earnings")}?order_id=${order.id}`,
    };
  }

  /** Sends the shared chat's dialog in, preset. Older orders must open that chat. */
  function signInFormAction(work: ClarityWork, label: string): ClarityAction {
    return work?.coordination_id
      ? {
          label,
          section: "messages",
          params: { channel: "coordination", form: "game_access" },
        }
      : { label, section: workSection };
  }

  /** One admin sentence for a blocker. The checklist and Start line reuse it. */
  function adminBlocker(
    blocker: Blocker,
    work: Work,
    order: Pick<ClarityOrder, "id">,
  ): Clarity {
    const alias =
      work.alias ||
      t("orders:clarity.theBooster", { defaultValue: "The booster" });
    switch (blocker.requirement) {
      case "pay_agreement":
        return blocker.state === "declined"
          ? row(
              "Your turn",
              blocker.reason
                ? t("orders:clarity.declinedReason", {
                    defaultValue: "Declined: {{reason}}.",
                    reason: blocker.reason.replace(/\.+$/, ""),
                  })
                : t("orders:clarity.declined", { defaultValue: "Declined." }),
              t("orders:clarity.proposeAgainOrReassign", {
                defaultValue: "Propose again or reassign.",
              }),
              reviewPay(order, work),
              true,
            )
          : row(
              "Booster's turn",
              t("orders:clarity.payNotAccepted", {
                defaultValue: "{{booster}} hasn't accepted the pay yet.",
                booster: alias,
              }),
              "",
              messageBooster,
              true,
            );
      case "service_hold":
        return row(
          "Your turn",
          t("orders:clarity.anOpenCaseIsStoppingWork", {
            defaultValue: "An open case is stopping work.",
          }),
          t("orders:clarity.closeItSoWorkCanContinue", {
            defaultValue: "Close it so work can continue.",
          }),
          openCase,
          true,
        );
      case "details":
        return row(
          "Customer's turn",
          t("orders:clarity.waitingForDetails", {
            defaultValue: "Waiting for the customer to add their {{fields}}.",
            fields: joinLabels(blocker.fields ?? [], t, locale),
          }),
          t("orders:clarity.theyVeBeenAskedOnTheirOrderPage", {
            defaultValue: "They've been asked on their order page.",
          }),
          messageCustomer,
          true,
        );
      case "game_access":
        if (blocker.state === "form_sent")
          return row(
            "Customer's turn",
            t("orders:clarity.formSent", { defaultValue: "Form sent." }),
            t("orders:clarity.waitingForTheCustomer", {
              defaultValue: "Waiting for the customer.",
            }),
            messageCustomer,
            true,
          );
        if (blocker.state === "expired")
          return row(
            "Your turn",
            t("orders:clarity.theSignInExpired", {
              defaultValue: "The sign-in expired.",
            }),
            "",
            signInFormAction(
              work,
              t("orders:clarity.sendSignInForm", {
                defaultValue: "Send sign-in form",
              }),
            ),
            true,
          );
        return row(
          "Your turn",
          t("orders:clarity.theBoosterNeedsGameSignIn", {
            defaultValue: "The booster needs game sign-in.",
          }),
          // An older form is bound to someone else, so it can never count.
          blocker.state === "unbound_form"
            ? t("orders:clarity.theEarlierFormDoesnTCountForThisBoosterSo", {
                defaultValue:
                  "The earlier form doesn't count for this booster, so send a new one.",
              })
            : "",
          signInFormAction(
            work,
            t("orders:clarity.sendSignInForm", {
              defaultValue: "Send sign-in form",
            }),
          ),
          true,
        );
      case "confirmed_session":
        return blocker.state === "proposed"
          ? row(
              "Booster's turn",
              t("orders:clarity.waitingForTime", {
                defaultValue:
                  "Waiting for {{booster}} to confirm the suggested time.",
                booster: alias,
              }),
              t("orders:clarity.youCanAlsoConfirmIt", {
                defaultValue: "You can also confirm it.",
              }),
              {
                label: t("orders:clarity.openSessions", {
                  defaultValue: "Open sessions",
                }),
                section: workSection,
                focus: "order-sessions",
              },
              true,
            )
          : row(
              "Customer's turn",
              t("orders:clarity.noPlayTimeSuggestedYet", {
                defaultValue: "No play time suggested yet.",
              }),
              "",
              messageCustomer,
              true,
            );
    }
  }

  const isYours = (blocker: Blocker) =>
    blocker.requirement === "service_hold" ||
    (blocker.requirement === "pay_agreement" && blocker.state === "declined") ||
    (blocker.requirement === "game_access" && blocker.state !== "form_sent");

  const adminPrimaryBlocker = (blockers: readonly Blocker[]) =>
    primaryBlocker(blockers, isYours);

  function closedRow(
    order: ClarityOrder,
    state: string,
    work: ClarityWork,
  ): Clarity | null {
    if (order.kind === "shop" && order.shop_resolution === "failed")
      return row(
        "Closed",
        t("orders:clarity.deliveryFailed", {
          defaultValue: "Delivery failed.",
        }),
        t("orders:clarity.checkTheCustomerSRefund", {
          defaultValue: "Check the customer's refund.",
        }),
        openCase,
      );
    switch (state) {
      case "completed":
        if (!isBoost(order))
          return row(
            "Finished",
            t("orders:clarity.thisOrderIsFinished", {
              defaultValue: "This order is finished.",
            }),
            "",
            seeActivity,
          );
        return work?.pay_released
          ? row(
              "Finished",
              t("orders:clarity.approved", { defaultValue: "Approved." }),
              t("orders:clarity.theBoosterSPayHasBeenReleased", {
                defaultValue: "The booster's pay has been released.",
              }),
            )
          : row(
              "Finished",
              t("orders:clarity.approved", { defaultValue: "Approved." }),
              t("orders:clarity.theBoosterSPayStillNeedsReleasing", {
                defaultValue: "The booster's pay still needs releasing.",
              }),
              reviewPay(order, work),
            );
      case "cancelled":
        return row(
          "Closed",
          t("orders:clarity.cancelledBy", {
            defaultValue: "Cancelled by {{actor}}.",
            actor: order.note_by ?? "PLAYORA",
          }),
          reasonLine(order.note, t),
          seeActivity,
        );
      case "rejected":
        return row(
          "Closed",
          t("orders:clarity.declinedBy", {
            defaultValue: "Declined by {{actor}}.",
            actor: order.note_by ?? "PLAYORA",
          }),
          reasonLine(order.note, t),
        );
      case "expired":
        return row(
          "Closed",
          t("orders:clarity.theCustomerDidnTAcceptInTime", {
            defaultValue: "The customer didn't accept in time.",
          }),
        );
    }
    return null;
  }

  function beforePayment(order: ClarityOrder, state: string): Clarity | null {
    switch (state) {
      case "submitted":
        return row(
          "Your turn",
          t("orders:clarity.newRequestToPrice", {
            defaultValue: "New request to price.",
          }),
          t("orders:clarity.theCustomerIsWaiting", {
            defaultValue: "The customer is waiting.",
          }),
          {
            label: t("orders:clarity.prepareQuote", {
              defaultValue: "Prepare quote",
            }),
            section: "quote",
            edit: true,
          },
        );
      case "needs_information":
        return row(
          "Customer's turn",
          t("orders:clarity.waitingForTheCustomerToUpdateTheirRequest", {
            defaultValue: "Waiting for the customer to update their request.",
          }),
          "",
          messageCustomer,
        );
      case "quoted":
        return row(
          "Customer's turn",
          t("orders:clarity.priceSent", { defaultValue: "Price sent." }),
          order.quote_expires_at
            ? t("orders:clarity.expiresAt", {
                defaultValue: "It expires {{date}}.",
                date: shortDateTime(order.quote_expires_at, locale),
              })
            : "",
          messageCustomer,
        );
      case "awaiting_payment":
        return row(
          "Customer's turn",
          // R-092: staff words; nothing is asked of staff yet.
          t("orders:clarity.nothingToDoUntilTheCustomerPays", {
            defaultValue: "Nothing to do until the customer pays.",
          }),
          "",
          {
            label: t("orders:clarity.checkPayment", {
              defaultValue: "Check payment",
            }),
            section: "payment",
          },
        );
    }
    return null;
  }

  function deliveryRow(order: ClarityOrder, state: string): Clarity {
    if (state === "on_hold")
      return row(
        "Paused",
        t("orders:clarity.onHoldBy", {
          defaultValue: "On hold by {{actor}}.",
          actor: order.note_by ?? "PLAYORA",
        }),
        reasonLine(order.note, t),
        openDelivery,
      );
    return order.kind === "shop"
      ? row(
          "Your turn",
          t("orders:clarity.deliverThisItem", {
            defaultValue: "Deliver this item.",
          }),
          "",
          openDelivery,
        )
      : row(
          "Your turn",
          t("orders:clarity.transferThisAccountToTheBuyer", {
            defaultValue: "Transfer this account to the buyer.",
          }),
          "",
          openDelivery,
        );
  }

  /** A new booster's sign-in leads, once they've accepted and unless it's sent. */
  function boosterChanged(
    work: Work,
    readiness: NonNullable<ClarityReadiness>,
  ) {
    const access = readiness.blockers.find(
      (blocker) => blocker.requirement === "game_access",
    );
    return (
      wasReassigned(work) &&
      work.mode === "account" &&
      !payBlocker(readiness) &&
      !!access &&
      access.state !== "form_sent"
    );
  }

  function adminClarity(
    order: ClarityOrder,
    work: ClarityWork,
    readiness: ClarityReadiness,
  ): Clarity {
    const state = liveState(order, work);
    const closed = closedRow(order, state, work);
    if (closed) return closed;
    const early = beforePayment(order, state);
    if (early) return early;
    if (!isBoost(order)) return deliveryRow(order, state);
    if (!work)
      return row(
        "Your turn",
        t("orders:clarity.paidChooseABooster", {
          defaultValue: "Paid. Choose a booster.",
        }),
        t("orders:clarity.nobodyIsWorkingOnThisYet", {
          defaultValue: "Nobody is working on this yet.",
        }),
        {
          label: t("orders:clarity.chooseBooster", {
            defaultValue: "Choose booster",
          }),
          section: workSection,
          edit: true,
        },
      );
    const alias =
      work.alias ||
      t("orders:clarity.theBooster", { defaultValue: "The booster" });
    if (work.completion_pending)
      return row(
        "Your turn",
        t("orders:clarity.checkTheFinishedWorkThenApproveOrSendItBack", {
          defaultValue:
            "Check the finished work, then approve or send it back.",
        }),
        "",
        {
          label: t("orders:clarity.reviewWork", {
            defaultValue: "Review work",
          }),
          section: workSection,
          edit: true,
        },
      );
    if (state === "in_progress") {
      const pay = payBlocker(readiness);
      if (pay) return adminBlocker(pay, work, order);
      if (wasSentBack(work))
        return row(
          "Booster's turn",
          t("orders:clarity.sentBackTo", {
            defaultValue: "Sent back to {{booster}}.",
            booster: alias,
          }),
          work.note,
          messageBooster,
        );
      return row(
        "Booster's turn",
        t("orders:clarity.adminProgress", {
          defaultValue: "{{booster}} is working: {{percent}}.",
          booster: alias,
          percent: formatNumber(work.progress / 100, {
            style: "percent",
            maximumFractionDigits: 2,
          }),
        }),
        t("orders:clarity.nothingNeededNow", {
          defaultValue: "Nothing needed now.",
        }),
        seeActivity,
      );
    }
    if (!readiness) return checkingClarity(t);
    if (boosterChanged(work, readiness))
      return row(
        "Your turn",
        t("orders:clarity.boosterChanged", {
          defaultValue: "Booster changed.",
        }),
        t("orders:clarity.newSignInIsNeededFromTheCustomer", {
          defaultValue: "New sign-in is needed from the customer.",
        }),
        signInFormAction(
          work,
          t("orders:clarity.sendSignInForm", {
            defaultValue: "Send sign-in form",
          }),
        ),
        true,
      );
    const first = adminPrimaryBlocker(readiness.blockers);
    if (first && waitingToStart(state)) return adminBlocker(first, work, order);
    return state === "on_hold"
      ? row(
          "Paused",
          t("orders:clarity.onHoldBy", {
            defaultValue: "On hold by {{actor}}.",
            actor: heldBy(work),
          }),
          sentences(reasonLine(work.note, t)),
          {
            label: t("orders:clarity.resumeWork", {
              defaultValue: "Resume work",
            }),
            section: workSection,
            edit: true,
          },
        )
      : row(
          "Booster's turn",
          t("orders:clarity.ready", { defaultValue: "Ready." }),
          t("orders:clarity.waitingToStart", {
            defaultValue: "Waiting for {{booster}} to start.",
            booster: alias,
          }),
          messageBooster,
        );
  }

  return { adminClarity, adminBlocker, signInFormAction };
}
export function adminClarity(
  order: ClarityOrder,
  work: ClarityWork,
  readiness: ClarityReadiness,
  t: Translator = createTranslator(),
  locale: Locale = "en",
): Clarity {
  return adminMessages(t, locale).adminClarity(order, work, readiness);
}
export function adminBlocker(
  blocker: Blocker,
  work: Work,
  order: Pick<ClarityOrder, "id">,
  t: Translator = createTranslator(),
  locale: Locale = "en",
): Clarity {
  return adminMessages(t, locale).adminBlocker(blocker, work, order);
}
export function signInFormAction(
  work: ClarityWork,
  label: string,
): ClarityAction {
  return adminMessages(createTranslator(), "en").signInFormAction(work, label);
}
export const adminPrimaryBlocker = (blockers: readonly Blocker[]) =>
  primaryBlocker(
    blockers,
    (blocker) =>
      blocker.requirement === "service_hold" ||
      (blocker.requirement === "pay_agreement" &&
        blocker.state === "declined") ||
      (blocker.requirement === "game_access" && blocker.state !== "form_sent"),
  );
