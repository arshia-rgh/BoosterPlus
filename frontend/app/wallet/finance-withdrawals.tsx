/**
 * Finance › Withdrawals (AdmFinWithdrawals board): the manual withdrawal
 * queue as one card with a ledger table, and the selected request's review
 * card under it. Withdrawals stay manual and proof-backed: a staff member
 * claims a request, sends USDT outside PLAYORA, then records the hash and
 * time. Only the claimer sees the receiving address (owner, card #570 Q4).
 */
import { useContext, useEffect, useRef, useState } from "react";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Link, useSearchParams } from "../portal-router";
import { APIError, get, post } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { MoneyPage } from "../identity/shown-user";
import { useResource } from "../orders/resource";
import { Check, ErrorNotice, Text } from "../catalog/controls";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { LocalTime } from "../ui/local-time";
import { Note } from "../ui/note";
import { Dialog } from "../ui/primitives/dialog";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { CardHead, Pill, StaffFilters } from "../admin/staff-page";
import type { ListTone } from "../ui/list-rows";
import { z } from "../validation";
import { financeViewLink } from "../payments/finance-views";
import { usd, withdrawalSchema, type Withdrawal } from "./model";
import { moneyText } from "./presentation";
import "../payments/finance.css";
import { Button } from "../ui/primitives";

const queueSchema = z.object({
  withdrawals: z.array(withdrawalSchema),
  next: z.string().optional(),
});
const hashPattern = /^0x[\da-fA-F]{64}$/;

// English fallbacks for finance.withdrawalState.<word>.
const stateDefaults = new Map([
  ["awaitingStaff", "Awaiting staff"],
  ["processing", "Processing"],
  ["claimed", "Claimed"],
  ["sent", "Sent"],
  ["failed", "Failed"],
]);
/** The status filter's URL value; no value is the board's "Awaiting staff". */
const statusFilters = [
  "pending",
  "all",
  "mine",
  "processing",
  "completed",
  "failed",
] as const;

function status(item: Withdrawal, mine: boolean): [ListTone, string] {
  switch (item.state) {
    case "pending":
      return ["action", "awaitingStaff"];
    case "processing":
      return ["working", mine ? "processing" : "claimed"];
    case "completed":
      return ["closed", "sent"];
    default:
      return ["problem", "failed"];
  }
}

// A format sample of a BNB Smart Chain hash, the same in every language.
const hashSample = "0x…";
export function WithdrawalQueue() {
  const [params] = useSearchParams();
  return <WithdrawalQueueView key={params.toString()} />;
}

