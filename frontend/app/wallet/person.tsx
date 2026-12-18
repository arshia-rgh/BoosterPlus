import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { financeViewPath } from "../payments/finance-views";
import { Disclosure } from "../ui/primitives/disclosure";
import {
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
import {
  WalletHistory,
  WalletRecordLink,
  walletReceiptHref,
} from "./presentation";
import WalletActivity from "./activity";
import { SpendingCreditSummary } from "./summary";
import {
  balanceSchema,
  creditCategoryLabel,
  grantSchema,
  usd,
  uuid,
  walletActivitySchema,
  walletPersonSchema,
  withdrawalSchema,
  refreshWallet,
} from "./model";
import SelectedGrant from "./grant-receipt";
import "./wallet.css";
const personWalletSchema = z.object({
  person: walletPersonSchema,
  balance: balanceSchema,
  grants: z.array(grantSchema),
  activity: walletActivitySchema,
  withdrawals: z.array(withdrawalSchema),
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
const categoryLabels = {
  shop: "Shop",
  accounts: "Accounts",
  boosting: "Boosting",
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
  const [saved, setSaved] = useState<GrantInput | null>(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      return raw ? grantInput.parse(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  });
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
    if (lock.current || !confirmed) return;
    setError(null);
    setNotice("");
    // A saved request is immutable: only the server can decide its outcome.
    if (
      !form.check(saved ? [] : grantIssues(amount, categories, reason, message))
    )
      return;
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
      try {
        sessionStorage.removeItem(storageKey);
      } catch {
        /* Saved receipt is authoritative. */
      }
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
      if (
        cause instanceof APIError &&
        cause.status < 500 &&
        cause.code !== "recent_auth_required" &&
        cause.code !== "mfa_required"
      ) {
        setSaved(null);
        try {
          sessionStorage.removeItem(storageKey);
        } catch {
          /* Keep memory recovery. */
        }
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
                defaultValue: "{{name}} · Customer wallet",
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
              <ErrorNotice error={error} />
              {notice && (
                <p role="status">{resolveLocalizedText(notice, t, locale)}</p>
              )}
            </div>
          )}
          <Action
            variant="primary"
            disabled={busy || !confirmed}
            onClick={() => void submit()}
          >
            {busy
              ? t("person.recordingCredit", {
                  defaultValue: "Recording credit…",
                })
              : saved
                ? t("person.checkTheSavedCreditRequest", {
                    defaultValue: "Check the saved credit request",
                  })
                : t("person.confirmSpendingCredit", {
                    defaultValue: "Confirm spending credit",
                  })}
          </Action>
        </FieldValidation>
      </WorkspaceDialog>
    </div>
  );
}
export default function PersonWallet() {
  const { t, locale, i18n } = useI18n("wallet");
  const id = useParams().id ?? "";
  const [params] = useSearchParams();
  const identity = useContext(AuthorizedIdentity);
  const heading = useRef<HTMLHeadingElement>(null);
  const resource = useResource(
    `/admin/finance/wallets/${id}`,
    personWalletSchema,
  );
  const value = resource.data;
  return (
    <div className="wallet-admin">
      <Link to={financeViewPath("wallet-activity")}>
        {t("person.financeWalletActivity", {
          defaultValue: "← Finance wallet activity",
        })}
      </Link>
      <ErrorNotice error={resource.error} />
      <Action
        variant="secondary"
        onClick={resource.reload}
        disabled={resource.loading}
      >
        {t("person.refreshWallet", { defaultValue: "Refresh wallet" })}
      </Action>
      {resource.loading && (
        <p role="status">
          {t("person.loadingWallet", { defaultValue: "Loading wallet…" })}
        </p>
      )}
      {value && !resource.error && (
        <>
          <section className="catalog-section wallet-overview">
            <h2 ref={heading} tabIndex={-1}>
              {value.person.display_name || value.person.email}
            </h2>
            <p>
              {value.person.portal === "booster"
                ? t("person.boosterEarningsWallet", {
                    defaultValue: "Booster earnings wallet",
                  })
                : t("person.customerWallet", {
                    defaultValue: "Customer wallet",
                  })}{" "}
              · {value.person.email}
              {/* D17: a phone or tablet card opens this wallet (G6), so the
                  access record is reached from here. Searching the email
                  (unique per portal) puts the person on the first page. */}
              {identity?.session.capabilities.includes("admin") && (
                <>
                  {" · "}
                  <Link
                    to={`${value.person.portal === "booster" ? "/admin/team/boosters" : "/admin/customers"}?${new URLSearchParams({ search: value.person.email, access: id }).toString()}`}
                  >
                    {t("person.manageAccess", {
                      defaultValue: "Manage access",
                    })}
                  </Link>
                </>
              )}
            </p>
            <dl className="wallet-facts wallet-balance-grid">
              <div>
                <dt>
                  {t("person.availableCash", {
                    defaultValue: "Available cash",
                  })}
                </dt>
                <dd className="wallet-figure">
                  {usd(value.balance.available_minor, locale)}
                </dd>
              </div>
              <div>
                <dt>
                  {t("person.heldForWithdrawals", {
                    defaultValue: "Held for withdrawals",
                  })}
                </dt>
                <dd className="wallet-secondary-figure">
                  {usd(value.balance.held_minor, locale)}
                </dd>
              </div>
            </dl>
            <SpendingCreditSummary balance={value.balance} />
            {value.person.portal === "booster" && (
              <p className="wallet-pending-notice">
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="person.agreedEarningsAwaitingReleaseNot"
                  defaults="<money>{{amount}}</money> agreed earnings awaiting release · Not yet withdrawable"
                  values={{
                    amount: usd(value.balance.pending_earnings_minor, locale),
                  }}
                  components={{ money: <span className="money" /> }}
                />
              </p>
            )}
            <Disclosure
              className="wallet-identity"
              summary={t("person.walletIdentity", {
                defaultValue: "Wallet identity",
              })}
            >
              <p>
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="person.identity"
                  defaults="Identity <code/>"
                  values={{}}
                  components={{
                    code: <code dir="ltr">{value.person.id}</code>,
                  }}
                />
              </p>
            </Disclosure>
            {value.balance.frozen && (
              <p role="status">
                {t("person.spendingAndWithdrawalsPausedForFinanceReview", {
                  defaultValue:
                    "Spending and withdrawals paused for Finance review.",
                })}
              </p>
            )}
            <div className="catalog-actions">
              <Link
                to={`${financeViewPath("withdrawals")}?portal=${value.person.portal}&user_id=${id}`}
              >
                {t("person.withdrawalHistory", {
                  defaultValue: "Withdrawal history",
                })}
              </Link>
              {value.person.portal === "customer" ? (
                <>
                  <Link to={`${financeViewPath("deposits")}?user_id=${id}`}>
                    {t("person.deposits", { defaultValue: "Deposits" })}
                  </Link>
                  <Link to={`/admin/orders?customer=${id}`}>
                    {t("person.orders", { defaultValue: "Orders" })}
                  </Link>
                  <Link to={`/admin/support?customer=${id}`}>
                    {t("person.support", { defaultValue: "Support" })}
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to={`${financeViewPath("booster-earnings")}?user_id=${id}`}
                  >
                    {t("person.earningsAgreements", {
                      defaultValue: "Earnings agreements",
                    })}
                  </Link>
                  <Link to={`/admin/orders?assigned=${id}`}>
                    {t("person.assignedWork", {
                      defaultValue: "Assigned work",
                    })}
                  </Link>
                </>
              )}
            </div>
          </section>
          {value.person.portal === "customer" &&
            identity?.session.user?.role === "owner" && (
              <GrantCredit
                key={id + identity.session.user.id}
                id={id}
                actor={identity.session.user.id}
                name={value.person.display_name || value.person.email}
                reload={resource.reload}
              />
            )}
          {uuid.test(params.get("grant") ?? "") && (
            <SelectedGrant
              key={params.get("grant")}
              endpoint={`/admin/finance/wallets/${id}`}
              id={params.get("grant") ?? ""}
              fallbackFocus={heading}
            />
          )}
          <WalletActivity endpoint={`/admin/finance/wallets/${id}/activity`} />
          {value.grants.length > 0 && (
            <WalletHistory
              title={t("person.spendingCreditGrants", {
                defaultValue: "Spending credit grants",
              })}
              count={value.grants.length}
              description={t(
                "person.sharedAmountsEligibleCategoriesAndReceipts",
                {
                  defaultValue:
                    "Shared amounts, eligible categories and receipts",
                },
              )}
            >
              {value.grants.map((grant) => (
                <WalletRecordLink
                  key={grant.id}
                  title={t("person.remainingOf", {
                    defaultValue: "{{amount}} remaining of {{amount1}}",
                    amount: usd(grant.remaining_minor, locale),
                    amount1: usd(grant.amount_minor, locale),
                  })}
                  description={t("person.noExpiryCannotBe", {
                    defaultValue: "{{value}} · No expiry · Cannot be withdrawn",
                    value: grant.categories
                      .map((category) => creditCategoryLabel(category, t))
                      .join(", "),
                  })}
                  href={walletReceiptHref(params, "grant", grant.id)}
                  action={t("person.viewCreditGrant", {
                    defaultValue: "View credit grant",
                  })}
                />
              ))}
            </WalletHistory>
          )}
        </>
      )}
    </div>
  );
}
