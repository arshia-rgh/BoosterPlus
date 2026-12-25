import { localizedText } from "../i18n/message";
import { eventNote } from "../i18n/event-note";
import { Icon } from "../ui/icon";
import { createFormatters } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { createTranslator, type Translator } from "../i18n/runtime";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { separator } from "../ui/separators";
import { RecordReturn } from "../ui/record-return";
import { useListRetry } from "../ui/list-retry";
import { RegionError } from "../ui/feedback";
import { Note } from "../ui/note";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { routeLine, serviceTitle } from "../fulfillment/work-presentation";
import { formatDate, useTimeZone } from "../ui/format";
import { LocalTime } from "../ui/local-time";
import { Disclosure } from "../ui/primitives/disclosure";
import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "../portal-router";
import { useResource } from "../orders/resource";
import { Action, ErrorNotice, Text } from "../catalog/controls";
import MoneyInput from "../catalog/money-input";
import { APIError, get, post } from "../identity/api";
import { refreshWallet } from "../wallet/model";
import {
  earningsPageSchema,
  earningsSchema,
  declinedLine,
  earningsStatus,
  historyLabel,
  finalAgain,
  ownerApproves,
  refundPending,
  releaseBlockLabel,
  type Earnings,
} from "./model";
import {
  CreditPaidFacts,
  FinalPayOutcome,
  FinalPayPanel,
  agreedPay,
  alias,
  finalPayCause,
} from "./final-pay";
import { FormDialog } from "../support/forms/dialog";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { consentIssue } from "../orders/consent-issue";
import { ActionFields, rejectInvalidFields } from "../ui/action-fields";
import "../orders/order-workspace.css";
import "../support/forms/forms.css";
import AgreementHistory from "./history";
import "./earnings.css";

const prefix = (admin: boolean) =>
  admin ? "/admin/finance/booster-earnings" : "/booster/earnings";
export function EarningsList() {
  const [params] = useSearchParams();
  return <EarningsListView key={params.toString()} />;
}
/** The booster's own pay agreements; staff use StaffEarningsList (#570). */
function EarningsListView() {
  const { t, i18n, locale, formatMoney } = useI18n("earnings");
  const [params, setParams] = useSearchParams();
  const query = new URLSearchParams({ after: params.get("after") ?? "" });
  const resource = useResource(
    prefix(false) + "?" + query.toString(),
    earningsPageSchema,
  );
  const { region, retry } = useListRetry(query.toString(), resource);
  useRefreshOnReturn(resource.reload);
  const changePage = (after: string) => {
    setParams((previous) => ({ ...Object.fromEntries(previous), after }));
  };
  return (
    <section className="catalog-section wallet-admin" ref={region}>
      {/* The booster page h1 is already "Your earnings"; the section names
          what it lists instead of repeating it (07 review R13). */}
      <h2>
        {t("earnings:page.payAgreements", {
          defaultValue: "Pay agreements",
        })}
      </h2>
      {/* R-096: one line here; the rules sit in "How pay works". */}
      <p>
        {t("earnings:page.netPayYouAgreedForEachPieceOfWork", {
          defaultValue: "The net pay you agreed for each piece of work.",
        })}
      </p>
      <Disclosure
        className="earnings-pay-rules"
        summary={t("earnings:page.howPayWorks", {
          defaultValue: "How pay works",
        })}
      >
        <p>
          {t("earnings:page.payRulesAgreedPay", {
            defaultValue:
              "Each assignment has a pay you agreed to, in net USD. When the work is accepted, staff approve a separate release, and only then does that pay reach your wallet.",
          })}
        </p>
        <p>
          {t("earnings:page.payRulesFinalPay", {
            defaultValue:
              "If an order is cancelled, refunded or reassigned, staff set your final pay, up to the amount you agreed, and tell you the amount and why.",
          })}
        </p>
      </Disclosure>
      <Link className="standalone-link" to="/booster/wallet">
        {t("page.openEarningsWallet", {
          defaultValue: "Open earnings wallet",
        })}
      </Link>
      {!!resource.error && (
        <RegionError
          error={resource.error}
          message={t("page.yourEarningsCouldntLoad", {
            defaultValue: "Your earnings couldn’t load.",
          })}
          retry={retry}
          busy={resource.loading}
        />
      )}
      {resource.loading && (
        <p role="status">
          {t("page.loadingEarnings", { defaultValue: "Loading earnings…" })}
        </p>
      )}
      {resource.data && !resource.error && (
        <>
          {!resource.data.earnings.length && (
            <p data-list-result tabIndex={-1}>
              {t("page.noPayAgreementsInThisViewWork", {
                defaultValue:
                  "No pay agreements in this view. Work assigned before earnings agreements were introduced does not create an inferred balance.",
              })}
            </p>
          )}
          {resource.data.earnings.map((item) => (
            <article className="wallet-record" key={item.id}>
              <h3>
                <Link data-list-result to={prefix(false) + "/" + item.id}>
                  {serviceTitle(item, t)}
                  {separator}
                  {item.game}
                </Link>
              </h3>
              {item.rank_route && (
                <p className="earnings-route">
                  {routeLine(item.rank_route, locale)}
                </p>
              )}
              <strong>
                {item.released ||
                item.accepted_agreement ||
                item.agreement.state === "accepted" ? (
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="earnings:page.agreedNet"
                    defaults="<money>{{amount}}</money> agreed net"
                    values={{
                      amount: formatMoney(
                        item.released?.net_minor ??
                          item.accepted_agreement?.net_minor ??
                          item.agreement.net_minor,
                      ),
                    }}
                    components={{ money: <span className="money" /> }}
                  />
                ) : (
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="earnings:page.proposedNet"
                    defaults="<money>{{amount}}</money> proposed net"
                    values={{ amount: formatMoney(item.agreement.net_minor) }}
                    components={{ money: <span className="money" /> }}
                  />
                )}
              </strong>
              {item.accepted_agreement &&
                item.agreement.state === "proposed" && (
                  <p>
                    <Trans
                      i18n={i18n}
                      t={t}
                      i18nKey="earnings:page.proposedRevision"
                      defaults="Proposed revision: <money>{{amount}}</money> net"
                      values={{ amount: formatMoney(item.agreement.net_minor) }}
                      components={{ money: <span className="money" /> }}
                    />
                  </p>
                )}
              {item.final ? (
                // AA2 (D1): the final amount takes the money style.
                <p>
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="earnings:page.finalPay"
                    defaults={"Final pay\u00a0· <money>{{amount}}</money>"}
                    values={{ amount: formatMoney(item.agreement.net_minor) }}
                    components={{ money: <span className="money" /> }}
                  />
                </p>
              ) : (
                <p>{earningsStatus(item, t, locale)}</p>
              )}
              <small>
                {t("earnings:page.agreementReference", {
                  defaultValue: "Agreement {{id}}",
                  id: item.id.slice(0, 8),
                })}{" "}
                ·{" "}
                {item.current
                  ? t("earnings:copy.currentAssignment", {
                      defaultValue: "Current assignment",
                    })
                  : t("earnings:copy.previousAssignmentShare", {
                      defaultValue: "Previous assignment share",
                    })}
              </small>
            </article>
          ))}
          <nav
            className="catalog-actions"
            aria-label={t("page.earningsPages", {
              defaultValue: "Earnings pages",
            })}
          >
            {query.get("after") && (
              <Action
                onClick={() => {
                  changePage("");
                }}
              >
                {t("page.firstAgreements", {
                  defaultValue: "First agreements",
                })}
              </Action>
            )}
            {resource.data.next && (
              <Action
                onClick={() => {
                  changePage(resource.data?.next ?? "");
                }}
              >
                {t("page.moreAgreements", { defaultValue: "More agreements" })}
              </Action>
            )}
          </nav>
        </>
      )}
    </section>
  );
}

