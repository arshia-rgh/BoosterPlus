/**
 * Finance › Withdrawals (AdmFinWithdrawals board): the manual withdrawal
 * queue as one card with a ledger table, and the selected request's review
 * card under it. Withdrawals stay manual and proof-backed: a staff member
 * claims a request, sends USDT outside PLAYORA, then records the hash and
 * time. Only the claimer sees the receiving address (owner, card #570 Q4).
 */
import { useContext, useRef, useState } from "react";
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
import "../payments/finance.css";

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

function CopyAddress({ address }: { address: string }) {
  const { t } = useI18n("wallet");
  const [message, setMessage] = useState("");
  return (
    <>
      <button
        type="button"
        className="btn"
        data-variant="quiet"
        data-size="sm"
        aria-label={t("finance.copyReceivingAddress", {
          defaultValue: "Copy receiving address",
        })}
        onClick={() => {
          void navigator.clipboard.writeText(address).then(
            () => {
              setMessage(
                t("finance.receivingAddressCopied", {
                  defaultValue: "Receiving address copied.",
                }),
              );
            },
            () => {
              setMessage(
                t("finance.copyUnavailableSelectTheAddress", {
                  defaultValue: "Copy unavailable. Select the address instead.",
                }),
              );
            },
          );
        }}
      >
        {t("finance.copy", { defaultValue: "Copy" })}
      </button>
      <span role="status" className="visually-hidden">
        {message}
      </span>
    </>
  );
}

type Problems = Partial<Record<"hash" | "sentAt" | "reason", string>>;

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
  const [hash, setHash] = useState("");
  const [sentAt, setSentAt] = useState("");
  const [reason, setReason] = useState("");
  const [problems, setProblems] = useState<Problems>({});
  const [error, setError] = useState<unknown>(null);
  const [changed, setChanged] = useState(false);
  // A reloaded request is the fresh state the warning asked staff to review.
  const [shown, setShown] = useState(item);
  if (shown !== item) {
    setShown(item);
    setChanged(false);
  }
  const [busy, setBusy] = useState(false);
  const [takeover, setTakeover] = useState(false);
  const lock = useRef(false);
  const mine = item.state === "processing" && item.claimed_by === staff;
  const pending = item.state === "pending";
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
    if (decision === "failed" && !reason.trim())
      found.reason = t("finance.enterAReason", {
        defaultValue: "Enter a reason.",
      });
    setProblems(found);
    if (Object.keys(found).length) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const claim = decision === "claim";
      const result = await post(
        `/admin/finance/withdrawals/${item.id}/${claim ? "claim" : "decision"}`,
        claim
          ? {}
          : {
              state: decision,
              transaction_hash: decision === "completed" ? hash : "",
              reason: decision === "failed" ? reason.trim() : "",
              confirm: true,
              ...(decision === "completed"
                ? { sent_at: new Date(sentTime).toISOString() }
                : {}),
            },
        withdrawalSchema,
      );
      setMode(null);
      saved(result);
    } catch (cause) {
      // A request another staff member changed waits for an explicit
      // refresh (board "Changed"); anything else re-reads it in place.
      if (cause instanceof APIError && cause.code === "payment_conflict")
        setChanged(true);
      else {
        setError(cause);
        retry();
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const actions = (primary: React.ReactNode, failLabel = true) => (
    <div className="finance-actions">
      {primary}
      {failLabel && (
        <button
          type="button"
          className="btn"
          data-variant="danger"
          disabled={busy}
          onClick={() => {
            setMode("failed");
            setProblems({});
          }}
        >
          {t("finance.failAndReleaseHold", {
            defaultValue: "Fail and release hold",
          })}
        </button>
      )}
    </div>
  );
  const saving = (
    <button
      type="button"
      className="btn"
      data-variant="primary"
      disabled
      aria-busy="true"
    >
      {t("finance.saving", { defaultValue: "Saving…" })}
    </button>
  );
  return (
    <>
      <section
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
                    <CopyAddress address={item.address} />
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
            {mine && !mode && (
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
                    disabled={busy}
                    onClick={() => {
                      setMode("completed");
                      setProblems({});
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
                busy ? (
                  saving
                ) : (
                  <button
                    type="button"
                    className="btn"
                    data-variant="primary"
                    onClick={() => void update("claim")}
                  >
                    {t("finance.claimForManualTransfer", {
                      defaultValue: "Claim for manual transfer",
                    })}
                  </button>
                ),
              )}
            {mode === "completed" && mine && (
              <fieldset className="finance-form" disabled={busy}>
                <legend className="visually-hidden">
                  {t("finance.recordATransferAlreadySent", {
                    defaultValue: "Record a transfer already sent",
                  })}
                </legend>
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
                    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                  })}
                  error={problems.sentAt}
                />
                <Note>
                  {t(
                    "finance.completingRecordsYourExternalTransferAndConsumes",
                    {
                      defaultValue:
                        "Completing records your external transfer and consumes the {{amount}} hold.",
                      amount,
                    },
                  )}
                </Note>
                <div className="finance-actions">
                  <button
                    type="button"
                    className="btn"
                    data-variant="quiet"
                    onClick={() => {
                      setMode(null);
                    }}
                  >
                    {t("finance.back", { defaultValue: "Back" })}
                  </button>
                  {busy ? (
                    saving
                  ) : (
                    <button
                      type="button"
                      className="btn"
                      data-variant="primary"
                      onClick={() => void update("completed")}
                    >
                      {t("finance.confirmCompletedTransfer", {
                        defaultValue: "Confirm completed transfer",
                      })}
                    </button>
                  )}
                </div>
              </fieldset>
            )}
            {mode === "failed" && (mine || pending) && (
              <fieldset className="finance-form" disabled={busy}>
                <legend className="visually-hidden">
                  {t("finance.releaseHeldFunds", {
                    defaultValue: "Release held funds",
                  })}
                </legend>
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
                <Note tone="warning">
                  {t("finance.confirmOnlyIfNoFundsWereSent", {
                    defaultValue:
                      "Confirm only if no funds were sent. This makes {{amount}} available to the wallet holder again.",
                    amount,
                  })}
                </Note>
                <div className="finance-actions">
                  <button
                    type="button"
                    className="btn"
                    data-variant="quiet"
                    onClick={() => {
                      setMode(null);
                    }}
                  >
                    {t("finance.back", { defaultValue: "Back" })}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    data-variant="danger"
                    disabled={busy}
                    aria-busy={busy || undefined}
                    onClick={() => void update("failed")}
                  >
                    {busy
                      ? t("finance.saving", { defaultValue: "Saving…" })
                      : t("finance.confirmFailureAndRelease", {
                          defaultValue: "Confirm failure and release",
                        })}
                  </button>
                </div>
              </fieldset>
            )}
            {item.state === "completed" && (
              <>
                <Note>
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
            {owner && item.state === "processing" && !mine && (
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
        <button
          type="button"
          className="btn"
          data-variant="primary"
          disabled={busy}
          aria-busy={busy || undefined}
          onClick={() => void confirm()}
        >
          {busy
            ? t("finance.saving", { defaultValue: "Saving…" })
            : t("finance.confirmTakeover", {
                defaultValue: "Confirm takeover",
              })}
        </button>
      </div>
    </Dialog>
  );
}
