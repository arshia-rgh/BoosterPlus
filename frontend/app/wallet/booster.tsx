import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { ListPill, ListSkeleton } from "../ui/list-rows";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { useListRetry } from "../ui/list-retry";
import { withdrawalLabel } from "./labels";
import { useContext, useEffect, useRef, useState } from "react";
import { LocalTime } from "../ui/local-time";
import { RegionError } from "../ui/feedback";
import { Note } from "../ui/note";
import { Icon } from "../ui/icon";
import { AuthorizedIdentity } from "../identity/frame";
import { Link, useSearchParams } from "../portal-router";
import { useResource } from "../orders/resource";
import WalletActivity from "./activity";
import WalletActions from "./actions";
import { WorkspaceDialog } from "../ui/detail-dialog";
import { walletReceiptHref } from "./presentation";
import { LedgerCard, LedgerTable, WalletHead, withdrawalTone } from "./ledger";
import {
  usd,
  uuid,
  walletChanged,
  walletSchema,
  type Withdrawal,
} from "./model";
import { DataExport } from "../privacy/pages";

/** The chosen withdrawal, in place under the requests (board ProWallet). */
function WithdrawalCard({
  item,
  loading,
}: {
  item: Withdrawal | undefined;
  loading: boolean;
}) {
  const { t, locale } = useI18n("wallet");
  const card = useRef<HTMLElement>(null);
  const id = item?.id ?? "";
  // Opening a withdrawal moves focus to its details.
  useEffect(() => {
    if (id) card.current?.focus({ preventScroll: false });
  }, [id]);
  return (
    <LedgerCard
      title={t("booster.yourWithdrawal", { defaultValue: "Your withdrawal" })}
      description={t("page.destinationAndTransferDetails", {
        defaultValue: "Destination and transfer details",
      })}
      bodyRef={card}
    >
      {item ? (
        <dl className="wl-facts">
          <div>
            <dt>{t("canvas.columnAmount", { defaultValue: "Amount" })}</dt>
            <dd className="money">{usd(item.amount_minor, locale)}</dd>
          </div>
          <div>
            <dt>{t("canvas.columnStatus", { defaultValue: "Status" })}</dt>
            <dd>
              <ListPill tone={withdrawalTone(item.state)}>
                {withdrawalLabel(item.state, t)}
              </ListPill>
            </dd>
          </div>
          <div>
            <dt>
              {t("canvas.transferSent", { defaultValue: "Transfer sent" })}
            </dt>
            <dd>{item.sent_at ? <LocalTime value={item.sent_at} /> : "—"}</dd>
          </div>
          <div data-wide>
            <dt>
              {t("request.receivingAddress", {
                defaultValue: "Receiving address",
              })}
            </dt>
            <dd className="wl-mono">
              <span dir="ltr">{item.address}</span>
            </dd>
          </div>
          <div data-wide>
            <dt>
              {t("canvas.transactionHash", {
                defaultValue: "Transaction hash recorded by staff",
              })}
            </dt>
            <dd className="wl-mono">
              <span dir="ltr">{item.transaction_hash || "—"}</span>
            </dd>
          </div>
          <div>
            <dt>
              {t("canvas.reasonFromStaff", {
                defaultValue: "Reason from staff",
              })}
            </dt>
            <dd dir={item.reason ? "auto" : undefined}>{item.reason || "—"}</dd>
          </div>
        </dl>
      ) : (
        <p role="status" className="wl-muted">
          {loading
            ? t("booster.checkingThisWithdrawal", {
                defaultValue: "Checking this withdrawal…",
              })
            : t("booster.thisWithdrawalCouldNotBeFoundIn", {
                defaultValue:
                  "This withdrawal could not be found in your wallet.",
              })}
        </p>
      )}
    </LedgerCard>
  );
}

