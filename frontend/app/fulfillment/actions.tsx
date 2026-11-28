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
import MoneyInput from "../catalog/money-input";
import { Link } from "../portal-router";
import { usd } from "../wallet/model";
import { ClarityLink } from "../orders/clarity-link";
import { StatusChange } from "../orders/latest-update";
import { resumeNeeds, startBlock } from "../orders/order-clarity";
import type { WorkReadinessState } from "../orders/order-work";
import { Disclosure } from "../ui/primitives/disclosure";
import "./progress-sessions.css";
const fieldLabels = new Map([
  ["assigned_id", "Booster"],
  ["pay_net_minor", "Booster's pay"],
  ["pay_terms", "Work and pay terms"],
  ["reason", "Message to the customer"],
  ["confirm_pay", "Confirmation"],
]);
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
    boosters.find((person) => person.id === value)?.alias ?? "This booster";
  async function save() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setDone("");
    try {
      // Every wrong field is named at once, in form order, and the first gets focus.
      rejectInvalidFields([
        ...(assigned
          ? []
          : [{ path: "assigned_id", message: "Choose a booster." }]),
        ...(newAgreement &&
        (!/^\d+$/.test(payNet) || BigInt(payNet || "0") <= 0n)
          ? [
              {
                path: "pay_net_minor",
                message: "Enter an amount above USD 0.00.",
              },
            ]
          : []),
        ...(newAgreement && payTerms.trim().length < 10
          ? [{ path: "pay_terms", message: "Write at least 10 characters." }]
          : []),
        ...(newAgreement && payTerms.length > 4000
          ? [
              {
                path: "pay_terms",
                message: "Keep this under 4,000 characters.",
              },
            ]
          : []),
        ...(reason.trim()
          ? reason.length > 2000
            ? [{ path: "reason", message: "Keep this under 2,000 characters." }]
            : []
          : [
              {
                path: "reason",
                message: "Write a short message for the customer.",
              },
            ]),
        ...(newAgreement && !accepted
          ? [
              {
                path: "confirm_pay",
                message: "Tick this to confirm the booster and pay.",
              },
            ]
          : []),
      ]);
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
          ? `${nameOf(assigned)} is now the booster. The order is paused until they accept the pay.`
          : `${nameOf(assigned)} is assigned. They'll see the pay offer now.`,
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
            message: `${nameOf(assigned)} can't take orders right now. Choose another booster.`,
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
        <h3>{work ? "Change booster" : "Assign a booster"}</h3>
        {done && <p role="status">{done}</p>}
        {staff.loading ? (
          <Select
            name="assigned_id"
            label="Booster"
            value=""
            options={[["", "Loading boosters…"]]}
            change={() => undefined}
          />
        ) : staff.error ? (
          <p role="alert">
            We couldn't load boosters.{" "}
            <Action variant="secondary" onClick={staff.reload}>
              Check again
            </Action>
          </p>
        ) : !boosters.length ? (
          <p role="status">
            No booster can take orders yet. A booster needs an active account
            with an authenticator set up.{" "}
            <Action variant="secondary" onClick={staff.reload}>
              Check again
            </Action>
          </p>
        ) : (
          <Select
            name="assigned_id"
            label="Booster"
            value={assigned}
            options={[
              ["", "Choose a booster"],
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
                Changing the booster pauses the order and deletes the saved game
                sign-in. Ask the customer to change their game password before
                sharing it again.
              </p>
            )}
            {newAgreement && (
              <>
                <MoneyInput
                  name="pay_net_minor"
                  label="Booster's pay"
                  currency="USD"
                  precision={2}
                  value={payNet}
                  help="What the booster earns for this order. They accept it before starting."
                  change={(value) => {
                    setPayNet(value);
                    setAccepted(false);
                  }}
                />
                <Text
                  name="pay_terms"
                  label="Work and pay terms"
                  multiline
                  value={payTerms}
                  help='The booster sees this. At least 10 characters, for example "Epic III to Legend V, paid after approval."'
                  change={(value) => {
                    setPayTerms(value);
                    setAccepted(false);
                  }}
                  maxLength={4000}
                />
              </>
            )}
            <Text
              name="reason"
              label="Message to the customer"
              value={reason}
              change={setReason}
              help={`The customer sees this on their order, for example "${assigned ? nameOf(assigned) : "Mina"} will play your order."`}
            />
            {newAgreement && (
              <Check
                name="confirm_pay"
                value={accepted}
                change={setAccepted}
                label={`I checked the booster and the pay${/^\d+$/.test(payNet) ? ` of ${usd(payNet)}` : " amount"}.`}
              />
            )}
            {issues >= 2 && error instanceof APIError ? (
              <p role="alert" className="assign-summary">
                Fix {issues} fields:{" "}
                {[
                  ...new Set(
                    error.issues.map(
                      (issue) => fieldLabels.get(issue.path) ?? "this form",
                    ),
                  ),
                ].join(", ")}
              </p>
            ) : (
              issues !== 1 && <ErrorNotice error={error} />
            )}
            <Action
              // Y6: changing an existing booster is not the section's next step.
              {...(work ? { variant: "secondary" as const } : {})}
              disabled={
                busy || staff.loading || !!staff.error || !boosters.length
              }
              onClick={() => {
                void save();
              }}
            >
              {busy ? "Saving…" : work ? "Change booster" : "Assign booster"}
            </Action>
          </>
        )}
        <p className="quiet">
          <Link to={`${financeViewPath("booster-earnings")}?order_id=${id}`}>
            See booster pay for this order
          </Link>
          {work?.earnings_id && (
            <>
              {" · "}
              <Link to={`/admin/finance/booster-earnings/${work.earnings_id}`}>
                Current pay offer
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
  const block = startBlock(admin ? "admin" : "booster", blockers, work);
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
      requireText("note", note);
      rejectInvalidFields([
        ...(action === "progress" &&
        (!Number.isInteger(progress) || progress < 0 || progress > 99)
          ? [
              {
                path: "progress",
                message: "Enter a whole number from 0 to 99.",
              },
            ]
          : []),
        ...(action === "estimate" && !Number.isFinite(Date.parse(start))
          ? [
              {
                path: "estimated_start",
                message: "Choose a valid start date and time.",
              },
            ]
          : []),
        ...(action === "estimate" &&
        (!Number.isFinite(Date.parse(finish)) ||
          Date.parse(finish) <= Date.parse(start))
          ? [
              {
                path: "estimated_finish",
                message: "Choose a finish after the start.",
              },
            ]
          : []),
      ]);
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
          ? `Progress saved: ${String(saved.progress)}%. Your update is visible to the customer. Add proof in the assignment conversation when needed.`
          : action === "submit_completion"
            ? "Completion submitted for administrator review."
            : action === "estimate"
              ? "Delivery estimate saved."
              : "Status updated.",
      );
      setNote("");
      setReview(null);
      reload();
    } catch (cause) {
      if (cause instanceof APIError && cause.code === "work_needs_details")
        cause.issues = []; // They name the customer's fields, not fields here.
      setError(cause);
      if (cause instanceof APIError && cause.issues.length)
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
    variant?: "secondary" | "destructive",
  ) => (
    <Action
      disabled={busy || !allowed(key)}
      {...(variant ? { variant } : {})}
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
        title: "Review hold",
        description: `The update above tells the customer why. ${resumeNeeds(work)}`,
        confirm: "Confirm hold",
      },
    ],
    [
      "submit_completion",
      {
        title: "Review completion request",
        description:
          "Submit the completed work for administrator review. Keep proof in the assignment conversation. Submitting completion does not release earnings.",
        confirm: "Submit completion",
      },
    ],
    [
      "approve_completion",
      {
        title: "Approve work",
        description:
          "Review the delivered work and proof before approving completion. Approval does not release booster earnings automatically.",
        confirm: "Confirm approval",
      },
    ],
    [
      "return_completion",
      {
        title: "Send back",
        description:
          "Use the customer-visible update above to explain the work that still needs to be completed.",
        confirm: "Confirm send back",
      },
    ],
  ]);
  const reviewDetails = reviewVisible ? reviews.get(reviewVisible) : null;
  const reviewButton = (key: ReviewAction, label: string) => (
    <button
      type="button"
      className="button secondary"
      disabled={busy || !allowed(key)}
      aria-expanded={reviewVisible === key}
      onClick={(event) => {
        reviewTrigger.current = event.currentTarget;
        setReview({ action: key, version: work.version });
      }}
    >
      {label}
    </button>
  );
  return (
    <ActionFields error={error} busy={busy}>
      <section ref={root} className="catalog-section fulfillment-update">
        <h3>Update status</h3>
        <div
          ref={feedback}
          tabIndex={-1}
          role="group"
          aria-label="Update result"
        >
          <ErrorNotice error={error} />
          {notice && <p role="status">{notice}</p>}
        </div>
        {active(work) && (
          <fieldset disabled={busy} aria-label="Update status controls">
            <Text
              name="note"
              label="Customer-visible update"
              value={note}
              change={setNote}
              multiline
              help="Share progress and the next step. Keep credentials out of this update."
            />
            {work.state === "in_progress" && !work.completion_pending && (
              <div className="fulfillment-progress-primary">
                <NumberInput
                  name="progress"
                  label="Progress percent (0–99)"
                  value={progress}
                  change={setProgress}
                />
                {action("progress", "Save progress")}
              </div>
            )}
            {payBlocked && work.state === "in_progress" && (
              <p className="work-blocked-line">
                {admin
                  ? "The booster hasn't accepted the latest pay yet."
                  : "Accept your pay first."}{" "}
                <Link
                  to={
                    (admin
                      ? "/admin/finance/booster-earnings/"
                      : "/booster/earnings/") + (work.earnings_id ?? "")
                  }
                >
                  Review pay
                </Link>
              </p>
            )}
            <div className="catalog-actions fulfillment-progress-secondary">
              {work.state === "queued" && startButton("start", "Start work")}
              {work.state === "on_hold" && startButton("resume", "Resume work")}
              {work.state !== "on_hold" &&
                !holdHidden &&
                reviewButton("hold", "Put on hold")}
              {work.state === "in_progress" &&
                !work.completion_pending &&
                reviewButton(
                  "submit_completion",
                  "Submit completion for review",
                )}
              {admin && work.completion_pending && (
                <>
                  {reviewButton("approve_completion", "Approve work")}
                  {reviewButton("return_completion", "Send back")}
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
                    Can't {work.state === "on_hold" ? "resume" : "start"} yet.{" "}
                    {admin
                      ? "The booster hasn't accepted the pay yet."
                      : "Accept your pay first."}{" "}
                    <Link
                      to={
                        (admin
                          ? "/admin/finance/booster-earnings/"
                          : "/booster/earnings/") + (work.earnings_id ?? "")
                      }
                    >
                      Review pay
                    </Link>
                  </p>
                ) : readiness?.error ? (
                  <p>
                    We couldn't check whether this can{" "}
                    {work.state === "on_hold" ? "resume" : "start"}.{" "}
                    <Action variant="secondary" onClick={readiness.reload}>
                      Check again
                    </Action>
                  </p>
                ) : (
                  <p role="status">Checking what's needed…</p>
                )}
              </div>
            )}
            {reviewVisible && reviewDetails && (
              <section
                className="fulfillment-action-review"
                aria-label={reviewDetails.title}
              >
                <h4 ref={reviewHeading} tabIndex={-1}>
                  {reviewDetails.title}
                </h4>
                {fromTo(reviewVisible) && (
                  <StatusChange
                    from={fromTo(reviewVisible)?.[0] ?? ""}
                    to={fromTo(reviewVisible)?.[1] ?? ""}
                  />
                )}
                <p>{reviewDetails.description}</p>
                <p>
                  <strong>Customer-visible update</strong>
                </p>
                <blockquote className="fulfillment-review-note">
                  {note.trim() || "No customer-visible update entered yet."}
                </blockquote>
                <p>
                  Uses the same update above. Closing this review keeps your
                  draft.
                </p>
                <div className="catalog-actions">
                  {action(
                    reviewVisible,
                    reviewDetails.confirm,
                    reviewVisible === "hold" ? "secondary" : undefined,
                  )}
                  <Action
                    variant="secondary"
                    disabled={busy}
                    onClick={() => {
                      setReview(null);
                      reviewTrigger.current?.focus();
                    }}
                  >
                    Close review
                  </Action>
                </div>
              </section>
            )}
            {admin && (
              <Disclosure summary="Update delivery estimate">
                <p>
                  Enter your local date and time. These are estimates; the
                  accepted agreement stays in the order history.
                </p>
                <Text
                  type="datetime-local"
                  name="estimated_start"
                  label="Estimated start"
                  value={start}
                  change={setStart}
                />
                <Text
                  type="datetime-local"
                  name="estimated_finish"
                  label="Estimated finish"
                  value={finish}
                  change={setFinish}
                />
                {action("estimate", "Save delivery estimate")}
              </Disclosure>
            )}
          </fieldset>
        )}
      </section>
    </ActionFields>
  );
}
