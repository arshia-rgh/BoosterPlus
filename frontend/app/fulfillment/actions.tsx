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
import "./progress-sessions.css";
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
    [error, setError] = useState<unknown>(null);
  const [payNet, setPayNet] = useState("");
  const [payTerms, setPayTerms] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const lock = useRef(false);
  const newAgreement = !work || assigned !== work.assigned_id;
  async function save() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      requireText("assigned_id", assigned, 1, 100);
      requireText("reason", reason);
      if (newAgreement) {
        requireText("pay_terms", payTerms);
        rejectInvalidFields([
          ...(!/^\d+$/.test(payNet) || BigInt(payNet || "0") <= 0n
            ? [
                {
                  path: "pay_net_minor",
                  message: "Enter a positive net USD amount.",
                },
              ]
            : []),
          ...(!accepted
            ? [
                {
                  path: "confirm_pay",
                  message:
                    "Review the booster and net amount before assigning.",
                },
              ]
            : []),
        ]);
      }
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
      reload();
      setReason("");
      setAccepted(false);
      setRequestKey(crypto.randomUUID());
    } catch (cause) {
      setError(cause);
      // The form stays filled in while the newer order loads.
      if (cause instanceof APIError && cause.status === 409) reload();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <ActionFields error={error} busy={busy}>
      <section className="catalog-section">
        <h3>{work ? "Change assignment" : "Assign paid order"}</h3>
        <p>
          <Link to={`/admin/finance?view=booster-earnings&order_id=${id}`}>
            Review all booster shares and order pay totals
          </Link>
        </p>
        <ErrorNotice error={error ?? staff.error} />
        {staff.data?.staff.length === 0 && !staff.error && (
          <p role="status">
            No boosters are ready for assignment. A booster must be active and
            finish authenticator setup in the Pro panel. Ask an owner to invite
            a booster if needed, then refresh this list.
          </p>
        )}
        {(staff.error || staff.data?.staff.length === 0) && (
          <Action disabled={staff.loading} onClick={staff.reload}>
            Refresh eligible boosters
          </Action>
        )}
        <Select
          name="assigned_id"
          label="Assigned staff"
          value={assigned}
          options={[
            ["", "Choose staff"],
            ...(staff.data?.staff.map(
              (s) =>
                [s.id, `${s.alias} · ${s.role} · ${s.id.slice(0, 8)}`] as const,
            ) ?? []),
          ]}
          change={(value) => {
            setAssigned(value);
            setAccepted(false);
          }}
        />
        {newAgreement && (
          <>
            <MoneyInput
              name="pay_net_minor"
              label="Agreed net pay for this booster"
              currency="USD"
              precision={2}
              value={payNet}
              change={(value) => {
                setPayNet(value);
                setAccepted(false);
              }}
            />
            <Text
              name="pay_terms"
              label="Pay and work-share terms shown to the booster"
              multiline
              value={payTerms}
              change={(value) => {
                setPayTerms(value);
                setAccepted(false);
              }}
              maxLength={4000}
            />
            <p>
              The booster must accept before starting work. Staff verify
              completion, then separately release the agreed earnings.
              Reassignment preserves the previous booster’s agreement for a
              separate share review.
            </p>
            <Check
              name="confirm_pay"
              value={accepted}
              change={setAccepted}
              label={`I reviewed this booster and the proposed net ${/^\d+$/.test(payNet) ? usd(payNet) : "USD amount"}`}
            />
          </>
        )}
        {work?.earnings_id && (
          <Link to={`/admin/finance/booster-earnings/${work.earnings_id}`}>
            Review the current pay agreement
          </Link>
        )}
        <Text
          name="reason"
          label="Assignment reason"
          value={reason}
          change={setReason}
          help="Customer-visible. Reassignment pauses work and removes stored access. Ask the customer to change their game password before sharing access again."
        />
        <Action
          disabled={
            busy ||
            staff.loading ||
            !!staff.error ||
            !staff.data?.staff.length ||
            (newAgreement && !accepted)
          }
          onClick={() => {
            void save();
          }}
        >
          Save assignment
        </Action>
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
              <details>
                <summary>Update delivery estimate</summary>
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
              </details>
            )}
          </fieldset>
        )}
      </section>
    </ActionFields>
  );
}
