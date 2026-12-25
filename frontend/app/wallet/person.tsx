import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { Trans } from "react-i18next";
import type { Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { financeViewPath } from "../payments/finance-views";
import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { z } from "../validation";
import { Link, useParams, useSearchParams } from "../portal-router";
import { AuthorizedIdentity } from "../identity/frame";
import { APIError, post } from "../identity/api";
import { MoneyPage } from "../identity/shown-user";
import { Action, Check, ErrorNotice, Text } from "../catalog/controls";
import MoneyInput from "../catalog/money-input";
import { useResource } from "../orders/resource";
import { useActionValidation } from "../ui/action-validation";
import {
  FieldValidation,
  fieldError,
  focusValidationTarget,
  type FieldIssue,
} from "../ui/form-validation";
import { WorkspaceDialog } from "../ui/detail-dialog";
import { PhoneEditNote } from "../ui/editor-lock";
import { walletReceiptHref } from "./presentation";
import { SelectedEntry } from "./activity";
import { PersonActivity } from "./staff-history";
import { CardHead, Pill } from "../admin/staff-page";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import "../payments/finance.css";
import { SpendingCreditSummary } from "./summary";
import {
  balanceSchema,
  creditCategoryLabel,
  grantSchema,
  staffRefundSchema,
  usd,
  uuid,
  walletActivitySchema,
  walletPersonSchema,
  withdrawalSchema,
  refreshWallet,
} from "./model";
import SelectedGrant from "./grant-receipt";
import { WalletPause, type Answer } from "./take-back";
import "./wallet.css";
const personWalletSchema = z.object({
  person: walletPersonSchema,
  balance: balanceSchema,
  grants: z.array(grantSchema),
  activity: walletActivitySchema,
  withdrawals: z.array(withdrawalSchema),
  refunds: z.array(staffRefundSchema).default([]),
});
const grantResult = z.object({ grant: grantSchema, balance: balanceSchema });
const grantInput = z.object({
  request_key: z.string(),
  amount_minor: z.string(),
  categories: z.array(z.enum(["shop", "accounts", "boosting"])),
  reason: z.string(),
  customer_message: z.string(),
});
type GrantInput = z.infer<typeof grantInput>;
// Board order (AdmFinWallet); none starts ticked (#570, Q5).
const categoryLabels = {
  boosting: "Boosting",
  shop: "Shop",
  accounts: "Accounts",
} as const;
/** Report every missing grant detail so its first control can receive focus. */
function grantIssues(
  amount: string,
  categories: GrantInput["categories"],
  reason: string,
  message: string,
) {
  const issues: FieldIssue[] = [];
  if (!/^\d+$/.test(amount) || BigInt(amount) <= 0n)
    issues.push({
      path: "amount_minor",
      message: localizedText("wallet:person.positiveUsd", {
        defaultValue: "Enter a USD amount above 0, such as 12.50.",
      }),
    });
  if (!categories.length)
    issues.push({
      path: "categories",
      message: localizedText("wallet:person.chooseCategory", {
        defaultValue: "Choose at least one category.",
      }),
    });
  if (reason.trim().length < 10)
    issues.push({
      path: "reason",
      message: localizedText("wallet:person.shortReason", {
        defaultValue: "This reason is too short. Enter at least 10 characters.",
      }),
    });
  if (message.length > 300)
    issues.push({
      path: "customer_message",
      message: localizedText("wallet:person.messageLimit", {
        defaultValue: "Keep this message within 300 characters.",
      }),
    });
  return issues;
}
/** Payments' own words for these answers name things a grant does not have. */
function grantRefusal(error: unknown, t: Translator) {
  const code = error instanceof APIError ? error.code : "";
  if (code === "payment_invalid")
    return t("wallet:person.thisCreditWasNotAdded", {
      defaultValue:
        "This credit was not added. Check the details and make sure the customer's account is active, then try again.",
    });
  // An earlier request may be recorded, so this says neither.
  if (code === "payment_conflict")
    return t("wallet:person.somethingChangedCheckBeforeAnotherCredit", {
      defaultValue:
        "Something changed since you opened this form. Check this customer's wallet activity before you send another credit.",
    });
  return undefined;
}
/** The group takes focus so its description announces the one shared error. */
function GrantCategories({ children }: { children: ReactNode }) {
  const { t, locale } = useI18n("wallet");
  const id = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  useEffect(
    () =>
      register?.({
        name: "categories",
        id,
        label: t("person.eligibleCategories", {
          defaultValue: "Eligible categories",
        }),
      }),
    [register, id, t],
  );
  const error = fieldError(validation, "categories", t, locale);
  return (
    <fieldset
      id={id}
      className="wallet-grant-categories"
      tabIndex={-1}
      aria-describedby={error ? `${id}-error` : undefined}
    >
      <legend>
        {t("person.eligibleCategories", {
          defaultValue: "Eligible categories",
        })}
      </legend>
      {children}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </fieldset>
  );
}
function GrantCredit({
  id,
  name,
  actor,
  reload,
}: {
  id: string;
  name: string;
  actor: string;
  reload: () => void;
}) {
  const { t, locale } = useI18n("wallet");
  const storageKey = "playora.wallet.grant." + actor + "." + id;
  const stored = () => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      return raw ? grantInput.parse(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  };
  const [saved, setSaved] = useState<GrantInput | null>(stored);
  /** A late answer to an old request must not drop a newer one (#862). */
  const forget = (request: GrantInput) => {
    if (stored()?.request_key === request.request_key)
      sessionStorage.removeItem(storageKey);
  };
  const [amount, setAmount] = useState(saved?.amount_minor ?? "");
  const [categories, setCategories] = useState<GrantInput["categories"]>(
    saved?.categories ?? [],
  );
  const [reason, setReason] = useState(saved?.reason ?? "");
  const [message, setMessage] = useState(saved?.customer_message ?? "");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<LocalizedText>("");
  const [open, setOpen] = useState(false);
  const lock = useRef(false);
  const form = useActionValidation();
  const { validation } = form;
  const outcome = useRef<HTMLDivElement>(null);
  const hasOutcome = !!error || !!notice;
  useEffect(() => {
    // A rejection naming fields focuses them instead. Otherwise announce the
    // result and keep it and the next action on screen, including when a long
    // reference wraps on phones. Runs per outcome, never while correcting a field.
    if (
      busy ||
      (!error && !notice) ||
      (error instanceof APIError && error.issues.length > 0)
    )
      return;
    const frame = requestAnimationFrame(() => {
      focusValidationTarget(outcome.current);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [busy, error, notice]);
  async function submit() {
    if (lock.current) return;
    setError(null);
    setNotice("");
    // A saved request is immutable: only the server can decide its outcome.
    const issues = saved
      ? []
      : grantIssues(amount, categories, reason, message);
    if (!confirmed)
      issues.push({
        path: "confirm_grant",
        message: localizedText("ui:consentCheckbox.tickThisBoxToContinue", {
          defaultValue: "Tick this box to continue.",
        }),
      });
    if (!form.check(issues)) return;
    const input = saved ?? {
      request_key: crypto.randomUUID(),
      amount_minor: amount,
      categories,
      reason,
      customer_message: message,
    };
    setSaved(input);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(input));
    } catch {
      /* The request key remains stable for this mounted review. */
    }
    lock.current = true;
    setBusy(true);
    try {
      const result = await post(
        `/admin/finance/wallets/${id}/grants`,
        input,
        grantResult,
      );
      forget(input);
      setSaved(null);
      setConfirmed(false);
      setAmount("");
      setCategories([]);
      setReason("");
      setMessage("");
      setNotice(
        localizedText("wallet:person.spendingCreditAddedToReference", {
          defaultValue:
            "{{amount}} spending credit added to {{name}}. Reference {{id}}.",
          amount: usd(result.grant.amount_minor, locale),
          name: name,
          id: result.grant.id,
        }),
      );
      reload();
      refreshWallet();
    } catch (cause) {
      setError(cause);
      form.server(cause);
      // A refused first send recorded nothing, so the form opens for correction.
      // A refused check of a saved request usually says nothing about that
      // request, and dropping its key could grant the credit twice (#848). Only
      // payment_invalid means it was not recorded: this exact input was never
      // acceptable, or the server looked for the key and did not find it.
      if (
        cause instanceof APIError &&
        (saved
          ? cause.code === "payment_invalid"
          : cause.status < 500 &&
            cause.code !== "recent_auth_required" &&
            cause.code !== "mfa_required")
      ) {
        setSaved(null);
        forget(input);
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="wallet-grant-action">
      {/* Round 11 (J2): no credit grant on an admin phone. D6: the phone
          note says why, as the other finance decisions do. */}
      <PhoneEditNote />
      <span data-edit-entry>
        <Action
          variant="primary"
          onClick={() => {
            setOpen(true);
          }}
        >
          <Icon name="plus" size="sm" />
          {t("person.grantSpendingCredit", {
            defaultValue: "Grant spending credit",
          })}
        </Action>
      </span>
      {saved && (
        <p role="status">
          {t("person.aCreditRequestNeedsReviewOpenIt", {
            defaultValue:
              "A credit request needs review. Open it to check the saved result.",
          })}
        </p>
      )}
      <WorkspaceDialog
        money
        open={open}
        title={t("person.grantSpendingCredit", {
          defaultValue: "Grant spending credit",
        })}
        busy={busy}
        onClose={() => {
          setOpen(false);
        }}
      >
        <div className="finance-grant">
          <FieldValidation value={validation}>
            <p>
              {t("person.ownerOnlyCreditForOneSharedAmount", {
                defaultValue:
                  "Owner-only credit for {{name}}. One shared amount across selected categories, with no expiry. It cannot be withdrawn.",
                name: name,
              })}
            </p>
            {saved && (
              <p role="status">
                {t("person.anEarlierRequestIsSavedCheckThis", {
                  defaultValue:
                    "An earlier request is saved. Check this same request to recover its result; its amount and categories stay unchanged.",
                })}
              </p>
            )}
            <fieldset disabled={busy || !!saved}>
              <MoneyInput
                name="amount_minor"
                label={t("person.sharedSpendingCreditAmount", {
                  defaultValue: "Shared spending-credit amount",
                })}
                currency="USD"
                precision={2}
                value={amount}
                change={(value) => {
                  setAmount(value);
                  setConfirmed(false);
                }}
              />
              <GrantCategories>
                {(
                  Object.keys(categoryLabels) as Array<
                    keyof typeof categoryLabels
                  >
                ).map((key) => (
                  <Check
                    key={key}
                    name={`category_${key}`}
                    label={creditCategoryLabel(key, t)}
                    value={categories.includes(key)}
                    change={(checked) => {
                      setCategories(
                        checked
                          ? [...categories, key]
                          : categories.filter((category) => category !== key),
                      );
                      setConfirmed(false);
                      validation.correct("categories");
                    }}
                  />
                ))}
              </GrantCategories>
              <Text
                name="reason"
                label={t("person.internalReason", {
                  defaultValue: "Internal reason",
                })}
                multiline
                value={reason}
                change={setReason}
                maxLength={2000}
                help={t("person.enterAtLeast10CharactersThisReason", {
                  defaultValue:
                    "Enter at least 10 characters. This reason is recorded for staff.",
                })}
              />
              <Text
                name="customer_message"
                label={t("person.messageShownToTheCustomerOptional", {
                  defaultValue: "Message shown to the customer (optional)",
                })}
                multiline
                value={message}
                change={setMessage}
                maxLength={300}
                help={t("person.upTo300CharactersThisMessageAppears", {
                  defaultValue:
                    "Up to 300 characters. This message appears with the credit grant.",
                })}
              />
            </fieldset>
            <div className="wallet-pending-notice">
              <strong>
                {t("person.reviewThisCreditGrant", {
                  defaultValue: "Review this credit grant",
                })}
              </strong>
              <p>
                {t("person.customerWallet2", {
                  defaultValue: "{{name}}\u00a0· Customer wallet",
                  name: name,
                })}
              </p>
              <p>
                {t("person.sharedAcross", {
                  defaultValue: "{{value}} shared across {{value1}}.",
                  value: /^\d+$/.test(amount)
                    ? usd(amount, locale)
                    : t("person.enterAnAmount", {
                        defaultValue: "Enter an amount",
                      }),
                  value1: categories.length
                    ? categories
                        .map((category) => creditCategoryLabel(category, t))
                        .join(", ")
                    : t("person.selectedCategories", {
                        defaultValue: "the selected categories",
                      }),
                })}
              </p>
              <p>
                {t("person.noExpiryCannotBeWithdrawn", {
                  defaultValue: "No expiry · Cannot be withdrawn",
                })}
              </p>
            </div>
            <Check
              name="confirm_grant"
              value={confirmed}
              change={setConfirmed}
              disabled={busy}
              label={t("person.iReviewedAndTheSelectedCategories", {
                defaultValue:
                  "I reviewed {{name}}, {{value}} and the selected categories",
                name: name,
                value: /^\d+$/.test(amount)
                  ? usd(amount, locale)
                  : t("person.theAmount", { defaultValue: "the amount" }),
              })}
            />
            {hasOutcome && (
              <div ref={outcome} tabIndex={-1}>
                <ErrorNotice error={error} message={grantRefusal(error, t)} />
                {notice && (
                  <p role="status">{resolveLocalizedText(notice, t, locale)}</p>
                )}
              </div>
            )}
            <div className="finance-actions">
              <button
                type="button"
                className="btn"
                data-variant="ghost"
                disabled={busy}
                onClick={() => {
                  setOpen(false);
                }}
              >
                {t("ui:listFilters.cancel", { defaultValue: "Cancel" })}
              </button>
              <Action
                variant="primary"
                onClick={() => void submit()}
                busy={busy}
                busyLabel={t("person.recordingCredit", {
                  defaultValue: "Recording credit…",
                })}
              >
                {saved
                  ? t("person.checkTheSavedCreditRequest", {
                      defaultValue: "Check the saved credit request",
                    })
                  : t("person.confirmSpendingCredit", {
                      defaultValue: "Confirm spending credit",
                    })}
              </Action>
            </div>
          </FieldValidation>
        </div>
      </WorkspaceDialog>
    </div>
  );
}
export default function PersonWallet() {
  const { t, locale, i18n } = useI18n("wallet");
  const id = useParams().id ?? "";
  const [params, setParams] = useSearchParams();
  const identity = useContext(AuthorizedIdentity);
  const heading = useRef<HTMLHeadingElement>(null);
  // Refresh wallet re-reads the activity too.
  const [refreshes, setRefreshes] = useState(0);
  // The wallet whose activity has answered; another person's wallet waits again.
  const [answeredFor, setAnsweredFor] = useState("");
  const activityAnswered = answeredFor === id;
  const activityReady = useCallback(() => {
    setAnsweredFor(id);
  }, [id]);
  const resource = useResource(
    `/admin/finance/wallets/${id}`,
    personWalletSchema,
  );
  const refresh = () => {
    resource.reload();
    setRefreshes((count) => count + 1);
  };
  const value = resource.error ? null : resource.data;
  // Until the wallet is read again, the answer to a take-back is the newest.
  const [answer, setAnswer] = useState<{ to: unknown; now: Answer } | null>(
    null,
  );
  const latest = value && answer?.to === value ? answer.now : value;
  const name = value ? value.person.display_name || value.person.email : "";
  const booster = value?.person.portal === "booster";
  const owner = identity?.session.user?.role === "owner";
  const entry = params.get("entry") ?? "";
  return (
    <div className="staff-page finance-page">
      <MoneyPage />
      <div className="finance-toolbar">
        <Link to={financeViewPath("wallet-activity")}>
          <Icon name="arrow-left" directional />
          {t("person.financeWalletActivity", {
            defaultValue: "Finance wallet activity",
          })}
        </Link>
      </div>
      {resource.error ? (
        <RegionError
          error={resource.error}
          message={t("person.walletCouldNotLoad", {
            defaultValue: "We couldn't load this wallet.",
          })}
          retry={resource.reload}
          busy={resource.loading}
        />
      ) : !value || !latest ? (
        <p className="staff-panel-line finance-loading" role="status">
          <Icon name="hourglass-medium" />
          <span>
            {t("person.loadingWallet", { defaultValue: "Loading wallet…" })}
          </span>
        </p>
      ) : (
        <>
          <section
            className="ui-card finance-card"
            aria-labelledby="finance-wallet-heading"
          >
            <div className="staff-card-head">
              <div className="staff-card-title">
                <h2
                  id="finance-wallet-heading"
                  className="staff-h3"
                  ref={heading}
                  tabIndex={-1}
                >
                  {booster
                    ? t("person.boosterWalletOf", {
                        defaultValue: "{{name}}\u00a0· Booster earnings wallet",
                        name,
                      })
                    : t("person.customerWallet2", {
                        defaultValue: "{{name}}\u00a0· Customer wallet",
                        name,
                      })}
                </h2>
                <p className="staff-small staff-subtle">
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="person.identity"
                    defaults="Identity <code/>"
                    values={{}}
                    components={{
                      code: (
                        <bdi dir="ltr" className="staff-mono">
                          {value.person.id}
                        </bdi>
                      ),
                    }}
                  />
                  {" · "}
                  <bdi dir="ltr">{value.person.email}</bdi>
                </p>
              </div>
              <div className="staff-card-tools">
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  disabled={resource.loading}
                  onClick={refresh}
                >
                  {t("person.refreshWallet", {
                    defaultValue: "Refresh wallet",
                  })}
                </button>
                {/* D17: a phone or tablet card opens this wallet (G6), so the
                    access record is reached from here. By id only: an email
                    in a URL stays in history and logs (#816). */}
                {identity?.session.capabilities.includes("admin") && (
                  <Link
                    className="btn"
                    data-variant="secondary"
                    data-size="sm"
                    to={
                      booster
                        ? `/admin/team/boosters?${new URLSearchParams({ search: id, access: id }).toString()}`
                        : `/admin/customers/${encodeURIComponent(id)}?${new URLSearchParams({ access: id }).toString()}`
                    }
                  >
                    {t("person.manageAccess", {
                      defaultValue: "Manage access",
                    })}
                  </Link>
                )}
              </div>
            </div>
            <WalletPause
              key={id}
              user={id}
              name={name}
              balance={latest.balance}
              refunds={latest.refunds}
              answered={(now) => {
                setAnswer({ to: value, now });
              }}
              reload={refresh}
              heading={heading}
            />
            <dl className="staff-kpis staff-kpis-2">
              <div className="staff-kpi">
                <dt className="staff-kpi-label">
                  {t("person.availableCash", {
                    defaultValue: "Available cash",
                  })}
                </dt>
                <dd className="staff-kpi-value staff-money">
                  {usd(latest.balance.available_minor, locale)}
                </dd>
              </div>
              <div className="staff-kpi">
                <dt className="staff-kpi-label">
                  {t("person.heldForWithdrawals", {
                    defaultValue: "Held for withdrawals",
                  })}
                </dt>
                <dd className="staff-kpi-value staff-money">
                  {usd(latest.balance.held_minor, locale)}
                </dd>
              </div>
            </dl>
            <SpendingCreditSummary balance={value.balance} />
            {booster && (
              <p className="staff-small staff-muted finance-plain">
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="person.agreedEarningsAwaitingReleaseNot"
                  defaults="<money>{{amount}}</money> agreed earnings awaiting release · Not yet withdrawable"
                  values={{
                    amount: usd(value.balance.pending_earnings_minor, locale),
                  }}
                  components={{ money: <span className="staff-money" /> }}
                />
              </p>
            )}
            <nav
              className="staff-links finance-records"
              aria-label={t("person.walletRecords", {
                defaultValue: "Wallet records",
              })}
            >
              <Link
                className="btn"
                data-variant="secondary"
                data-size="sm"
                to={`${financeViewPath("withdrawals")}?portal=${value.person.portal}&state=all&user_id=${id}`}
              >
                {t("person.withdrawalHistory", {
                  defaultValue: "Withdrawal history",
                })}
              </Link>
              {booster ? (
                <>
                  <Link
                    className="btn"
                    data-variant="secondary"
                    data-size="sm"
                    to={`${financeViewPath("booster-earnings")}?user_id=${id}`}
                  >
                    {t("person.earningsAgreements", {
                      defaultValue: "Earnings agreements",
                    })}
                  </Link>
                  <Link
                    className="btn"
                    data-variant="secondary"
                    data-size="sm"
                    to={`/admin/orders?assigned=${id}`}
                  >
                    {t("person.assignedWork", {
                      defaultValue: "Assigned work",
                    })}
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    className="btn"
                    data-variant="secondary"
                    data-size="sm"
                    to={`${financeViewPath("deposits")}?user_id=${id}`}
                  >
                    {t("person.deposits", { defaultValue: "Deposits" })}
                  </Link>
                  <Link
                    className="btn"
                    data-variant="secondary"
                    data-size="sm"
                    to={`/admin/orders?customer=${id}`}
                  >
                    {t("person.orders", { defaultValue: "Orders" })}
                  </Link>
                  <Link
                    className="btn"
                    data-variant="secondary"
                    data-size="sm"
                    to={`/admin/support?customer=${id}`}
                  >
                    {t("person.support", { defaultValue: "Support" })}
                  </Link>
                </>
              )}
            </nav>
          </section>
          {uuid.test(entry) && (
            <SelectedEntry
              key={entry}
              endpoint={`/admin/finance/wallets/${id}/activity`}
              id={entry}
              fallbackFocus={heading}
              onClose={() => {
                setParams((next) => {
                  next.delete("entry");
                  return next;
                });
              }}
            />
          )}
          <PersonActivity
            key={refreshes}
            person={{ id, portal: value.person.portal }}
            onAnswered={activityReady}
          />
          {uuid.test(params.get("grant") ?? "") && (
            <SelectedGrant
              key={params.get("grant")}
              endpoint={`/admin/finance/wallets/${id}`}
              id={params.get("grant") ?? ""}
              fallbackFocus={heading}
            />
          )}
          {activityAnswered && !booster && (
            <section
              className="ui-card finance-card"
              aria-labelledby="finance-grants-heading"
            >
              <CardHead
                id="finance-grants-heading"
                title={t("person.spendingCreditGrants", {
                  defaultValue: "Spending credit grants",
                })}
                note={t("person.sharedAmountsEligibleCategoriesAndReceipts", {
                  defaultValue:
                    "Shared amounts, eligible categories and receipts",
                })}
              >
                {owner && identity.session.user && (
                  <>
                    <Pill tone="closed">
                      {t("person.ownerRole", { defaultValue: "Owner" })}
                    </Pill>
                    <GrantCredit
                      key={id + identity.session.user.id}
                      id={id}
                      actor={identity.session.user.id}
                      name={name}
                      reload={resource.reload}
                    />
                  </>
                )}
              </CardHead>
              {value.grants.length === 0 ? (
                <p className="staff-panel-line">
                  {t("person.noSpendingCreditGrants", {
                    defaultValue: "No spending credit grants.",
                  })}
                </p>
              ) : (
                <div className="finance-list">
                  {value.grants.map((grant) => (
                    <div
                      key={grant.id}
                      className="finance-panel finance-payout"
                    >
                      <div className="finance-cell">
                        <span>
                          <Trans
                            i18n={i18n}
                            t={t}
                            i18nKey="person.remainingOf"
                            defaults="<money>{{amount}}</money> remaining of <money>{{amount1}}</money>"
                            values={{
                              amount: usd(grant.remaining_minor, locale),
                              amount1: usd(grant.amount_minor, locale),
                            }}
                            components={{
                              money: <span className="staff-money" />,
                            }}
                          />
                        </span>
                        <span className="staff-small staff-subtle">
                          {t("person.noExpiryCannotBe", {
                            defaultValue:
                              "{{value}} · No expiry · Cannot be withdrawn",
                            value: grant.categories
                              .map((category) =>
                                creditCategoryLabel(category, t),
                              )
                              .join(", "),
                          })}
                        </span>
                      </div>
                      <Link
                        className="btn"
                        data-variant="secondary"
                        data-size="sm"
                        to={walletReceiptHref(params, "grant", grant.id)}
                      >
                        {t("person.viewCreditGrant", {
                          defaultValue: "View credit grant",
                        })}
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
