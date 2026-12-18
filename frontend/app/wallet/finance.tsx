import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { pillText } from "../ui/list-rows";
import { ListFilters } from "../ui/list-filters";
import { ListSkeleton, StaffRefresh } from "../ui/list-rows";
import { financeViewPath } from "../payments/finance-views";
import { LocalTime } from "../ui/local-time";
import { useContext, useRef, useState } from "react";
import { z } from "../validation";
import { Action, Check, ErrorNotice, Select, Text } from "../catalog/controls";
import MoneyInput from "../catalog/money-input";
import { APIError, post } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { useResource } from "../orders/resource";
import { WorkspaceDialog } from "../ui/detail-dialog";
import {
  usd,
  withdrawalSchema,
  topupSchema,
  walletSettings,
  type Withdrawal,
  type WalletSettings,
} from "./model";
import "./wallet.css";
import { Link, useSearchParams } from "../portal-router";
import { PersonLink } from "./staff-history";
import { joinSeparators, separator } from "../ui/separators";

const queueSchema = z.object({
  withdrawals: z.array(withdrawalSchema),
  next: z.string().optional(),
});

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
  return (
    <section className="catalog-section wallet-admin">
      <h2>
        {t("finance.walletSettings", { defaultValue: "Wallet settings" })}
      </h2>
      <p>
        {t("finance.theseSettingsApplyToNewRequestsPending", {
          defaultValue:
            "These settings apply to new requests. Pending top-ups keep the fee payer and exchange rate accepted when their invoice was created.",
        })}
      </p>
      <p>
        {t("finance.savedRevision", {
          defaultValue: "Saved revision {{version}} · {{value}}",
          version: saved.version,
          value: dirty
            ? t("finance.unsavedChanges", { defaultValue: "Unsaved changes" })
            : t("finance.currentSettings", {
                defaultValue: "Current settings",
              }),
        })}
      </p>
      {stale && (
        <p role="alert">
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="finance.aNewerRevisionIsAvailable"
            defaults="A newer revision is available. <content/>"
            values={{}}
            components={{
              content: (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(saved);
                    setNotice("");
                  }}
                >
                  {t("finance.useCurrentSettings", {
                    defaultValue: "Use current settings",
                  })}
                </button>
              ),
            }}
          />
        </p>
      )}
      <fieldset disabled={busy || stale}>
        <Select
          label={t("finance.nOWPaymentsProcessingFeePaidBy", {
            defaultValue: "NOWPayments processing fee paid by",
          })}
          value={draft.fee_mode}
          change={(v) => {
            edit(
              v === "customer"
                ? { fee_mode: "customer", rate_mode: "fixed" }
                : { fee_mode: "merchant" },
            );
          }}
          options={[
            ["customer", t("finance.customer", { defaultValue: "Customer" })],
            ["merchant", "PLAYORA"],
          ]}
        />
        <Select
          label={t("finance.topUpExchangeRate", {
            defaultValue: "Top-up exchange rate",
          })}
          value={draft.rate_mode}
          change={(v) => {
            edit({ rate_mode: v === "floating" ? "floating" : "fixed" });
          }}
          disabled={draft.fee_mode === "customer"}
          options={[
            ["fixed", t("finance.fixed", { defaultValue: "Fixed" })],
            ["floating", t("finance.floating", { defaultValue: "Floating" })],
          ]}
        />
        <p>
          {t("finance.nOWPaymentsRequiresAFixedRateWhenThe", {
            defaultValue:
              "NOWPayments requires a fixed rate when the customer pays its fee. Choose PLAYORA as the fee payer to enable a floating rate.",
          })}
        </p>
        <MoneyInput
          name="min_topup_minor"
          label={t("finance.minimumTopUp", { defaultValue: "Minimum top-up" })}
          currency="USD"
          precision={2}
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
          value={draft.min_withdraw_minor}
          change={(v) => {
            edit({ min_withdraw_minor: v });
          }}
        />
        <Action
          variant="primary"
          disabled={busy || !dirty}
          onClick={() => void save()}
        >
          {busy
            ? t("finance.saving", { defaultValue: "Saving…" })
            : t("finance.saveWalletSettings", {
                defaultValue: "Save wallet settings",
              })}
        </Action>
      </fieldset>
      <ErrorNotice error={error} />
      {notice && <p role="status">{resolveLocalizedText(notice, t, locale)}</p>}
    </section>
  );
}
export function OwnerWalletSettings() {
  const { t } = useI18n("wallet");
  const settings = useResource(
    "/admin/finance/wallet-settings",
    walletSettings,
  );
  return (
    <>
      <ErrorNotice error={settings.error} />
      {settings.data ? (
        <SettingsForm saved={settings.data} reload={settings.reload} />
      ) : (
        <>
          <p role="status">
            {settings.loading
              ? t("finance.loadingWalletSettings", {
                  defaultValue: "Loading wallet settings…",
                })
              : t("finance.walletSettingsUnavailable", {
                  defaultValue: "Wallet settings unavailable.",
                })}
          </p>
          <Action
            variant="secondary"
            disabled={settings.loading}
            onClick={settings.reload}
          >
            {t("finance.refreshSettings", { defaultValue: "Refresh settings" })}
          </Action>
        </>
      )}
    </>
  );
}