const activeOrder = new Set(["queued", "in_progress", "on_hold"]);
export const orderStateLabel = (
  state: string,
  t: Translator = createTranslator("en"),
) =>
  new Map([
    [
      "queued",
      t("earnings:copy.waitingToStart", { defaultValue: "Waiting to start" }),
    ],
    [
      "in_progress",
      t("earnings:copy.inProgress", { defaultValue: "In progress" }),
    ],
    ["on_hold", t("earnings:copy.onHold", { defaultValue: "On hold" })],
    ["completed", t("earnings:copy.completed", { defaultValue: "Completed" })],
    ["cancelled", t("earnings:copy.cancelled", { defaultValue: "Cancelled" })],
    ["rejected", t("earnings:copy.rejected", { defaultValue: "Rejected" })],
    ["expired", t("earnings:copy.expired", { defaultValue: "Expired" })],
  ]).get(state) ?? t("earnings:copy.updated", { defaultValue: "Updated" });

/** One chip and one line: whose turn it is and why. */
export function payStatus(
  item: Earnings,
  admin: boolean,
  timeZone = "UTC",
  t: Translator = createTranslator("en"),
  locale: Locale = "en",
  owner = false,
): { chip: string; title?: string; line: string } {
  const { formatMoney } = createFormatters(locale);
  const name = alias(item, t);
  const amount = formatMoney(item.agreement.net_minor);
  // In the viewer's zone (from useTimeZone, §2.4).
  const day = (value: string) =>
    formatDate(value, { style: "date", timeZone, locale });
  if (item.released)
    return item.released.net_minor === "0"
      ? {
          chip: "Done",
          line: t("earnings:sentences.closedWithNoPayOn", {
            defaultValue: "Closed with no pay on {{time}}.",
            time: day(item.released.released_at),
          }),
        }
      : {
          chip: "Done",
          line: admin
            ? t("earnings:sentences.wasPaidOn", {
                defaultValue: "{{name}} was paid {{amount}} on {{time}}.",
                name: name,
                amount: formatMoney(item.released.net_minor),
                time: day(item.released.released_at),
              })
            : t("earnings:sentences.paidOn", {
                defaultValue: "Paid {{amount}} on {{time}}.",
                amount: formatMoney(item.released.net_minor),
                time: day(item.released.released_at),
              }),
        };
  const again = finalAgain(item);
  if (
    admin &&
    !again &&
    ownerApproves(item) &&
    (item.final || item.release_eligible)
  )
    return ownerStatus(item, owner, name, amount, t);
  // It may wait for staff instead; the booster is not told why.
  if (!admin && item.final && !refundPending(item))
    return {
      chip: "Waiting",
      line: releaseBlockLabel(item.release_blocks[0] ?? "", admin, t),
    };
  if (item.final && !again)
    return {
      chip: "Waiting",
      line: t(
        "earnings:sentences.finalPayIsSetToItSPaidOnceTheCustomerSRefundFinishes",
        {
          defaultValue:
            "Final pay is set to {{amount}}. It's paid once the customer's refund finishes.",
          amount: amount,
        },
      ),
    };
  const cause = finalPayCause(item);
  if (cause && item.release_blocks.includes("service_review_open"))
    return {
      chip: "Waiting",
      line: t("earnings:copy.anOpenCaseOnThisOrderMustCloseFirst", {
        defaultValue: "An open case on this order must close first.",
      }),
    };
  if (admin && again && item.final_refund_at)
    return {
      chip: "Your turn",
      title: t("earnings:finalPay.againTitle", {
        defaultValue: "Set {{name}}'s final pay again.",
        name,
      }),
      line: t("earnings:finalPay.againLine", {
        defaultValue:
          "The customer got another refund after final pay was set to {{amount}}. That amount no longer counts.",
        amount,
      }),
    };
  if (cause)
    return admin
      ? {
          chip: "Your turn",
          line:
            cause === "refunded"
              ? t(
                  "earnings:sentences.theCustomerWasRefundedDecideWhatGetsForTheWorkDone",
                  {
                    defaultValue:
                      "The customer was refunded. Decide what {{name}} gets for the work done.",
                    name: name,
                  },
                )
              : cause === "replaced"
                ? t(
                    "earnings:sentences.wasReplacedDecideWhatGetsForTheWorkDone",
                    {
                      defaultValue:
                        "{{name}} was replaced. Decide what {{name2}} gets for the work done.",
                      name: name,
                      name2: name,
                    },
                  )
                : t(
                    "earnings:sentences.thisOrderWasCancelledDecideWhatGetsForTheWorkDone",
                    {
                      defaultValue:
                        "This order was cancelled. Decide what {{name}} gets for the work done.",
                      name: name,
                    },
                  ),
        }
      : {
          chip: "Waiting",
          line: t("earnings:copy.staffAreDecidingYourFinalPayForThisOrder", {
            defaultValue: "Staff are deciding your final pay for this order.",
          }),
        };
  if (item.agreement.state === "proposed") {
    const kept = item.accepted_agreement
      ? formatMoney(item.accepted_agreement.net_minor)
      : "";
    return admin
      ? {
          chip: "Booster's turn",
          line: kept
            ? t(
                "earnings:sentences.waitingForToAcceptUntilThenTheAgreedStays",
                {
                  defaultValue:
                    "Waiting for {{name}} to accept {{amount}}. Until then the agreed {{kept}} stays.",
                  name: name,
                  amount: amount,
                  kept: kept,
                },
              )
            : t("earnings:sentences.waitingForToAccept", {
                defaultValue: "Waiting for {{name}} to accept {{amount}}.",
                name: name,
                amount: amount,
              }),
        }
      : {
          chip: "Your turn",
          line: kept
            ? t("earnings:sentences.acceptOrDeclineToKeep", {
                defaultValue: "Accept {{amount}}, or decline to keep {{kept}}.",
                amount: amount,
                kept: kept,
              })
            : t("earnings:sentences.acceptOrDecline", {
                defaultValue: "Accept or decline {{amount}}.",
                amount: amount,
              }),
        };
  }
  if (item.agreement.state === "declined")
    return admin
      ? { chip: "Your turn", line: declinedLine(item, true, t) }
      : { chip: "Waiting", line: declinedLine(item, false, t) };
  if (item.release_eligible)
    return admin
      ? {
          chip: "Your turn",
          line: t("earnings:sentences.workApprovedPay", {
            defaultValue: "Work approved. Pay {{name}} {{amount}}.",
            name: name,
            amount: amount,
          }),
        }
      : {
          chip: "Waiting",
          line: t("earnings:copy.workApprovedWaitingForStaffToPayYou", {
            defaultValue: "Work approved. Waiting for staff to pay you.",
          }),
        };
  return {
    chip: "Waiting",
    line: releaseBlockLabel(item.release_blocks[0] ?? "", admin, t),
  };
}

