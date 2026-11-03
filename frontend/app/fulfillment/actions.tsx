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
  startAllowed = true,
}: {
  work: Work;
  admin: boolean;
  reload: () => void;
  startAllowed?: boolean;
}) {
  const [note, setNote] = useState(""),
    [progress, setProgress] = useState(Math.min(99, work.progress)),
    [start, setStart] = useState(""),
    [finish, setFinish] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [error, setError] = useState<unknown>(null);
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
    if (lock.current) return;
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
              : "Fulfillment update saved. The assignment is refreshing.",
      );
      setNote("");
      reload();
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError && cause.issues.length)
        focusPending.current = false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (!active(work) && !notice && !error) return null;
  const payBlocked =
    !!work.earnings_id && work.pay_agreement_state !== "accepted";
  const action = (key: string, label: string, allowed = true) => (
    <Action
      disabled={
        busy ||
        !allowed ||
        (payBlocked &&
          [
            "start",
            "resume",
            "progress",
            "submit_completion",
            "approve_completion",
          ].includes(key))
      }
      onClick={() => {
        void apply(key);
      }}
    >
      {label}
    </Action>
  );
  return (
    <ActionFields error={error} busy={busy}>
      <section ref={root} className="catalog-section">
        <h3>Update fulfillment</h3>
        {payBlocked && (
          <p role="status">
            The booster must accept the current pay agreement before work can
            proceed.{" "}
            <Link
              to={
                (admin
                  ? "/admin/finance/booster-earnings/"
                  : "/booster/earnings/") + (work.earnings_id ?? "")
              }
            >
              Review pay agreement
            </Link>
          </p>
        )}
        <div
          ref={feedback}
          tabIndex={-1}
          role="group"
          aria-label="Fulfillment update result"
        >
          <ErrorNotice error={error} />
          {notice && <p role="status">{notice}</p>}
        </div>
        {active(work) && (
          <>
            <Text
              name="note"
              label="Customer-visible update"
              value={note}
              change={setNote}
              multiline
              help="Share progress and the next step. Keep credentials out of this update."
            />
            <div className="catalog-actions">
              {work.state === "queued" &&
                action("start", "Start work", startAllowed)}
              {work.state === "on_hold" &&
                action("resume", "Resume work", startAllowed)}
              {work.state !== "on_hold" && action("hold", "Put on hold")}
            </div>
            {work.state === "in_progress" && !work.completion_pending && (
              <>
                <NumberInput
                  name="progress"
                  label="Progress percent (0–99)"
                  value={progress}
                  change={setProgress}
                />
                {action("progress", "Save progress", true)}{" "}
                {action("submit_completion", "Submit completion for review")}
              </>
            )}
            {work.completion_pending && (
              <>
                <p>Completion is awaiting administrator review.</p>
                {admin && (
                  <div className="catalog-actions">
                    {action("approve_completion", "Approve completion")}
                    {action("return_completion", "Return for more work")}
                  </div>
                )}
              </>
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
                {action("estimate", "Save delivery estimate", true)}
              </details>
            )}
          </>
        )}
      </section>
    </ActionFields>
  );
}
