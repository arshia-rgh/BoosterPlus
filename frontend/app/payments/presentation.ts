import type { Translator } from "../i18n/runtime";
const copy = (t: Translator | undefined, key: string, value: string) =>
  t ? t(key, { defaultValue: value }) : value;
const paymentTitles = (t?: Translator) =>
  new Map([
    [
      "new",
      copy(t, "payments:presentation.preparingCheckout", "Preparing checkout"),
    ],
    [
      "creating",
      copy(t, "payments:presentation.preparingCheckout", "Preparing checkout"),
    ],
    [
      "uncertain",
      copy(
        t,
        "payments:presentation.checkingWithTheProvider",
        "Checking with the provider",
      ),
    ],
    [
      "awaiting_payment",
      copy(
        t,
        "payments:presentation.readyForYourPayment",
        "Ready for your payment",
      ),
    ],
    [
      "confirming",
      copy(
        t,
        "payments:presentation.paymentIsBeingConfirmed",
        "Payment is being confirmed",
      ),
    ],
    [
      "settled",
      copy(t, "payments:presentation.paymentVerified", "Payment verified"),
    ],
    [
      "closed",
      copy(t, "payments:presentation.checkoutClosed", "Checkout closed"),
    ],
  ]);
export function paymentTitle(
  state: string,
  issue: string,
  expired = false,
  t?: Translator,
) {
  if (state === "settled" && issue === "overpaid")
    return copy(
      t,
      "payments:presentation.paymentVerifiedExtraFundsUnderReview",
      "Payment verified · extra funds under review",
    );
  if (issue)
    return copy(
      t,
      "payments:presentation.paymentNeedsReview",
      "Payment needs review",
    );
  if (state === "awaiting_payment" && expired)
    return copy(
      t,
      "payments:presentation.checkoutWindowEnded",
      "Checkout window ended",
    );
  return (
    paymentTitles(t).get(state) ??
    copy(t, "payments:presentation.paymentNeedsReview", "Payment needs review")
  );
}
const transferDescriptions = (t?: Translator) =>
  new Map([
    [
      "recipient_pending",
      [
        copy(
          t,
          "payments:presentation.yourDestinationIsNeeded",
          "Your destination is needed",
        ),
        copy(
          t,
          "payments:presentation.checkTheExactAssetNetworkAndTerms",
          "Check the exact asset, network and terms below, then confirm your receiving address.",
        ),
      ],
    ],
    [
      "verified",
      [
        copy(
          t,
          "payments:presentation.waitingForOwnerApproval",
          "Waiting for owner approval",
        ),
        copy(
          t,
          "payments:presentation.yourDestinationIsConfirmedNoFundsHave",
          "Your destination is confirmed. No funds have been sent yet.",
        ),
      ],
    ],
    [
      "approved",
      [
        copy(
          t,
          "payments:presentation.approvedForProcessing",
          "Approved for processing",
        ),
        copy(
          t,
          "payments:presentation.ownerAuthorizationIsRecordedProviderConfirmationIs",
          "Owner authorization is recorded. Provider confirmation is still required.",
        ),
      ],
    ],
    [
      "creating",
      [
        copy(
          t,
          "payments:presentation.preparingTransfer",
          "Preparing transfer",
        ),
        copy(
          t,
          "payments:presentation.theTransferIsBeingPreparedWithThe",
          "The transfer is being prepared with the provider.",
        ),
      ],
    ],
    [
      "issuing",
      [
        copy(
          t,
          "payments:presentation.preparingTransfer",
          "Preparing transfer",
        ),
        copy(
          t,
          "payments:presentation.theTransferIsBeingPreparedWithThe",
          "The transfer is being prepared with the provider.",
        ),
      ],
    ],
    [
      "uncertain",
      [
        copy(
          t,
          "payments:presentation.checkingWithTheProvider",
          "Checking with the provider",
        ),
        copy(
          t,
          "payments:presentation.theResultIsNotConfirmedYetStaff",
          "The result is not confirmed yet. Staff must reconcile the existing attempt before another transfer.",
        ),
      ],
    ],
    [
      "awaiting_verification",
      [
        copy(
          t,
          "payments:presentation.waitingForProviderAuthorization",
          "Waiting for provider authorization",
        ),
        copy(
          t,
          "payments:presentation.theOwnerMustCompleteTheProviderSVerification",
          "The owner must complete the provider's verification before funds can be sent.",
        ),
      ],
    ],
    [
      "processing",
      [
        copy(
          t,
          "payments:presentation.transferInProgress",
          "Transfer in progress",
        ),
        copy(
          t,
          "payments:presentation.theProviderIsProcessingTheTransferIt",
          "The provider is processing the transfer. It is not confirmed yet.",
        ),
      ],
    ],
    [
      "confirmed",
      [
        copy(
          t,
          "payments:presentation.transferConfirmed",
          "Transfer confirmed",
        ),
        copy(
          t,
          "payments:presentation.theProviderConfirmedThisOutgoingTransfer",
          "The provider confirmed this outgoing transfer.",
        ),
      ],
    ],
    [
      "failed",
      [
        copy(
          t,
          "payments:presentation.transferNeedsAttention",
          "Transfer needs attention",
        ),
        copy(
          t,
          "payments:presentation.theAttemptFailedStaffMustReconcileIt",
          "The attempt failed. Staff must reconcile it before approving a new attempt.",
        ),
      ],
    ],
    [
      "cancelled",
      [
        copy(
          t,
          "payments:presentation.proposalCancelled",
          "Proposal cancelled",
        ),
        copy(
          t,
          "payments:presentation.thisProposalWasCancelledBeforeATransfer",
          "This proposal was cancelled before a transfer was issued.",
        ),
      ],
    ],
  ]);