function WithdrawalQueueView() {
  const { t, i18n, locale, formatNumber } = useI18n("wallet");
  const identity = useContext(AuthorizedIdentity)?.session.user;
  const staff = identity?.id ?? "";
  const owner = identity?.role === "owner";
  const [params, setParams] = useSearchParams();
  const cursor = params.get("after") ?? "";
  const portal = params.get("portal") === "booster" ? "booster" : "customer";
  const requested = params.get("state") ?? "";
  const filter = (statusFilters as readonly string[]).includes(requested)
    ? requested
    : "pending";
  const deepLink = params.get("withdrawal") ?? "";
  const [selected, setSelected] = useState(deepLink);
  const review = useRef<HTMLHeadingElement>(null);
  function update(values: Record<string, string>) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      next.delete("withdrawal");
      if (!("after" in values)) next.delete("after");
      return next;
    });
  }
  const queue = useResource(
    "/admin/finance/withdrawals?" +
      new URLSearchParams({
        after: cursor,
        person_portal: portal,
        state: ["all", "mine"].includes(filter) ? "" : filter,
        assigned: filter === "mine" ? "me" : "",
        user_id: params.get("user_id") ?? "",
        withdrawal: deepLink,
      }).toString(),
    queueSchema,
  );
  const rows = queue.data?.withdrawals ?? [];
  // The server's answer to this page's last action: a claimed or finished
  // request stays under review even when the status filter now hides it.
  const [pinned, setPinned] = useState<Withdrawal | null>(null);
  const current =
    rows.find((item) => item.id === selected) ??
    (pinned?.id === selected ? pinned : undefined);
  // Refresh also re-reads a pinned request: the queue's filter may hide it,
  // but `?withdrawal=` returns it in any state (#570 review round 2).
  // Only the newest re-read applies: an older answer may predate a takeover
  // (engineer round 6). `id` is the request being read while the copy is cleared.
  const reads = useRef({ count: 0, id: "" });
  function readPinned(id: string, update: (item: Withdrawal) => void) {
    const count = ++reads.current.count;
    reads.current.id = id;
    const latest = () => count === reads.current.count;
    get(
      "/admin/finance/withdrawals?" +
        new URLSearchParams({
          person_portal: portal,
          withdrawal: id,
        }).toString(),
      queueSchema,
    ).then(
      (fresh) => {
        if (!latest()) return;
        reads.current.id = "";
        const item = fresh.withdrawals.find((row) => row.id === id);
        if (item) update(item);
      },
      () => {
        // The queue reload shows a failure; the review stays closed until a read succeeds.
        if (latest()) reads.current.id = "";
      },
    );
  }
  function refresh() {
    queue.reload();
    const id = pinned?.id ?? reads.current.id;
    if (!id) return;
    // Drop the copy first: after a takeover it still holds the address and
    // the claimer's controls, which the server no longer gives this staff
    // member (security round 4). A newer action's answer wins over the read.
    setPinned(null);
    readPinned(id, (item) => {
      setPinned((last) => last ?? item);
    });
  }
  // After a failed decision the review stays open with its error and
  // verification link while the request is re-read (security round 5). A
  // takeover answers payment_conflict only once the factor is fresh; any
  // other error lands here, and the server's forClaimer answer then replaces
  // the claimer view (security round 6).
  function retry() {
    queue.reload();
    const before = pinned;
    if (!before) return;
    readPinned(before.id, (item) => {
      setPinned((last) => (last === before ? item : last));
    });
  }
  const heads = [
    t("finance.requestColumn", { defaultValue: "Request" }),
    t("finance.walletColumn", { defaultValue: "Wallet" }),
    t("finance.amountColumn", { defaultValue: "Amount" }),
    t("finance.statusColumn", { defaultValue: "Status" }),
    t("finance.assignmentColumn", { defaultValue: "Assignment" }),
  ];
  const held = rows
    .filter((item) => item.state === "pending" || item.state === "processing")
    .reduce((total, item) => total + BigInt(item.amount_minor), 0n)
    .toString();
  const kpi = (label: string, value: string, money = false) => (
    <div className="staff-kpi">
      <span className="staff-kpi-label">{label}</span>
      <span
        className={money ? "staff-kpi-value staff-money" : "staff-kpi-value"}
      >
        {value}
      </span>
    </div>
  );
  const ready = !!queue.data && !queue.error;
  return (
    <>
      <MoneyPage />
      <section
        className="ui-card finance-card"
        aria-labelledby="finance-withdrawals-heading"
      >
        <CardHead
          id="finance-withdrawals-heading"
          title={t("finance.manualWithdrawals", {
            defaultValue: "Manual withdrawals",
          })}
          note={t("finance.claimARequestBeforeSendingFundsOne", {
            defaultValue:
              "Claim a request before sending funds. One staff member handles the transfer and records its proof.",
          })}
        />
        {deepLink && (
          <Note tone="info">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="finance.showingTheSelectedWithdrawal"
              defaults="Showing the selected withdrawal. <link/>"
              components={{
                link: (
                  <Link to={financeViewLink("withdrawals", params, { portal })}>
                    {t("finance.viewAllWithdrawals", {
                      defaultValue: "View all {{portal}} withdrawals",
                      portal:
                        portal === "booster"
                          ? t("finance.booster", { defaultValue: "booster" })
                          : t("finance.customerNoun", {
                              defaultValue: "customer",
                            }),
                    })}
                  </Link>
                ),
              }}
            />
          </Note>
        )}
        <div className="finance-toolbar">
          <SegmentedControl
            label={t("finance.withdrawalWallets", {
              defaultValue: "Withdrawal wallets",
            })}
            value={portal}
            options={[
              {
                value: "customer",
                label: t("finance.customerWithdrawals", {
                  defaultValue: "Customer withdrawals",
                }),
              },
              {
                value: "booster",
                label: t("finance.boosterWithdrawals", {
                  defaultValue: "Booster withdrawals",
                }),
              },
            ]}
            onChange={(value) => {
              update({ portal: value === "booster" ? "booster" : "" });
            }}
          />
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            data-size="sm"
            disabled={queue.loading}
            onClick={refresh}
          >
            {t("finance.refreshWithdrawalQueue", {
              defaultValue: "Refresh withdrawal queue",
            })}
          </button>
        </div>
        <div className="staff-kpis">
          {kpi(
            t("finance.requestsOnThisPage", {
              defaultValue: "Requests on this page",
            }),
            ready ? formatNumber(rows.length) : "—",
          )}
          {kpi(
            t("finance.awaitingStaffOnThisPage", {
              defaultValue: "Awaiting staff on this page",
            }),
            ready
              ? formatNumber(
                  rows.filter((item) => item.state === "pending").length,
                )
              : "—",
          )}
          {kpi(
            t("finance.cashHeldOnThisPage", {
              defaultValue: "Cash held on this page",
            }),
            ready ? usd(held, locale) : "—",
            true,
          )}
        </div>
        <div className="finance-filters">
          <StaffFilters
            label={t("finance.filterWithdrawals", {
              defaultValue: "Filter withdrawals",
            })}
            search={{
              key: "user_id",
              id: true,
              label: t("finance.personID", { defaultValue: "Person ID" }),
              placeholder: t("finance.fullPersonID", {
                defaultValue: "Full person ID",
              }),
              value: params.get("user_id") ?? "",
            }}
            selects={[
              {
                key: "state",
                label: t("finance.withdrawalStatus", {
                  defaultValue: "Withdrawal status",
                }),
                // A deep link shows its one request in any state (the server
                // ignores the status filter), so the filter says so.
                value: deepLink ? "all" : filter,
                options: [
                  [
                    "pending",
                    t("finance.awaitingStaff", {
                      defaultValue: "Awaiting staff",
                    }),
                  ],
                  [
                    "all",
                    t("finance.allStatuses", { defaultValue: "All statuses" }),
                  ],
                  [
                    "mine",
                    t("finance.assignedToYou", {
                      defaultValue: "Assigned to you",
                    }),
                  ],
                  [
                    "processing",
                    t("finance.claimedProcessing", {
                      defaultValue: "Claimed / processing",
                    }),
                  ],
                  ["completed", t("finance.sent", { defaultValue: "Sent" })],
                  [
                    "failed",
                    t("finance.failedHoldReleased2", {
                      defaultValue: "Failed / hold released",
                    }),
                  ],
                ],
              },
            ]}
            apply={(key, value) => {
              update({
                [key]: key === "state" && value === "pending" ? "" : value,
              });
            }}
          />
        </div>
        {queue.error ? (
          <RegionError
            error={queue.error}
            message={t("finance.withdrawalsCouldNotLoad", {
              defaultValue: "We couldn't load the withdrawal requests.",
            })}
            retry={refresh}
            busy={queue.loading}
          />
        ) : !queue.data ? (
          <p className="staff-panel-line finance-loading" role="status">
            <Icon name="hourglass-medium" />
            <span>
              {t("finance.loadingWithdrawalRequests", {
                defaultValue: "Loading withdrawal requests…",
              })}
            </span>
          </p>
        ) : (
          <>
            {!rows.length ? (
              <div className="staff-panel-line finance-empty">
                <p>
                  {/* An empty later page says nothing about the first one. */}
                  {filter === "pending" && !deepLink && !cursor
                    ? t("finance.noRequestsAwaitingStaff", {
                        defaultValue: "No requests awaiting staff.",
                      })
                    : t("finance.noWithdrawalRequests", {
                        defaultValue: "No withdrawal requests.",
                      })}
                </p>
                {filter !== "all" && !deepLink && (
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    data-size="sm"
                    onClick={() => {
                      update({ state: "all", after: "" });
                    }}
                  >
                    {t("finance.showAllStatuses", {
                      defaultValue: "Show all statuses",
                    })}
                  </button>
                )}
              </div>
            ) : (
              <>
                {queue.loading && (
                  <p role="status" className="visually-hidden">
                    {t("finance.checkingWithdrawalRequests", {
                      defaultValue: "Checking withdrawal requests…",
                    })}
                  </p>
                )}
                <div className="staff-table-wrap">
                  <table className="staff-t finance-t">
                    <caption className="visually-hidden">
                      {t("finance.manualWithdrawals", {
                        defaultValue: "Manual withdrawals",
                      })}
                    </caption>
                    <thead>
                      <tr>
                        {heads.map((head, index) => (
                          <th
                            key={head}
                            scope="col"
                            data-w={["19", "14", "13", "12", "26"].at(index)}
                            data-end={index === 2 ? "" : undefined}
                          >
                            {head}
                          </th>
                        ))}
                        <th scope="col" data-w="16" data-end="">
                          <span className="visually-hidden">
                            {t("finance.actionsColumn", {
                              defaultValue: "Actions",
                            })}
                          </span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((item) => {
                        const mine =
                          item.state === "processing" &&
                          item.claimed_by === staff;
                        const [tone, word] = status(item, mine);
                        return (
                          <tr
                            key={item.id}
                            aria-current={
                              item.id === selected ? "true" : undefined
                            }
                          >
                            <td data-label={heads[0]}>
                              <div className="finance-cell">
                                <span>
                                  {t("finance.requestLabel", {
                                    defaultValue: "Request",
                                  })}{" "}
                                  <bdi dir="ltr" className="staff-mono">
                                    {item.id.slice(0, 8)}
                                  </bdi>
                                </span>
                                <span className="staff-small staff-subtle">
                                  <Trans
                                    i18n={i18n}
                                    t={t}
                                    i18nKey="finance.requested"
                                    defaults="Requested <time/>"
                                    components={{
                                      time: (
                                        <LocalTime value={item.created_at} />
                                      ),
                                    }}
                                  />
                                </span>
                              </div>
                            </td>
                            <td data-label={heads[1]}>
                              <Link
                                to={`/admin/finance/wallets/${item.user_id}`}
                                aria-label={t("finance.walletOf", {
                                  defaultValue: "Wallet {{id}}",
                                  id: item.user_id.slice(0, 8),
                                })}
                              >
                                <bdi dir="ltr" className="staff-mono">
                                  {item.user_id.slice(0, 8)}
                                </bdi>
                              </Link>
                            </td>
                            <td data-label={heads[2]} data-end="">
                              <span className="staff-money">
                                {usd(item.amount_minor, locale)}
                              </span>
                            </td>
                            <td data-label={heads[3]}>
                              <Pill tone={tone}>
                                {t(`finance.withdrawalState.${word}`, {
                                  defaultValue: stateDefaults.get(word),
                                })}
                              </Pill>
                            </td>
                            <td data-label={heads[4]}>
                              <span className="staff-small">
                                <Assignment item={item} staff={staff} />
                              </span>
                            </td>
                            <td data-label="" data-end="">
                              <button
                                type="button"
                                className="btn"
                                data-variant="secondary"
                                data-size="sm"
                                aria-label={t("finance.reviewWithdrawal2", {
                                  defaultValue: "Review {{amount}} withdrawal",
                                  amount: usd(item.amount_minor, locale),
                                })}
                                // The panel exists only while a request is open.
                                aria-controls={
                                  current
                                    ? "finance-withdrawal-review"
                                    : undefined
                                }
                                onClick={() => {
                                  setSelected(item.id);
                                  // The review renders below; focus it once drawn.
                                  requestAnimationFrame(() => {
                                    review.current?.focus();
                                    review.current?.scrollIntoView({
                                      block: "start",
                                    });
                                  });
                                }}
                              >
                                {t("finance.review", {
                                  defaultValue: "Review",
                                })}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            {/* Kept on an empty later page so staff can return to the first. */}
            {(cursor || queue.data.next) && (
              <div className="staff-pager">
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  disabled={!cursor}
                  onClick={() => {
                    update({ after: "" });
                  }}
                >
                  <Icon name="arrow-left" size="sm" directional />
                  {t("finance.latestRequests", {
                    defaultValue: "Latest requests",
                  })}
                </button>
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  disabled={!queue.data.next}
                  onClick={() => {
                    update({ after: queue.data?.next ?? "" });
                  }}
                >
                  {t("finance.nextRequests", { defaultValue: "Next requests" })}
                  <Icon name="arrow-right" size="sm" directional />
                </button>
              </div>
            )}
          </>
        )}
      </section>
      {current && !queue.error && (
        <WithdrawalReview
          key={current.id}
          item={current}
          staff={staff}
          owner={owner}
          reload={refresh}
          retry={retry}
          saved={(item) => {
            setPinned(item);
            queue.reload();
          }}
          heading={review}
        />
      )}
    </>
  );
}

function Assignment({ item, staff }: { item: Withdrawal; staff: string }) {
  const { t } = useI18n("wallet");
  if (item.claimed_by && item.claimed_by === staff)
    return (
      <>{t("finance.assignedToYou", { defaultValue: "Assigned to you" })}</>
    );
  if (!item.claimed_by)
    return <>{t("finance.unassigned", { defaultValue: "Unassigned" })}</>;
  return (
    <>
      {t("finance.assignedTo", {
        defaultValue: "Assigned to {{person}}",
        person: item.claimed_by_name || item.claimed_by.slice(0, 8),
      })}
    </>
  );
}

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function CopyValue({
  value,
  label,
  copied,
  failed,
}: {
  value: string;
  label: string;
  copied: string;
  failed: string;
}) {
  const { t } = useI18n("wallet");
  const [message, setMessage] = useState("");
  return (
    <>
      <button
        type="button"
        className="btn"
        data-variant="quiet"
        data-size="sm"
        aria-label={label}
        onClick={() => {
          void navigator.clipboard.writeText(value).then(
            () => {
              setMessage(copied);
            },
            () => {
              setMessage(failed);
            },
          );
        }}
      >
        {t("finance.copy", { defaultValue: "Copy" })}
      </button>
      <span role="status" className="staff-small staff-muted">
        {message}
      </span>
    </>
  );
}

/** A paused wallet, why, and the way to it. */
function PauseNote({
  item,
  paused,
  title,
  refunded,
  other,
}: {
  item: Withdrawal;
  paused: NonNullable<Withdrawal["paused"]>;
  title: string;
  refunded: string;
  other: string;
}) {
  const { t } = useI18n("wallet");
  return (
    <Note tone="warning" title={title}>
      {moneyText(paused.refunds ? refunded : other)}
      <span className="finance-note-action">
        <Link
          to={`/admin/finance/wallets/${item.user_id}`}
          className="btn"
          data-variant="secondary"
          data-size="sm"
        >
          {t("paymentReview.openWallet", { defaultValue: "Open wallet" })}
        </Link>
      </span>
    </Note>
  );
}

/** Where the focus goes after a step, as selectors inside the review. */
const focusOn = {
  heading: "#finance-withdrawal-review-heading [tabindex]",
  firstField: ".finance-form :is(input, textarea)",
  firstWrong: "[aria-invalid=true]",
};
type Problems = Partial<
  Record<"hash" | "sentAt" | "reason" | "ownReason", string>
>;

function WithdrawalReview({
  item,
  staff,
  owner,
  reload,
  retry,
  saved,
  heading,
}: {
  item: Withdrawal;
  staff: string;
  owner: boolean;
  reload: () => void;
  retry: () => void;
  saved: (item: Withdrawal) => void;
  heading: React.RefObject<HTMLHeadingElement | null>;
}) {
  const { t, i18n, locale, formatMinor } = useI18n("wallet");
  const [mode, setMode] = useState<"completed" | "failed" | null>(null);
  const section = useRef<HTMLElement>(null);
  const [focus, setFocus] = useState({ at: "" });
  useEffect(() => {
    // The control that was used is gone, or a field needs attention.
    if (focus.at)
      section.current?.querySelector<HTMLElement>(focus.at)?.focus();
  }, [focus]);
  const [hash, setHash] = useState("");
  const [sentAt, setSentAt] = useState("");
  const [reason, setReason] = useState("");
  // Why the owner records a transfer although the wallet is paused.
  const [ownReason, setOwnReason] = useState("");
  const [problems, setProblems] = useState<Problems>({});
  const [error, setError] = useState<unknown>(null);
  const [changed, setChanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [takeover, setTakeover] = useState(false);
  // The request as it was when the server refused the transfer because the
  // wallet had been paused; the re-read request then says so itself.
  const [refused, setRefused] = useState<Withdrawal | null>(null);
  const refusal = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (refused) refusal.current?.focus();
  }, [refused]);
  const paused =
    item.paused ??
    (refused === item ? { refunds: 0, amount_minor: "0" } : undefined);
  const lock = useRef(false);
  const mine = item.state === "processing" && item.claimed_by === staff;
  const pending = item.state === "pending";
  // Nobody pays a paused wallet out; the owner may still record what had left.
  const stopped = item.state === "processing" ? paused : undefined;
  // A reloaded request is the fresh state the warning asked staff to review.
  const [shown, setShown] = useState(item);
  if (shown !== item) {
    setShown(item);
    setChanged(false);
    // A form that is no longer this person's closes; the hash an administrator
    // typed stays in the note, for the owner.
    if (mode === "completed" && !(stopped ? owner : mine)) {
      setMode(null);
      if (stopped && hash.trim()) setRefused(item);
    } else if (mode === "failed" && !mine && !pending) setMode(null);
  }
  const amount = usd(item.amount_minor, locale);
  const [, word] = status(item, mine);
  const stateWord = t(`finance.withdrawalState.${word}`, {
    defaultValue: stateDefaults.get(word),
  });
  async function update(decision: "claim" | "completed" | "failed") {
    if (lock.current) return;
    const sentTime = Date.parse(sentAt);
    const found: Problems = {};
    if (decision === "completed" && !hashPattern.test(hash))
      found.hash = t("finance.enterAValidTransactionHash", {
        defaultValue: "Enter a valid transaction hash.",
      });
    if (
      decision === "completed" &&
      (!Number.isFinite(sentTime) ||
        sentTime < Date.parse(item.created_at) ||
        sentTime > Date.now())
    )
      found.sentAt = t("finance.enterAValidTransferTime", {
        defaultValue: "Enter a valid transfer time.",
      });
    if (decision === "completed" && stopped && ownReason.trim().length < 10)
      found.ownReason = t("finance.enterAtLeast10Characters", {
        defaultValue: "Enter at least 10 characters.",
      });
    if (decision === "failed" && !reason.trim())
      found.reason = t("finance.enterAReason", {
        defaultValue: "Enter a reason.",
      });
    setProblems(found);
    if (Object.keys(found).length) {
      setFocus({ at: focusOn.firstWrong });
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    setRefused(null);
    try {
      const claim = decision === "claim";
      const result = await post(
        `/admin/finance/withdrawals/${item.id}/${claim ? "claim" : "decision"}`,
        claim
          ? {}
          : {
              state: decision,
              transaction_hash: decision === "completed" ? hash : "",
              reason:
                decision === "failed"
                  ? reason.trim()
                  : stopped
                    ? ownReason.trim()
                    : "",
              confirm: true,
              ...(decision === "completed"
                ? { sent_at: new Date(sentTime).toISOString() }
                : {}),
            },
        withdrawalSchema,
      );
      setMode(null);
      setFocus({ at: focusOn.heading });
      saved(result);
    } catch (cause) {
      // A request another staff member changed waits for an explicit
      // refresh (board "Changed"); anything else re-reads it in place.
      if (cause instanceof APIError && cause.code === "payment_conflict")
        setChanged(true);
      else if (
        decision === "completed" &&
        cause instanceof APIError &&
        cause.code === "wallet_frozen"
      ) {
        // Paused while the form was open: the owner stays and adds a reason.
        if (!owner) setMode(null);
        setRefused(item);
        retry();
      } else {
        setError(cause);
        retry();
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const open = (next: "completed" | "failed") => {
    setMode(next);
    // A new record form is a new try.
    if (next === "completed") setRefused(null);
    setProblems({});
    setFocus({ at: focusOn.firstField });
  };
  const back = () => {
    setMode(null);
    setFocus({ at: `[data-opens=${mode ?? ""}]` });
  };
  const actions = (primary: React.ReactNode, failLabel = true) => (
    <div className="finance-actions">
      {primary}
      {failLabel && (
        <button
          type="button"
          className="btn"
          data-variant="danger"
          data-opens="failed"
          disabled={busy}
          onClick={() => {
            open("failed");
          }}
        >
          {t("finance.failAndReleaseHold", {
            defaultValue: "Fail and release hold",
          })}
        </button>
      )}
    </div>
  );
  // In the open form it stands under the title, next to its fields.
  const refusalNote = refused && stopped && (
    <div ref={refusal} tabIndex={-1}>
      <Note
        tone="danger"
        title={t("pausedWithdrawal.nothingRecorded", {
          defaultValue: "Nothing was recorded.",
        })}
      >
        {owner
          ? t("pausedWithdrawal.addReason", {
              defaultValue:
                "The wallet was paused while the form was open. Don't send this money now. If it has already left, add your reason and confirm again.",
            })
          : t("pausedWithdrawal.giveOwner", {
              defaultValue:
                "The wallet was paused while the form was open. If you already sent the money, give the owner this transaction hash and the time it was sent.",
            })}
        {!owner && (
          <>
            <span className="finance-refused-line">
              <bdi dir="ltr" className="staff-mono finance-hash">
                {hash}
              </bdi>
              <CopyValue
                value={hash}
                label={t("pausedWithdrawal.copyHash", {
                  defaultValue: "Copy transaction hash",
                })}
                copied={t("pausedWithdrawal.hashCopied", {
                  defaultValue: "Transaction hash copied.",
                })}
                failed={t("pausedWithdrawal.hashCopyFailed", {
                  defaultValue: "Copy unavailable. Select the hash instead.",
                })}
              />
            </span>
            {Number.isFinite(Date.parse(sentAt)) && (
              <span className="finance-review-arrived">
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="pausedWithdrawal.sentAt"
                  defaults="Sent <time/>"
                  components={{
                    time: <LocalTime value={new Date(sentAt).toISOString()} />,
                  }}
                />
              </span>
            )}
          </>
        )}
      </Note>
    </div>
  );
  return (
    <>
      <section
        ref={section}
        id="finance-withdrawal-review"
        className="ui-card finance-card"
        aria-labelledby="finance-withdrawal-review-heading"
      >
        <CardHead
          id="finance-withdrawal-review-heading"
          title={
            <span ref={heading} tabIndex={-1}>
              {t("finance.reviewWithdrawal2", {
                defaultValue: "Review {{amount}} withdrawal",
                amount,
              })}
            </span>
          }
        />
        {stopped && !changed && (
          <PauseNote
            item={item}
            paused={stopped}
            title={t("pausedWithdrawal.dontSend", {
              defaultValue: "Don't send this money. The wallet is paused.",
            })}
            refunded={
              stopped.refunds > 1
                ? t("pausedWithdrawal.whySeveral", {
                    defaultValue:
                      "NOWPayments refunded several top-ups after they were credited. {{value}} still has to be taken back.",
                    value: usd(stopped.amount_minor, locale),
                  })
                : t("pausedWithdrawal.why", {
                    defaultValue:
                      "NOWPayments refunded a top-up after it was credited. {{value}} still has to be taken back.",
                    value: usd(stopped.amount_minor, locale),
                  })
            }
            other={t("person.spendingAndWithdrawalsPausedForFinanceReview", {
              defaultValue:
                "Spending and withdrawals paused for Finance review.",
            })}
          />
        )}
        {changed ? (
          <Note
            tone="warning"
            action={
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                data-size="sm"
                onClick={reload}
              >
                {t("finance.refreshWithdrawalQueue", {
                  defaultValue: "Refresh withdrawal queue",
                })}
              </button>
            }
          >
            {t("finance.thisRequestChangedReviewTheCurrentStatus", {
              defaultValue:
                "This request changed. Review the current status before acting.",
            })}
          </Note>
        ) : (
          <>
            <dl className="finance-facts">
              <Fact
                label={t("finance.walletHolder", {
                  defaultValue: "Wallet holder",
                })}
              >
                <Link to={`/admin/finance/wallets/${item.user_id}`}>
                  {item.person?.display_name ||
                    item.person?.email ||
                    t("finance.wallet", {
                      defaultValue: "Wallet {{userId}}",
                      userId: item.user_id.slice(0, 8),
                    })}
                </Link>
                {item.person && (
                  <span className="staff-small staff-subtle">
                    {" · "}
                    {item.person.portal === "booster"
                      ? t("finance.boosterPortal", { defaultValue: "Booster" })
                      : t("finance.customerPortal", {
                          defaultValue: "Customer",
                        })}
                  </span>
                )}
              </Fact>
              <Fact
                label={t("finance.requestColumn", { defaultValue: "Request" })}
              >
                <bdi dir="ltr" className="staff-mono">
                  {item.id.slice(0, 8)}
                </bdi>
                {" · "}
                {stateWord}
              </Fact>
              <Fact
                label={t("finance.amountColumn", { defaultValue: "Amount" })}
              >
                {/* Currency first, as DESIGN §2.4 writes amounts. */}
                <bdi dir="ltr" className="staff-money">
                  {t("finance.uSDT", {
                    defaultValue: "USDT {{value}}",
                    value: formatMinor(item.amount_minor),
                  })}
                </bdi>{" "}
                <span className="staff-small staff-subtle">
                  {t("finance.onBNBSmartChain", {
                    defaultValue: "on BNB Smart Chain",
                  })}
                </span>
              </Fact>
              {(pending || item.state === "processing") && (
                <Fact
                  label={t("finance.cashHeld", { defaultValue: "Cash held" })}
                >
                  <span className="staff-money">{amount}</span>
                </Fact>
              )}
              <Fact
                label={t("finance.requestedLabel", {
                  defaultValue: "Requested",
                })}
              >
                <LocalTime value={item.created_at} />
              </Fact>
              {item.claimed_by && !mine && (
                <Fact
                  label={t("finance.assignmentColumn", {
                    defaultValue: "Assignment",
                  })}
                >
                  <Assignment item={item} staff={staff} />
                </Fact>
              )}
              {mine && (
                <Fact
                  label={t("finance.receivingAddressLabel", {
                    defaultValue: "Receiving address",
                  })}
                >
                  <span className="finance-address">
                    <bdi dir="ltr" className="staff-mono">
                      {item.address}
                    </bdi>
                    {!paused && (
                      <CopyValue
                        value={item.address}
                        label={t("finance.copyReceivingAddress", {
                          defaultValue: "Copy receiving address",
                        })}
                        copied={t("finance.receivingAddressCopied", {
                          defaultValue: "Receiving address copied.",
                        })}
                        failed={t("finance.copyUnavailableSelectTheAddress", {
                          defaultValue:
                            "Copy unavailable. Select the address instead.",
                        })}
                      />
                    )}
                  </span>
                </Fact>
              )}
              {item.state === "failed" && item.reason && (
                <Fact
                  label={t("finance.reasonShownToTheWalletHolder", {
                    defaultValue: "Reason shown to the wallet holder",
                  })}
                >
                  {item.reason}
                </Fact>
              )}
            </dl>
            <hr className="finance-rule" />
            <ErrorNotice error={error} />
            {/* The owner's version speaks about the record form only. */}
            {!owner && refusalNote}
            {mine && !mode && stopped && (
              <>
                <p className="finance-claimed">
                  <Pill tone="done">
                    {t("finance.assignedToYou", {
                      defaultValue: "Assigned to you",
                    })}
                  </Pill>
                </p>
                <p className="staff-small">
                  {stopped.refunds
                    ? t("pausedWithdrawal.release", {
                        defaultValue:
                          "Not sent? Release the hold. Then the refund can be taken back from the wallet.",
                      })
                    : t("pausedWithdrawal.releaseStays", {
                        defaultValue:
                          "Not sent? Release the hold. The wallet stays paused.",
                      })}
                </p>
                {actions(null)}
              </>
            )}
            {stopped && !mode && !owner && !refused && (
              <p className="staff-small">
                {t("pausedWithdrawal.onlyOwner", {
                  defaultValue:
                    "Already sent? Only the owner can record it. Give the owner the transaction hash and the time it was sent.",
                })}
              </p>
            )}
            {stopped && !mode && owner && (
              <div className="finance-panel">
                <p className="finance-claimed">
                  <Pill tone="closed">
                    {t("finance.ownerRole", { defaultValue: "Owner" })}
                  </Pill>
                  <strong>
                    {t("pausedWithdrawal.record", {
                      defaultValue: "Record a transfer that was already sent",
                    })}
                  </strong>
                </p>
                <p className="staff-small staff-muted">
                  {t("pausedWithdrawal.recordAbout", {
                    defaultValue:
                      "Only if the money has already left. PLAYORA may have lost it, so a written reason is needed. The wallet stays paused.",
                  })}
                </p>
                <div className="finance-actions">
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    data-opens="completed"
                    onClick={() => {
                      open("completed");
                    }}
                  >
                    {t("pausedWithdrawal.recordSent", {
                      defaultValue: "Record sent transfer",
                    })}
                  </button>
                </div>
              </div>
            )}
            {mine && !mode && !stopped && (
              <>
                <p className="finance-claimed">
                  <Pill tone="done">
                    {t("finance.assignedToYou", {
                      defaultValue: "Assigned to you",
                    })}
                  </Pill>
                  <span className="staff-small staff-muted">
                    {t("finance.sendUSDTOutsidePLAYORAThenRecord", {
                      defaultValue:
                        "Send USDT on BNB Smart Chain outside PLAYORA, then record the transfer.",
                    })}
                  </span>
                </p>
                <Note tone="info">
                  {t("finance.sendExactlyUSDT", {
                    defaultValue:
                      "Send exactly {{value}} USDT. PLAYORA covers the network fee. Check your transfer history before sending.",
                    value: formatMinor(item.amount_minor),
                  })}
                </Note>
                {actions(
                  <button
                    type="button"
                    className="btn"
                    data-variant="primary"
                    data-opens="completed"
                    disabled={busy}
                    onClick={() => {
                      open("completed");
                    }}
                  >
                    {t("finance.recordCompletedTransfer", {
                      defaultValue: "Record completed transfer",
                    })}
                  </button>,
                )}
              </>
            )}
            {pending &&
              !mode &&
              actions(
                <Button
                  type="button"
                  className="btn"
                  busy={busy}
                  busyLabel={t("finance.saving", { defaultValue: "Saving…" })}
                  onClick={() => void update("claim")}
                >
                  {t("finance.claimForManualTransfer", {
                    defaultValue: "Claim for manual transfer",
                  })}
                </Button>,
              )}
            {mode === "completed" && (
              <fieldset className="finance-form">
                <legend
                  className={stopped ? "finance-form-title" : "visually-hidden"}
                >
                  {t("finance.recordATransferAlreadySent", {
                    defaultValue: "Record a transfer already sent",
                  })}
                </legend>
                {refusalNote}
                {stopped && !refused && (
                  <p className="staff-small">
                    {t("pausedWithdrawal.recordOnlyIfLeft", {
                      defaultValue:
                        "Don't send this money now. Record it only if it has already left.",
                    })}
                  </p>
                )}
                <fieldset className="busy-fields" disabled={busy}>
                  <Text
                    label={t("finance.bNBSmartChainTransactionHash", {
                      defaultValue: "BNB Smart Chain transaction hash",
                    })}
                    name="transaction_hash"
                    dir="ltr"
                    placeholder={hashSample}
                    value={hash}
                    change={setHash}
                    autoComplete="off"
                    help={t("finance.enterTheFullBNBSmartChainTransaction", {
                      defaultValue:
                        "Enter the full BNB Smart Chain transaction hash, starting with 0x and followed by 64 hexadecimal characters.",
                    })}
                    error={problems.hash}
                  />
                  <Text
                    label={t("finance.timeTheTransferWasSent", {
                      defaultValue: "Time the transfer was sent",
                    })}
                    name="sent_at"
                    type="datetime-local"
                    step={1}
                    value={sentAt}
                    change={setSentAt}
                    help={t("finance.enterLocalTimeInBounded", {
                      defaultValue:
                        "Enter local time in {{timeZone}}. It must be after the request was made and cannot be in the future.",
                      timeZone:
                        Intl.DateTimeFormat().resolvedOptions().timeZone,
                    })}
                    error={problems.sentAt}
                  />
                  {stopped && (
                    <Text
                      label={t("pausedWithdrawal.reason", {
                        defaultValue: "Why you record it",
                      })}
                      name="own_reason"
                      value={ownReason}
                      multiline
                      change={setOwnReason}
                      maxLength={2000}
                      help={t("paymentReview.reasonHelp", {
                        defaultValue:
                          "Only staff see this. At least 10 characters.",
                      })}
                      error={problems.ownReason}
                    />
                  )}
                </fieldset>
                <Note>
                  {moneyText(
                    stopped
                      ? t("pausedWithdrawal.completing", {
                          defaultValue:
                            "Completing records your external transfer and consumes the {{amount}} hold. The wallet stays paused.",
                          amount,
                        })
                      : t(
                          "finance.completingRecordsYourExternalTransferAndConsumes",
                          {
                            defaultValue:
                              "Completing records your external transfer and consumes the {{amount}} hold.",
                            amount,
                          },
                        ),
                  )}
                </Note>
                <div className="finance-actions">
                  <button
                    type="button"
                    className="btn"
                    data-variant="quiet"
                    disabled={busy}
                    onClick={back}
                  >
                    {t("finance.back", { defaultValue: "Back" })}
                  </button>
                  <Button
                    type="button"
                    className="btn"
                    busy={busy}
                    busyLabel={t("finance.saving", { defaultValue: "Saving…" })}
                    onClick={() => void update("completed")}
                  >
                    {t("finance.confirmCompletedTransfer", {
                      defaultValue: "Confirm completed transfer",
                    })}
                  </Button>
                </div>
              </fieldset>
            )}
            {mode === "failed" && (mine || pending) && (
              <fieldset className="finance-form">
                <legend className="visually-hidden">
                  {t("finance.releaseHeldFunds", {
                    defaultValue: "Release held funds",
                  })}
                </legend>
                <fieldset className="busy-fields" disabled={busy}>
                  <Text
                    label={t("finance.reasonShownToTheWalletHolder", {
                      defaultValue: "Reason shown to the wallet holder",
                    })}
                    name="reason"
                    value={reason}
                    multiline
                    change={setReason}
                    maxLength={2000}
                    help={t("finance.enterTheReasonTheWalletHolderShouldSee", {
                      defaultValue:
                        "Enter the reason the wallet holder should see.",
                    })}
                    error={problems.reason}
                  />
                </fieldset>
                <Note tone="warning">
                  {moneyText(
                    paused
                      ? t("pausedWithdrawal.confirmFailed", {
                          defaultValue:
                            "Confirm only if no funds were sent. {{amount}} goes back to available cash, but the wallet stays paused.",
                          amount,
                        })
                      : t("finance.confirmOnlyIfNoFundsWereSent", {
                          defaultValue:
                            "Confirm only if no funds were sent. This makes {{amount}} available to the wallet holder again.",
                          amount,
                        }),
                  )}
                </Note>
                <div className="finance-actions">
                  <button
                    type="button"
                    className="btn"
                    data-variant="quiet"
                    disabled={busy}
                    onClick={back}
                  >
                    {t("finance.back", { defaultValue: "Back" })}
                  </button>
                  <Button
                    className="btn"
                    onClick={() => void update("failed")}
                    variant="destructive"
                    busy={busy}
                    busyLabel={t("finance.saving", { defaultValue: "Saving…" })}
                  >
                    {t("finance.confirmFailureAndRelease", {
                      defaultValue: "Confirm failure and release",
                    })}
                  </Button>
                </div>
              </fieldset>
            )}
            {item.state === "completed" && (
              <>
                <Note tone="success">
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="finance.transferSentRecorded"
                    defaults="Transfer sent <time/>. Recorded transfer <hash/>."
                    components={{
                      time: item.sent_at ? (
                        <LocalTime value={item.sent_at} />
                      ) : (
                        <></>
                      ),
                      hash: (
                        <bdi dir="ltr" className="staff-mono finance-hash">
                          {item.transaction_hash}
                        </bdi>
                      ),
                    }}
                  />
                </Note>
                <p className="staff-small staff-subtle">
                  {t("finance.theWalletHolderSeesThisTransfer", {
                    defaultValue:
                      "The wallet holder sees this transfer and its hash in their withdrawal details.",
                  })}
                </p>
                {item.paused_record && (
                  <div className="finance-panel finance-review-record">
                    <strong className="staff-small">
                      {t("pausedWithdrawal.recordedPaused", {
                        defaultValue:
                          "Recorded by the owner while the wallet was paused",
                      })}
                    </strong>
                    <p className="staff-small">
                      <bdi>{item.paused_record.reason}</bdi>
                    </p>
                    <span className="staff-small staff-subtle">
                      <bdi>{item.paused_record.staff}</bdi>
                      {" · "}
                      <LocalTime value={item.paused_record.created_at} />
                    </span>
                  </div>
                )}
              </>
            )}
            {item.state === "failed" && (
              <Note>
                {t("finance.failedHoldReleasedReasonShown", {
                  defaultValue:
                    "Failed · hold released. The wallet holder sees your reason.",
                })}
              </Note>
            )}
            {paused && (item.paused_record ?? item.state === "failed") && (
              <PauseNote
                item={item}
                paused={paused}
                title={t("pausedWithdrawal.staysPaused", {
                  defaultValue: "The wallet stays paused.",
                })}
                refunded={t("pausedWithdrawal.left", {
                  defaultValue: "{{value}} still has to be taken back.",
                  value: usd(paused.amount_minor, locale),
                })}
                other={t("pausedWithdrawal.leftOther", {
                  defaultValue: "It is still paused for Finance review.",
                })}
              />
            )}
            {owner && item.state === "processing" && !mine && !mode && (
              <div className="finance-panel">
                <p className="finance-claimed">
                  <Pill tone="closed">
                    {t("finance.ownerRole", { defaultValue: "Owner" })}
                  </Pill>
                  <strong>
                    {t("finance.takeOverThisHeldRequest", {
                      defaultValue: "Take over this held request",
                    })}
                  </strong>
                </p>
                <p className="staff-small staff-muted">
                  {t("finance.availableOnlyIfTheAssignedStaffMember", {
                    defaultValue:
                      "Available only if the assigned staff member has lost access. Check for a transfer already sent, including any pending transaction. The requested funds stay held.",
                  })}
                </p>
                <div className="finance-actions">
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    onClick={() => {
                      setTakeover(true);
                    }}
                  >
                    {t("finance.reviewOwnerTakeover", {
                      defaultValue: "Review owner takeover",
                    })}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
      {takeover && (
        <TakeoverDialog
          item={item}
          saved={saved}
          close={() => {
            setTakeover(false);
          }}
        />
      )}
    </>
  );
}

function TakeoverDialog({
  item,
  saved,
  close,
}: {
  item: Withdrawal;
  saved: (item: Withdrawal) => void;
  close: () => void;
}) {
  const { t, i18n } = useI18n("wallet");
  const [reason, setReason] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [problems, setProblems] = useState<{ reason?: string; ack?: string }>(
    {},
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  async function confirm() {
    if (lock.current) return;
    const found: { reason?: string; ack?: string } = {};
    if (reason.trim().length < 10)
      found.reason = t("finance.enterAtLeast10Characters", {
        defaultValue: "Enter at least 10 characters.",
      });
    if (!reviewed)
      found.ack = t("ui:consentCheckbox.tickThisBoxToContinue", {
        defaultValue: "Tick this box to continue.",
      });
    setProblems(found);
    if (found.reason || found.ack) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await post(
        `/admin/finance/withdrawals/${item.id}/takeover`,
        { reason: reason.trim(), reviewed: true },
        withdrawalSchema,
      );
      close();
      saved(result);
    } catch (cause) {
      setError(cause);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Dialog
      size="md"
      money
      className="staff-dialog"
      title={t("finance.takeOverThisHeldRequest", {
        defaultValue: "Take over this held request",
      })}
      closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
      closeDisabled={busy}
      initialFocus="heading"
      returnFocus
      onCancel={() => {
        if (!busy) close();
      }}
    >
      <p className="finance-claimed">
        <Pill tone="closed">
          {t("finance.ownerRole", { defaultValue: "Owner" })}
        </Pill>
        <span className="staff-small staff-muted">
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="finance.requestAssignedTo"
            defaults="Request <id/> · Assigned to {{person}}"
            values={{
              person: item.claimed_by_name || item.claimed_by?.slice(0, 8),
            }}
            components={{
              id: (
                <bdi dir="ltr" className="staff-mono">
                  {item.id.slice(0, 8)}
                </bdi>
              ),
            }}
          />
        </span>
      </p>
      <p className="staff-muted">
        {t("finance.availableOnlyIfTheAssignedStaffMember", {
          defaultValue:
            "Available only if the assigned staff member has lost access. Check for a transfer already sent, including any pending transaction. The requested funds stay held.",
        })}
      </p>
      <fieldset className="finance-form" disabled={busy}>
        <legend className="visually-hidden">
          {t("finance.takeOverThisHeldRequest", {
            defaultValue: "Take over this held request",
          })}
        </legend>
        <Text
          label={t("finance.reasonForTakeover", {
            defaultValue: "Reason for takeover",
          })}
          multiline
          value={reason}
          change={setReason}
          maxLength={2000}
          help={t("finance.enterAtLeast10CharactersThisReason", {
            defaultValue:
              "Enter at least 10 characters. This reason is recorded for staff.",
          })}
          error={problems.reason}
        />
        <Check
          label={t("finance.iCheckedThePreviousStaffMemberSTransfer", {
            defaultValue:
              "I checked the previous staff member’s transfer records and outstanding sends",
          })}
          value={reviewed}
          change={(value) => {
            setReviewed(value);
            if (value) setProblems(({ reason }) => (reason ? { reason } : {}));
          }}
        />
        {problems.ack && (
          <p className="staff-small finance-error" role="alert">
            {problems.ack}
          </p>
        )}
      </fieldset>
      <ErrorNotice error={error} />
      <div className="staff-dialog-foot">
        <button
          type="button"
          className="btn"
          data-variant="quiet"
          disabled={busy}
          onClick={close}
        >
          {t("finance.cancelTakeover", { defaultValue: "Cancel takeover" })}
        </button>
        <Button
          className="btn"
          onClick={() => void confirm()}
          busy={busy}
          busyLabel={t("finance.saving", { defaultValue: "Saving…" })}
        >
          {t("finance.confirmTakeover", {
            defaultValue: "Confirm takeover",
          })}
        </Button>
      </div>
    </Dialog>
  );
}
