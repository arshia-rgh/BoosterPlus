import { FieldValidation } from "../ui/form-validation";
import { boundedTextIssue, useEditorValidation } from "../ui/editor-validation";
import { useEffect, useRef, useState } from "react";
import { Action, ErrorNotice, Issues, Select, Text } from "../catalog/controls";
import { denied } from "../support/chat-state";
import { APIError, post } from "../identity/api";
import type { Detail } from "../orders/model";
import { useResource } from "../orders/resource";
import { caseDetailSchema, caseListSchema, caseSchema } from "./cases-model";
import { remedyLabels, remedyText } from "./model";
import Refunds from "./refunds";
import { caseNextStep } from "./presentation";
import "./workspace.css";
import "../orders/progressive-details.css";
import { WorkspaceDialog } from "../ui/detail-dialog";
import { useRecordDraft } from "../ui/record-drafts";

function caseState(state: string) {
  return (
    new Map([
      ["open", "Under review"],
      ["awaiting_customer", "Your reply is needed"],
      ["awaiting_staff", "Waiting for support"],
      ["decided", "Resolution ready"],
      ["appealed", "Appeal under review"],
      ["closed", "Closed"],
    ]).get(state) ?? state.replaceAll("_", " ")
  );
}
function staffCaseState(state: string) {
  return state === "awaiting_customer"
    ? "Waiting for customer"
    : state === "awaiting_staff"
      ? "Staff reply needed"
      : caseState(state);
}
function caseKind(kind: string) {
  return (
    new Map([
      ["dispute", "Service dispute"],
      ["cancellation", "Cancellation request"],
      ["no_show", "Missed appointment"],
      ["missed_target", "Missed target"],
      ["payment", "Payment issue"],
    ]).get(kind) ?? kind.replaceAll("_", " ")
  );
}
function customerNextStep(state: string) {
  return state === "awaiting_customer"
    ? "Support needs your reply. Add the requested details to continue this review."
    : caseNextStep(state, false);
}

