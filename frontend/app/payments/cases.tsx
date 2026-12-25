import type { FieldIssue } from "../ui/form-validation";
import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import type { Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { Trans } from "react-i18next";
import { useTimeZone } from "../ui/format";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import { FieldValidation, issueField } from "../ui/form-validation";
import { useEditorValidation } from "../ui/editor-validation";
import {
  Fragment,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Action, ErrorNotice, Issues, Select, Text } from "../catalog/controls";
import { denied } from "../support/chat-state";
import { APIError, post } from "../identity/api";
import type { Detail } from "../orders/model";
import { useResource } from "../orders/resource";
import { FormDialog } from "../support/forms/dialog";
import { usd } from "../wallet/model";
import {
  caseDetailSchema,
  caseListSchema,
  caseSchema,
  transfersSchema,
  type Transfer,
} from "./cases-model";
import { getRemedyLabels, remedyText } from "./model";
import Refunds from "./refunds";
import { CustomerRefunds, caseRefundMinor } from "./refund-rows";
import { AfterCancellation } from "./after-cancellation";
import {
  appealOpen,
  appealsLine,
  caseEventLabel,
  caseKindLabel,
  getCaseKindOptions,
  caseOutcomeLabel,
  getCaseOutcomeOptions,
  customerCaseStatus,
  deadline,
  shortDay,
  staffCaseChip,
  staffCaseLine,
  staffTurn,
  textIssues,
} from "./case-labels";
import { shortDateTime } from "../orders/order-clarity-shared";
import { PhoneEditNote } from "../ui/editor-lock";
import "./workspace.css";
import "./cases.css";
import "../orders/progressive-details.css";
import "../support/forms/forms.css";
import { WorkspaceDialog } from "../ui/detail-dialog";
import { useRecordDraft } from "../ui/record-drafts";
import { Button } from "../ui/primitives";

type CaseDetail = ReturnType<typeof caseDetailSchema.parse>;
type CaseRecord = ReturnType<typeof caseSchema.parse>;

/** Field errors show at their field; only unplaced ones get a summary. */
function UnplacedIssues({ issues }: { issues: readonly FieldIssue[] }) {
  const validation = useContext(FieldValidation);
  const fields = validation?.fields ?? [];
  const rest = issues.filter((issue) => !issueField(issue.path, fields));
  return <Issues issues={rest} />;
}
/** A refusal that only names fields is already shown at those fields. */
function serverError(error: unknown) {
  return error instanceof APIError && error.issues.length ? null : error;
}

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 30000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);
  return now;
}

function latestSupport(data: CaseDetail | null) {
  return data?.events.filter((event) => event.role !== "customer").at(-1);
}
function decisionNote(data: CaseDetail | null) {
  return data?.events
    .filter((event) => event.action === "decide" || event.action === "decided")
    .at(-1)?.note;
}
function refundLine(
  refunds: readonly Transfer[],
  caseID: string,
  t: Translator,
  i18n: ReturnType<typeof useI18n>["i18n"],
  locale: Locale,
) {
  const minor = caseRefundMinor(refunds, caseID);
  return minor ? (
    <Trans
      i18n={i18n}
      t={t}
      i18nKey="payments:cases.refundToWalletRich"
      defaults="Refund: <amount/> to your wallet"
      values={{}}
      components={{
        amount: <span className="money">{usd(minor, locale)}</span>,
      }}
    />
  ) : null;
}

function Terms({ record }: { record: CaseRecord }) {
  const { t } = useI18n("payments");
  return (
    <>
      {record.policy ? (
        getRemedyLabels(t).map(([key, label]) => (
          <div key={key}>
            <h4>{label}</h4>
            <p>{record.policy && remedyText(record.policy, key)}</p>
          </div>
        ))
      ) : (
        <p>
          {t("cases.thisAgreementHasNoSavedRemedyPolicy", {
            defaultValue:
              "This agreement has no saved remedy policy. Staff can propose a resolution for your explicit acceptance.",
          })}
        </p>
      )}
      {record.account_terms && (
        <>
          <h4>
            {t("cases.accountSaleAndTransferTerms", {
              defaultValue: "Account sale and transfer terms",
            })}
          </h4>
          <p className="payment-policy">{record.account_terms.sale_terms}</p>
          <p className="payment-policy">
            {record.account_terms.transfer_requirements}
          </p>
          <p className="payment-policy">{record.account_terms.dispute_terms}</p>
          <p>
            {t("cases.accountDisputeWindowHours", {
              defaultValue:
                "Account dispute window: {{disputeHours, number}} hours {{value}}.",
              disputeHours: record.account_terms.dispute_hours,
              value: record.account_terms.commission
                ? t("cases.afterAcknowledgement", {
                    defaultValue:
                      "after acknowledgement; any later existing deadline is preserved",
                  })
                : t("cases.fromDelivery", { defaultValue: "from delivery" }),
            })}
          </p>
          <p className="payment-policy">
            {record.account_terms.acknowledgement_terms}
          </p>
        </>
      )}
    </>
  );
}