/** Pay for an order that used spending credit waits for the owner (#1076). */
function ownerStatus(
  item: Earnings,
  owner: boolean,
  name: string,
  amount: string,
  t: Translator,
) {
  if (!item.release_eligible && !refundPending(item))
    return {
      chip: "Waiting",
      line: releaseBlockLabel(item.release_blocks[0] ?? "", true, t),
    };
  if (!item.release_eligible)
    return {
      chip: "Waiting",
      line: owner
        ? t("earnings:credit.finalSetNeedsYou", {
            defaultValue:
              "Final pay is set to {{amount}}. It needs your approval once the customer's refund finishes.",
            amount,
          })
        : t("earnings:credit.finalSetWaitsForOwner", {
            defaultValue:
              "Final pay is set to {{amount}}. It waits for the owner's approval once the customer's refund finishes.",
            amount,
          }),
    };
  const chip = owner ? "Your turn" : "Owner's turn";
  const refunded = item.final && !!item.refunds_digest;
  const fully = item.credit_funding?.cash_minor === "0";
  if (refunded)
    return {
      chip,
      line: owner
        ? t("earnings:credit.refundedNeedsYou", {
            defaultValue:
              "The customer's refund is finished. {{name}}'s final pay of {{amount}} needs your approval.",
            name,
            amount,
          })
        : t("earnings:credit.refundedWaitsForOwner", {
            defaultValue:
              "Waiting for the owner. The customer's refund is finished, and only the owner can approve {{name}}'s final pay of {{amount}}.",
            name,
            amount,
          }),
    };
  if (!owner)
    return {
      chip,
      line: fully
        ? t("earnings:credit.fullyWaitsForOwner", {
            defaultValue:
              "Waiting for the owner. This order was paid fully with spending credit, so only the owner can approve {{name}}'s {{amount}}.",
            name,
            amount,
          })
        : t("earnings:credit.partlyWaitsForOwner", {
            defaultValue:
              "Waiting for the owner. This order was paid partly with spending credit, so only the owner can approve {{name}}'s {{amount}}.",
            name,
            amount,
          }),
    };
  return {
    chip,
    line: item.final
      ? t("earnings:credit.finalNeedsYou", {
          defaultValue:
            "{{name}}'s final pay of {{amount}} needs your approval.",
          name,
          amount,
        })
      : fully
        ? t("earnings:credit.fullyNeedsYou", {
            defaultValue:
              "Work approved. This order was paid fully with spending credit, so {{name}}'s {{amount}} needs your approval.",
            name,
            amount,
          })
        : t("earnings:credit.partlyNeedsYou", {
            defaultValue:
              "Work approved. This order was paid partly with spending credit, so {{name}}'s {{amount}} needs your approval.",
            name,
            amount,
          }),
  };
}

