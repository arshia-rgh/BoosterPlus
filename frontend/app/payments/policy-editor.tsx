import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { useI18n } from "../i18n/provider";
import { useEditorLock } from "../ui/editor-lock";
import { Disclosure } from "../ui/primitives/disclosure";
import "./policy-editor.css";
import {
  FieldValidation,
  useFormValidation,
  type FieldIssue,
} from "../ui/form-validation";
import { policyIssues } from "./policy-validation";
import { useEffect, useRef, useState } from "react";
import { useBlocker } from "../portal-router";
import { useHasRecordDraftBoundary, useRecordDraft } from "../ui/record-drafts";
import PolicyPreview from "./policy-preview";
import {
  Action,
  Check,
  ErrorNotice,
  Issues,
  NumberInput,
  Text,
} from "../catalog/controls";
import { APIError, post } from "../identity/api";
import {
  settingsSchema,
  getRemedyLabels,
  remedyText,
  emptyRemedies,
  type Settings,
  type Policy,
} from "./model";
function PolicyLeaveGuard({ dirty, busy }: { dirty: boolean; busy: boolean }) {
  const { t } = useI18n("payments");
  const leavePanel = useRef<HTMLElement>(null);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (dirty || busy) && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (!dirty && !busy) return;
    const prevent = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", prevent);
    return () => {
      window.removeEventListener("beforeunload", prevent);
    };
  }, [dirty, busy]);
  useEffect(() => {
    if (blocker.state === "blocked") {
      leavePanel.current?.focus();
      leavePanel.current?.scrollIntoView({ block: "center" });
    }
  }, [blocker.state]);
  return (
    <>
      {blocker.state === "blocked" && (
        <section
          ref={leavePanel}
          tabIndex={-1}
          role="alert"
          aria-label={t("policyEditor.unsavedPaymentPolicy", {
            defaultValue: "Unsaved payment policy",
          })}
        >
          <h2>
            {t("policyEditor.keepYourPolicyDraft", {
              defaultValue: "Keep your policy draft?",
            })}
          </h2>
          <p>
            {t("policyEditor.leavingFinanceDiscardsUnsavedPolicyEditsFinance", {
              defaultValue:
                "Leaving finance discards unsaved policy edits. Finance workspace sections preserve them.",
            })}
          </p>
          <div className="catalog-actions">
            <Action
              onClick={() => {
                blocker.reset();
              }}
            >
              {t("policyEditor.stayWithPolicyDraft", {
                defaultValue: "Stay with policy draft",
              })}
            </Action>
            <Action
              variant="destructive"
              disabled={busy}
              onClick={() => {
                blocker.proceed();
              }}
            >
              {t("policyEditor.discardPolicyDraftAndLeave", {
                defaultValue: "Discard policy draft and leave",
              })}
            </Action>
          </div>
        </section>
      )}
    </>
  );
}

