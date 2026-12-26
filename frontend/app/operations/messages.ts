import { createTranslator, type Translator } from "../i18n/runtime";
export function operationMessage(
  value: string,
  t: Translator = createTranslator("en"),
) {
  return (
    new Map([
      [
        "Accepted commercial orders awaiting payment; this is not a settlement or revenue total.",
        t(
          "operations:copy.acceptedCommercialOrdersAwaitingPaymentThisIsNotASettlementOrRevenueTotal",
          {
            defaultValue:
              "Accepted commercial orders awaiting payment; this is not a settlement or revenue total.",
          },
        ),
      ],
      [
        "Account reviews awaiting terms",
        t("operations:copy.accountReviewsAwaitingTerms", {
          defaultValue: "Account reviews awaiting terms",
        }),
      ],
      [
        "Account submissions to review",
        t("operations:copy.accountSubmissionsToReview", {
          defaultValue: "Account submissions to review",
        }),
      ],
      [
        "Active payment attempts whose deadline is approaching.",
        t("operations:copy.activePaymentAttemptsWhoseDeadlineIsApproaching", {
          defaultValue:
            "Active payment attempts whose deadline is approaching.",
        }),
      ],
      [
        "Active service cases",
        t("operations:copy.activeServiceCases", {
          defaultValue: "Active service cases",
        }),
      ],
      [
        "Agreed booster earnings awaiting release",
        t("operations:copy.agreedBoosterEarningsAwaitingRelease", {
          defaultValue: "Agreed booster earnings awaiting release",
        }),
      ],
      [
        "Assigned work submitted for administrator completion review.",
        t(
          "operations:copy.assignedWorkSubmittedForAdministratorCompletionReview",
          {
            defaultValue:
              "Assigned work submitted for administrator completion review.",
          },
        ),
      ],
      [
        "Assignments with an accepted net amount awaiting a separate staff release; work or settlement review may still be required.",
        t(
          "operations:copy.assignmentsWithAnAcceptedNetAmountAwaitingASeparateStaffReleaseWorkOrSettlementReviewMayStillBeRequi",
          {
            defaultValue:
              "Assignments with an accepted net amount awaiting a separate staff release; work or settlement review may still be required.",
          },
        ),
      ],
      [
        "Awaiting payment",
        t("operations:copy.awaitingPayment", {
          defaultValue: "Awaiting payment",
        }),
      ],
      [
        "Booster withdrawals",
        t("operations:copy.boosterWithdrawals", {
          defaultValue: "Booster withdrawals",
        }),
      ],
      [
        "Checkouts expiring within 24 hours",
        t("operations:copy.checkoutsExpiringWithin24Hours", {
          defaultValue: "Checkouts expiring within 24 hours",
        }),
      ],
      [
        "Completion reviews",
        t("operations:copy.completionReviews", {
          defaultValue: "Completion reviews",
        }),
      ],
      [
        "Confirmed bookings starting within the next 24 hours, measured in UTC.",
        t(
          "operations:copy.confirmedBookingsStartingWithinTheNext24HoursMeasuredInUTC",
          {
            defaultValue:
              "Confirmed bookings starting within the next 24 hours, measured in UTC.",
          },
        ),
      ],
      [
        "Confirmed play-together session",
        t("operations:copy.confirmedPlayTogetherSession", {
          defaultValue: "Confirmed play-together session",
        }),
      ],
      [
        "Confirmed sessions in the next 24 hours",
        t("operations:copy.confirmedSessionsInTheNext24Hours", {
          defaultValue: "Confirmed sessions in the next 24 hours",
        }),
      ],
      [
        "Custom orders submitted for administrator review.",
        t("operations:copy.customOrdersSubmittedForAdministratorReview", {
          defaultValue: "Custom orders submitted for administrator review.",
        }),
      ],
      [
        "Customer feedback pending its publication-policy decision.",
        t(
          "operations:copy.customerFeedbackPendingItsPublicationPolicyDecision",
          {
            defaultValue:
              "Customer feedback pending its publication-policy decision.",
          },
        ),
      ],
      [
        "Customer session proposals awaiting confirmation.",
        t("operations:copy.customerSessionProposalsAwaitingConfirmation", {
          defaultValue: "Customer session proposals awaiting confirmation.",
        }),
      ],
      [
        "Customer withdrawals",
        t("operations:copy.customerWithdrawals", {
          defaultValue: "Customer withdrawals",
        }),
      ],
      [
        "Deposits with uncertain creation or payment/settings evidence requiring staff review.",
        t(
          "operations:copy.depositsWithUncertainCreationOrPaymentSettingsEvidenceRequiringStaffReview",
          {
            defaultValue:
              "Deposits with uncertain creation or payment/settings evidence requiring staff review.",
          },
        ),
      ],
      [
        "Failed background tasks",
        t("operations:copy.failedBackgroundTasks", {
          defaultValue: "Failed background tasks",
        }),
      ],
      [
        "Failed or unclear shop deliveries that nobody has claimed, and late deliveries.",
        t(
          "operations:copy.failedOrUnclearShopDeliveriesThatNobodyHasClaimedAndLateDeliveries",
          {
            defaultValue:
              "Failed or unclear shop deliveries that nobody has claimed, and late deliveries.",
          },
        ),
      ],
      [
        "Files awaiting purge",
        t("operations:copy.filesAwaitingPurge", {
          defaultValue: "Files awaiting purge",
        }),
      ],
      [
        "Files awaiting scanning",
        t("operations:copy.filesAwaitingScanning", {
          defaultValue: "Files awaiting scanning",
        }),
      ],
      [
        "Open disputes and remedy cases holding an order.",
        t("operations:copy.openDisputesAndRemedyCasesHoldingAnOrder", {
          defaultValue: "Open disputes and remedy cases holding an order.",
        }),
      ],
      [
        "Open or waiting conversations across private support workflows.",
        t(
          "operations:copy.openOrWaitingConversationsAcrossPrivateSupportWorkflows",
          {
            defaultValue: "Open or waiting private support conversations.",
          },
        ),
      ],
      [
        "Orders currently queued, in progress or on hold, excluding shop deliveries staff marked failed.",
        t(
          "operations:copy.ordersCurrentlyQueuedInProgressOrOnHoldExcludingShopDeliveriesStaffMarkedFailed",
          {
            defaultValue:
              "Orders currently queued, in progress or on hold, excluding shop deliveries staff marked failed.",
          },
        ),
      ],
      [
        "Orders needing information or awaiting quote acceptance.",
        t("operations:copy.ordersNeedingInformationOrAwaitingQuoteAcceptance", {
          defaultValue:
            "Orders needing information or awaiting quote acceptance.",
        }),
      ],
      [
        "Outgoing obligations pending",
        t("operations:copy.outgoingObligationsPending", {
          defaultValue: "Outgoing obligations pending",
        }),
      ],
      [
        "Owner review, retention holds or pending file cleanup.",
        t("operations:copy.ownerReviewRetentionHoldsOrPendingFileCleanup", {
          defaultValue:
            "Owner review, retention holds or pending file cleanup.",
        }),
      ],
      [
        "Payment attempts with unresolved evidence or route issues.",
        t(
          "operations:copy.paymentAttemptsWithUnresolvedEvidenceOrRouteIssues",
          {
            defaultValue:
              "Payment attempts with unresolved evidence or route issues.",
          },
        ),
      ],
      [
        "Payments requiring review",
        t("operations:copy.paymentsRequiringReview", {
          defaultValue: "Payments requiring review",
        }),
      ],
      [
        "Pending and claimed withdrawal requests with funds held; see the separate amounts and oldest requests below.",
        t(
          "operations:copy.pendingAndClaimedWithdrawalRequestsWithFundsHeldSeeTheSeparateAmountsAndOldestRequestsBelow",
          {
            defaultValue:
              "Pending and claimed withdrawal requests with funds held; see the separate amounts and oldest requests below.",
          },
        ),
      ],
      [
        "Pending tasks whose scheduled run time has arrived.",
        t("operations:copy.pendingTasksWhoseScheduledRunTimeHasArrived", {
          defaultValue: "Pending tasks whose scheduled run time has arrived.",
        }),
      ],
      [
        "Privacy requests requiring review",
        t("operations:copy.privacyRequestsRequiringReview", {
          defaultValue: "Privacy requests requiring review",
        }),
      ],
      [
        "Private uploads queued for antivirus and sanitization.",
        t("operations:copy.privateUploadsQueuedForAntivirusAndSanitization", {
          defaultValue:
            "Private uploads queued for antivirus and sanitization.",
        }),
      ],
      [
        "Purchase reviews to moderate",
        t("operations:copy.purchaseReviewsToModerate", {
          defaultValue: "Purchase reviews to moderate",
        }),
      ],
      [
        "Queued and active orders",
        t("operations:copy.queuedAndActiveOrders", {
          defaultValue: "Queued and active orders",
        }),
      ],
      [
        "Refund and seller payout obligations not yet confirmed or cancelled.",
        t(
          "operations:copy.refundAndSellerPayoutObligationsNotYetConfirmedOrCancelled",
          {
            defaultValue:
              "Refund and seller payout obligations not yet confirmed or cancelled.",
          },
        ),
      ],
      [
        "Requests to review",
        t("operations:copy.requestsToReview", {
          defaultValue: "Requests to review",
        }),
      ],
      [
        "Reviewed submissions with no finalized resale agreement.",
        t("operations:copy.reviewedSubmissionsWithNoFinalizedResaleAgreement", {
          defaultValue:
            "Reviewed submissions with no finalized resale agreement.",
        }),
      ],
      [
        "Revoked private files whose object cleanup is still pending.",
        t(
          "operations:copy.revokedPrivateFilesWhoseObjectCleanupIsStillPending",
          {
            defaultValue:
              "Revoked private files whose object cleanup is still pending.",
          },
        ),
      ],
      [
        "Runnable background tasks",
        t("operations:copy.runnableBackgroundTasks", {
          defaultValue: "Runnable background tasks",
        }),
      ],
      [
        "Running background tasks",
        t("operations:copy.runningBackgroundTasks", {
          defaultValue: "Running background tasks",
        }),
      ],
      [
        "Session proposals to review",
        t("operations:copy.sessionProposalsToReview", {
          defaultValue: "Session proposals to review",
        }),
      ],
      [
        "Shop deliveries needing attention",
        t("operations:copy.shopDeliveriesNeedingAttention", {
          defaultValue: "Shop deliveries needing attention",
        }),
      ],
      [
        "Submitted private account intake awaiting a staff decision.",
        t(
          "operations:copy.submittedPrivateAccountIntakeAwaitingAStaffDecision",
          {
            defaultValue:
              "Submitted private account intake awaiting a staff decision.",
          },
        ),
      ],
      [
        "Tasks that exhausted automatic retries. Inspect before retrying.",
        t(
          "operations:copy.tasksThatExhaustedAutomaticRetriesInspectBeforeRetrying",
          {
            defaultValue:
              "Tasks that exhausted automatic retries. Inspect before retrying.",
          },
        ),
      ],
      [
        "Tasks with a claimed worker lease; expired leases are recovered by the worker.",
        t(
          "operations:copy.tasksWithAClaimedWorkerLeaseExpiredLeasesAreRecoveredByTheWorker",
          {
            defaultValue:
              "Tasks with a claimed worker lease; expired leases are recovered by the worker.",
          },
        ),
      ],
      [
        "Unassigned support conversations",
        t("operations:copy.unassignedSupportConversations", {
          defaultValue: "Unassigned support conversations",
        }),
      ],
      [
        "Unresolved conversations without an assigned administrator.",
        t(
          "operations:copy.unresolvedConversationsWithoutAnAssignedAdministrator",
          {
            defaultValue:
              "Unresolved conversations without an assigned administrator.",
          },
        ),
      ],
      [
        "Unresolved support conversations",
        t("operations:copy.unresolvedSupportConversations", {
          defaultValue: "Unresolved support conversations",
        }),
      ],
      [
        "Waiting for customers",
        t("operations:copy.waitingForCustomers", {
          defaultValue: "Waiting for customers",
        }),
      ],
      [
        "Wallet deposits requiring review",
        t("operations:copy.walletDepositsRequiringReview", {
          defaultValue: "Wallet deposits requiring review",
        }),
      ],
    ]).get(value) ?? value
  );
}