function ReleaseDialog({
  item,
  reload,
  close,
}: {
  item: Earnings;
  reload: () => void;
  close: () => void;
}) {
  const { t, i18n, formatMoney } = useI18n("earnings");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  // The pay as it is now, once a decision made elsewhere refused this one.
  const [moved, setMoved] = useState<Earnings | "unknown" | null>(null);
  const refusal = useRef<HTMLDivElement>(null);
  const lock = useRef(false);
  useEffect(() => {
    if (moved) refusal.current?.focus();
  }, [moved]);
  const name = alias(item, t);
  const credit = ownerApproves(item) ? item.credit_funding : undefined;
  const title = { name, amount: formatMoney(item.agreement.net_minor) };
  async function pay() {
    if (lock.current) return;
    try {
      rejectInvalidFields(
        note.trim().length < 10
          ? [
              {
                path: "reason",
                message: localizedText(
                  "earnings:copy.writeAtLeast10Characters",
                  {
                    defaultValue: "Write at least 10 characters.",
                  },
                ),
              },
            ]
          : [],
        t,
      );
    } catch (cause) {
      setError(cause);
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(
        prefix(true) + "/" + item.id + "/release",
        {
          version: item.version,
          agreement_id: item.agreement.id,
          refunds_digest: item.refunds_digest ?? "",
          reason: note,
          evidence: "",
        },
        earningsSchema,
      );
      refreshWallet();
      close();
      reload();
    } catch (cause) {
      if (cause instanceof APIError && cause.code === "pay_offer_changed") {
        // A reload would close this window before it said that nothing was paid.
        const fresh = await get(
          prefix(true) + "/" + item.id,
          earningsSchema,
        ).catch(() => "unknown" as const);
        if (fresh !== "unknown" && fresh.released) {
          // Someone else paid it; the page says so.
          close();
          reload();
        } else setMoved(fresh);
      } else {
        setError(cause);
        reload();
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (moved) {
    const done = () => {
      close();
      reload();
    };
    // The same amount can stand for a new decision, so it is not compared then.
    const other =
      moved !== "unknown" &&
      item.final &&
      moved.final &&
      !finalAgain(moved) &&
      moved.agreement.net_minor !== item.agreement.net_minor
        ? moved.agreement.net_minor
        : "";
    return (
      <FormDialog
        money
        title={
          item.final
            ? t("earnings:finalPay.changedTitle", {
                defaultValue: "The final pay changed",
              })
            : t("earnings:finalPay.payChangedTitle", {
                defaultValue: "The pay changed",
              })
        }
        close={done}
      >
        <div className="final-pay-refusal" ref={refusal} tabIndex={-1}>
          <Note
            tone="warning"
            urgent
            title={t("earnings:finalPay.nothingPaid", {
              defaultValue: "Nothing was paid.",
            })}
          >
            {other ? (
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="earnings:finalPay.changedAmount"
                defaults="The amount changed while this window was open. It is now <money>{{now}}</money>, not <money>{{before}}</money>."
                values={{
                  now: formatMoney(other),
                  before: formatMoney(item.agreement.net_minor),
                }}
                components={{ money: <span className="money" /> }}
              />
            ) : (
              t("page.thisPayChangedRefreshToSeeThe", {
                defaultValue:
                  "This pay changed. Refresh to see the latest before deciding.",
              })
            )}
          </Note>
        </div>
        <div className="catalog-actions">
          <Action variant="secondary" onClick={done}>
            {t("earnings:finalPay.close", { defaultValue: "Close" })}
          </Action>
        </div>
      </FormDialog>
    );
  }
  return (
    <FormDialog
      money
      title={
        credit
          ? t("earnings:credit.approveAndPayTitle", {
              defaultValue: "Approve and pay {{name}} {{amount}}?",
              ...title,
            })
          : t("earnings:sentences.pay2", {
              defaultValue: "Pay {{name}} {{amount}}?",
              ...title,
            })
      }
      close={() => {
        if (!busy) close();
      }}
    >
      <ActionFields error={error} busy={busy}>
        <p>
          {t("earnings:page.irreversibleWallet", {
            defaultValue:
              "This can't be undone. The money goes to {{name}}'s wallet.",
            name: name,
          })}
        </p>
        {credit && <CreditPaidFacts funding={credit} />}
        <Text
          name="reason"
          label={
            credit
              ? t("credit.whyYouApproveIt", {
                  defaultValue: "Why you approve it",
                })
              : t("page.staffNote", { defaultValue: "Staff note" })
          }
          multiline
          value={note}
          change={setNote}
          help={t("page.onlyStaffSeeThisAtLeast10", {
            defaultValue: "Only staff see this. At least 10 characters.",
          })}
          maxLength={2000}
        />
        <ErrorNotice error={error} />
        <div className="catalog-actions">
          <Action
            variant="primary"
            onClick={() => void pay()}
            busy={busy}
            busyLabel={t("earnings:copy.paying", { defaultValue: "Paying…" })}
          >
            {credit
              ? t("credit.approveAndPay", { defaultValue: "Approve and pay" })
              : t("earnings:copy.payNow", { defaultValue: "Pay now" })}
          </Action>
          <Action variant="secondary" disabled={busy} onClick={close}>
            {t("page.back", { defaultValue: "Back" })}
          </Action>
        </div>
      </ActionFields>
    </FormDialog>
  );
}

export function AgreementActions({
  item,
  admin,
  owner = false,
  reload,
}: {
  item: Earnings;
  admin: boolean;
  owner?: boolean;
  reload: () => void;
}) {
  const { t, formatMoney } = useI18n("earnings");
  const [mode, setMode] = useState("");
  const [reason, setReason] = useState("");
  const [evidence, setEvidence] = useState("");
  const [terms, setTerms] = useState(item.agreement.terms);
  const [net, setNet] = useState(item.agreement.net_minor);
  const [paying, setPaying] = useState(false);
  const [changing, setChanging] = useState<"" | "open" | "closed">("");
  const row = useRef<HTMLDivElement>(null);
  // "Back" returns to the button that opened the form.
  useEffect(() => {
    if (changing === "closed")
      row.current?.querySelector<HTMLElement>("button:last-of-type")?.focus();
  }, [changing]);
  const [agree, setAgree] = useState(false);
  // The missing tick is named on the box alone, not repeated in the error
  // summary (DESIGN §6.9), as orders/parts.tsx does.
  const [consentMissing, setConsentMissing] = useState<APIError | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [saved, setSaved] = useState(false);
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const lock = useRef(false);
  const [version] = useState(item.version);
  const stale = version !== item.version;
  const replacesAccepted = !!item.accepted_agreement;
  function select(value: string) {
    setMode(value);
    setError(null);
    setConsentMissing(null);
    setSaved(false);
  }
  async function submit() {
    if (lock.current || stale) return;
    // Accepting pay is the booster's own consent, so it stays explicit.
    if (mode === "accept" && !agree) {
      setError(null);
      setConsentMissing(consentIssue("confirm_pay"));
      return;
    }
    setConsentMissing(null);
    try {
      rejectInvalidFields(
        [
          ...(mode === "proposals" && !/^\d+$/.test(net)
            ? [
                {
                  path: "net_minor",
                  message: localizedText(
                    "earnings:copy.enterAnAmountSuchAs1250",
                    {
                      defaultValue: "Enter an amount, such as 12.50.",
                    },
                  ),
                },
              ]
            : []),
          ...(mode === "proposals" && terms.trim().length < 10
            ? [
                {
                  path: "terms",
                  message: localizedText(
                    "earnings:copy.writeAtLeast10Characters",
                    {
                      defaultValue: "Write at least 10 characters.",
                    },
                  ),
                },
              ]
            : []),
          ...(admin && mode !== "accept" && reason.trim().length < 10
            ? [
                {
                  path: "reason",
                  message: localizedText(
                    "earnings:copy.writeAtLeast10Characters",
                    {
                      defaultValue: "Write at least 10 characters.",
                    },
                  ),
                },
              ]
            : []),
          ...(mode === "proposals" &&
          replacesAccepted &&
          evidence.trim().length < 10
            ? [
                {
                  path: "evidence",
                  message: localizedText(
                    "earnings:copy.writeAtLeast10Characters",
                    {
                      defaultValue: "Write at least 10 characters.",
                    },
                  ),
                },
              ]
            : []),
        ],
        t,
      );
    } catch (cause) {
      setError(cause);
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await post(
        prefix(admin) + "/" + item.id + "/" + mode,
        mode === "proposals"
          ? {
              version: item.version,
              request_key: requestKey,
              net_minor: net,
              terms,
              reason,
              evidence,
            }
          : {
              version: item.version,
              agreement_id: item.agreement.id,
              refunds_digest: item.refunds_digest ?? "",
              reason,
              evidence,
            },
        earningsSchema,
      );
      setMode("");
      setReason("");
      setEvidence("");
      setRequestKey(crypto.randomUUID());
      setSaved(true);
      refreshWallet();
      reload();
    } catch (cause) {
      setError(cause);
      reload();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (item.released) return null;
  const credit = admin && ownerApproves(item);
  // The server refuses it too; staff-agreement.tsx says whose turn it is.
  const mayPay = !credit || owner;
  const payLabel = credit
    ? t("earnings:credit.approveAndPayAmount", {
        defaultValue: "Approve and pay {{amount}}",
        amount: formatMoney(item.agreement.net_minor),
      })
    : t("earnings:page.payAmount", {
        defaultValue: "Pay {{amount}}",
        amount: formatMoney(item.agreement.net_minor),
      });
  const again = finalAgain(item);
  if (admin && item.final && (again || changing === "open"))
    return (
      <FinalPayPanel
        item={item}
        owner={owner}
        mode={again ? "again" : "change"}
        {...(again
          ? {}
          : {
              back: () => {
                setChanging("closed");
              },
            })}
        reload={reload}
      />
    );
  if (admin && item.final)
    return (
      <section
        className="wallet-admin"
        aria-label={t("page.payActions", { defaultValue: "Pay actions" })}
      >
        <div className="final-pay-row" ref={row}>
          {mayPay ? (
            <Action
              variant="primary"
              disabled={!item.release_eligible}
              onClick={() => {
                setPaying(true);
              }}
            >
              {payLabel}
            </Action>
          ) : (
            <p className="staff-small finance-plain">
              {t("credit.onlyTheOwner", {
                defaultValue: "Only the owner can approve this pay.",
              })}
            </p>
          )}
          <Action
            variant="secondary"
            onClick={() => {
              setChanging("open");
            }}
          >
            {t("finalPay.changeFinalPay", { defaultValue: "Change final pay" })}
          </Action>
        </div>
        {paying && (
          <ReleaseDialog
            item={item}
            reload={reload}
            close={() => {
              setPaying(false);
            }}
          />
        )}
      </section>
    );
  if (admin && finalPayCause(item))
    return (
      <>
        <FinalPayPanel item={item} owner={owner} reload={reload} />
        {!agreedPay(item) &&
          item.agreement.state === "proposed" &&
          !item.agreement.replaces_id && (
            <WithdrawOffer item={item} reload={reload} />
          )}
      </>
    );
  const name = alias(item, t);
  const labels = new Map([
    [
      "accept",
      t("earnings:copy.acceptThisPay", { defaultValue: "Accept this pay" }),
    ],
    [
      "decline",
      t("earnings:copy.declineThisPay", { defaultValue: "Decline this pay" }),
    ],
    [
      "proposals",
      t("earnings:copy.changePayOffer", { defaultValue: "Change pay offer" }),
    ],
    [
      "cancel",
      t("earnings:copy.withdrawTheOffer", {
        defaultValue: "Withdraw the offer",
      }),
    ],
  ]);
  return (
    <section
      className="wallet-admin"
      aria-label={t("page.payActions", { defaultValue: "Pay actions" })}
    >
      {saved && (
        <p role="status">
          {t("earnings:copy.saved", { defaultValue: "Saved." })}
        </p>
      )}
      {stale && (
        <p role="alert">
          {t("page.thisPayChangedRefreshToSeeThe", {
            defaultValue:
              "This pay changed. Refresh to see the latest before deciding.",
          })}
        </p>
      )}
      {!mode ? (
        <div className="catalog-actions">
          {!admin && item.agreement.state === "proposed" && (
            <>
              <Action
                variant="primary"
                onClick={() => {
                  select("accept");
                }}
              >
                {t("earnings:page.acceptAmount", {
                  defaultValue: "Accept {{amount}}",
                  amount: formatMoney(item.agreement.net_minor),
                })}
              </Action>
              <Action
                onClick={() => {
                  select("decline");
                }}
                variant="secondary"
              >
                {t("page.decline", { defaultValue: "Decline" })}
              </Action>
            </>
          )}
          {admin && item.release_eligible && mayPay && (
            <Action
              variant="primary"
              onClick={() => {
                setPaying(true);
              }}
            >
              {/* §8.4: "Pay USD [AMOUNT]"; the confirm dialog names the booster. */}
              {payLabel}
            </Action>
          )}
          {admin && activeOrder.has(item.order_state) && (
            <Action
              variant="secondary"
              onClick={() => {
                select("proposals");
              }}
            >
              {t("page.changePayOffer", { defaultValue: "Change pay offer" })}
            </Action>
          )}
          {admin &&
            item.agreement.state === "proposed" &&
            !item.agreement.replaces_id && (
              <Action
                variant="secondary"
                onClick={() => {
                  select("cancel");
                }}
              >
                {t("page.withdrawOffer", { defaultValue: "Withdraw offer" })}
              </Action>
            )}
        </div>
      ) : (
        <ActionFields error={consentMissing ?? error} busy={busy}>
          <fieldset disabled={stale}>
            <legend>{labels.get(mode)}</legend>
            <fieldset className="busy-fields" disabled={busy}>
              {mode === "proposals" && (
                <>
                  <MoneyInput
                    name="net_minor"
                    label={t("page.newPay", { defaultValue: "New pay" })}
                    currency="USD"
                    precision={2}
                    value={net}
                    change={setNet}
                  />
                  <Text
                    name="terms"
                    label={t("page.workAndPayTerms", {
                      defaultValue: "Work and pay terms",
                    })}
                    multiline
                    value={terms}
                    change={setTerms}
                    help={t("page.theBoosterSeesThisAtLeast10", {
                      defaultValue:
                        "The booster sees this. At least 10 characters.",
                    })}
                    maxLength={4000}
                  />
                  <p className="quiet">
                    {t("earnings:page.acceptNewPay", {
                      defaultValue:
                        "{{name}} must accept the new pay. Until then the old pay stays.",
                      name: name,
                    })}
                  </p>
                </>
              )}
              {mode === "accept" && (
                // The work and pay terms being accepted, in the consent box (§6.9).
                <ConsentCheckbox
                  name="confirm_pay"
                  checked={agree}
                  onChange={(value) => {
                    setAgree(value);
                    setConsentMissing(null);
                  }}
                  label={t("earnings:sentences.iAcceptForThisWork", {
                    defaultValue: "I accept {{amount}} for this work.",
                    amount: formatMoney(item.agreement.net_minor),
                  })}
                  terms={
                    <p className="payment-policy">{item.agreement.terms}</p>
                  }
                  termsTitle={t("earnings:page.termsTitle", {
                    defaultValue: "Terms for this pay",
                  })}
                  version={String(item.agreement.revision)}
                  date={item.agreement.created_at}
                  binding={JSON.stringify([
                    item.agreement.id,
                    item.agreement.revision,
                    item.agreement.net_minor,
                    item.version,
                  ])}
                />
              )}
              {mode !== "accept" && (
                <Text
                  name="reason"
                  label={
                    admin
                      ? mode === "proposals"
                        ? t("earnings:copy.whyTheBoosterSeesThis", {
                            defaultValue: "Why (the booster sees this)",
                          })
                        : t("earnings:copy.why", { defaultValue: "Why" })
                      : t("earnings:copy.whyOptionalStaffSeeThis", {
                          defaultValue: "Why (optional, staff see this)",
                        })
                  }
                  multiline
                  value={reason}
                  change={setReason}
                  help={
                    admin
                      ? t("earnings:copy.atLeast10Characters", {
                          defaultValue: "At least 10 characters.",
                        })
                      : ""
                  }
                  maxLength={2000}
                />
              )}
              {mode === "proposals" && (
                <Text
                  name="evidence"
                  label={t("page.staffNote", { defaultValue: "Staff note" })}
                  multiline
                  value={evidence}
                  change={setEvidence}
                  maxLength={2000}
                  help={
                    replacesAccepted
                      ? t(
                          "earnings:copy.requiredWhenChangingAcceptedPayAtLeast10CharactersOnlyStaffSeeThis",
                          {
                            defaultValue:
                              "Required when changing accepted pay. At least 10 characters. Only staff see this.",
                          },
                        )
                      : t("earnings:copy.optionalOnlyStaffSeeThis", {
                          defaultValue: "Optional. Only staff see this.",
                        })
                  }
                />
              )}
            </fieldset>
            <ErrorNotice error={error} />
            <div className="catalog-actions">
              <Action
                variant="primary"
                disabled={stale}
                onClick={() => void submit()}
                busy={busy}
                busyLabel={t("earnings:copy.saving", {
                  defaultValue: "Saving…",
                })}
              >
                {labels.get(mode)}
              </Action>
              <Action
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setMode("");
                }}
              >
                {t("page.back", { defaultValue: "Back" })}
              </Action>
            </div>
          </fieldset>
        </ActionFields>
      )}
      {paying && (
        <ReleaseDialog
          item={item}
          reload={reload}
          close={() => {
            setPaying(false);
          }}
        />
      )}
    </section>
  );
}

function WithdrawOffer({
  item,
  reload,
}: {
  item: Earnings;
  reload: () => void;
}) {
  const { t } = useI18n("earnings");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  return (
    <div className="catalog-actions">
      <ErrorNotice error={error} />
      <Action
        variant="secondary"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          setError(null);
          post(
            prefix(true) + "/" + item.id + "/cancel",
            {
              version: item.version,
              agreement_id: item.agreement.id,
              reason: t(
                "earnings:copy.theOrderEndedBeforeTheBoosterAcceptedPay",
                {
                  defaultValue:
                    "The order ended before the booster accepted pay.",
                },
              ),
            },
            earningsSchema,
          )
            .then(reload)
            .catch((cause: unknown) => {
              setError(cause);
            })
            .finally(() => {
              setBusy(false);
            });
        }}
      >
        {t("page.withdrawOffer", { defaultValue: "Withdraw offer" })}
      </Action>
    </div>
  );
}

/** The booster's own agreement; staff use StaffAgreement (#570). */
export function EarningsDetail() {
  const { t, i18n, locale, formatMoney } = useI18n("earnings");
  const id = useParams().id ?? "";
  const resource = useResource(prefix(false) + "/" + id, earningsSchema);
  const item = resource.data;
  const timeZone = useTimeZone();
  const status = item ? payStatus(item, false, timeZone, t, locale) : null;
  const when = (value: string | null | undefined) =>
    value
      ? formatDate(value, { style: "date", timeZone, locale })
      : t("earnings:copy.notYet", { defaultValue: "Not yet" });
  return (
    <section className="catalog-section wallet-admin earnings-detail">
      <div className="earnings-utilities">
        <RecordReturn to="/booster/earnings">
          <Icon name="arrow-left" directional />
          {t("earnings:page.backBooster", { defaultValue: "Your earnings" })}
        </RecordReturn>
        <button
          type="button"
          className="text-button"
          disabled={resource.loading}
          onClick={resource.reload}
        >
          {t("page.refresh", { defaultValue: "Refresh" })}
        </button>
      </div>
      <ErrorNotice error={resource.error} />
      {resource.loading && !item && (
        <p role="status">
          {t("page.loadingPay", { defaultValue: "Loading pay…" })}
        </p>
      )}
      {item && status && !resource.error && (
        <>
          <h2>
            {serviceTitle(item, t)}
            {separator}
            {item.game}
          </h2>
          {item.rank_route && (
            <p className="earnings-route">
              {routeLine(item.rank_route, locale)}
            </p>
          )}
          <p className="earnings-sub">
            {t("earnings:page.orderReference", {
              defaultValue: "Order {{id}}",
              id: item.order_id.slice(0, 8),
            })}
          </p>
          {item.final ? (
            <FinalPayOutcome item={item} />
          ) : (
            <div className="earnings-status">
              <p
                className="order-turn-chip"
                data-mine={status.chip === "Your turn" || undefined}
              >
                {payChip(status.chip, t)}
              </p>
              <p role="status">{status.line}</p>
            </div>
          )}
          {!item.released && (
            <AgreementActions
              key={item.id + ":" + String(item.version)}
              item={item}
              admin={false}
              reload={resource.reload}
            />
          )}
          <dl className="earnings-status-facts">
            <div>
              <dt>
                {item.final
                  ? t("earnings:copy.finalPay", { defaultValue: "Final pay" })
                  : t("earnings:copy.agreedPay", {
                      defaultValue: "Agreed pay",
                    })}
              </dt>
              <dd>
                <span className="money">
                  {formatMoney(agreedPay(item) || item.agreement.net_minor)}
                </span>
                {item.final && item.final_from_minor && (
                  <small>
                    {" "}
                    <Trans
                      i18n={i18n}
                      t={t}
                      i18nKey="earnings:page.agreedParenthesis"
                      defaults="(agreed <money>{{amount}}</money>)"
                      values={{ amount: formatMoney(item.final_from_minor) }}
                      components={{ money: <span className="money" /> }}
                    />
                  </small>
                )}
              </dd>
            </div>
            <div>
              <dt>{t("page.paidOut", { defaultValue: "Paid out" })}</dt>
              <dd>
                {item.released ? (
                  <span className="money">
                    {formatMoney(item.released.net_minor)}
                  </span>
                ) : (
                  t("earnings:copy.notYet", { defaultValue: "Not yet" })
                )}
              </dd>
            </div>
            <div>
              <dt>{t("page.orderStatus", { defaultValue: "Order status" })}</dt>
              <dd>{orderStateLabel(item.order_state, t)}</dd>
            </div>
            <div>
              <dt>{t("page.acceptedOn", { defaultValue: "Accepted on" })}</dt>
              <dd>
                {when(
                  item.accepted_agreement?.accepted_at ??
                    item.agreement.accepted_at,
                )}
              </dd>
            </div>
          </dl>
          {item.agreement.state === "declined" && (
            <p className="earnings-declined">{declinedLine(item, false, t)}</p>
          )}
          <Disclosure
            key={`terms:${String(item.agreement.state === "proposed")}`}
            className="earnings-disclosure"
            defaultOpen={item.agreement.state === "proposed"}
            summary={t("earnings:copy.workAndPayTerms", {
              defaultValue: "Work and pay terms",
            })}
          >
            <p className="payment-policy">
              {(item.accepted_agreement ?? item.agreement).terms}
            </p>
            {item.accepted_agreement &&
              item.agreement.id !== item.accepted_agreement.id && (
                <>
                  <h3>
                    <Trans
                      i18n={i18n}
                      t={t}
                      i18nKey="earnings:page.newOffer"
                      defaults="New offer · <money>{{amount}}</money>"
                      values={{ amount: formatMoney(item.agreement.net_minor) }}
                      components={{ money: <span className="money" /> }}
                    />
                  </h3>
                  <p className="payment-policy">{item.agreement.terms}</p>
                </>
              )}
          </Disclosure>
          <Disclosure
            className="earnings-disclosure"
            summary={t("earnings:copy.history", { defaultValue: "History" })}
          >
            <p className="quiet">
              {t("earnings:page.reference", {
                defaultValue: "Reference {{id}}",
                id: item.id,
              })}
            </p>
            <AgreementHistory
              key={item.id + ":" + String(item.version)}
              endpoint={prefix(false) + "/" + item.id}
              agreements={item.agreements}
              next={item.agreements_next}
            />
            {item.history.map((event) => (
              <article className="wallet-record" key={event.id}>
                <strong>{historyLabel(event.action, false, t)}</strong>
                <p dir="auto">
                  {eventNote("pay", event.action, event.detail, t, locale)}
                </p>
                <time dateTime={event.created_at}>
                  <LocalTime value={event.created_at} />
                </time>
              </article>
            ))}
          </Disclosure>
        </>
      )}
    </section>
  );
}

export function payChip(chip: string, t: Translator): string {
  return (
    new Map([
      ["Done", t("earnings:payChip.done", { defaultValue: "Done" })],
      ["Waiting", t("earnings:payChip.waiting", { defaultValue: "Waiting" })],
      [
        "Your turn",
        t("earnings:payChip.yourTurn", { defaultValue: "Your turn" }),
      ],
      [
        "Booster's turn",
        t("earnings:payChip.boosterTurn", { defaultValue: "Booster's turn" }),
      ],
      [
        "Owner's turn",
        t("earnings:payChip.ownerTurn", { defaultValue: "Owner's turn" }),
      ],
    ]).get(chip) ?? chip
  );
}