export default function PaymentPolicyEditor({
  settings,
  done,
  unavailable = false,
  active = true,
}: {
  settings: Settings;
  done: () => void;
  unavailable?: boolean;
  active?: boolean;
}) {
  const { t, locale } = useI18n("payments");
  // Below 768 the policy is for reading (DESIGN §7.4).
  const locked = useEditorLock();
  const [saved, setSaved] = useState(settings);
  const [data, updateData] = useState(settings.draft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [preview, setPreview] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [notice, setNotice] = useState<LocalizedText>("");
  const [issues, setIssues] = useState<FieldIssue[]>([]);
  const validation = useFormValidation(
    issues,
    (name) => {
      setIssues((old) => old.filter((issue) => issue.path !== name));
    },
    undefined,
    active && !busy,
  );
  const lock = useRef(false);
  const previewPanel = useRef<HTMLElement>(null);
  const dirty = JSON.stringify(data) !== JSON.stringify(saved.draft);
  const stale = settings.version > saved.version;
  const hasDraftBoundary = useHasRecordDraftBoundary();
  useRecordDraft(dirty, busy);
  useEffect(() => {
    if (preview) previewPanel.current?.focus();
  }, [preview]);
  function reset(current: Settings) {
    setSaved(current);
    updateData(current.draft);
    setPreview(false);
    setReviewed(false);
    setError(null);
    setIssues([]);
  }
  if (stale && !dirty && !busy) reset(settings);
  function setData(value: Policy) {
    updateData(value);
    setPreview(false);
    setReviewed(false);
    setNotice("");
  }
  const remedies = data.remedies ?? emptyRemedies;
  const invalidPaths = new Set(
    policyIssues(data, localizedText).map((issue) => issue.path),
  );
  const summary = (label: string, paths: readonly string[]) => {
    const matches = (path: string) =>
      paths.some((prefix) => path === prefix || path.startsWith(prefix + "."));
    const incomplete = [...invalidPaths].filter(matches).length;
    const errors = issues.filter((issue) => matches(issue.path)).length;
    return (
      <>
        <span>{label}</span>
        <small>
          {incomplete
            ? t("policyEditor.needReview", {
                defaultValue: "{{value}} need review",
                value: String(incomplete),
              })
            : t("policyEditor.complete", { defaultValue: "Complete" })}
          {errors > 0 &&
            ` · ${String(errors)} ${errors === 1 ? "error" : "errors"}`}
        </small>
      </>
    );
  };
  async function save(action: "save" | "publish") {
    if (
      lock.current ||
      unavailable ||
      stale ||
      (action === "publish" && (dirty || !preview || !reviewed))
    )
      return;
    const invalid = policyIssues(data, localizedText);
    setIssues(invalid);
    if (invalid.length) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      const result = await post(
        "/admin/finance/policy",
        { version: saved.version, action, data },
        settingsSchema,
      );
      reset(result);
      setNotice(
        action === "publish"
          ? localizedText(
              "payments:policyEditor.paymentPolicyPublishedExistingAgreementsKeepTheir",
              {
                defaultValue:
                  "Payment policy published. Existing agreements keep their accepted terms.",
              },
            )
          : localizedText(
              "payments:policyEditor.policyDraftSavedPreviewAndReviewThis",
              {
                defaultValue:
                  "Policy draft saved. Preview and review this saved revision before publishing.",
              },
            ),
      );
      done();
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) setIssues(cause.issues);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <FieldValidation value={validation}>
      {!hasDraftBoundary && <PolicyLeaveGuard dirty={dirty} busy={busy} />}
      <section hidden={!active} className="catalog-section">
        <h2>
          {t("policyEditor.paymentPolicy", { defaultValue: "Payment policy" })}
        </h2>
        <p>
          {t(
            "policyEditor.publishingPreservesPreviousAgreementsEnterTheReviewed",
            {
              defaultValue:
                "Publishing preserves previous agreements. Enter the reviewed policy text. Recent authenticator or email verification are required.",
            },
          )}
        </p>
        <p>
          {t("policyEditor.merchantConfigurationCheckoutAutomaticProvider", {
            defaultValue:
              "Merchant configuration: {{value}} · Checkout: {{value1}} · Automatic provider transfers: {{value2}}",
            value: settings.configured
              ? t("policyEditor.configured", { defaultValue: "configured" })
              : t("policyEditor.pending", { defaultValue: "pending" }),
            value1: settings.enabled
              ? t("policyEditor.enabled", { defaultValue: "enabled" })
              : t("policyEditor.disabled", {
                  defaultValue: t("policyEditor.disabled", {
                    defaultValue: "disabled",
                  }),
                }),
            value2:
              settings.outgoing_enabled === undefined
                ? t("policyEditor.statusUnavailable", {
                    defaultValue: "status unavailable",
                  })
                : settings.outgoing_enabled
                  ? t("policyEditor.enabled", { defaultValue: "enabled" })
                  : t("policyEditor.disabled", { defaultValue: "disabled" }),
          })}
        </p>
        <p>
          {t("policyEditor.savedRevision", {
            defaultValue: "Saved revision {{version}} · {{value}}",
            version: saved.version,
            value: dirty
              ? t("policyEditor.unsavedChanges", {
                  defaultValue: "Unsaved changes",
                })
              : t("policyEditor.draftSaved", { defaultValue: "Draft saved" }),
          })}
        </p>
        {saved.published && (
          <p>
            {t("policyEditor.publishedAgreement", {
              defaultValue: "Published agreement: {{id}}",
              id: saved.published.id,
            })}
          </p>
        )}
        {stale && dirty && (
          <section role="alert">
            <h3>
              {t("policyEditor.aNewerPolicyRevisionIsAvailable", {
                defaultValue: "A newer policy revision is available",
              })}
            </h3>
            <p>
              {t("policyEditor.yourDraftIsPreservedReviewTheCurrent", {
                defaultValue:
                  "Your draft is preserved. Review the current revision before replacing your local edits.",
              })}
            </p>
            <Disclosure
              summary={t("policyEditor.compareWithCurrentSavedPolicy", {
                defaultValue: "Compare with current saved policy",
              })}
            >
              <PolicyPreview policy={settings.draft} />
            </Disclosure>
            <Action
              onClick={() => {
                reset(settings);
              }}
            >
              {t("policyEditor.discardLocalChangesAndUseCurrentPolicy", {
                defaultValue: "Discard local changes and use current policy",
              })}
            </Action>
          </section>
        )}
        <ErrorNotice error={error} hideIssues />
        <Issues issues={issues} />
        {!!error && (
          <Action disabled={busy} onClick={done}>
            {t("policyEditor.checkCurrentPolicyRevision", {
              defaultValue: "Check current policy revision",
            })}
          </Action>
        )}
        {notice && (
          <p role="status">{resolveLocalizedText(notice, t, locale)}</p>
        )}
        <fieldset
          data-editor-region
          disabled={busy || stale || unavailable || locked}
        >
          <legend>
            {t("policyEditor.editSavedRevision", {
              defaultValue: "Edit saved revision {{version}}",
              version: saved.version,
            })}
          </legend>
          <div
            className="catalog-actions policy-editor-actions"
            aria-label={t("policyEditor.paymentPolicyActions", {
              defaultValue: "Payment policy actions",
            })}
          >
            <Action
              variant="primary"
              disabled={!dirty}
              onClick={() => void save("save")}
            >
              {t("policyEditor.savePolicyDraft", {
                defaultValue: "Save policy draft",
              })}
            </Action>
            <Action
              variant="secondary"
              disabled={dirty}
              onClick={() => {
                setPreview(true);
              }}
            >
              {t("policyEditor.previewSavedPaymentPolicy", {
                defaultValue: "Preview saved payment policy",
              })}
            </Action>
          </div>
          <div className="policy-editor-groups">
            <Disclosure
              className="policy-editor-group"
              summary={summary(
                t("policyEditor.paymentWording", {
                  defaultValue: "Payment wording",
                }),
                ["label", "text"],
              )}
            >
              <Text
                name="label"
                label={t("policyEditor.policyTitle", {
                  defaultValue: "Policy title",
                })}
                value={data.label}
                change={(label) => {
                  setData({ ...data, label });
                }}
              />
              <Text
                name="text"
                label={t("policyEditor.customerPaymentPolicy", {
                  defaultValue: "Customer payment policy",
                })}
                multiline
                value={data.text}
                change={(text) => {
                  setData({ ...data, text });
                }}
              />
            </Disclosure>
            <Disclosure
              className="policy-editor-group"
              summary={
                <>
                  {summary(
                    t("policyEditor.serviceRemedies", {
                      defaultValue: "Service remedies",
                    }),
                    getRemedyLabels(t).map(([key]) => `remedies.${key}`),
                  )}
                </>
              }
            >
              <p>
                {t("policyEditor.enterApprovedTermsBlankFieldsCannotBe", {
                  defaultValue:
                    "Enter approved terms. Blank fields cannot be published. These terms are saved with each checkout.",
                })}
              </p>
              {getRemedyLabels(t).map(([key, label]) => (
                <Disclosure
                  className="policy-remedy"
                  key={key}
                  summary={<>{summary(label, [`remedies.${key}`])}</>}
                >
                  <Text
                    name={`remedies.${key}`}
                    label={label}
                    multiline
                    value={remedyText(remedies, key)}
                    change={(value) => {
                      setData({
                        ...data,
                        remedies: { ...remedies, [key]: value },
                      });
                    }}
                  />
                </Disclosure>
              ))}
            </Disclosure>
            <Disclosure
              className="policy-editor-group"
              summary={summary(
                t("policyEditor.reviewWindowsAndCheckout", {
                  defaultValue: "Review windows and checkout",
                }),
                [
                  "remedies.dispute_hours",
                  "remedies.appeal_hours",
                  "remedies.max_appeals",
                  "window_minutes",
                  "currencies",
                  "method",
                  "fee_mode",
                  "rate_mode",
                  "routes",
                ],
              )}
            >
              {(
                [
                  [
                    "dispute_hours",
                    t("policyEditor.disputeWindowInHours18760", {
                      defaultValue: "Dispute window in hours (1–8760)",
                    }),
                  ],
                  [
                    "appeal_hours",
                    t("policyEditor.appealWindowInHours0720", {
                      defaultValue: "Appeal window in hours (0–720)",
                    }),
                  ],
                  [
                    "max_appeals",
                    t("policyEditor.maximumAppeals03", {
                      defaultValue: "Maximum appeals (0–3)",
                    }),
                  ],
                ] as const
              ).map(([key, label]) => (
                <NumberInput
                  key={key}
                  name={`remedies.${key}`}
                  label={label}
                  value={
                    key === "dispute_hours"
                      ? remedies.dispute_hours
                      : key === "appeal_hours"
                        ? remedies.appeal_hours
                        : remedies.max_appeals
                  }
                  change={(value) => {
                    setData({
                      ...data,
                      remedies: { ...remedies, [key]: value },
                    });
                  }}
                />
              ))}
              <Check
                name="method"
                label={t("policyEditor.useTheseTermsForWalletPurchases", {
                  defaultValue: "Use these terms for wallet purchases",
                })}
                value={data.method === "wallet"}
                change={(enabled) => {
                  setData({
                    ...data,
                    method: enabled ? "wallet" : undefined,
                    ...(enabled
                      ? {
                          fee_mode: data.fee_mode || "customer",
                          rate_mode: data.rate_mode || "fixed",
                          currencies: ["USD"],
                          routes: [],
                        }
                      : {}),
                  });
                }}
              />
              <p>
                {t(
                  "policyEditor.newPurchasesRequireAPublishedWalletAgreement",
                  {
                    defaultValue:
                      "New purchases require a published wallet agreement. Review its customer wording and remedies before publishing. The owner controls new top-up fees, rate and minimums in Wallet settings.",
                  },
                )}
              </p>
              <NumberInput
                name="window_minutes"
                label={t("policyEditor.localCheckoutWindowInMinutes151440", {
                  defaultValue: "Local checkout window in minutes (15–1440)",
                })}
                value={data.window_minutes}
                change={(window_minutes) => {
                  setData({ ...data, window_minutes });
                }}
              />
              <p>
                {t("policyEditor.walletPurchasesUseUSDCustomersChooseA", {
                  defaultValue:
                    "Wallet purchases use USD. Customers choose a supported coin and network on NOWPayments when adding funds.",
                })}
              </p>
              {!data.currencies.includes("USD") && (
                <Check
                  name="currencies"
                  label={t("policyEditor.enableUSDPricing", {
                    defaultValue: "Enable USD pricing",
                  })}
                  value={false}
                  change={() => {
                    setData({ ...data, currencies: ["USD"] });
                  }}
                />
              )}
            </Disclosure>
          </div>
        </fieldset>
        {preview && (
          <section
            ref={previewPanel}
            tabIndex={-1}
            className="catalog-section"
            aria-label={t("policyEditor.savedPolicyCustomerPreview", {
              defaultValue: "Saved policy customer preview",
            })}
          >
            <p className="eyebrow">
              {t("policyEditor.adminWorkspacePrivateCustomerPreview", {
                defaultValue:
                  "Admin workspace · Private customer preview · Revision {{version}}",
                version: saved.version,
              })}
            </p>
            <h3>
              {t("policyEditor.reviewBeforePublishing", {
                defaultValue: "Review before publishing",
              })}
            </h3>
            <PolicyPreview policy={saved.draft} />
            <fieldset
              disabled={busy || stale || dirty || unavailable || locked}
            >
              <legend>
                {t("policyEditor.publishTheReviewedRevision", {
                  defaultValue: "Publish the reviewed revision",
                })}
              </legend>
              <Check
                label={t("policyEditor.iReviewedTheseExactSavedPaymentAnd", {
                  defaultValue:
                    "I reviewed these exact saved payment and remedy terms for customers",
                })}
                value={reviewed}
                change={setReviewed}
              />
              <Action
                variant="primary"
                disabled={!reviewed}
                onClick={() => void save("publish")}
              >
                {t("policyEditor.publishPaymentPolicy", {
                  defaultValue: "Publish payment policy",
                })}
              </Action>
            </fieldset>
          </section>
        )}
      </section>
    </FieldValidation>
  );
}