export function transferPresentation(
  state: string,
  recipient: "you" | "seller" | "customer" = "you",
  t?: Translator,
) {
  if (recipient !== "you" && state === "recipient_pending")
    return {
      title: copy(
        t,
        `payments:presentation.pendingTitle${recipient === "seller" ? "Seller" : "Customer"}`,
        `Waiting for the ${recipient}'s destination`,
      ),
      description: copy(
        t,
        `payments:presentation.pendingDescription${recipient === "seller" ? "Seller" : "Customer"}`,
        `The ${recipient} must review the asset, network and terms and confirm their receiving address. No funds have been sent.`,
      ),
    };
  if (recipient !== "you" && state === "verified")
    return {
      title: copy(
        t,
        "payments:presentation.waitingForOwnerApproval",
        "Waiting for owner approval",
      ),
      description: copy(
        t,
        `payments:presentation.verifiedDescription${recipient === "seller" ? "Seller" : "Customer"}`,
        `The ${recipient}'s destination is confirmed. Review the exact transfer before owner approval. No funds have been sent yet.`,
      ),
    };
  const value = transferDescriptions(t).get(state);
  return {
    title:
      value?.[0] ??
      copy(
        t,
        "payments:presentation.transferUnderReview",
        "Transfer under review",
      ),
    description:
      value?.[1] ??
      (recipient === "you"
        ? copy(
            t,
            "payments:presentation.contactSupportForTheCurrentStatusThis",
            "Contact support for the current status. This record does not confirm that funds were sent.",
          )
        : copy(
            t,
            "payments:presentation.reviewTheTransferEvidenceForTheCurrent",
            "Review the transfer evidence for the current status. This record does not confirm that funds were sent.",
          )),
  };
}

export function manualPayoutPresentation(
  recording: { available: boolean; reason: string },
  timedHold: boolean,
  inspectionOnly: boolean,
  t?: Translator,
) {
  if (recording.available)
    return {
      title: copy(
        t,
        "payments:presentation.readyForStaffPayout",
        "Ready for staff payout",
      ),
      description: copy(
        t,
        "payments:presentation.yourDestinationIsConfirmedAndCurrentEligibility",
        "Your destination is confirmed and current eligibility checks have passed. PLAYORA must arrange and record the external transfer; no completed transfer is recorded yet.",
      ),
    };
  if (recording.reason === "eligibility_hold")
    return {
      title: timedHold
        ? inspectionOnly
          ? copy(
              t,
              "payments:presentation.waitingForBuyerInspection",
              "Waiting for buyer inspection",
            )
          : copy(
              t,
              "payments:presentation.waitingForTheAgreedPayoutDate",
              "Waiting for the agreed payout date",
            )
        : copy(t, "payments:presentation.payoutOnHold", "Payout on hold"),
      description: timedHold
        ? copy(
            t,
            "payments:presentation.yourDestinationIsConfirmedPLAYORAWillRecheck",
            "Your destination is confirmed. PLAYORA will recheck the accepted payout conditions after the waiting period; no completed transfer is recorded yet.",
          )
        : copy(
            t,
            "payments:presentation.pLAYORAMustResolveTheRemainingSaleOr",
            "PLAYORA must resolve the remaining sale or case requirements before payout. Your destination is confirmed; no completed transfer is recorded yet.",
          ),
    };
  return {
    title:
      recording.reason === "provider_attempt"
        ? copy(
            t,
            "payments:presentation.existingTransferUnderReview",
            "Existing transfer under review",
          )
        : copy(
            t,
            "payments:presentation.payoutNeedsStaffReview",
            "Payout needs staff review",
          ),
    description: copy(
      t,
      "payments:presentation.pLAYORAMustReviewTheTransferRequirementsBefore",
      "PLAYORA must review the transfer requirements before recording a payout. This status does not confirm that funds were sent.",
    ),
  };
}
export function caseNextStep(state: string, admin: boolean, t?: Translator) {
  if (state === "closed")
    return copy(
      t,
      "payments:presentation.thisCaseIsClosedTheAgreedResolution",
      "This case is closed. The agreed resolution and history remain available below.",
    );
  if (state === "decided")
    return admin
      ? copy(
          t,
          "payments:presentation.resolutionProposed",
          "A resolution is proposed. Wait for customer acceptance or the applicable appeal window.",
        )
      : copy(
          t,
          "payments:presentation.reviewTheProposedResolutionYouCanAccept",
          "Review the proposed resolution. You can accept it or appeal within the displayed deadline.",
        );
  return admin
    ? copy(
        t,
        "payments:presentation.reviewTheCustomerSEvidenceAndProposeA",
        "Review the customer's evidence and propose a resolution. Replies are visible to the customer.",
      )
    : copy(
        t,
        "payments:presentation.theSupportTeamIsReviewingYourCase",
        "The support team is reviewing your case. Add relevant details below; active work stays on hold.",
      );
}