function CaseConversation({
  id,
  version,
  admin,
  changed,
  refreshing,
  visible = true,
  onBusyChange,
  onDraftChange,
}: {
  id: string;
  version: number | undefined;
  admin: boolean;
  changed: () => void;
  refreshing: boolean;
  visible?: boolean;
  onBusyChange?: (busy: boolean) => void;
  onDraftChange?: (dirty: boolean) => void;
}) {
  const prefix = admin ? "/admin" : "";
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 30000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);
  const [after, setAfter] = useState(0),
    [note, setNote] = useState(""),
    [rationale, setRationale] = useState(""),
    [outcome, setOutcome] = useState("retain"),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false);
  const resource = useResource(
    `${prefix}/cases/${id}?after=${String(after)}`,
    caseDetailSchema,
  );
  const reloadCase = resource.reload;
  useEffect(() => {
    // Keep the mounted draft, but read current details when its review opens or
    // the parent refreshes. A list update must not leave an older decision live.
    if (visible && !refreshing) reloadCase();
  }, [visible, refreshing, version, reloadCase]);
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);
  const [snapshot, setSnapshot] = useState<{
    id: string;
    data: ReturnType<typeof caseDetailSchema.parse>;
  } | null>(null);
  const readDenied = denied(resource.error) || denied(error);
  if (readDenied && snapshot) setSnapshot(null);
  else if (
    !readDenied &&
    admin &&
    resource.data &&
    (snapshot?.id !== id || snapshot.data !== resource.data)
  )
    setSnapshot({ id, data: resource.data });
  const data =
    admin && !readDenied
      ? (resource.data ?? (snapshot?.id === id ? snapshot.data : null))
      : resource.data;
  const record = (resource.error && !admin) || readDenied ? null : data?.case;
  const stale = version === undefined || !record || record.version < version;
  useRecordDraft(!!note || !!rationale, busy);
  useEffect(() => {
    onDraftChange?.(!!note || !!rationale);
  }, [note, rationale, onDraftChange]);
  const accessDenied = denied(resource.error) || denied(error);
  if (accessDenied && (note || rationale)) {
    setNote("");
    setRationale("");
  }

  const fields = useEditorValidation();
  const lock = useRef(false);
  async function act(action: string) {
    if (
      !record ||
      stale ||
      lock.current ||
      refreshing ||
      resource.loading ||
      !!resource.error ||
      !visible ||
      accessDenied
    )
      return;
    if (
      !fields.check([
        ...boundedTextIssue("note", note, 10, 2000),
        ...(admin && (action === "decide" || rationale !== "")
          ? boundedTextIssue("internal_rationale", rationale, 10, 2000)
          : []),
      ])
    )
      return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(
        `${prefix}/cases/${id}/${action}`,
        {
          version: record.version,
          note,
          message_id: "",
          outcome: action === "decide" ? outcome : "",
          ...(admin ? { internal_rationale: rationale } : {}),
        },
        caseSchema,
      );
      setNote("");
      setRationale("");
      setAfter(0);
      resource.reload();
      changed();
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) fields.check(cause.issues);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const updates = (
    <>
      <ol className="case-timeline">
        {data?.events.map((event) => (
          <li key={event.id}>
            <strong>
              {event.role === "customer" ? "Customer" : "Support team"} ·{" "}
              {event.action.replaceAll("_", " ")}
              <time dateTime={event.created_at}>
                {new Date(event.created_at).toLocaleString()}
              </time>
            </strong>
            <p className="payment-policy">{event.note}</p>
            {admin && event.internal_rationale && (
              <aside>
                <strong>Staff-only rationale</strong>
                <p className="payment-policy">{event.internal_rationale}</p>
              </aside>
            )}
          </li>
        ))}
      </ol>
      {after > 0 && (
        <Action
          onClick={() => {
            setAfter(0);
          }}
        >
          First case updates
        </Action>
      )}
      {!!data?.next && (
        <Action
          onClick={() => {
            setAfter(data.next);
          }}
        >
          More case updates
        </Action>
      )}
    </>
  );
  return (
    <FieldValidation value={fields.validation}>
      <section
        className="catalog-section case-workspace"
        aria-label="Case review"
      >
        <ErrorNotice error={resource.error ?? error} hideIssues />
        <Issues issues={fields.issues} />
        {(!!resource.error || denied(error)) && (
          <Action
            disabled={resource.loading}
            onClick={() => {
              setError(null);
              resource.reload();
            }}
          >
            Try case again
          </Action>
        )}
        {!record ? (
          resource.loading ? (
            <p role="status">Loading case…</p>
          ) : null
        ) : (
          <>
            <h3>
              {admin ? record.kind.replaceAll("_", " ") : caseKind(record.kind)}{" "}
              · {admin ? staffCaseState(record.state) : caseState(record.state)}
            </h3>
            {!admin && (
              <p className="order-record-reference">
                Case <code>{record.id}</code>
              </p>
            )}
            <p className="case-next-step" role="status">
              {admin
                ? caseNextStep(record.state, true)
                : customerNextStep(record.state)}
            </p>
            {record.outcome && (
              <p>
                Proposed outcome: {record.outcome.replaceAll("_", " ")}. Refunds
                have their own approval and confirmation records below.
              </p>
            )}
            {record.appeal_until && (
              <p>
                Appeal deadline:{" "}
                <time dateTime={record.appeal_until}>
                  {new Date(record.appeal_until).toLocaleString()}
                </time>
                . Appeals used: {record.appeals}.
              </p>
            )}
            {record.policy ? (
              <details>
                <summary>Agreed service remedies</summary>
                {remedyLabels.map(([key, label]) => (
                  <div key={key}>
                    <h4>{label}</h4>
                    <p>{record.policy && remedyText(record.policy, key)}</p>
                  </div>
                ))}
              </details>
            ) : (
              <p>
                This agreement has no saved remedy policy. Staff can propose a
                resolution for your explicit acceptance.
              </p>
            )}
            {record.account_terms && (
              <details>
                <summary>Accepted account sale and transfer terms</summary>
                <p className="payment-policy">
                  {record.account_terms.sale_terms}
                </p>
                <p className="payment-policy">
                  {record.account_terms.transfer_requirements}
                </p>
                <p className="payment-policy">
                  {record.account_terms.dispute_terms}
                </p>
                <p>
                  Account dispute window: {record.account_terms.dispute_hours}{" "}
                  hours{" "}
                  {record.account_terms.commission
                    ? "after acknowledgement; any later existing deadline is preserved"
                    : "from delivery"}
                  .
                </p>
                <p className="payment-policy">
                  {record.account_terms.acknowledgement_terms}
                </p>
              </details>
            )}
            <details className="order-detail-disclosure">
              <summary>Case updates · {data?.events.length ?? 0} shown</summary>
              {updates}
            </details>
            {record.state !== "closed" && (
              <fieldset
                disabled={
                  busy ||
                  stale ||
                  refreshing ||
                  resource.loading ||
                  !!resource.error ||
                  accessDenied ||
                  !visible
                }
              >
                <legend>Respond to this case</legend>
                {admin && busy && (
                  <p role="status">Submitting the case update…</p>
                )}
                <Text
                  name="note"
                  label={admin ? "Customer explanation" : "Case message"}
                  multiline
                  value={note}
                  change={setNote}
                  help={admin ? "" : "Add photos in the order’s messages."}
                />
                {admin && (
                  <Text
                    name="internal_rationale"
                    label="Internal rationale"
                    multiline
                    value={rationale}
                    change={setRationale}
                    help="Visible only to authorized staff. Keep the customer explanation separate; never enter credentials or authentication codes here."
                  />
                )}
                <div className="form-actions">
                  <Action onClick={() => void act("reply")}>
                    Send case reply
                  </Action>
                </div>
                {admin && ["open", "appealed"].includes(record.state) && (
                  <>
                    <Select
                      label="Case outcome"
                      value={outcome}
                      change={setOutcome}
                      options={[
                        ["retain", "Retain the existing outcome"],
                        ["continue", "Continue service"],
                        ["rework", "Arrange rework"],
                        ["cancel", "Cancel service"],
                      ]}
                    />
                    <Action onClick={() => void act("decide")}>
                      Propose case decision
                    </Action>
                  </>
                )}
                {!admin && record.state === "decided" && (
                  <>
                    <Action onClick={() => void act("accept")}>
                      Accept resolution and close case
                    </Action>
                    {!!record.appeal_until &&
                      new Date(record.appeal_until).getTime() > now && (
                        <Action onClick={() => void act("appeal")}>
                          Appeal decision
                        </Action>
                      )}
                  </>
                )}
                {admin && record.state === "decided" && (
                  <Action
                    disabled={
                      !record.policy ||
                      (!!record.appeal_until &&
                        new Date(record.appeal_until).getTime() > now)
                    }
                    onClick={() => void act("finalize")}
                  >
                    Finalize after appeal window
                  </Action>
                )}
                <p>A case cannot close while a refund is still unresolved.</p>
              </fieldset>
            )}
          </>
        )}
      </section>
    </FieldValidation>
  );
}
export default function Cases({
  detail,
  admin,
  owner,
  changed,
  visible = true,
  disabled = false,
}: {
  detail: Detail;
  admin: boolean;
  owner: boolean;
  changed: () => void;
  visible?: boolean;
  disabled?: boolean;
}) {
  const prefix = admin ? "/admin" : "";
  const resource = useResource(
    `${prefix}/orders/${detail.order.id}/cases`,
    caseListSchema,
  );
  const [selected, setSelected] = useState(""),
    [kind, setKind] = useState("dispute"),
    [note, setNote] = useState(""),
    [key, setKey] = useState(() => crypto.randomUUID()),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const [caseBusy, setCaseBusy] = useState(false);
  const [caseDirty, setCaseDirty] = useState(false);
  const [nextCase, setNextCase] = useState("");
  const [dialog, setDialog] = useState<"case" | "request" | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const accessDenied = denied(resource.error) || denied(error);
  useRecordDraft(!!note, busy);
  if (dialog && (!visible || accessDenied)) setDialog(null);
  if (nextCase && (!visible || accessDenied)) setNextCase("");
  if (accessDenied && (note || selected)) {
    setNote("");
    setSelected("");
  }
  const [snapshot, setSnapshot] = useState<{
    orderID: string;
    data: ReturnType<typeof caseListSchema.parse>;
  } | null>(null);
  if (accessDenied && snapshot) setSnapshot(null);
  else if (
    !accessDenied &&
    admin &&
    resource.data &&
    (snapshot?.orderID !== detail.order.id || snapshot.data !== resource.data)
  )
    setSnapshot({ orderID: detail.order.id, data: resource.data });
  const data =
    admin && !accessDenied
      ? (resource.data ??
        (snapshot?.orderID === detail.order.id ? snapshot.data : null))
      : resource.data;
  const active = data?.cases.find((value) => value.state !== "closed");
  const current = selected || active?.id || data?.cases[0]?.id || "";
  function reload() {
    resource.reload();
    changed();
  }
  const fields = useEditorValidation();
  const lock = useRef(false);
  async function open() {
    if (
      lock.current ||
      resource.loading ||
      !data ||
      active ||
      !detail.contract ||
      !visible ||
      disabled ||
      !!resource.error ||
      accessDenied
    )
      return;
    if (!fields.check(boundedTextIssue("note", note, 10, 2000))) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await post(
        `${prefix}/orders/${detail.order.id}/cases`,
        { request_key: key, kind, note, message_id: "" },
        caseSchema,
      );
      setSelected(result.id);
      setDialog("case");
      setNote("");
      setKey(crypto.randomUUID());
      reload();
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) fields.check(cause.issues);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const requestForm = (
    <fieldset
      disabled={
        busy || disabled || resource.loading || !visible || accessDenied
      }
    >
      <legend>Tell us what happened</legend>
      <p>Work pauses during review. Refunds aren’t automatic.</p>
      <Select
        name="kind"
        label="Review reason"
        value={kind}
        change={(value) => {
          setKind(value);
          setKey(crypto.randomUUID());
        }}
        options={[
          ["dispute", "Service dispute"],
          ["cancellation", "Cancellation"],
          ["no_show", "Missed appointment"],
          ["missed_target", "Missed target"],
          ["payment", "Payment issue"],
        ]}
      />
      <Text
        name="note"
        label="Describe your case"
        multiline
        value={note}
        change={(value) => {
          setNote(value);
          setKey(crypto.randomUUID());
        }}
      />
      <div className="form-actions">
        <Action onClick={() => void open()}>
          {busy ? "Opening case…" : "Open service case"}
        </Action>
      </div>
    </fieldset>
  );
  const selectedRecord = data?.cases.find((value) => value.id === current);
  const conversation =
    current && !accessDenied ? (
      <CaseConversation
        key={current}
        id={current}
        version={selectedRecord?.version}
        refreshing={resource.loading || disabled || !!resource.error}
        admin={admin}
        changed={reload}
        visible={visible && dialog === "case"}
        onBusyChange={setCaseBusy}
        onDraftChange={setCaseDirty}
      />
    ) : null;
  return (
    <FieldValidation value={fields.validation}>
      <section
        className={
          admin ? "catalog-section" : "catalog-section order-layered-section"
        }
        aria-label="Disputes and refunds"
      >
        {admin ? (
          <h2 ref={heading} tabIndex={-1}>
            Service review and refunds
          </h2>
        ) : (
          <div className="order-section-heading">
            <h2 ref={heading} tabIndex={-1} className="sr-only">
              Service review and refunds
            </h2>
            <Action
              variant="secondary"
              disabled={resource.loading || busy}
              onClick={reload}
            >
              Refresh cases and order
            </Action>
          </div>
        )}
        {(!dialog || admin) && (
          <>
            <ErrorNotice error={resource.error ?? error} hideIssues />
            <Issues issues={fields.issues} />
          </>
        )}
        {admin && (
          <Action disabled={resource.loading} onClick={reload}>
            Refresh cases and order
          </Action>
        )}
        {!data && resource.loading && (
          <p role="status">Loading service cases…</p>
        )}
        {data && !accessDenied && (
          <>
            {admin && data.cases.length > 1 && (
              <Select
                label="Service case"
                value={current}
                disabled={caseBusy || resource.loading || disabled}
                change={(id) => {
                  if (caseDirty) setNextCase(id);
                  else setSelected(id);
                }}
                options={data.cases.map(
                  (value) =>
                    [
                      value.id,
                      `${value.kind.replaceAll("_", " ")} · ${value.state} · ${new Date(value.created_at).toLocaleDateString()}`,
                    ] as const,
                )}
              />
            )}
            {!admin && active && (
              <section
                className="order-case-summary"
                aria-label="Active service case"
              >
                <div className="order-section-heading">
                  <h3>{caseKind(active.kind)}</h3>
                  <strong className="order-state-label">
                    {caseState(active.state)}
                  </strong>
                </div>
                <p className="case-next-step">
                  {customerNextStep(active.state)}
                </p>
                <p>
                  {detail.order.kind === "account"
                    ? "Work and protected account access stay paused during review."
                    : "Work stays paused during review."}{" "}
                  Refunds aren’t automatic.
                </p>
                {active.outcome && (
                  <p>
                    Proposed outcome: {active.outcome.replaceAll("_", " ")}.
                  </p>
                )}
                {active.appeal_until && (
                  <p>
                    Appeal deadline:{" "}
                    <time dateTime={active.appeal_until}>
                      {new Date(active.appeal_until).toLocaleString()}
                    </time>
                    . Appeals used: {active.appeals}.
                  </p>
                )}
                <button
                  className="button"
                  type="button"
                  aria-haspopup="dialog"
                  disabled={!visible || resource.loading}
                  onClick={() => {
                    setSelected(active.id);
                    setDialog("case");
                  }}
                >
                  {active.state === "decided"
                    ? "Review resolution"
                    : "View case & reply"}
                </button>
              </section>
            )}
            {!admin && data.cases.some((value) => value.state === "closed") && (
              <details className="order-detail-disclosure">
                <summary>
                  Past cases ·{" "}
                  {
                    data.cases.filter((value) => value.state === "closed")
                      .length
                  }
                </summary>
                <ul className="order-compact-records">
                  {data.cases
                    .filter((value) => value.state === "closed")
                    .map((value) => (
                      <li key={value.id}>
                        <span>
                          {caseKind(value.kind)} ·{" "}
                          {new Date(value.created_at).toLocaleDateString()}
                        </span>
                        <button
                          type="button"
                          className="button secondary"
                          aria-haspopup="dialog"
                          onClick={() => {
                            setSelected(value.id);
                            setDialog("case");
                          }}
                        >
                          View closed case
                        </button>
                      </li>
                    ))}
                </ul>
              </details>
            )}
            {!active &&
              detail.contract &&
              (admin ? (
                <details className="case-request">
                  <summary>Request a service review</summary>
                  {requestForm}
                </details>
              ) : (
                <button
                  className="button secondary"
                  type="button"
                  aria-haspopup="dialog"
                  disabled={resource.loading || !visible}
                  onClick={() => {
                    setDialog("request");
                  }}
                >
                  Request a service review
                </button>
              ))}
            {!current && (
              <p>
                No service cases yet. For an ordinary question, use your order
                conversation. Open a case when you need a formal review.
              </p>
            )}
            {admin ? (
              <>
                {selectedRecord && (
                  <section
                    className="finance-review-summary"
                    aria-label="Selected service case"
                  >
                    <div className="order-section-heading">
                      <h3>{caseKind(selectedRecord.kind)}</h3>
                      <strong className="order-state-label">
                        {staffCaseState(selectedRecord.state)}
                      </strong>
                    </div>
                    <p className="case-next-step">
                      {caseNextStep(selectedRecord.state, true)}
                    </p>
                    {selectedRecord.outcome && (
                      <p>
                        Proposed outcome:{" "}
                        {selectedRecord.outcome.replaceAll("_", " ")}.
                      </p>
                    )}
                    {selectedRecord.appeal_until && (
                      <p>
                        Appeal deadline:{" "}
                        <time dateTime={selectedRecord.appeal_until}>
                          {new Date(
                            selectedRecord.appeal_until,
                          ).toLocaleString()}
                        </time>
                        . Appeals used: {selectedRecord.appeals}.
                      </p>
                    )}
                    <button
                      type="button"
                      className="button secondary"
                      aria-expanded={dialog === "case"}
                      aria-controls={`case-review-${current}`}
                      disabled={caseBusy || !visible}
                      onClick={() => {
                        setDialog(dialog === "case" ? null : "case");
                      }}
                    >
                      {dialog === "case" ? "Close case review" : "Review case"}
                    </button>
                  </section>
                )}
                <div id={`case-review-${current}`} hidden={dialog !== "case"}>
                  {conversation}
                </div>
                <WorkspaceDialog
                  open={!!nextCase && visible && !accessDenied}
                  title="Keep your case draft?"
                  busy={caseBusy}
                  onClose={() => {
                    setNextCase("");
                  }}
                  fallbackFocus={heading}
                >
                  <p>
                    Switching cases discards the unsent reply and rationale for
                    this case.
                  </p>
                  <Action
                    onClick={() => {
                      setNextCase("");
                    }}
                  >
                    Stay on this case
                  </Action>
                  <Action
                    disabled={caseBusy}
                    onClick={() => {
                      setSelected(nextCase);
                      setNextCase("");
                      setCaseDirty(false);
                    }}
                  >
                    Discard draft and switch case
                  </Action>
                </WorkspaceDialog>
              </>
            ) : (
              <>
                <WorkspaceDialog
                  open={dialog === "case" && visible && !!selectedRecord}
                  title={
                    selectedRecord
                      ? `Service case · ${caseState(selectedRecord.state)}`
                      : "Service case"
                  }
                  onClose={() => {
                    setDialog(null);
                  }}
                  busy={caseBusy}
                  fallbackFocus={heading}
                >
                  {conversation}
                </WorkspaceDialog>
                <WorkspaceDialog
                  open={dialog === "request" && visible && !active}
                  title="Request a service review"
                  description={
                    <p className="order-record-reference">
                      Order <code>{detail.order.id}</code>
                    </p>
                  }
                  onClose={() => {
                    setDialog(null);
                  }}
                  busy={busy}
                  fallbackFocus={heading}
                >
                  <ErrorNotice error={resource.error ?? error} hideIssues />
                  <Issues issues={fields.issues} />
                  {requestForm}
                </WorkspaceDialog>
              </>
            )}
            <Refunds
              key={detail.order.id}
              orderID={detail.order.id}
              orderVersion={detail.order.version}
              caseID={active?.id ?? ""}
              admin={admin}
              owner={owner}
              compact={!admin}
              layered={admin}
              visible={visible}
              disabled={resource.loading || disabled || !!resource.error}
            />
          </>
        )}
      </section>
    </FieldValidation>
  );
}
