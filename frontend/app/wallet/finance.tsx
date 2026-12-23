import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { financeViewLink } from "../payments/finance-views";
import { LocalTime } from "../ui/local-time";
import { useEditorLock } from "../ui/editor-lock";
import { useRef, useState } from "react";
import { z } from "../validation";
import { ErrorNotice } from "../catalog/controls";
import { Note } from "../ui/note";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import MoneyInput from "../catalog/money-input";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import { usd, topupSchema, walletSettings, type WalletSettings } from "./model";
import "./wallet.css";
import { CardHead, Pill } from "../admin/staff-page";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { Link, useSearchParams } from "../portal-router";
import { Button } from "../ui/primitives";

function SettingsForm({
  saved,
  reload,
}: {
  saved: WalletSettings;
  reload: () => void;
}) {
  const { t, i18n, locale } = useI18n("wallet");
  const [draft, setDraft] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<LocalizedText>("");
  const lock = useRef(false);
  const stale = saved.version > draft.version;
  const dirty =
    saved.version === draft.version &&
    JSON.stringify(draft) !== JSON.stringify(saved);
  function edit(values: Partial<WalletSettings>) {
    setDraft({ ...draft, ...values });
    setNotice("");
    setError(null);
  }
  async function save() {
    if (lock.current || stale || !dirty) return;
    if (
      !draft.min_topup_minor ||
      !draft.min_withdraw_minor ||
      BigInt(draft.min_topup_minor) <= 0n ||
      BigInt(draft.min_withdraw_minor) <= 0n
    ) {
      setNotice(
        localizedText("wallet:finance.enterAPositiveUSDAmountForEach", {
          defaultValue: "Enter a positive USD amount for each minimum.",
        }),
      );
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      const result = await post(
        "/admin/finance/wallet-settings",
        draft,
        walletSettings,
      );
      setDraft(result);
      setNotice(
        localizedText("wallet:finance.walletSettingsSavedNewRequestsUseThese", {
          defaultValue: "Wallet settings saved. New requests use these terms.",
        }),
      );
      reload();
    } catch (cause) {
      setError(cause);
      reload();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const customerPays = draft.fee_mode === "customer";
  const locked = useEditorLock();
  return (
    <section
      className="ui-card finance-card"
      aria-labelledby="finance-wallet-settings-heading"
    >
      <CardHead
        id="finance-wallet-settings-heading"
        title={
          <span className="finance-claimed">
            {t("finance.walletSettings", { defaultValue: "Wallet settings" })}
            <Pill tone="closed">
              {t("finance.ownerRole", { defaultValue: "Owner" })}
            </Pill>
          </span>
        }
        note={t("finance.theseSettingsApplyToNewRequestsPending", {
          defaultValue:
            "These settings apply to new requests. Pending top-ups keep the fee payer and exchange rate accepted when their invoice was created.",
        })}
      />
      <p className="staff-small staff-subtle finance-plain">
        {t("finance.savedRevision", {
          defaultValue: "Saved revision {{version}} · {{value}}",
          version: saved.version,
          value: dirty
            ? t("finance.unsavedChanges", { defaultValue: "Unsaved changes" })
            : t("finance.currentSettings", {
                defaultValue: "Current settings",
              }),
        })}
        {saved.updated_at && (
          <>
            {" · "}
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="finance.savedAt"
              defaults="Saved <time/>"
              components={{ time: <LocalTime value={saved.updated_at} /> }}
            />
          </>
        )}
      </p>
      {stale && (
        <Note
          tone="warning"
          action={
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              data-size="sm"
              onClick={() => {
                setDraft(saved);
                setNotice("");
              }}
            >
              {t("finance.useCurrentSettings", {
                defaultValue: "Use current settings",
              })}
            </button>
          }
        >
          {t("finance.aNewerRevisionIsAvailable2", {
            defaultValue: "A newer revision is available.",
          })}
        </Note>
      )}
      {locked ? (
        // Below 768 the admin is for reading (R-088): the saved settings, no form.
        <dl className="staff-facts">
          <div>
            <dt>
              {t("finance.nOWPaymentsProcessingFeePaidBy", {
                defaultValue: "NOWPayments processing fee paid by",
              })}
            </dt>
            <dd>
              {saved.fee_mode === "customer"
                ? t("finance.customer", { defaultValue: "Customer" })
                : "PLAYORA"}
            </dd>
          </div>
          <div>
            <dt>
              {t("finance.topUpExchangeRate", {
                defaultValue: "Top-up exchange rate",
              })}
            </dt>
            <dd>
              {saved.rate_mode === "fixed"
                ? t("finance.fixed", { defaultValue: "Fixed" })
                : t("finance.floating", { defaultValue: "Floating" })}
            </dd>
          </div>
          <div>
            <dt>
              {t("finance.minimumTopUp", { defaultValue: "Minimum top-up" })}
            </dt>
            <dd className="staff-money">
              {usd(saved.min_topup_minor, locale)}
            </dd>
          </div>
          <div>
            <dt>
              {t("finance.minimumWithdrawal", {
                defaultValue: "Minimum withdrawal",
              })}
            </dt>
            <dd className="staff-money">
              {usd(saved.min_withdraw_minor, locale)}
            </dd>
          </div>
        </dl>
      ) : (
        <fieldset className="finance-form finance-settings" disabled={stale}>
          <fieldset className="busy-fields" disabled={busy}>
            <div className="finance-cell">
              <span className="finance-label">
                {t("finance.nOWPaymentsProcessingFeePaidBy", {
                  defaultValue: "NOWPayments processing fee paid by",
                })}
              </span>
              <SegmentedControl
                label={t("finance.nOWPaymentsProcessingFeePaidBy", {
                  defaultValue: "NOWPayments processing fee paid by",
                })}
                value={draft.fee_mode}
                onChange={(v) => {
                  edit(
                    v === "customer"
                      ? { fee_mode: "customer", rate_mode: "fixed" }
                      : { fee_mode: "merchant" },
                  );
                }}
                options={[
                  {
                    value: "customer",
                    label: t("finance.customer", { defaultValue: "Customer" }),
                  },
                  { value: "merchant", label: "PLAYORA" },
                ]}
              />
            </div>
            <div className="finance-cell">
              <span className="finance-label">
                {t("finance.topUpExchangeRate", {
                  defaultValue: "Top-up exchange rate",
                })}
              </span>
              <SegmentedControl
                label={t("finance.topUpExchangeRate", {
                  defaultValue: "Top-up exchange rate",
                })}
                value={draft.rate_mode}
                onChange={(v) => {
                  edit({ rate_mode: v });
                }}
                options={[
                  {
                    value: "fixed",
                    label: t("finance.fixed", { defaultValue: "Fixed" }),
                  },
                  {
                    value: "floating",
                    label: t("finance.floating", { defaultValue: "Floating" }),
                    // NOWPayments refuses a floating rate when the customer pays.
                    disabled: customerPays,
                  },
                ]}
              />
              {customerPays && (
                <span className="staff-small staff-subtle">
                  {t("finance.nOWPaymentsRequiresAFixedRateWhenThe", {
                    defaultValue:
                      "NOWPayments requires a fixed rate when the customer pays its fee. Choose PLAYORA as the fee payer to enable a floating rate.",
                  })}
                </span>
              )}
            </div>
            <div className="finance-minimums">
              <MoneyInput
                name="min_topup_minor"
                label={t("finance.minimumTopUp", {
                  defaultValue: "Minimum top-up",
                })}
                currency="USD"
                precision={2}
                help=""
                value={draft.min_topup_minor}
                change={(v) => {
                  edit({ min_topup_minor: v });
                }}
              />
              <MoneyInput
                name="min_withdraw_minor"
                label={t("finance.minimumWithdrawal", {
                  defaultValue: "Minimum withdrawal",
                })}
                currency="USD"
                precision={2}
                help=""
                value={draft.min_withdraw_minor}
                change={(v) => {
                  edit({ min_withdraw_minor: v });
                }}
              />
            </div>
          </fieldset>
          <span className="staff-small staff-subtle">
            {t("finance.enterAPositiveUSDAmountForEach", {
              defaultValue: "Enter a positive USD amount for each minimum.",
            })}
          </span>
          <div className="finance-actions">
            <Button
              className="btn"
              disabled={!dirty}
              onClick={() => void save()}
              busy={busy}
              busyLabel={t("finance.saving", { defaultValue: "Saving…" })}
            >
              {t("finance.saveWalletSettings", {
                defaultValue: "Save wallet settings",
              })}
            </Button>
            {!dirty && !busy && (
              <span className="staff-small staff-subtle">
                {t("finance.noChangesToSave", {
                  defaultValue: "No changes to save.",
                })}
              </span>
            )}
          </div>
        </fieldset>
      )}
      <ErrorNotice error={error} />
      {notice && (
        <Note tone={error ? "danger" : "neutral"}>
          {resolveLocalizedText(notice, t, locale)}
        </Note>
      )}
    </section>
  );
}
export function OwnerWalletSettings() {
  const { t } = useI18n("wallet");
  const settings = useResource(
    "/admin/finance/wallet-settings",
    walletSettings,
  );
  if (settings.data)
    return <SettingsForm saved={settings.data} reload={settings.reload} />;
  return (
    <section
      className="ui-card finance-card"
      aria-labelledby="finance-wallet-settings-heading"
    >
      <CardHead
        id="finance-wallet-settings-heading"
        title={t("finance.walletSettings", { defaultValue: "Wallet settings" })}
      />
      {settings.error ? (
        <RegionError
          error={settings.error}
          message={t("finance.walletSettingsUnavailable", {
            defaultValue: "Wallet settings unavailable.",
          })}
          retry={settings.reload}
          busy={settings.loading}
        />
      ) : (
        <p className="staff-panel-line finance-loading" role="status">
          <Icon name="hourglass-medium" />
          <span>
            {t("finance.loadingWalletSettings", {
              defaultValue: "Loading wallet settings…",
            })}
          </span>
        </p>
      )}
    </section>
  );
}

const exceptionSchema = z.object({
  topups: z.array(
    topupSchema
      .pick({
        id: true,
        request_key: true,
        amount_minor: true,
        state: true,
        created_at: true,
      })
      .extend({ user_id: z.string() }),
  ),
});
export function TopupExceptions() {
  const [params] = useSearchParams();
  const { t, i18n, locale } = useI18n("wallet");
  const queue = useResource("/admin/finance/wallet-topups", exceptionSchema);
  const title = t("finance.walletTopUpsRequiringAttention", {
    defaultValue: "Wallet top-ups requiring attention",
  });
  const heads = [
    t("finance.topUpColumn", { defaultValue: "Top-up" }),
    t("finance.exceptionColumn", { defaultValue: "Exception" }),
    t("finance.amountColumn", { defaultValue: "Amount" }),
  ];
  const rows = queue.data?.topups;
  return (
    <section
      className="ui-card finance-card"
      aria-labelledby="finance-topups-heading"
    >
      <CardHead
        id="finance-topups-heading"
        title={title}
        note={t("finance.checkTheseRequestsAgainstIncomingProviderEvidence", {
          defaultValue:
            "Check these requests against incoming provider evidence. An uncertain invoice may already exist.",
        })}
      />
      {queue.error ? (
        <RegionError
          error={queue.error}
          message={t("finance.topupsCouldNotLoad", {
            defaultValue: "We couldn't load the top-up requests.",
          })}
          retry={queue.reload}
          busy={queue.loading}
        />
      ) : !rows ? (
        <p className="staff-panel-line finance-loading" role="status">
          <Icon name="hourglass-medium" />
          <span>
            {t("finance.loadingTopUpExceptions", {
              defaultValue: "Loading top-up exceptions…",
            })}
          </span>
        </p>
      ) : !rows.length ? (
        <p className="staff-panel-line">
          {t("finance.noTopUpExceptions", {
            defaultValue: "No top-up exceptions.",
          })}
        </p>
      ) : (
        <div className="staff-table-wrap">
          <table className="staff-t finance-t">
            <caption>{title}</caption>
            <thead>
              <tr>
                {heads.map((head, index) => (
                  <th
                    key={head}
                    scope="col"
                    data-w={["34", "22", "14"].at(index)}
                    data-end={index === 2 ? "" : undefined}
                  >
                    {head}
                  </th>
                ))}
                <th scope="col" data-w="30" data-end="">
                  <span className="visually-hidden">
                    {t("finance.actionsColumn", { defaultValue: "Actions" })}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.id}>
                  <td data-label={heads[0]}>
                    <div className="finance-cell">
                      <Link to={`/admin/finance/wallets/${item.user_id}`}>
                        <span>
                          <Trans
                            i18n={i18n}
                            t={t}
                            i18nKey="wallet:finance.customerTopUpRich"
                            defaults="Customer <customer/> · Top-up <topup/>"
                            components={{
                              customer: (
                                <bdi dir="ltr" className="staff-mono">
                                  {item.user_id.slice(0, 8)}
                                </bdi>
                              ),
                              topup: (
                                <bdi dir="ltr" className="staff-mono">
                                  {item.id.slice(0, 8)}
                                </bdi>
                              ),
                            }}
                          />
                        </span>
                      </Link>
                      <span className="staff-small staff-subtle">
                        <LocalTime value={item.created_at} />
                      </span>
                    </div>
                  </td>
                  <td data-label={heads[1]}>
                    <Pill
                      tone={item.state === "uncertain" ? "action" : "working"}
                    >
                      {item.state === "uncertain"
                        ? t("finance.invoiceCreationUncertain", {
                            defaultValue: "Invoice creation uncertain",
                          })
                        : t("finance.paymentReview", {
                            defaultValue: "Payment review",
                          })}
                    </Pill>
                  </td>
                  <td data-label={heads[2]} data-end="">
                    <span className="staff-money">
                      {usd(item.amount_minor, locale)}
                    </span>
                  </td>
                  <td data-label="" data-end="">
                    <Link
                      className="staff-link"
                      to={financeViewLink("reconcile", params)}
                    >
                      {t("finance.openReconciliation", {
                        defaultValue: "Open reconciliation",
                      })}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