export function instructionTitle(
  status: string,
  expired = false,
  t?: Translator,
) {
  if (expired || status === "expired")
    return copy(
      t,
      "payments:presentation.depositWindowEnded",
      "Deposit window ended",
    );
  switch (status) {
    case "ready":
      return copy(
        t,
        "payments:presentation.completeYourPayment",
        "Complete your payment",
      );
    case "refreshing":
      return copy(
        t,
        "payments:presentation.refreshingPaymentInstructions",
        "Refreshing payment instructions",
      );
    case "review_required":
      return copy(
        t,
        "payments:presentation.checkingWithTheProvider",
        "Checking with the provider",
      );
    case "closed":
      return copy(
        t,
        "payments:presentation.paymentInstructionsClosed",
        "Payment instructions closed",
      );
    default:
      return copy(
        t,
        "payments:presentation.preparingPaymentInstructions",
        "Preparing payment instructions",
      );
  }
}
export function instructionMessage(
  status: string,
  expired = false,
  t?: Translator,
) {
  if (expired || status === "expired")
    return copy(
      t,
      "payments:presentation.doNotSendUsingExpiredInstructionsIf",
      "Do not send using expired instructions. If you already paid, wait for reconciliation or contact support before sending anything else.",
    );
  switch (status) {
    case "ready":
      return copy(
        t,
        "payments:presentation.useTheExactAmountAssetAndNetwork",
        "Use the exact amount, asset and network below. Payment is confirmed separately after the provider verifies received funds.",
      );
    case "refreshing":
      return copy(
        t,
        "payments:presentation.instructionsAreTemporarilyHiddenWhileFreshProvider",
        "Instructions are temporarily hidden while fresh provider information is checked. Do not pay again if you already sent funds.",
      );
    case "review_required":
      return copy(
        t,
        "payments:presentation.theProviderResultNeedsReconciliationYourExisting",
        "The provider result needs reconciliation. Your existing checkout is retained; do not start another payment.",
      );
    case "closed":
      return copy(
        t,
        "payments:presentation.doNotSendFundsUsingTheseInstructions",
        "Do not send funds using these instructions. Your payment history remains available.",
      );
    default:
      return copy(
        t,
        "payments:presentation.weAreRequestingAndCheckingYourDestination",
        "We are requesting and checking your destination with the provider. No payment has been confirmed.",
      );
  }
}

export function effectiveInstructionStatus(
  attempt: {
    instruction_status: string;
    expires_at: string;
    deposit: {
      expires_at: string;
      valid_until: string;
      checked_at: string;
    } | null;
  },
  now: number,
  unavailable: boolean,
) {
  if (
    ["closed", "review_required", "expired"].includes(
      attempt.instruction_status,
    )
  )
    return attempt.instruction_status;
  if (!Number.isFinite(now)) return "refreshing";
  const expiry = Math.min(
    Date.parse(attempt.expires_at),
    attempt.deposit ? Date.parse(attempt.deposit.expires_at) : Infinity,
  );
  if (!Number.isFinite(expiry) || now >= expiry) return "expired";
  if (unavailable) return "refreshing";
  if (attempt.instruction_status === "ready") {
    if (
      !attempt.deposit ||
      now >= Date.parse(attempt.deposit.valid_until) ||
      now < Date.parse(attempt.deposit.checked_at)
    )
      return "refreshing";
  }
  return attempt.instruction_status;
}