export default function BoosterWallet() {
  const { t, i18n, locale } = useI18n("wallet");
  const identity = useContext(AuthorizedIdentity);
  const [params] = useSearchParams();
  const [exporting, setExporting] = useState(false);
  const exportButton = useRef<HTMLButtonElement>(null);
  const selected = params.get("withdrawal") ?? "";
  const resource = useResource(
    "/booster/wallet" + (uuid.test(selected) ? "?withdrawal=" + selected : ""),
    walletSchema,
  );
  const { reload } = resource;
  const { region, retry } = useListRetry<HTMLDivElement>(
    "/booster/wallet?" + selected,
    resource,
  );
  useRefreshOnReturn(reload);
  useEffect(() => {
    window.addEventListener(walletChanged, reload);
    return () => {
      window.removeEventListener(walletChanged, reload);
    };
  }, [reload]);
  const data = resource.data;
  // R-007: one placeholder until the wallet answers, so the figures never
  // push the requests and activity down after first paint.
  if (!data && !resource.error)
    return (
      <ListSkeleton
        label={t("page.loadingYourWallet", {
          defaultValue: "Loading your wallet…",
        })}
        variant="cards"
      />
    );
  const columns = {
    request: t("canvas.columnRequest", { defaultValue: "Request" }),
    status: t("canvas.columnStatus", { defaultValue: "Status" }),
    requested: t("canvas.columnRequested", { defaultValue: "Requested" }),
    action: t("canvas.columnAction", { defaultValue: "Action" }),
  };
  const figures = data
    ? ([
        [
          t("booster.availableEarnings", {
            defaultValue: "Available earnings",
          }),
          data.available_minor,
          t("booster.readyToWithdraw", { defaultValue: "Ready to withdraw" }),
        ],
        [
          t("booster.heldForWithdrawals", {
            defaultValue: "Held for withdrawals",
          }),
          data.held_minor,
          t("booster.heldUntilYourWithdrawalIsSent", {
            defaultValue: "Held until your withdrawal is sent",
          }),
        ],
        [
          t("booster.awaitingRelease", { defaultValue: "Awaiting release" }),
          data.pending_earnings_minor,
          t("booster.agreedPayAddedWhenStaffReleaseIt", {
            defaultValue: "Agreed pay, added when staff release it",
          }),
        ],
      ] as const)
    : [];
  return (
    <div className="wl-page" ref={region}>
      <WalletHead
        title={t("booster.yourEarningsWallet", {
          defaultValue: "Your earnings wallet",
        })}
        actions={
          <WalletActions
            booster
            size="md"
            user={identity?.session.user?.id}
            frozen={data?.frozen}
            unknown={!data}
          />
        }
      />
      {data?.frozen && (
        <Note tone="warning">
          {t("booster.withdrawalsArePausedWhileFinanceReviewsYour", {
            defaultValue:
              "Withdrawals are paused while Finance reviews your wallet.",
          })}
        </Note>
      )}
      {!data && (
        <RegionError
          error={resource.error}
          message={t("page.weCouldnTLoadYourWallet", {
            defaultValue: "We couldn’t load your wallet.",
          })}
          retry={retry}
          busy={resource.loading}
        />
      )}
      {data && (
        <>
          {/* R-096: one line under each figure; the rules sit below. */}
          <div className="wl-kpis" data-list-result tabIndex={-1}>
            {figures.map(([label, amount, note]) => (
              <div className="ui-card wl-kpi" data-tight key={label}>
                <span>{label}</span>
                <span className="money">{usd(amount, locale)}</span>
                <span className="wl-subtle">{note}</span>
              </div>
            ))}
          </div>
          <LedgerCard
            title={t("booster.howPayWorks", { defaultValue: "How pay works" })}
          >
            <p className="wl-text">
              {t("canvas.payRules", {
                defaultValue:
                  "Each assignment has a pay you agreed to, in net USD. When the work is accepted, staff approve a separate release, and only then does that pay reach your wallet.",
              })}
            </p>
            <Link className="wl-link" to="/booster/earnings">
              {t("booster.viewEarningsAndAgreements", {
                defaultValue: "View earnings and agreements",
              })}
              <Icon name="arrow-right" directional />
            </Link>
          </LedgerCard>
          <LedgerCard
            title={t("booster.withdrawalRequests", {
              defaultValue: "Withdrawal requests",
            })}
            description={t("booster.heldFundsTransferStatusAndProof", {
              defaultValue: "Held funds, transfer status and proof",
            })}
          >
            {data.withdrawals.length ? (
              <LedgerTable
                label={t("booster.withdrawalRequests", {
                  defaultValue: "Withdrawal requests",
                })}
              >
                <thead>
                  <tr>
                    <th scope="col" data-w="30" data-primary>
                      {columns.request}
                    </th>
                    <th scope="col" data-w="28">
                      {columns.status}
                    </th>
                    <th scope="col" data-w="20">
                      {columns.requested}
                    </th>
                    <th scope="col" data-w="22">
                      <span className="sr-only">{columns.action}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.withdrawals.map((row) => (
                    <tr key={row.id}>
                      <td data-primary>
                        <Trans
                          i18n={i18n}
                          t={t}
                          i18nKey="canvas.withdrawalRow"
                          defaults="<money>{{amount}}</money> withdrawal"
                          values={{ amount: usd(row.amount_minor, locale) }}
                          components={{ money: <span className="money" /> }}
                        />
                      </td>
                      <td data-label={columns.status}>
                        <ListPill tone={withdrawalTone(row.state)}>
                          {withdrawalLabel(row.state, t)}
                        </ListPill>
                      </td>
                      <td data-label={columns.requested}>
                        <LocalTime value={row.created_at} />
                      </td>
                      <td className="wl-action-cell">
                        <Link
                          className="btn"
                          data-variant="quiet"
                          data-size="sm"
                          to={walletReceiptHref(params, "withdrawal", row.id)}
                          aria-current={row.id === selected || undefined}
                          aria-label={t("canvas.viewWithdrawalOf", {
                            defaultValue: "View withdrawal: {{amount}}",
                            amount: usd(row.amount_minor, locale),
                          })}
                        >
                          {t("booster.viewWithdrawal", {
                            defaultValue: "View withdrawal",
                          })}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </LedgerTable>
            ) : (
              <p className="wl-muted">
                {t("booster.noWithdrawalRequestsYet", {
                  defaultValue: "No withdrawal requests yet.",
                })}
              </p>
            )}
          </LedgerCard>
          {uuid.test(selected) && (
            <WithdrawalCard
              item={data.withdrawals.find((row) => row.id === selected)}
              loading={resource.loading}
            />
          )}
          <WalletActivity
            endpoint="/booster/wallet/activity"
            table="booster"
            action={
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                data-size="sm"
                ref={exportButton}
                aria-haspopup="dialog"
                onClick={() => {
                  setExporting(true);
                }}
              >
                {t("booster.downloadEarningsAndWalletRecords", {
                  defaultValue: "Download earnings and wallet records",
                })}
              </button>
            }
          />
          <WorkspaceDialog
            open={exporting}
            title={t("booster.downloadEarningsAndWalletRecords", {
              defaultValue: "Download earnings and wallet records",
            })}
            returnFocus={exportButton}
            onClose={() => {
              setExporting(false);
            }}
          >
            <DataExport booster />
          </WorkspaceDialog>
        </>
      )}
    </div>
  );
}