function CaseConversation({
  id,
  version,
  admin,
  changed,
  refreshing,
  visible = true,
  open = false,
  onClose,
  onBusyChange,
  onDraftChange,
  onDetail,
  onDone,
  refunds = [],
  account = false,
}: {
  id: string;
  version: number | undefined;
  admin: boolean;
  changed: () => void;
  refreshing: boolean;
  visible?: boolean;
  open?: boolean;
  onClose?: () => void;
  onBusyChange?: (busy: boolean) => void;
  onDraftChange?: (dirty: boolean) => void;
  onDetail?: (data: CaseDetail | null) => void;
  onDone?: (message: string) => void;
  refunds?: readonly Transfer[];
  account?: boolean;
}) {
  const timeZone = useTimeZone();
  const { t, locale, i18n } = useI18n("payments");
  const prefix = admin ? "/admin" : "";
  const now = useNow();
  const [after, setAfter] = useState(0),
    [note, setNote] = useState(""),
    [rationale, setRationale] = useState(""),
    [outcome, setOutcome] = useState(""),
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
    data: CaseDetail;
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
  useEffect(() => {
    onDetail?.(record ? (data ?? null) : null);
  }, [data, record, onDetail]);
  useRecordDraft(!!note || !!rationale, busy);
  useEffect(() => {
    onDraftChange?.(!!note || !!rationale);
  }, [note, rationale, onDraftChange]);
  // A choice answers one round: an appeal asks for a new one.
  const [round, setRound] = useState(0);
  if (record && record.appeals !== round) {
    setRound(record.appeals);
    setOutcome("");
  }
  const accessDenied = denied(resource.error) || denied(error);
  if (accessDenied && (note || rationale || outcome)) {
    setNote("");
    setRationale("");
    setOutcome("");
  }

  const fields = useEditorValidation();
  const lock = useRef(false);
  const canAppeal =
    !admin &&
    record?.state === "decided" &&
    appealOpen(record.appeal_until, now);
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
    // Accepting a visible decision needs no typed note; the server stores one.
    const accept = action === "accept";
    if (
      !fields.check([
        ...(accept ? [] : textIssues("note", note, 10, 2000)),
        ...(admin && (action === "decide" || rationale !== "")
          ? textIssues("internal_rationale", rationale, 10, 2000)
          : []),
        ...(action === "decide" && !outcome
          ? [
              {
                path: "outcome",
                message: localizedText("payments:cases.chooseADecisionError", {
                  defaultValue: "Choose a decision.",
                }),
              },
            ]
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
          note: accept ? "" : note,
          message_id: "",
          outcome: action === "decide" ? outcome : "",
          ...(admin ? { internal_rationale: rationale } : {}),
        },
        caseSchema,
      );
      setNote("");
      setRationale("");
      setOutcome("");
      setAfter(0);
      resource.reload();
      onDone?.(
        accept
          ? t("cases.doneTheCaseIsClosed", {
              defaultValue: "Done. The case is closed.",
            })
          : action === "appeal"
            ? t("cases.appealSentWeLlReviewIt", {
                defaultValue: "Appeal sent. We'll review it.",
              })
            : action === "decide"
              ? t("cases.decisionSent", { defaultValue: "Decision sent." })
              : action === "finalize"
                ? t("cases.caseClosed", { defaultValue: "Case closed." })
                : t("cases.replySent", { defaultValue: "Reply sent." }),
      );
      changed();
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) fields.check(cause.issues);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const locked =
    busy ||
    stale ||
    refreshing ||
    resource.loading ||
    !!resource.error ||
    accessDenied ||
    !visible;
  const events = [...(data?.events ?? [])].reverse();
  const updates = (
    <section
      className="case-updates"
      aria-label={t("cases.updates", { defaultValue: "Updates" })}
    >
      <h3>{t("cases.updates", { defaultValue: "Updates" })}</h3>
      <ol className="case-timeline">
        {events.map((event) => (
          <li key={event.id}>
            <strong>
              {event.role === "customer"
                ? admin
                  ? t("cases.customer", { defaultValue: "Customer" })
                  : t("cases.you", { defaultValue: "You" })
                : t("cases.pLAYORASupport", {
                    defaultValue: "PLAYORA support",
                  })}{" "}
              · {caseEventLabel(event.action, t)}
              <time dateTime={event.created_at}>
                {shortDateTime(event.created_at, locale)}
              </time>
            </strong>
            <p className="payment-policy">{event.note}</p>
            {admin && event.internal_rationale && (
              <aside>
                <strong>
                  {t("cases.staffNote", { defaultValue: "Staff note" })}
                </strong>
                <p className="payment-policy">{event.internal_rationale}</p>
              </aside>
            )}
          </li>
        ))}
      </ol>
      {after > 0 && (
        <Action
          variant="secondary"
          onClick={() => {
            setAfter(0);
          }}
        >
          {t("cases.firstUpdates", { defaultValue: "First updates" })}
        </Action>
      )}
      {!!data?.next && (
        <Action
          variant="secondary"
          onClick={() => {
            setAfter(data.next);
          }}
        >
          {t("cases.moreUpdates", { defaultValue: "More updates" })}
        </Action>
      )}
    </section>
  );
  const readState = (
    <>
      {!!serverError(resource.error) && (
        <ErrorNotice error={resource.error} hideIssues />
      )}
      {(!!resource.error || denied(error)) && (
        <Action
          variant="secondary"
          disabled={resource.loading}
          onClick={() => {
            setError(null);
            resource.reload();
          }}
        >
          {t("cases.tryAgain", { defaultValue: "Try again" })}
        </Action>
      )}
      {!record && resource.loading && (
        <p role="status">
          {t("cases.loadingCase", { defaultValue: "Loading case…" })}
        </p>
      )}
    </>
  );
  const terms = record && (
    <Disclosure
      className="order-detail-disclosure"
      summary={
        admin
          ? t("cases.agreedTerms", { defaultValue: "Agreed terms" })
          : t("cases.yourOrderSTerms", { defaultValue: "Your order's terms" })
      }
    >
      <Terms record={record} />
      <p className="order-record-reference">
        <Trans
          i18n={i18n}
          t={t}
          i18nKey="cases.caseReference"
          defaults="Case reference <code/>"
          values={{}}
          components={{ code: <code dir="ltr">{record.id}</code> }}
        />
      </p>
    </Disclosure>
  );

  if (!admin) {
    const status = record ? customerCaseStatus(record.state, account, t) : null;
    const decided = record?.state === "decided";
    const replying =
      !!record && record.state !== "closed" && (!decided || canAppeal);
    const refund = record
      ? refundLine(refunds, record.id, t, i18n, locale)
      : null;
    const footer = record && record.state !== "closed" && (
      <div className="case-dialog-foot">
        {!!serverError(error) && <ErrorNotice error={error} hideIssues />}
        <UnplacedIssues issues={fields.issues} />
        {busy && (
          <p role="status">
            {t("cases.sending", { defaultValue: "Sending…" })}
          </p>
        )}
        <div className="form-actions">
          {decided ? (
            <>
              <button
                type="button"
                className="button"
                disabled={locked}
                onClick={() => void act("accept")}
              >
                {t("cases.accept", { defaultValue: "Accept" })}
              </button>
              {canAppeal && (
                <button
                  type="button"
                  className="button secondary"
                  disabled={locked}
                  onClick={() => void act("appeal")}
                >
                  {t("cases.appeal", { defaultValue: "Appeal" })}
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              className="button"
              disabled={locked}
              onClick={() => void act("reply")}
            >
              {t("cases.sendReply", { defaultValue: "Send reply" })}
            </button>
          )}
        </div>
      </div>
    );
    return (
      <FieldValidation value={fields.validation}>
        <FormDialog
          money
          title={
            record
              ? caseKindLabel(record.kind, t)
              : t("cases.yourCase", { defaultValue: "Your case" })
          }
          className="case-dialog"
          close={() => onClose?.()}
          suspended={!open}
          header={
            status && (
              <p
                className="order-turn-chip"
                data-mine={
                  status.chip ===
                    t("cases.yourTurn", { defaultValue: "Your turn" }) ||
                  undefined
                }
                data-neutral={
                  status.chip ===
                    t("cases.closed", { defaultValue: "Closed" }) || undefined
                }
              >
                {status.chip}
              </p>
            )
          }
          footer={footer || undefined}
        >
          <div
            className="case-workspace"
            aria-label={t("cases.caseReview", { defaultValue: "Case review" })}
          >
            {readState}
            {record && (
              <>
                {decided && (
                  <section
                    className="case-decision"
                    aria-label={t("cases.ourDecision", {
                      defaultValue: "Our decision",
                    })}
                  >
                    <h3>
                      {t("cases.ourDecision", { defaultValue: "Our decision" })}
                    </h3>
                    <p className="case-decision-outcome">
                      {caseOutcomeLabel(record.outcome, t)}
                    </p>
                    {decisionNote(data) && (
                      <p className="payment-policy">{decisionNote(data)}</p>
                    )}
                    {refund && <p>{refund}</p>}
                    {record.appeal_until &&
                      appealOpen(record.appeal_until, now) && (
                        <p>
                          <Trans
                            i18n={i18n}
                            t={t}
                            i18nKey="cases.youCanAppealUntil"
                            defaults="You can appeal until <content/>."
                            values={{}}
                            components={{
                              content: (
                                <time dateTime={record.appeal_until}>
                                  {deadline(
                                    record.appeal_until,
                                    locale,
                                    timeZone,
                                  )}
                                </time>
                              ),
                            }}
                          />
                        </p>
                      )}
                    {appealsLine(record.appeals, t) && (
                      <p>{appealsLine(record.appeals, t)}</p>
                    )}
                  </section>
                )}
                {replying && (
                  <fieldset disabled={locked} className="case-reply">
                    <legend className="sr-only">
                      {decided
                        ? t("cases.appeal", { defaultValue: "Appeal" })
                        : t("cases.reply", { defaultValue: "Reply" })}
                    </legend>
                    <Text
                      name="note"
                      label={
                        decided
                          ? t("cases.whyYouReAppealing", {
                              defaultValue: "Why you're appealing",
                            })
                          : t("cases.yourReply", { defaultValue: "Your reply" })
                      }
                      multiline
                      value={note}
                      change={setNote}
                      help={
                        decided
                          ? t("cases.neededOnlyToAppealAtLeast10", {
                              defaultValue:
                                "Needed only to appeal. At least 10 characters.",
                            })
                          : t("cases.atLeast10CharactersAddPhotosIn", {
                              defaultValue:
                                "At least 10 characters. Add photos in Messages.",
                            })
                      }
                    />
                  </fieldset>
                )}
                {updates}
                {terms}
              </>
            )}
          </div>
        </FormDialog>
      </FieldValidation>
    );
  }

  const decidable = !!record && ["open", "appealed"].includes(record.state);
  const windowOpen = !!record && appealOpen(record.appeal_until, now);
  const lastDecision = caseOutcomeLabel(
    record?.outcome ?? "",
    t,
    decisionNote(data) ?? "",
  );
  return (
    <FieldValidation value={fields.validation}>
      <section
        className="catalog-section case-workspace"
        aria-label={t("cases.caseReview", { defaultValue: "Case review" })}
      >
        {readState}
        {record && (
          <>
            {updates}
            {terms}
            <div className="order-phone-summary" data-phone-only>
              {record.state !== "closed" && <PhoneEditNote />}
              <p>
                {t("cases.phoneCaseState", {
                  defaultValue: "Case: {{state}}",
                  state: staffCaseChip(record.state, t),
                })}
              </p>
              {lastDecision && (
                <p>
                  {t("cases.phoneLastDecision", {
                    defaultValue: "Last decision: {{decision}}",
                    decision: lastDecision,
                  })}
                </p>
              )}
            </div>
            {record.state !== "closed" && (
              <fieldset disabled={locked} data-edit-entry>
                <legend>
                  {t("cases.respondToThisCase", {
                    defaultValue: "Respond to this case",
                  })}
                </legend>
                {busy && (
                  <p role="status">
                    {t("cases.sending", { defaultValue: "Sending…" })}
                  </p>
                )}
                <Text
                  name="note"
                  label={t("cases.messageToTheCustomer", {
                    defaultValue: "Message to the customer",
                  })}
                  multiline
                  value={note}
                  change={setNote}
                  help={t("cases.atLeast10Characters", {
                    defaultValue: "At least 10 characters.",
                  })}
                />
                <Text
                  name="internal_rationale"
                  label={t("cases.staffNoteOnlyStaffSeeThis", {
                    defaultValue: "Staff note (only staff see this)",
                  })}
                  multiline
                  value={rationale}
                  change={setRationale}
                  help={t("cases.atLeast10CharactersWhenYouDecide", {
                    defaultValue:
                      "At least 10 characters when you decide. Never paste passwords or codes.",
                  })}
                />
                {decidable && (
                  <>
                    <Select
                      name="outcome"
                      label={t("cases.decision", { defaultValue: "Decision" })}
                      value={outcome}
                      change={setOutcome}
                      options={[
                        [
                          "",
                          t("cases.chooseADecision", {
                            defaultValue: "Choose a decision",
                          }),
                        ],
                        ...getCaseOutcomeOptions(t),
                      ]}
                    />
                    {outcome === "cancel" && (
                      <p className="case-field-help">
                        {t("cases.theCustomerMustAcceptProposeTheirRefund", {
                          defaultValue:
                            "The customer must accept. Propose their refund separately in Refunds, then set the booster's final pay.",
                        })}
                      </p>
                    )}
                  </>
                )}
                {!!serverError(error) && (
                  <ErrorNotice error={error} hideIssues />
                )}
                <UnplacedIssues issues={fields.issues} />
                <div className="form-actions">
                  {decidable ? (
                    <Action
                      variant="secondary"
                      onClick={() => void act("reply")}
                    >
                      {t("cases.sendReply", { defaultValue: "Send reply" })}
                    </Action>
                  ) : (
                    <Action variant="primary" onClick={() => void act("reply")}>
                      {t("cases.sendReply", { defaultValue: "Send reply" })}
                    </Action>
                  )}
                  {decidable && (
                    <Action
                      variant="primary"
                      onClick={() => void act("decide")}
                    >
                      {t("cases.sendDecision", {
                        defaultValue: "Send decision",
                      })}
                    </Action>
                  )}
                  {record.state === "decided" && (
                    <Action
                      variant="secondary"
                      disabled={!record.policy || windowOpen}
                      onClick={() => void act("finalize")}
                    >
                      {t("cases.closeCase", { defaultValue: "Close case" })}
                    </Action>
                  )}
                </div>
                {record.state === "decided" &&
                  windowOpen &&
                  record.appeal_until && (
                    <p>
                      {t("cases.youCanCloseItAfterWhen", {
                        defaultValue:
                          "You can close it after {{deadline}}, when the appeal window ends.",
                        deadline: deadline(
                          record.appeal_until,
                          locale,
                          timeZone,
                        ),
                      })}
                    </p>
                  )}
                {record.state === "decided" && !record.policy && (
                  <p>
                    {t("cases.theCustomerMustAcceptThisDecisionTo", {
                      defaultValue:
                        "The customer must accept this decision to close it.",
                    })}
                  </p>
                )}
                <p className="case-field-help">
                  {t("cases.aCaseCanTCloseWhileARefund", {
                    defaultValue:
                      "A case can't close while a refund is still open.",
                  })}
                </p>
              </fieldset>
            )}
          </>
        )}
      </section>
    </FieldValidation>
  );
}

function ReportDialog({
  orderID,
  open,
  close,
  busy,
  disabled,
  kind,
  setKind,
  note,
  setNote,
  send,
  error,
  openExisting,
  account,
}: {
  orderID: string;
  open: boolean;
  close: () => void;
  busy: boolean;
  disabled: boolean;
  kind: string;
  setKind: (value: string) => void;
  note: string;
  setNote: (value: string) => void;
  send: () => void;
  error: unknown;
  openExisting: () => void;
  account: boolean;
}) {
  const { t, i18n } = useI18n("payments");
  const conflict = error instanceof APIError && error.status === 409;
  return (
    <FormDialog
      title={t("cases.reportAProblem", { defaultValue: "Report a problem" })}
      className="case-dialog"
      close={close}
      suspended={!open}
      header={
        <p className="order-record-reference">
          {t("cases.order", {
            defaultValue: "Order {{value}}",
            value: orderID.slice(0, 8),
          })}
        </p>
      }
      footer={
        <div className="case-dialog-foot">
          {conflict ? (
            <p role="alert">
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="cases.youAlreadyHaveAnOpenCaseReply"
                defaults="You already have an open case. Reply there. <content/>"
                values={{}}
                components={{
                  content: (
                    <button
                      type="button"
                      className="button compact secondary"
                      onClick={openExisting}
                    >
                      {t("cases.openCase", { defaultValue: "Open case" })}
                    </button>
                  ),
                }}
              />
            </p>
          ) : (
            !!serverError(error) && <ErrorNotice error={error} hideIssues />
          )}
          <div className="form-actions">
            <Button
              className="button"
              disabled={disabled}
              onClick={send}
              busy={busy}
              busyLabel={t("cases.sending", { defaultValue: "Sending…" })}
            >
              {t("cases.send", { defaultValue: "Send" })}
            </Button>
          </div>
        </div>
      }
    >
      <fieldset disabled={busy || disabled} className="case-report">
        <legend className="sr-only">
          {t("cases.reportAProblem", { defaultValue: "Report a problem" })}
        </legend>
        <Select
          name="kind"
          label={t("cases.whatSWrong", { defaultValue: "What's wrong?" })}
          value={kind}
          change={setKind}
          options={[
            ["", t("cases.chooseOne", { defaultValue: "Choose one" })],
            ...getCaseKindOptions(t),
          ]}
        />
        <Text
          name="note"
          label={t("cases.tellUsWhatHappened", {
            defaultValue: "Tell us what happened",
          })}
          multiline
          value={note}
          change={setNote}
          help={t("cases.atLeast10CharactersAddPhotosIn", {
            defaultValue: "At least 10 characters. Add photos in Messages.",
          })}
        />
        <p>
          {t("cases.ifARefundIsDueWeLl", {
            defaultValue:
              "{{value}} If a refund is due, we'll show it here before we send it.",
            value: account
              ? t("cases.accountAccessPausesWhileWeLookInto", {
                  defaultValue: "Account access pauses while we look into it.",
                })
              : t("cases.workPausesWhileWeLookIntoIt", {
                  defaultValue: "Work pauses while we look into it.",
                }),
          })}
        </p>
      </fieldset>
    </FormDialog>
  );
}

type RefundState = {
  records: readonly Transfer[];
  loading: boolean;
  reload: () => void;
};
const noRefunds: RefundState = {
  records: [],
  loading: false,
  reload: () => undefined,
};
/** Reads the customer's refunds for this order; staff never mount it. */
function CustomerRefundData({
  orderID,
  orderVersion,
  active,
  onChange,
}: {
  orderID: string;
  orderVersion: number;
  active: boolean;
  onChange: (state: RefundState) => void;
}) {
  const resource = useResource(`/orders/${orderID}/refunds`, transfersSchema);
  const latest = useRef(resource.reload);
  useEffect(() => {
    latest.current = resource.reload;
  });
  const [reload] = useState(() => () => {
    latest.current();
  });
  useEffect(() => {
    if (active) reload();
  }, [orderVersion, active, reload]);
  const records = resource.data?.transfers ?? noRefunds.records;
  useEffect(() => {
    onChange({ records, loading: resource.loading, reload });
  }, [records, resource.loading, reload, onChange]);
  return null;
}

function ActiveCaseCard({
  record,
  detail,
  refunds,
  notice,
  account,
  disabled,
  openCase,
}: {
  record: CaseRecord;
  detail: CaseDetail | null;
  refunds: readonly Transfer[];
  notice: string;
  account: boolean;
  disabled: boolean;
  openCase: () => void;
}) {
  const timeZone = useTimeZone();
  const { t, locale, i18n } = useI18n("payments");
  const now = useNow();
  const status = customerCaseStatus(record.state, account, t);
  const support = latestSupport(detail);
  const decided = record.state === "decided";
  const refund = refundLine(refunds, record.id, t, i18n, locale);
  return (
    <section
      className="order-case-summary"
      aria-label={t("cases.activeServiceCase", {
        defaultValue: "Active service case",
      })}
    >
      <div className="order-section-heading">
        <h3>{caseKindLabel(record.kind, t)}</h3>
        <span
          className="order-turn-chip"
          data-mine={
            status.chip ===
              t("cases.yourTurn", { defaultValue: "Your turn" }) || undefined
          }
        >
          {status.chip}
        </span>
      </div>
      {notice && (
        <p className="case-notice" role="status">
          {resolveLocalizedText(notice, t, locale)}
        </p>
      )}
      <p className="case-next-step">{status.line}</p>
      {support && (
        <blockquote className="case-support-message">
          <p className="payment-policy">{support.note}</p>
          <p className="case-support-byline">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="cases.pLAYORASupport2"
              defaults="PLAYORA support · <content/>"
              values={{}}
              components={{
                content: (
                  <time dateTime={support.created_at}>
                    {shortDateTime(support.created_at, locale)}
                  </time>
                ),
              }}
            />
          </p>
        </blockquote>
      )}
      {decided && (
        <div className="case-card-decision">
          <p>
            <strong>
              {t("cases.decision2", { defaultValue: "Decision:" })}
            </strong>{" "}
            {caseOutcomeLabel(record.outcome, t)}
          </p>
          {refund && <p>{refund}</p>}
          {record.appeal_until && appealOpen(record.appeal_until, now) && (
            <p>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="cases.youCanAppealUntil"
                defaults="You can appeal until <content/>."
                values={{}}
                components={{
                  content: (
                    <time dateTime={record.appeal_until}>
                      {deadline(record.appeal_until, locale, timeZone)}
                    </time>
                  ),
                }}
              />
            </p>
          )}
        </div>
      )}
      {appealsLine(record.appeals, t) && (
        <p>{appealsLine(record.appeals, t)}</p>
      )}
      <button
        className={status.primary ? "button" : "button secondary"}
        type="button"
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={openCase}
      >
        {status.button}
      </button>
    </section>
  );
}

export default function Cases({
  detail,
  admin,
  owner,
  changed,
  visible = true,
  disabled = false,
  messagesLink,
  notifyUpdates = false,
  payment,
}: {
  detail: Detail;
  admin: boolean;
  owner: boolean;
  changed: () => void;
  visible?: boolean;
  disabled?: boolean;
  /** Customer: the order's Messages link for "Ask a question". */
  messagesLink?: ReactNode;
  /** Customer: whether update emails are on. */
  notifyUpdates?: boolean;
  /** Admin: the payment summary, shown under the checklist. */
  payment?: ReactNode;
}) {
  const timeZone = useTimeZone();
  const { t, locale } = useI18n("payments");
  const prefix = admin ? "/admin" : "";
  const resource = useResource(
    `${prefix}/orders/${detail.order.id}/cases`,
    caseListSchema,
  );
  // Customers see refunds on this tab; staff use the Refunds section below.
  const [refundState, setRefundState] = useState<RefundState>(noRefunds);
  const [selected, setSelected] = useState(""),
    [kind, setKind] = useState(""),
    [note, setNote] = useState(""),
    [key, setKey] = useState(() => crypto.randomUUID()),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const [caseBusy, setCaseBusy] = useState(false);
  const [caseDirty, setCaseDirty] = useState(false);
  const [nextCase, setNextCase] = useState("");
  const [dialog, setDialog] = useState<"case" | "request" | null>(null);
  const [notice, setNotice] = useState<LocalizedText>("");
  const [caseDetail, setCaseDetail] = useState<CaseDetail | null>(null);
  const [pendingOpen, setPendingOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const now = useNow();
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
  if (pendingOpen && active && visible) {
    setPendingOpen(false);
    setSelected(active.id);
    setDialog("case");
  }
  const current = selected || active?.id || data?.cases[0]?.id || "";
  const refunds = refundState.records;
  const account = detail.order.kind === "account";
  function reload() {
    resource.reload();
    if (!admin) refundState.reload();
    setRevision((value) => value + 1);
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
    if (
      !fields.check([
        ...(kind
          ? []
          : [
              {
                path: "kind",
                message: localizedText("payments:cases.chooseWhatSWrong", {
                  defaultValue: "Choose what's wrong.",
                }),
              },
            ]),
        ...textIssues("note", note, 10, 2000),
      ])
    )
      return;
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
      setDialog(null);
      setNote("");
      setKind("");
      setKey(crypto.randomUUID());
      setNotice(
        notifyUpdates
          ? localizedText("payments:cases.caseOpenedWeLlReplyHereAndBy", {
              defaultValue: "Case opened. We'll reply here and by email.",
            })
          : localizedText("payments:cases.caseOpenedWeLlReplyHere", {
              defaultValue: "Case opened. We'll reply here.",
            }),
      );
      reload();
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) fields.check(cause.issues);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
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
        open={!admin && dialog === "case" && visible && !!selectedRecord}
        onClose={() => {
          setDialog(null);
          if (active && current !== active.id) setSelected("");
        }}
        onBusyChange={setCaseBusy}
        onDraftChange={setCaseDirty}
        onDetail={setCaseDetail}
        onDone={setNotice}
        refunds={refunds}
        account={account}
      />
    ) : null;
  const closed = data?.cases.filter((value) => value.state === "closed") ?? [];
  const refresh = (
    <button
      type="button"
      className="case-quiet-button"
      disabled={resource.loading || busy}
      onClick={reload}
    >
      {t("cases.refresh", { defaultValue: "Refresh" })}
    </button>
  );

  if (admin) {
    const turn = selectedRecord ? staffTurn(selectedRecord, now) : false;
    return (
      <FieldValidation value={fields.validation}>
        <section
          className="catalog-section case-admin"
          aria-label={t("cases.paymentCases", {
            defaultValue: "Payment & cases",
          })}
        >
          <h2 ref={heading} tabIndex={-1}>
            {t("cases.paymentCases", { defaultValue: "Payment & cases" })}
          </h2>
          <ErrorNotice error={resource.error ?? error} hideIssues />
          {data && !accessDenied && (
            <AfterCancellation
              orderID={detail.order.id}
              orderState={detail.order.state}
              cases={data.cases}
              activeCaseID={active?.id ?? ""}
              revision={revision}
              openCase={(id) => {
                if (caseDirty && id !== current) setNextCase(id);
                else setSelected(id);
                setDialog("case");
                requestAnimationFrame(() => {
                  document
                    .getElementById(`case-review-${id}`)
                    ?.scrollIntoView({ block: "start" });
                });
              }}
              showRefunds={(propose) => {
                const section = document.getElementById(
                  `order-refunds-${detail.order.id}`,
                );
                const proposal = document.getElementById(
                  `refund-proposal-${detail.order.id}`,
                );
                const trigger = proposal?.querySelector<HTMLButtonElement>(
                  ":scope > .disclosure-trigger",
                );
                if (propose && proposal && trigger) {
                  if (!proposal.hasAttribute("data-open")) trigger.click();
                  proposal.scrollIntoView({ block: "start" });
                  trigger.focus();
                  return;
                }
                section?.scrollIntoView({ block: "start" });
                section?.querySelector<HTMLElement>("h3")?.focus();
              }}
            />
          )}
          <Fragment key={revision}>{payment}</Fragment>
          {!data && resource.loading && (
            <p role="status">
              {t("cases.loadingCases", { defaultValue: "Loading cases…" })}
            </p>
          )}
          {data && !accessDenied && (
            <>
              {data.cases.length > 1 && (
                <Select
                  label={t("cases.serviceCase", {
                    defaultValue: "Service case",
                  })}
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
                        `${caseKindLabel(value.kind, t)} · ${staffCaseChip(value.state, t)} · ${shortDay(value.created_at, locale, timeZone)}`,
                      ] as const,
                  )}
                />
              )}
              {selectedRecord ? (
                <section
                  className="finance-review-summary"
                  aria-label={t("cases.selectedServiceCase", {
                    defaultValue: "Selected service case",
                  })}
                >
                  <div className="order-section-heading">
                    <h3>{caseKindLabel(selectedRecord.kind, t)}</h3>
                    <span
                      className="order-turn-chip"
                      data-mine={turn || undefined}
                      data-neutral={
                        selectedRecord.state === "closed" || undefined
                      }
                    >
                      {staffCaseChip(selectedRecord.state, t)}
                    </span>
                  </div>
                  <p className="case-next-step">
                    {staffCaseLine(selectedRecord, now, t, locale, timeZone)}
                  </p>
                  {notice && (
                    <p className="case-notice" role="status">
                      {resolveLocalizedText(notice, t, locale)}
                    </p>
                  )}
                  <button
                    type="button"
                    className={turn ? "button" : "button secondary"}
                    aria-expanded={dialog === "case"}
                    aria-controls={`case-review-${current}`}
                    disabled={caseBusy || !visible}
                    onClick={() => {
                      setDialog(dialog === "case" ? null : "case");
                    }}
                  >
                    {dialog === "case"
                      ? t("cases.closeCaseReview", {
                          defaultValue: "Close case review",
                        })
                      : t("cases.reviewCase", { defaultValue: "Review case" })}
                  </button>
                </section>
              ) : (
                <p>
                  {t("cases.noCaseOnThisOrder", {
                    defaultValue: "No case on this order.",
                  })}
                </p>
              )}
              <div id={`case-review-${current}`} hidden={dialog !== "case"}>
                {conversation}
              </div>
              <WorkspaceDialog
                open={!!nextCase && visible && !accessDenied}
                title={t("cases.keepYourCaseDraft", {
                  defaultValue: "Keep your case draft?",
                })}
                busy={caseBusy}
                onClose={() => {
                  setNextCase("");
                }}
                fallbackFocus={heading}
              >
                <p>
                  {t("cases.switchingCasesDiscardsTheUnsentMessageAnd", {
                    defaultValue:
                      "Switching cases discards the unsent message and staff note for this case.",
                  })}
                </p>
                <Action
                  onClick={() => {
                    setNextCase("");
                  }}
                >
                  {t("cases.stayOnThisCase", {
                    defaultValue: "Stay on this case",
                  })}
                </Action>
                <Action
                  variant="destructive"
                  disabled={caseBusy}
                  onClick={() => {
                    setSelected(nextCase);
                    setNextCase("");
                    setCaseDirty(false);
                  }}
                >
                  {t("cases.discardDraftAndSwitchCase", {
                    defaultValue: "Discard draft and switch case",
                  })}
                </Action>
              </WorkspaceDialog>
              <Refunds
                key={detail.order.id}
                orderID={detail.order.id}
                orderVersion={detail.order.version}
                caseID={active?.id ?? ""}
                admin
                owner={owner}
                layered
                visible={visible}
                disabled={resource.loading || disabled || !!resource.error}
              />
            </>
          )}
          {refresh}
        </section>
      </FieldValidation>
    );
  }

  return (
    <FieldValidation value={fields.validation}>
      <section
        className="catalog-section order-layered-section case-help"
        aria-label={t("cases.help", { defaultValue: "Help" })}
      >
        <h2 ref={heading} tabIndex={-1}>
          {t("cases.help", { defaultValue: "Help" })}
        </h2>
        {!dialog && !!serverError(resource.error ?? error) && (
          <ErrorNotice error={resource.error ?? error} hideIssues />
        )}
        {!data && resource.loading && (
          <p role="status">
            {t("cases.loading", { defaultValue: "Loading…" })}
          </p>
        )}
        <CustomerRefundData
          orderID={detail.order.id}
          orderVersion={detail.order.version}
          active={visible && !disabled}
          onChange={setRefundState}
        />
        {data && !accessDenied && (
          <>
            {active ? (
              <ActiveCaseCard
                record={active}
                detail={caseDetail?.case.id === active.id ? caseDetail : null}
                refunds={refunds}
                notice={resolveLocalizedText(notice, t, locale)}
                account={account}
                disabled={!visible || resource.loading}
                openCase={() => {
                  setSelected(active.id);
                  setDialog("case");
                }}
              />
            ) : (
              notice && (
                <p className="case-notice" role="status">
                  {resolveLocalizedText(notice, t, locale)}
                </p>
              )
            )}
            <CustomerRefunds
              records={refunds}
              orderVersion={detail.order.version}
              reload={refundState.reload}
              refreshing={refundState.loading || disabled}
              visible={visible}
            />
            {!active && (
              <section
                className="case-something-wrong"
                aria-labelledby="case-something-wrong"
              >
                <h3 id="case-something-wrong">
                  {t("cases.somethingWrong", {
                    defaultValue: "Something wrong?",
                  })}
                </h3>
                <ul>
                  {messagesLink && (
                    <li>
                      <span>
                        <strong>
                          {t("cases.askAQuestion", {
                            defaultValue: "Ask a question",
                          })}
                        </strong>
                        <span>
                          {t("cases.chatWithUsAboutThisOrder", {
                            defaultValue: "Chat with us about this order.",
                          })}
                        </span>
                      </span>
                      {messagesLink}
                    </li>
                  )}
                  {detail.contract && (
                    <li>
                      <span>
                        <strong>
                          {t("cases.reportAProblem", {
                            defaultValue: "Report a problem",
                          })}
                        </strong>
                        <span>
                          {t("cases.wePauseTheWorkAndLookInto", {
                            defaultValue: "We pause the work and look into it.",
                          })}
                        </span>
                      </span>
                      <button
                        className="button secondary"
                        type="button"
                        aria-haspopup="dialog"
                        disabled={resource.loading || !visible}
                        onClick={() => {
                          setError(null);
                          setDialog("request");
                        }}
                      >
                        {t("cases.reportAProblem", {
                          defaultValue: "Report a problem",
                        })}
                      </button>
                    </li>
                  )}
                </ul>
              </section>
            )}
            {closed.length > 0 && (
              <Disclosure
                className="order-detail-disclosure"
                summary={t("cases.pastCases", {
                  defaultValue: "Past cases \u00b7 {{count, number}}",
                  count: closed.length,
                })}
              >
                <ul className="order-compact-records">
                  {closed.map((value) => (
                    <li key={value.id}>
                      <span>
                        {caseKindLabel(value.kind, t)} ·{" "}
                        {shortDay(value.created_at, locale, timeZone)}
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
                        {t("cases.view", { defaultValue: "View" })}
                      </button>
                    </li>
                  ))}
                </ul>
              </Disclosure>
            )}
            {conversation}
            <ReportDialog
              orderID={detail.order.id}
              open={dialog === "request" && visible && !active}
              close={() => {
                setDialog(null);
              }}
              busy={busy}
              disabled={
                disabled || resource.loading || !visible || accessDenied
              }
              kind={kind}
              setKind={(value) => {
                setKind(value);
                setKey(crypto.randomUUID());
              }}
              note={note}
              setNote={(value) => {
                setNote(value);
                setKey(crypto.randomUUID());
              }}
              send={() => void open()}
              error={error}
              openExisting={() => {
                setError(null);
                setDialog(null);
                setPendingOpen(true);
                reload();
              }}
              account={account}
            />
          </>
        )}
        {refresh}
      </section>
    </FieldValidation>
  );
}