function Takeover({
  item,
  reload,
  onBusyChange,
}: {
  item: Withdrawal;
  reload: () => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const { t } = useI18n("wallet");
  const [open, setOpen] = useState(false),
    [reason, setReason] = useState(""),
    [reviewed, setReviewed] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  async function takeover() {
    if (lock.current || !reviewed || reason.trim().length < 10) return;
    lock.current = true;
    setBusy(true);
    onBusyChange(true);
    setError(null);
    try {
      await post(
        `/admin/finance/withdrawals/${item.id}/takeover`,
        { reason: reason.trim(), reviewed: true },
        withdrawalSchema,
      );
      setOpen(false);
      reload();
    } catch (cause) {
      setError(cause);
      reload();
    } finally {
      lock.current = false;
      setBusy(false);
      onBusyChange(false);
    }
  }
  return open ? (
    <fieldset disabled={busy}>
      <legend>
        {t("finance.takeOverThisHeldRequest", {
          defaultValue: "Take over this held request",
        })}
      </legend>
      <p>
        {t("finance.availableOnlyIfTheAssignedStaffMember", {
          defaultValue:
            "Available only if the assigned staff member has lost access. Check for a transfer already sent, including any pending transaction. The requested funds stay held.",
        })}
      </p>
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
      />
      <Check
        label={t("finance.iCheckedThePreviousStaffMemberSTransfer", {
          defaultValue:
            "I checked the previous staff member’s transfer records and outstanding sends",
        })}
        value={reviewed}
        change={setReviewed}
      />
      <ErrorNotice error={error} />
      <div className="wallet-actions">
        <Action
          variant="secondary"
          onClick={() => {
            setOpen(false);
          }}
        >
          {t("finance.cancelTakeover", { defaultValue: "Cancel takeover" })}
        </Action>
        <Action
          variant="primary"
          disabled={busy || !reviewed || reason.trim().length < 10}
          onClick={() => void takeover()}
        >
          {t("finance.confirmTakeover", { defaultValue: "Confirm takeover" })}
        </Action>
      </div>
    </fieldset>
  ) : (
    <Action
      variant="secondary"
      onClick={() => {
        setOpen(true);
      }}
    >
      {t("finance.reviewOwnerTakeover", {
        defaultValue: "Review owner takeover",
      })}
    </Action>
  );
}
function WithdrawalReview({
  item,
  staff,
  reload,
  selected,
}: {
  item: Withdrawal;
  staff: string;
  reload: () => void;
  selected: boolean;
}) {
  const { t, locale, i18n, formatMinor } = useI18n("wallet");
  const [open, setOpen] = useState(selected);
  const [takeoverBusy, setTakeoverBusy] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const [mode, setMode] = useState<"completed" | "failed" | null>(null);
  const [hash, setHash] = useState("");
  const [sentAt, setSentAt] = useState("");
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<LocalizedText>("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const mine = item.state === "processing" && item.claimed_by === staff;
  const pending = item.state === "pending";
  const owner = useContext(AuthorizedIdentity)?.session.user?.role === "owner";
  async function update(decision: "claim" | "completed" | "failed") {
    if (lock.current) return;
    if (decision === "completed" && !/^0x[\da-fA-F]{64}$/.test(hash)) {
      setProblem(
        localizedText("wallet:finance.enterTheFullBNBSmartChainTransaction", {
          defaultValue:
            "Enter the full BNB Smart Chain transaction hash, starting with 0x and followed by 64 hexadecimal characters.",
        }),
      );
      return;
    }
    const sentTime = Date.parse(sentAt);
    if (
      decision === "completed" &&
      (!Number.isFinite(sentTime) ||
        sentTime < Date.parse(item.created_at) ||
        sentTime > Date.now())
    ) {
      setProblem(
        localizedText("wallet:finance.enterTheTimeYouSentTheTransfer", {
          defaultValue:
            "Enter the time you sent the transfer. It must be after the request was made and cannot be in the future.",
        }),
      );
      return;
    }
    if (decision === "failed" && !reason.trim()) {
      setProblem(
        localizedText("wallet:finance.enterTheReasonTheCustomerShouldSee", {
          defaultValue: "Enter the reason the customer should see.",
        }),
      );
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    setProblem("");
    try {
      const claim = decision === "claim";
      await post(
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
      setHash("");
      setSentAt("");
      setReason("");
      reload();
    } catch (cause) {
      setError(cause);
      reload();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <article
      className="wallet-summary-row wallet-queue-row"
      id={`withdrawal-${item.id}`}
    >
      <div>
        <h3>
          {item.person?.display_name ||
            item.person?.email ||
            t("finance.walletHolder", { defaultValue: "Wallet holder" })}
        </h3>
        <p>
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="finance.requested"
            defaults="Requested <time/>"
            values={{}}
            components={{ time: <LocalTime value={item.created_at} /> }}
          />
        </p>
      </div>
      <div>
        <strong className="money">{usd(item.amount_minor, locale)}</strong>
        <p>{t("finance.bNBSmartChain", { defaultValue: "BNB Smart Chain" })}</p>
      </div>
      <div className="wallet-row-status">
        {item.state === "pending"
          ? t("finance.awaitingStaff", { defaultValue: "Awaiting staff" })
          : item.state === "processing"
            ? mine
              ? t("finance.assignedToYou", { defaultValue: "Assigned to you" })
              : t("finance.claimedProcessing", {
                  defaultValue: "Claimed / processing",
                })
            : item.state === "completed"
              ? t("finance.transferSent", { defaultValue: "Transfer sent" })
              : t("finance.failedHoldReleased", {
                  defaultValue: "Failed · hold released",
                })}
      </div>
      <button
        ref={trigger}
        type="button"
        className="button secondary"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
        }}
      >
        {t("finance.reviewWithdrawal", { defaultValue: "Review withdrawal" })}
      </button>
      <WorkspaceDialog
        money
        open={open}
        title={t("finance.reviewWithdrawal2", {
          defaultValue: "Review {{amount}} withdrawal",
          amount: usd(item.amount_minor, locale),
        })}
        busy={busy || takeoverBusy}
        fallbackFocus={trigger}
        onClose={() => {
          setOpen(false);
        }}
      >
        <p>
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="finance.requested2"
            defaults="<content/> · Requested <time/>"
            values={{}}
            components={{
              content: (
                <>
                  {" "}
                  {item.person ? (
                    <PersonLink person={item.person} />
                  ) : (
                    <Link to={`/admin/finance/wallets/${item.user_id}`}>
                      {t("finance.wallet", {
                        defaultValue: "Wallet {{userId}}",
                        userId: item.user_id,
                      })}
                    </Link>
                  )}{" "}
                </>
              ),
              time: <LocalTime value={item.created_at} />,
            }}
          />
        </p>
        <p>
          {/* AB1: the state in plain words; no line starts with "·". */}
          {joinSeparators(
            t("finance.request", {
              defaultValue: "Request {{id}} · {{state}}",
              id: item.id,
              state: t(`finance.withdrawalState.${item.state}`, {
                defaultValue: pillText(item.state),
              }),
            }),
          )}
          {item.claimed_by && (
            <>
              {separator}
              {t("finance.assignedTo", {
                defaultValue: "Assigned to {{person}}",
                person: mine
                  ? t("finance.you", { defaultValue: "you" })
                  : item.claimed_by,
              })}
            </>
          )}
        </p>
        {pending && (
          <p>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="finance.bNBSmartChainCash"
              defaults="<amount/> · BNB Smart Chain · {{amount1}} cash held"
              values={{ amount1: usd(item.amount_minor, locale) }}
              components={{
                amount: (
                  <strong>
                    {t("finance.uSDT", {
                      defaultValue: "{{value}} USDT",
                      value: formatMinor(item.amount_minor),
                    })}
                  </strong>
                ),
              }}
            />
          </p>
        )}
        {mine && (
          <>
            <p>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="finance.sendExactlyPLAYORACoversTheNetwork"
                defaults="Send exactly <amount/>. PLAYORA covers the network fee. Check your transfer history before sending."
                values={{}}
                components={{
                  amount: (
                    <strong>
                      {t("finance.uSDTOnBNBSmartChain", {
                        defaultValue: "{{value}} USDT on BNB Smart Chain",
                        value: formatMinor(item.amount_minor),
                      })}
                    </strong>
                  ),
                }}
              />
            </p>
            <p>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="finance.receivingAddress"
                defaults="Receiving address <code/>"
                values={{}}
                components={{ code: <code dir="ltr">{item.address}</code> }}
              />
            </p>
          </>
        )}
        {item.transaction_hash && (
          <p>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="finance.recordedTransfer"
              defaults="Recorded transfer <code/>"
              values={{}}
              components={{
                code: <code dir="ltr">{item.transaction_hash}</code>,
              }}
            />
          </p>
        )}
        {item.sent_at && (
          <p>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="finance.transferSent2"
              defaults="Transfer sent <content/>"
              values={{}}
              components={{
                content: (
                  <time dateTime={item.sent_at}>
                    <LocalTime value={item.sent_at} />
                  </time>
                ),
              }}
            />
          </p>
        )}
        {item.reason && (
          <p>
            {t("finance.reasonShownToTheWalletHolder2", {
              defaultValue: "Reason shown to the wallet holder · {{reason}}",
              reason: item.reason,
            })}
          </p>
        )}
        <ErrorNotice
          error={error}
          message={
            error instanceof APIError && error.code === "payment_conflict"
              ? t("finance.thisRequestChangedReviewTheCurrentStatus", {
                  defaultValue:
                    "This request changed. Review the current status before acting.",
                })
              : undefined
          }
        />
        {owner && item.state === "processing" && !mine && (
          <Takeover
            item={item}
            reload={reload}
            onBusyChange={setTakeoverBusy}
          />
        )}
        {pending && (
          <Action
            variant="primary"
            disabled={busy}
            onClick={() => void update("claim")}
          >
            {t("finance.claimForManualTransfer", {
              defaultValue: "Claim for manual transfer",
            })}
          </Action>
        )}
        {(mine || pending) && !mode && (
          <div className="wallet-actions">
            {mine && (
              <Action
                variant="primary"
                disabled={busy}
                onClick={() => {
                  setMode("completed");
                  setProblem("");
                }}
              >
                {t("finance.recordCompletedTransfer", {
                  defaultValue: "Record completed transfer",
                })}
              </Action>
            )}
            <Action
              disabled={busy}
              variant="secondary"
              onClick={() => {
                setMode("failed");
                setProblem("");
              }}
            >
              {t("finance.failAndReleaseHold", {
                defaultValue: "Fail and release hold",
              })}
            </Action>
          </div>
        )}
        {mode && (mine || (pending && mode === "failed")) && (
          <fieldset disabled={busy}>
            <legend>
              {mode === "completed"
                ? t("finance.recordATransferAlreadySent", {
                    defaultValue: "Record a transfer already sent",
                  })
                : t("finance.releaseHeldFunds", {
                    defaultValue: "Release held funds",
                  })}
            </legend>
            {mode === "completed" ? (
              <>
                <Text
                  label={t("finance.bNBSmartChainTransactionHash", {
                    defaultValue: "BNB Smart Chain transaction hash",
                  })}
                  name="transaction_hash"
                  dir="ltr"
                  value={hash}
                  change={(v) => {
                    setHash(v);
                    setProblem("");
                  }}
                  autoComplete="off"
                />
                <Text
                  label={t("finance.timeTheTransferWasSent", {
                    defaultValue: "Time the transfer was sent",
                  })}
                  name="sent_at"
                  type="datetime-local"
                  step={1}
                  value={sentAt}
                  change={(v) => {
                    setSentAt(v);
                    setProblem("");
                  }}
                  help={t("finance.enterLocalTimeIn", {
                    defaultValue: "Enter local time in {{timeZone}}.",
                    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                  })}
                />
                <p>
                  {t(
                    "finance.completingRecordsYourExternalTransferAndConsumes",
                    {
                      defaultValue:
                        "Completing records your external transfer and consumes the {{amount}} hold.",
                      amount: usd(item.amount_minor, locale),
                    },
                  )}
                </p>
              </>
            ) : (
              <>
                <Text
                  label={t("finance.reasonShownToTheWalletHolder", {
                    defaultValue: "Reason shown to the wallet holder",
                  })}
                  name="reason"
                  value={reason}
                  multiline
                  change={(v) => {
                    setReason(v);
                    setProblem("");
                  }}
                  maxLength={2000}
                />
                <p>
                  {t("finance.confirmOnlyIfNoFundsWereSent", {
                    defaultValue:
                      "Confirm only if no funds were sent. This makes {{amount}} available to the wallet holder again.",
                    amount: usd(item.amount_minor, locale),
                  })}
                </p>
              </>
            )}
            {problem && (
              <p role="alert">{resolveLocalizedText(problem, t, locale)}</p>
            )}
            <div className="wallet-actions">
              <Action
                variant="secondary"
                onClick={() => {
                  setMode(null);
                }}
              >
                {t("finance.back", { defaultValue: "Back" })}
              </Action>
              <Action
                disabled={busy}
                variant={mode === "failed" ? "destructive" : "secondary"}
                onClick={() => void update(mode)}
              >
                {mode === "completed"
                  ? t("finance.confirmCompletedTransfer", {
                      defaultValue: "Confirm completed transfer",
                    })
                  : t("finance.confirmFailureAndRelease", {
                      defaultValue: "Confirm failure and release",
                    })}
              </Action>
            </div>
          </fieldset>
        )}
      </WorkspaceDialog>
    </article>
  );
}
export function WithdrawalQueue() {
  const [params] = useSearchParams();
  return <WithdrawalQueueView key={params.toString()} />;
}
function WithdrawalQueueView() {
  const { t, locale, i18n } = useI18n("wallet");
  const staff = useContext(AuthorizedIdentity)?.session.user?.id ?? "";
  const [params, setParams] = useSearchParams();
  const cursor = params.get("after") ?? "";
  const portal = params.get("portal") === "booster" ? "booster" : "customer";
  const state = params.get("state") ?? "";
  function filter(values: Record<string, string>) {
    setParams((previous) => {
      const next = new URLSearchParams({
        ...Object.fromEntries(previous),
        view: "withdrawals",
        portal: previous.get("portal") === "booster" ? "booster" : "customer",
        ...values,
        after: "",
      });
      next.delete("withdrawal");
      return next;
    });
  }
  function setCursor(after: string) {
    setParams((previous) => ({
      ...Object.fromEntries(previous),
      view: "withdrawals",
      portal: previous.get("portal") === "booster" ? "booster" : "customer",
      after,
    }));
  }
  const queue = useResource(
    "/admin/finance/withdrawals?" +
      new URLSearchParams({
        after: cursor,
        person_portal: portal === "booster" ? "booster" : "customer",
        state,
        user_id: params.get("user_id") ?? "",
        withdrawal: params.get("withdrawal") ?? "",
      }).toString(),
    queueSchema,
  );
  return (
    <section className="catalog-section wallet-admin">
      <h2>
        {t("finance.manualWithdrawals", { defaultValue: "Manual withdrawals" })}
      </h2>
      {params.get("withdrawal") && (
        <p>
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="finance.showingTheSelectedWithdrawal"
            defaults="Showing the selected withdrawal. <link/>"
            values={{}}
            components={{
              link: (
                <Link to={`${financeViewPath("withdrawals")}?portal=${portal}`}>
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
        </p>
      )}
      <nav
        className="admin-view-nav"
        aria-label={t("finance.withdrawalWallets", {
          defaultValue: "Withdrawal wallets",
        })}
      >
        {(["customer", "booster"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-current={portal === value ? "page" : undefined}
            onClick={() => {
              filter({ portal: value });
            }}
          >
            {value === "customer"
              ? t("finance.customerWithdrawals", {
                  defaultValue: "Customer withdrawals",
                })
              : t("finance.boosterWithdrawals", {
                  defaultValue: "Booster withdrawals",
                })}
          </button>
        ))}
      </nav>
      <p>
        {t("finance.claimARequestBeforeSendingFundsOne", {
          defaultValue:
            "Claim a request before sending funds. One staff member handles the transfer and records its proof.",
        })}
      </p>
      {/* Round 12 (L3): one skeleton until the queue's first read answers,
          and nothing below it painted. The page summary used to arrive
          above the filters and push them down (CLS 0.01–0.02). */}
      {!queue.data && !queue.error ? (
        <ListSkeleton
          label={t("finance.loadingWithdrawalRequests", {
            defaultValue: "Loading withdrawal requests…",
          })}
          variant="rows"
        />
      ) : (
        <>
          {queue.data && !queue.error && (
            <dl
              className="wallet-queue-summary"
              aria-label={t("finance.requestsOnThisPage", {
                defaultValue: "Requests on this page",
              })}
            >
              <div>
                <dt>
                  {t("finance.awaitingStaffOnThisPage", {
                    defaultValue: "Awaiting staff on this page",
                  })}
                </dt>
                <dd>
                  {
                    queue.data.withdrawals.filter(
                      (item) => item.state === "pending",
                    ).length
                  }
                </dd>
              </div>
              <div>
                <dt>
                  {t("finance.cashHeldOnThisPage", {
                    defaultValue: "Cash held on this page",
                  })}
                </dt>
                <dd className="money">
                  {usd(
                    queue.data.withdrawals
                      .filter(
                        (item) =>
                          item.state === "pending" ||
                          item.state === "processing",
                      )
                      .reduce(
                        (total, item) => total + BigInt(item.amount_minor),
                        0n,
                      )
                      .toString(),
                    locale,
                  )}
                </dd>
              </div>
              <div>
                <dt>
                  {t("finance.requestsOnThisPage", {
                    defaultValue: "Requests on this page",
                  })}
                </dt>
                <dd>{queue.data.withdrawals.length}</dd>
              </div>
            </dl>
          )}
          {/* ListFilters (§6.9): the person ID is the search, the status a
              grouped filter; Refresh is one secondary action. */}
          <ListFilters
            title={t("finance.filterWithdrawals", {
              defaultValue: "Filter withdrawals",
            })}
            values={Object.fromEntries(
              (["user_id", "state"] as const).flatMap((key) => {
                const value = params.get(key);
                return value ? [[key, value]] : [];
              }),
            )}
            search={{
              key: "user_id",
              label: t("finance.personID", { defaultValue: "Person ID" }),
            }}
            fields={[
              {
                key: "state",
                label: t("finance.withdrawalStatus", {
                  defaultValue: "Withdrawal status",
                }),
                options: [
                  [
                    "",
                    t("finance.allStatuses", { defaultValue: "All statuses" }),
                  ],
                  [
                    "pending",
                    t("finance.awaitingStaff", {
                      defaultValue: "Awaiting staff",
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
            apply={(next) => {
              filter({ user_id: next.user_id ?? "", state: next.state ?? "" });
            }}
          />
          <div className="admin-list-actions">
            <Action
              variant="secondary"
              disabled={queue.loading}
              onClick={queue.reload}
            >
              {t("finance.refreshWithdrawalQueue", {
                defaultValue: "Refresh withdrawal queue",
              })}
            </Action>
          </div>
          <ErrorNotice error={queue.error} />
          {queue.loading && (
            <p role="status" className="ui-visually-hidden">
              {t("finance.checkingWithdrawalRequests", {
                defaultValue: "Checking withdrawal requests…",
              })}
            </p>
          )}
          {queue.data?.withdrawals.length === 0 && (
            <p>
              {t("finance.noWithdrawalRequests", {
                defaultValue: "No withdrawal requests.",
              })}
            </p>
          )}
          {!queue.error &&
            queue.data?.withdrawals.map((item) => (
              <WithdrawalReview
                key={item.id}
                item={item}
                staff={staff}
                reload={queue.reload}
                selected={params.get("withdrawal") === item.id}
              />
            ))}
          <div className="wallet-actions">
            {cursor && (
              <Action
                variant="secondary"
                onClick={() => {
                  setCursor("");
                }}
              >
                {t("finance.latestRequests", {
                  defaultValue: "Latest requests",
                })}
              </Action>
            )}
            {queue.data?.next && (
              <Action
                variant="secondary"
                onClick={() => {
                  setCursor(queue.data?.next ?? "");
                }}
              >
                {t("finance.nextRequests", { defaultValue: "Next requests" })}
              </Action>
            )}
          </div>
        </>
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
  const { t, locale } = useI18n("wallet");
  const queue = useResource("/admin/finance/wallet-topups", exceptionSchema);
  return (
    <section
      aria-label={t("finance.walletTopUpsRequiringAttention", {
        defaultValue: "Wallet top-ups requiring attention",
      })}
    >
      <h3>
        {t("finance.walletTopUpsRequiringAttention", {
          defaultValue: "Wallet top-ups requiring attention",
        })}
      </h3>
      <p>
        {t("finance.checkTheseRequestsAgainstIncomingProviderEvidence", {
          defaultValue:
            "Check these requests against incoming provider evidence. An uncertain invoice may already exist.",
        })}
      </p>
      <StaffRefresh
        loading={queue.loading}
        requestedAt={queue.requestedAt}
        reload={queue.reload}
      />
      <ErrorNotice error={queue.error} />
      {queue.data?.topups.length === 0 && (
        <p>
          {t("finance.noTopUpExceptions", {
            defaultValue: "No top-up exceptions.",
          })}
        </p>
      )}
      {queue.data?.topups.map((item) => (
        <article className="wallet-record" key={item.id}>
          <strong>
            {/* AA2 (D1): only the amount takes the money style. */}
            <span className="money">{usd(item.amount_minor, locale)}</span>
            {separator}
            {item.state === "uncertain"
              ? t("finance.invoiceCreationUncertain", {
                  defaultValue: "Invoice creation uncertain",
                })
              : t("finance.paymentReview", { defaultValue: "Payment review" })}
          </strong>
          <p>
            {t("finance.customerTopUp", {
              defaultValue: "Customer {{userId}} · Top-up {{id}}",
              userId: item.user_id,
              id: item.id,
            })}
          </p>
          <small>
            <LocalTime value={item.created_at} />
          </small>
        </article>
      ))}
    </section>
  );
}
