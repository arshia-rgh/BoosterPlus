import { WorkspaceDialog } from "../ui/detail-dialog";
import { localizedText } from "../i18n/message";
import { type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { financeViewPath } from "../payments/finance-views";
import {
  ActionFields,
  requireText,
  rejectInvalidFields,
} from "../ui/action-fields";
import { useEffect, useRef, useState } from "react";
import {
  Action,
  Check,
  ErrorNotice,
  NumberInput,
  Select,
  Text,
} from "../catalog/controls";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { active, staffSchema, workSchema, type Work } from "./model";
import { focusValidationTarget } from "../ui/form-validation";
import { textLimitIssues } from "../ui/text-limits";
import MoneyInput from "../catalog/money-input";
import { Link } from "../portal-router";
import { ClarityLink } from "../orders/clarity-link";
import { StatusChange } from "../orders/latest-update";
import { resumeNeeds, startBlock } from "../orders/order-clarity";
import type { WorkReadinessState } from "../orders/order-work";
import { Disclosure } from "../ui/primitives/disclosure";
import "./progress-sessions.css";
function fieldLabels(t: Translator) {
  return new Map([
    ["assigned_id", t("fulfillment:copy.booster", { defaultValue: "Booster" })],
    [
      "pay_net_minor",
      t("fulfillment:copy.boosterSPay", { defaultValue: "Booster's pay" }),
    ],
    [
      "pay_terms",
      t("fulfillment:copy.workAndPayTerms", {
        defaultValue: "Work and pay terms",
      }),
    ],
    [
      "reason",
      t("fulfillment:copy.messageToTheCustomer", {
        defaultValue: "Message to the customer",
      }),
    ],
    [
      "confirm_pay",
      t("fulfillment:copy.confirmation", { defaultValue: "Confirmation" }),
    ],
  ]);
}
export function Assignment({
  id,
  orderVersion,
  work,
  reload,
}: {
  id: string;
  orderVersion: number;
  work: Work | null;
  reload: () => void;
}) {
  const { t, formatNumber, formatMoney } = useI18n("fulfillment");
  const staff = useResource("/admin/fulfillment/staff", staffSchema),
    [assigned, setAssigned] = useState(work?.assigned_id ?? ""),
    [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    [done, setDone] = useState("");
  const [payNet, setPayNet] = useState("");
  const [payTerms, setPayTerms] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const lock = useRef(false);
  const newAgreement = !work || assigned !== work.assigned_id;
  const changing = !!work && assigned !== work.assigned_id;
  const boosters = staff.data?.staff ?? [];
  const nameOf = (value: string) =>
    boosters.find((person) => person.id === value)?.alias ??
    t("fulfillment:copy.thisBooster", { defaultValue: "This booster" });
  async function save() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setDone("");
    try {
      // Every wrong field is named at once, in form order, and the first gets focus.
      rejectInvalidFields(
        [
          ...(assigned
            ? []
            : [
                {
                  path: "assigned_id",
                  message: localizedText("fulfillment:copy.chooseABooster", {
                    defaultValue: "Choose a booster.",
                  }),
                },
              ]),
          ...(newAgreement &&
          (!/^\d+$/.test(payNet) || BigInt(payNet || "0") <= 0n)
            ? [
                {
                  path: "pay_net_minor",
                  message: localizedText(
                    "fulfillment:copy.enterAnAmountAboveUSD000",
                    {
                      defaultValue: "Enter an amount above USD 0.00.",
                    },
                  ),
                },
              ]
            : []),
          ...(newAgreement
            ? textLimitIssues("pay_terms", payTerms, 4000, localizedText, {
                count: 10,
                message: localizedText(
                  "fulfillment:copy.writeAtLeast10Characters",
                  {
                    defaultValue: "Write at least 10 characters.",
                  },
                ),
              })
            : []),
          ...textLimitIssues("reason", reason, 2000, localizedText, {
            count: 1,
            message: localizedText(
              "fulfillment:copy.writeAShortMessageForTheCustomer",
              {
                defaultValue: "Write a short message for the customer.",
              },
            ),
          }),
          ...(newAgreement && !accepted
            ? [
                {
                  path: "confirm_pay",
                  message: localizedText(
                    "fulfillment:copy.tickThisToConfirmTheBoosterAndPay",
                    {
                      defaultValue: "Tick this to confirm the booster and pay.",
                    },
                  ),
                },
              ]
            : []),
        ],
        t,
      );
      await post(
        `/admin/fulfillment/${id}/assign`,
        {
          version: work?.version ?? 0,
          order_version: work?.order_version ?? orderVersion,
          assigned_id: assigned,
          reason,
          ...(newAgreement
            ? {
                pay_net_minor: payNet,
                pay_terms: payTerms,
                pay_request_key: requestKey,
              }
            : {}),
        },
        workSchema,
      );
      setDone(
        work
          ? t(
              "fulfillment:sentences.isNowTheBoosterTheOrderIsPausedUntilTheyAcceptThePay",
              {
                defaultValue:
                  "{{value}} is now the booster. The order is paused until they accept the pay.",
                value: nameOf(assigned),
              },
            )
          : t("fulfillment:sentences.isAssignedTheyLlSeeThePayOfferNow", {
              defaultValue:
                "{{value}} is assigned. They'll see the pay offer now.",
              value: nameOf(assigned),
            }),
      );
      reload();
      setReason("");
      setAccepted(false);
      setPayNet("");
      setPayTerms("");
      setRequestKey(crypto.randomUUID());
    } catch (cause) {
      // An ineligible booster belongs on the booster field, not in a banner.
      if (
        cause instanceof APIError &&
        cause.code === "booster_not_eligible" &&
        !cause.issues.length
      ) {
        cause.issues = [
          {
            path: "assigned_id",
            message: localizedText(
              "fulfillment:sentences.canTTakeOrdersRightNowChooseAnotherBooster",
              {
                defaultValue:
                  "{{value}} can't take orders right now. Choose another booster.",
                value:
                  boosters.find((person) => person.id === assigned)?.alias ??
                  localizedText("fulfillment:copy.thisBooster", {
                    defaultValue: "This booster",
                  }),
              },
            ),
          },
        ];
        staff.reload();
      }
      setError(cause);
      // The form stays filled in while the newer order loads.
      if (
        cause instanceof APIError &&
        cause.status === 409 &&
        cause.code !== "booster_not_eligible"
      )
        reload();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const issues = error instanceof APIError ? error.issues.length : 0;
  return (
    <ActionFields error={error} busy={busy}>
      <section className="catalog-section assign-booster">
        <h3>
          {work
            ? t("fulfillment:copy.changeBooster", {
                defaultValue: "Change booster",
              })
            : t("fulfillment:copy.assignABooster", {
                defaultValue: "Assign a booster",
              })}
        </h3>
        {done && <p role="status">{done}</p>}
        {staff.loading ? (
          <Select
            name="assigned_id"
            label={t("actions.booster", { defaultValue: "Booster" })}
            value=""
            options={[
              [
                "",
                t("fulfillment:copy.loadingBoosters", {
                  defaultValue: "Loading boosters…",
                }),
              ],
            ]}
            change={() => undefined}
          />
        ) : staff.error ? (
          <p role="alert">
            {t("fulfillment:actions.loadFailed", {
              defaultValue: "We couldn't load boosters.",
            })}{" "}
            <Action variant="secondary" onClick={staff.reload}>
              {t("actions.checkAgain", { defaultValue: "Check again" })}
            </Action>
          </p>
        ) : !boosters.length ? (
          <p role="status">
            {t("fulfillment:actions.noEligibleBooster", {
              defaultValue:
                "No booster can take orders yet. A booster needs an active account with an authenticator set up.",
            })}{" "}
            <Action variant="secondary" onClick={staff.reload}>
              {t("actions.checkAgain", { defaultValue: "Check again" })}
            </Action>
          </p>
        ) : (
          <Select
            name="assigned_id"
            label={t("actions.booster", { defaultValue: "Booster" })}
            value={assigned}
            options={[
              [
                "",
                t("fulfillment:copy.chooseABooster2", {
                  defaultValue: "Choose a booster",
                }),
              ],
              ...boosters.map(
                (s) => [s.id, `${s.alias} · ${s.id.slice(0, 8)}`] as const,
              ),
            ]}
            change={(value) => {
              setAssigned(value);
              setAccepted(false);
              setDone("");
            }}
          />
        )}
        {/* With no boosters, a form that cannot be sent stays hidden. */}
        {(staff.loading || boosters.length > 0) && !staff.error && (
          <>
            {changing && (
              <p className="assign-warning">
                {t("actions.changingTheBoosterPausesTheOrderAnd", {
                  defaultValue:
                    "Changing the booster pauses the order and deletes the saved game sign-in. Ask the customer to change their game password before sharing it again.",
                })}
              </p>
            )}
            {newAgreement && (
              <>
                <MoneyInput
                  name="pay_net_minor"
                  label={t("actions.boosterSPay", {
                    defaultValue: "Booster's pay",
                  })}
                  currency="USD"
                  precision={2}
                  value={payNet}
                  help={t("actions.whatTheBoosterEarnsForThisOrder", {
                    defaultValue:
                      "What the booster earns for this order. They accept it before starting.",
                  })}
                  change={(value) => {
                    setPayNet(value);
                    setAccepted(false);
                  }}
                />
                <Text
                  name="pay_terms"
                  label={t("actions.workAndPayTerms", {
                    defaultValue: "Work and pay terms",
                  })}
                  multiline
                  value={payTerms}
                  help={t("actions.theBoosterSeesThisAtLeast10", {
                    defaultValue:
                      'The booster sees this. At least 10 characters, for example "Epic III to Legend V, paid after approval."',
                  })}
                  change={(value) => {
                    setPayTerms(value);
                    setAccepted(false);
                  }}
                />
              </>
            )}
            <Text
              name="reason"
              label={t("actions.messageToTheCustomer", {
                defaultValue: "Message to the customer",
              })}
              value={reason}
              change={setReason}
              help={t(
                "fulfillment:sentences.theCustomerSeesThisOnTheirOrderForExampleWillPlayYourOrder",
                {
                  defaultValue:
                    'The customer sees this on their order, for example "{{value}} will play your order."',
                  value: assigned ? nameOf(assigned) : "Mina",
                },
              )}
            />
            {newAgreement && (
              <Check
                name="confirm_pay"
                value={accepted}
                change={setAccepted}
                label={
                  /^\d+$/.test(payNet)
                    ? t("fulfillment:actions.confirmPayAmount", {
                        defaultValue:
                          "I checked the booster and the pay of {{amount}}.",
                        amount: formatMoney(payNet),
                      })
                    : t("fulfillment:actions.confirmPay", {
                        defaultValue:
                          "I checked the booster and the pay amount.",
                      })
                }
              />
            )}
            {issues >= 2 && error instanceof APIError ? (
              <p role="alert" className="assign-summary">
                {t("fulfillment:actions.fixFields", {
                  defaultValue: "Fix {{countLabel}} fields: {{fields}}",
                  countLabel: formatNumber(issues),
                  fields: [
                    ...new Set(
                      error.issues.map(
                        (issue) =>
                          fieldLabels(t).get(issue.path) ??
                          t("fulfillment:actions.thisForm", {
                            defaultValue: "this form",
                          }),
                      ),
                    ),
                  ].join(", "),
                })}
              </p>
            ) : (
              issues !== 1 && <ErrorNotice error={error} />
            )}
            <Action
              // Y6: changing an existing booster is not the section's next step.
              variant={work ? "secondary" : "primary"}
              disabled={
                busy || staff.loading || !!staff.error || !boosters.length
              }
              onClick={() => {
                void save();
              }}
            >
              {busy
                ? t("fulfillment:copy.saving", { defaultValue: "Saving…" })
                : work
                  ? t("fulfillment:copy.changeBooster", {
                      defaultValue: "Change booster",
                    })
                  : t("fulfillment:copy.assignBooster", {
                      defaultValue: "Assign booster",
                    })}
            </Action>
          </>
        )}
        <p className="quiet">
          <Link to={`${financeViewPath("booster-earnings")}?order_id=${id}`}>
            {t("actions.seeBoosterPayForThisOrder", {
              defaultValue: "See booster pay for this order",
            })}
          </Link>
          {work?.earnings_id && (
            <>
              {" · "}
              <Link to={`/admin/finance/booster-earnings/${work.earnings_id}`}>
                {t("actions.currentPayOffer", {
                  defaultValue: "Current pay offer",
                })}
              </Link>
            </>
          )}
        </p>
      </section>
    </ActionFields>
  );
}
export function ExecutionActions({
  work,
  admin,
  reload,
  readiness,
}: {
  work: Work;
  admin: boolean;
  reload: () => void;
  /** Absent means the server alone decides, and its refusal explains itself. */
  readiness?: WorkReadinessState;
}) {
  const { t, formatNumber, locale } = useI18n("fulfillment");
  const [note, setNote] = useState(""),
    [progress, setProgress] = useState(Math.min(99, work.progress)),
    [start, setStart] = useState(""),
    [finish, setFinish] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [error, setError] = useState<unknown>(null);
  type ReviewAction =
    "hold" | "submit_completion" | "approve_completion" | "return_completion";
  const [review, setReview] = useState<{
    action: ReviewAction;
    version: number;
  } | null>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const reviewTrigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (review) reviewHeading.current?.focus();
  }, [review]);
  const payBlocked =
    !!work.earnings_id && work.pay_agreement_state !== "accepted";
  const blockers = readiness?.data?.blockers ?? [];
  const startReady =
    !payBlocked && (!readiness || (!!readiness.data && !blockers.length));
  const block = startBlock(
    admin ? "admin" : "booster",
    blockers,
    work,
    t,
    locale,
  );
  // A booster can't pause a job they haven't agreed to. Once started, they can.
  const holdHidden =
    !admin &&
    work.state === "queued" &&
    (payBlocked ||
      blockers.some((blocker) => blocker.requirement === "pay_agreement"));
  const allowed = (action: string) => {
    if (!active(work)) return false;
    if (action === "start") return work.state === "queued" && startReady;
    if (action === "resume") return work.state === "on_hold" && startReady;
    if (action === "hold") return work.state !== "on_hold" && !holdHidden;
    if (action === "progress" || action === "submit_completion")
      return (
        work.state === "in_progress" && !work.completion_pending && !payBlocked
      );
    if (action === "approve_completion")
      return admin && work.completion_pending && !payBlocked;
    if (action === "return_completion") return admin && work.completion_pending;
    return action === "estimate" && admin;
  };
  const reviewVisible =
    review && review.version === work.version && allowed(review.action)
      ? review.action
      : null;
  const root = useRef<HTMLElement>(null),
    feedback = useRef<HTMLDivElement>(null),
    focusPending = useRef(false),
    origin = useRef<Element | null>(null),
    lock = useRef(false);
  useEffect(() => {
    if (busy || !focusPending.current || (!notice && !error)) return;
    focusPending.current = false;
    const current = document.activeElement;
    if (
      !root.current?.closest("[hidden]") &&
      (current === origin.current ||
        current === document.body ||
        (current && root.current && current.contains(root.current)))
    )
      focusValidationTarget(feedback.current);
  }, [busy, notice, error]);
  async function apply(action: string) {
    if (lock.current || !allowed(action)) return;
    lock.current = true;
    origin.current = document.activeElement;
    focusPending.current = true;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      requireText("note", note, undefined, undefined, t);
      rejectInvalidFields(
        [
          ...(action === "progress" &&
          (!Number.isInteger(progress) || progress < 0 || progress > 99)
            ? [
                {
                  path: "progress",
                  message: localizedText(
                    "fulfillment:copy.enterAWholeNumberFrom0To99",
                    {
                      defaultValue: "Enter a whole number from 0 to 99.",
                    },
                  ),
                },
              ]
            : []),
          ...(action === "estimate" && !Number.isFinite(Date.parse(start))
            ? [
                {
                  path: "estimated_start",
                  message: localizedText(
                    "fulfillment:copy.chooseAValidStartDateAndTime",
                    {
                      defaultValue: "Choose a valid start date and time.",
                    },
                  ),
                },
              ]
            : []),
          ...(action === "estimate" &&
          (!Number.isFinite(Date.parse(finish)) ||
            Date.parse(finish) <= Date.parse(start))
            ? [
                {
                  path: "estimated_finish",
                  message: localizedText(
                    "fulfillment:copy.chooseAFinishAfterTheStart",
                    {
                      defaultValue: "Choose a finish after the start.",
                    },
                  ),
                },
              ]
            : []),
        ],
        t,
      );
      const saved = await post(
        `/${admin ? "admin" : "booster"}/fulfillment/${work.order_id}/${action}`,
        {
          version: work.version,
          order_version: work.order_version,
          note,
          progress: action === "progress" ? progress : 0,
          estimated_start:
            action === "estimate" ? new Date(start).toISOString() : null,
          estimated_finish:
            action === "estimate" ? new Date(finish).toISOString() : null,
        },
        workSchema,
      );
      setNotice(
        action === "progress"
          ? t(
              "fulfillment:sentences.progressSavedYourUpdateIsVisibleToTheCustomerAddProofInTheAssignmentConversationWhenNeeded",
              {
                defaultValue:
                  "Progress saved: {{percent}}. Your update is visible to the customer. Add proof in the assignment conversation when needed.",
                percent: formatNumber(saved.progress / 100, {
                  style: "percent",
                  maximumFractionDigits: 2,
                }),
              },
            )
          : action === "submit_completion"
            ? t("fulfillment:copy.completionSubmittedForAdministratorReview", {
                defaultValue: "Completion submitted for administrator review.",
              })
            : action === "estimate"
              ? t("fulfillment:copy.deliveryEstimateSaved", {
                  defaultValue: "Delivery estimate saved.",
                })
              : t("fulfillment:copy.statusUpdated", {
                  defaultValue: "Status updated.",
                }),
      );
      setNote("");
      setReview(null);
      reload();
    } catch (cause) {
      // Customer field issues do not identify inputs in this staff form.
      const displayCause =
        cause instanceof APIError && cause.code === "work_needs_details"
          ? Object.assign(new APIError(cause.message), cause, { issues: [] })
          : cause;
      setError(displayCause);
      if (displayCause instanceof APIError && displayCause.issues.length)
        focusPending.current = false;
      // Load what changed. The note stays, ready for another try.
      if (cause instanceof APIError && cause.status === 409) reload();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (!active(work) && !notice && !error) return null;
  const action = (
    key: string,
    label: string,
    variant: "primary" | "secondary" | "destructive" = "primary",
  ) => (
    <Action
      disabled={busy || !allowed(key)}
      variant={variant}
      onClick={() => {
        void apply(key);
      }}
    >
      {label}
    </Action>
  );
  // Start and Resume stay in view, and the line under them says what stops them.
  const startButton = (key: "start" | "resume", label: string) => {
    const blocked = !allowed(key);
    return (
      <button
        type="button"
        className="button compact"
        disabled={busy}
        aria-disabled={blocked || undefined}
        aria-describedby={blocked ? "work-start-block" : undefined}
        onClick={() => {
          if (!blocked) void apply(key);
        }}
      >
        {label}
      </button>
    );
  };
  const waiting = work.state === "queued" || work.state === "on_hold";
  const startBlocked = waiting && !startReady;
  const fromTo = (key: ReviewAction): [string, string] | null =>
    key === "hold"
      ? [work.state, "on_hold"]
      : key === "approve_completion"
        ? ["in_progress", "completed"]
        : null;
  const reviews = new Map<
    ReviewAction,
    { title: string; description: string; confirm: string }
  >([
    [
      "hold",
      {
        title: t("fulfillment:copy.reviewHold", {
          defaultValue: "Review hold",
        }),
        description: t(
          "fulfillment:sentences.theUpdateAboveTellsTheCustomerWhy",
          {
            defaultValue: "The update above tells the customer why. {{value}}",
            value: resumeNeeds(work, t),
          },
        ),
        confirm: t("fulfillment:copy.confirmHold", {
          defaultValue: "Confirm hold",
        }),
      },
    ],
    [
      "submit_completion",
      {
        title: t("fulfillment:copy.reviewCompletionRequest", {
          defaultValue: "Review completion request",
        }),
        description: t(
          "fulfillment:copy.submitTheCompletedWorkForAdministratorReviewKeepProofInTheAssignmentConversationSubmittingCompletion",
          {
            defaultValue:
              "Submit the completed work for administrator review. Keep proof in the assignment conversation. Submitting completion does not release earnings.",
          },
        ),
        confirm: t("fulfillment:copy.submitCompletion", {
          defaultValue: "Submit completion",
        }),
      },
    ],
    [
      "approve_completion",
      {
        title: t("fulfillment:copy.approveWork", {
          defaultValue: "Approve work",
        }),
        description: t(
          "fulfillment:copy.reviewTheDeliveredWorkAndProofBeforeApprovingCompletionApprovalDoesNotReleaseBoosterEarningsAutomati",
          {
            defaultValue:
              "Review the delivered work and proof before approving completion. Approval does not release booster earnings automatically.",
          },
        ),
        confirm: t("fulfillment:copy.confirmApproval", {
          defaultValue: "Confirm approval",
        }),
      },
    ],
    [
      "return_completion",
      {
        title: t("fulfillment:copy.sendBack", { defaultValue: "Send back" }),
        description: t(
          "fulfillment:copy.useTheCustomerVisibleUpdateAboveToExplainTheWorkThatStillNeedsToBeCompleted",
          {
            defaultValue:
              "Use the customer-visible update above to explain the work that still needs to be completed.",
          },
        ),
        confirm: t("fulfillment:copy.confirmSendBack", {
          defaultValue: "Confirm send back",
        }),
      },
    ],
  ]);
  const reviewDetails = reviewVisible ? reviews.get(reviewVisible) : null;
  const reviewBody = reviewVisible && reviewDetails && (
    <>
      {fromTo(reviewVisible) && (
        <StatusChange
          from={fromTo(reviewVisible)?.[0] ?? ""}
          to={fromTo(reviewVisible)?.[1] ?? ""}
        />
      )}
      <p>{reviewDetails.description}</p>
      <p>
        <strong>
          {t("actions.customerVisibleUpdate", {
            defaultValue: "Customer-visible update",
          })}
        </strong>
      </p>
      <blockquote className="fulfillment-review-note">
        {note.trim() ||
          t("fulfillment:copy.noCustomerVisibleUpdateEnteredYet", {
            defaultValue: "No customer-visible update entered yet.",
          })}
      </blockquote>
      <p>
        {t("actions.usesTheSameUpdateAboveClosingThis", {
          defaultValue:
            "Uses the same update above. Closing this review keeps your draft.",
        })}
      </p>
    </>
  );
  const reviewConfirm = () =>
    reviewVisible &&
    reviewDetails &&
    action(
      reviewVisible,
      reviewDetails.confirm,
      reviewVisible === "hold" && admin ? "secondary" : undefined,
    );
  const closeReview = () => {
    setReview(null);
    reviewTrigger.current?.focus();
  };
  const reviewClose = () => (
    <Action variant="secondary" disabled={busy} onClick={closeReview}>
      {t("actions.closeReview", { defaultValue: "Close review" })}
    </Action>
  );
  const saveProgress = () =>
    action(
      "progress",
      t("fulfillment:copy.saveProgress", { defaultValue: "Save progress" }),
    );
  const reviewButton = (key: ReviewAction, label: string) => (
    <button
      type="button"
      className="button secondary"
      disabled={busy || !allowed(key)}
      aria-expanded={reviewVisible === key}
      onClick={(event) => {
        if (!admin)
          try {
            // The Pro review is a modal: check the note while it is reachable.
            requireText("note", note, undefined, undefined, t);
          } catch (cause) {
            setError(cause);
            return;
          }
        setError(null);
        reviewTrigger.current = event.currentTarget;
        setReview({ action: key, version: work.version });
      }}
    >
      {label}
    </button>
  );
  return (
    <ActionFields error={error} busy={busy}>
      <section
        ref={root}
        className={
          admin ? "catalog-section fulfillment-update" : "fulfillment-update"
        }
      >
        {/* The Pro order's card already names this (card #567). */}
        <h3 className={admin ? undefined : "sr-only"}>
          {t("actions.updateStatus", { defaultValue: "Update status" })}
        </h3>
        <div
          ref={feedback}
          tabIndex={-1}
          role="group"
          aria-label={t("actions.updateResult", {
            defaultValue: "Update result",
          })}
        >
          <ErrorNotice error={error} />
          {notice && <p role="status">{notice}</p>}
        </div>
        {active(work) && (
          <fieldset
            disabled={busy}
            aria-label={t("actions.updateStatusControls", {
              defaultValue: "Update status controls",
            })}
          >
            <Text
              name="note"
              label={t("actions.customerVisibleUpdate", {
                defaultValue: "Customer-visible update",
              })}
              value={note}
              change={setNote}
              multiline
              help={t("actions.shareProgressAndTheNextStepKeep", {
                defaultValue:
                  "Share progress and the next step. Keep credentials out of this update.",
              })}
            />
            {work.state === "in_progress" && !work.completion_pending && (
              <div className="fulfillment-progress-primary">
                <NumberInput
                  name="progress"
                  label={t("actions.progressPercent099", {
                    defaultValue: "Progress percent (0–99)",
                  })}
                  value={progress}
                  change={setProgress}
                />
                {admin && saveProgress()}
              </div>
            )}
            {payBlocked && work.state === "in_progress" && (
              <p className="work-blocked-line">
                {admin
                  ? t(
                      "fulfillment:copy.theBoosterHasnTAcceptedTheLatestPayYet",
                      {
                        defaultValue:
                          "The booster hasn't accepted the latest pay yet.",
                      },
                    )
                  : t("fulfillment:copy.acceptYourPayFirst", {
                      defaultValue: "Accept your pay first.",
                    })}{" "}
                <Link
                  to={
                    (admin
                      ? "/admin/finance/booster-earnings/"
                      : "/booster/earnings/") + (work.earnings_id ?? "")
                  }
                >
                  {t("actions.reviewPay", { defaultValue: "Review pay" })}
                </Link>
              </p>
            )}
            <div className="catalog-actions fulfillment-progress-secondary">
              {!admin &&
                work.state === "in_progress" &&
                !work.completion_pending &&
                saveProgress()}
              {work.state === "queued" &&
                startButton(
                  "start",
                  t("fulfillment:copy.startWork", {
                    defaultValue: "Start work",
                  }),
                )}
              {work.state === "on_hold" &&
                startButton(
                  "resume",
                  t("fulfillment:copy.resumeWork", {
                    defaultValue: "Resume work",
                  }),
                )}
              {work.state !== "on_hold" &&
                !holdHidden &&
                reviewButton(
                  "hold",
                  t("fulfillment:copy.putOnHold", {
                    defaultValue: "Put on hold",
                  }),
                )}
              {work.state === "in_progress" &&
                !work.completion_pending &&
                reviewButton(
                  "submit_completion",
                  t("fulfillment:copy.submitCompletionForReview", {
                    defaultValue: "Submit completion for review",
                  }),
                )}
              {admin && work.completion_pending && (
                <>
                  {reviewButton(
                    "approve_completion",
                    t("fulfillment:copy.approveWork", {
                      defaultValue: "Approve work",
                    }),
                  )}
                  {reviewButton(
                    "return_completion",
                    t("fulfillment:copy.sendBack", {
                      defaultValue: "Send back",
                    }),
                  )}
                </>
              )}
            </div>
            {startBlocked && (
              <div className="work-blocked-line" id="work-start-block">
                {block ? (
                  <p>
                    {block.line}{" "}
                    {block.fix && <ClarityLink action={block.fix} />}
                  </p>
                ) : payBlocked ? (
                  <p>
                    {work.state === "on_hold"
                      ? t("fulfillment:actions.cannotResume", {
                          defaultValue: "Can't resume yet.",
                        })
                      : t("fulfillment:actions.cannotStart", {
                          defaultValue: "Can't start yet.",
                        })}{" "}
                    {admin
                      ? t("fulfillment:copy.theBoosterHasnTAcceptedThePayYet", {
                          defaultValue:
                            "The booster hasn't accepted the pay yet.",
                        })
                      : t("fulfillment:copy.acceptYourPayFirst", {
                          defaultValue: "Accept your pay first.",
                        })}{" "}
                    <Link
                      to={
                        (admin
                          ? "/admin/finance/booster-earnings/"
                          : "/booster/earnings/") + (work.earnings_id ?? "")
                      }
                    >
                      {t("actions.reviewPay", { defaultValue: "Review pay" })}
                    </Link>
                  </p>
                ) : readiness?.error ? (
                  <p>
                    {work.state === "on_hold"
                      ? t("fulfillment:actions.resumeCheckFailed", {
                          defaultValue:
                            "We couldn't check whether this can resume.",
                        })
                      : t("fulfillment:actions.startCheckFailed", {
                          defaultValue:
                            "We couldn't check whether this can start.",
                        })}{" "}
                    <Action variant="secondary" onClick={readiness.reload}>
                      {t("actions.checkAgain", { defaultValue: "Check again" })}
                    </Action>
                  </p>
                ) : (
                  <p role="status">
                    {t("actions.checkingWhatSNeeded", {
                      defaultValue: "Checking what's needed…",
                    })}
                  </p>
                )}
              </div>
            )}
            {admin && reviewVisible && reviewDetails && (
              <section
                className="fulfillment-action-review"
                aria-label={reviewDetails.title}
              >
                <h4 ref={reviewHeading} tabIndex={-1}>
                  {reviewDetails.title}
                </h4>
                {reviewBody}
                <div className="catalog-actions">
                  {reviewConfirm()}
                  {reviewClose()}
                </div>
              </section>
            )}
            {admin && (
              <Disclosure
                summary={t("fulfillment:copy.updateDeliveryEstimate", {
                  defaultValue: "Update delivery estimate",
                })}
              >
                <p>
                  {t("actions.enterYourLocalDateAndTimeThese", {
                    defaultValue:
                      "Enter your local date and time. These are estimates; the accepted agreement stays in the order history.",
                  })}
                </p>
                <Text
                  type="datetime-local"
                  name="estimated_start"
                  label={t("actions.estimatedStart", {
                    defaultValue: "Estimated start",
                  })}
                  value={start}
                  change={setStart}
                />
                <Text
                  type="datetime-local"
                  name="estimated_finish"
                  label={t("actions.estimatedFinish", {
                    defaultValue: "Estimated finish",
                  })}
                  value={finish}
                  change={setFinish}
                />
                {action(
                  "estimate",
                  t("fulfillment:copy.saveDeliveryEstimate", {
                    defaultValue: "Save delivery estimate",
                  }),
                  "secondary",
                )}
              </Disclosure>
            )}
          </fieldset>
        )}
      </section>
      {/* Pro (card #567): the hold and completion reviews are dialogs. */}
      {!admin && (
        <WorkspaceDialog
          open={!!reviewVisible && !!reviewDetails}
          title={reviewDetails?.title ?? ""}
          busy={busy}
          returnFocus={reviewTrigger}
          onClose={() => {
            setReview(null);
          }}
        >
          {/* The page's own notice sits behind the modal dialog. */}
          <ErrorNotice error={error} />
          {reviewBody}
          <div className="catalog-actions">
            {reviewClose()}
            {reviewConfirm()}
          </div>
        </WorkspaceDialog>
      )}
    </ActionFields>
  );
}
