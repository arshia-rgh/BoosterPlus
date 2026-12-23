import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { LocalTime } from "../ui/local-time";
import { useEditorLock } from "../ui/editor-lock";
import { Disclosure } from "../ui/primitives/disclosure";
import "./policy-editor.css";
import "./finance.css";
import { CardHead, Pill } from "../admin/staff-page";
import { Note } from "../ui/note";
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
import { Button } from "../ui/primitives";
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
  const { t, i18n, locale } = useI18n("payments");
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
  // The publish acknowledgement validates on its own (DESIGN §6.9): the button
  // stays enabled and a missing tick is shown on the box, not in the summary.
  const [ackIssues, setAckIssues] = useState<FieldIssue[]>([]);
  const ackValidation = useFormValidation(
    ackIssues,
    () => {
      setAckIssues([]);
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
  const summary = (label: string, paths: readonly string[], id: string) => {
    const matches = (path: string) =>
      paths.some((prefix) => path === prefix || path.startsWith(prefix + "."));
    const incomplete = [...invalidPaths].filter(matches).length;
    const errors = issues.filter((issue) => matches(issue.path)).length;
    return (
      <div className="policy-group-head">
        <h3 className="staff-h4" id={id}>
          {label}
        </h3>
        <span className="staff-small staff-subtle">
          {incomplete
            ? t("policyEditor.needReview", {
                defaultValue: "{{value}} need review",
                value: String(incomplete),
              })
            : t("policyEditor.complete", { defaultValue: "Complete" })}
          {errors > 0 &&
            ` · ${t("policyEditor.errorCount", {
              count: errors,
              countLabel: String(errors),
              defaultValue_one: "{{countLabel}} error",
              defaultValue_other: "{{countLabel}} errors",
            })}`}
        </span>
      </div>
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
  const windows = [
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
  ] as const;
  return (
    <FieldValidation value={validation}>
      {!hasDraftBoundary && <PolicyLeaveGuard dirty={dirty} busy={busy} />}
      <div hidden={!active} className="finance-split policy-split">
        <section
          className="ui-card finance-card"
          aria-labelledby="policy-editor-heading"
        >
          <CardHead
            id="policy-editor-heading"
            title={t("policyEditor.paymentPolicy", {
              defaultValue: "Payment policy",
            })}
            note={t(
              "policyEditor.publishingPreservesPreviousAgreementsEnterTheReviewed",
              {
                defaultValue:
                  "Publishing preserves previous agreements. Enter the reviewed policy text. Recent authenticator or email verification are required.",
              },
            )}
          />
          <p className="finance-claimed staff-small staff-subtle">
            <span>
              {t("policyEditor.savedRevisionNumber", {
                defaultValue: "Saved revision {{version}}",
                version: saved.version,
              })}
              {/* Revision 1 is the seed row (migration 21): never saved. */}
              {saved.updated_at && saved.version > 1 && (
                <>
                  {" · "}
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="policyEditor.savedAt"
                    defaults="Saved <time/>"
                    components={{
                      time: <LocalTime value={saved.updated_at} />,
                    }}
                  />
                </>
              )}
            </span>
            {dirty && (
              <Pill tone="action">
                {t("policyEditor.unsavedChanges", {
                  defaultValue: "Unsaved changes",
                })}
              </Pill>
            )}
          </p>
          <p className="staff-small staff-subtle finance-plain">
            {t("policyEditor.merchantConfigurationCheckoutAutomaticProvider", {
              defaultValue:
                "Merchant configuration: {{value}} · Checkout: {{value1}} · Automatic provider transfers: {{value2}}",
              value: settings.configured
                ? t("policyEditor.configured", { defaultValue: "configured" })
                : t("policyEditor.pending", { defaultValue: "pending" }),
              value1: settings.enabled
                ? t("policyEditor.enabled", { defaultValue: "enabled" })
                : t("policyEditor.disabled", { defaultValue: "disabled" }),
              value2:
                settings.outgoing_enabled === undefined
                  ? t("policyEditor.statusUnavailable", {
                      defaultValue: "status unavailable",
                    })
                  : settings.outgoing_enabled
                    ? t("policyEditor.enabled", { defaultValue: "enabled" })
                    : t("policyEditor.disabled", { defaultValue: "disabled" }),
            })}
            {saved.published && (
              <>
                <br />
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="policyEditor.publishedAgreement"
                  defaults="Published agreement: <id/>"
                  components={{
                    id: (
                      <bdi dir="ltr" className="staff-mono">
                        {saved.published.id}
                      </bdi>
                    ),
                  }}
                />
              </>
            )}
          </p>
          {stale && dirty && (
            <Note tone="warning">
              <strong>
                {t("policyEditor.aNewerPolicyRevisionIsAvailable", {
                  defaultValue: "A newer policy revision is available",
                })}
              </strong>{" "}
              {t("policyEditor.yourDraftIsPreservedReviewTheCurrent", {
                defaultValue:
                  "Your draft is preserved. Review the current revision before replacing your local edits.",
              })}
              <Disclosure
                summary={t("policyEditor.compareWithCurrentSavedPolicy", {
                  defaultValue: "Compare with current saved policy",
                })}
              >
                <PolicyPreview policy={settings.draft} />
              </Disclosure>
              <div className="finance-actions">
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  onClick={() => {
                    reset(settings);
                  }}
                >
                  {t("policyEditor.discardLocalChangesAndUseCurrentPolicy", {
                    defaultValue:
                      "Discard local changes and use current policy",
                  })}
                </button>
              </div>
            </Note>
          )}
          <ErrorNotice error={error} hideIssues />
          <Issues issues={issues} />
          {!!error && (
            <div className="finance-actions">
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                disabled={busy}
                onClick={done}
              >
                {t("policyEditor.checkCurrentPolicyRevision", {
                  defaultValue: "Check current policy revision",
                })}
              </button>
            </div>
          )}
          <fieldset
            className="finance-form"
            data-editor-region
            disabled={stale || unavailable || locked}
            aria-label={t("policyEditor.editSavedRevision", {
              defaultValue: "Edit saved revision {{version}}",
              version: saved.version,
            })}
          >
            <fieldset className="busy-fields" disabled={busy}>
              <div className="policy-group">
                {summary(
                  t("policyEditor.paymentWording", {
                    defaultValue: "Payment wording",
                  }),
                  ["label", "text"],
                  "policy-group-wording",
                )}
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
                <span className="staff-small staff-subtle">
                  {t("policyEditor.enterApprovedTermsBlankFieldsCannotBe", {
                    defaultValue:
                      "Enter approved terms. Blank fields cannot be published. These terms are saved with each checkout.",
                  })}
                </span>
              </div>
              <div className="policy-group">
                {summary(
                  t("policyEditor.serviceRemedies", {
                    defaultValue: "Service remedies",
                  }),
                  getRemedyLabels(t).map(([key]) => `remedies.${key}`),
                  "policy-group-remedies",
                )}
                {getRemedyLabels(t).map(([key, label]) => (
                  <Text
                    key={key}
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
                ))}
              </div>
              <div className="policy-group">
                {summary(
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
                  "policy-group-windows",
                )}
                <div className="finance-minimums">
                  {windows.map(([key, label]) => (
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
                  <NumberInput
                    name="window_minutes"
                    label={t(
                      "policyEditor.localCheckoutWindowInMinutes151440",
                      {
                        defaultValue:
                          "Local checkout window in minutes (15–1440)",
                      },
                    )}
                    value={data.window_minutes}
                    change={(window_minutes) => {
                      setData({ ...data, window_minutes });
                    }}
                  />
                </div>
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
                <span className="staff-small staff-subtle">
                  {t("policyEditor.walletPurchasesUseUSDCustomersChooseA", {
                    defaultValue:
                      "Wallet purchases use USD. Customers choose a supported coin and network on NOWPayments when adding funds.",
                  })}{" "}
                  {t(
                    "policyEditor.newPurchasesRequireAPublishedWalletAgreement",
                    {
                      defaultValue:
                        "New purchases require a published wallet agreement. Review its customer wording and remedies before publishing. The owner controls new top-up fees, rate and minimums in Wallet settings.",
                    },
                  )}
                </span>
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
              </div>
            </fieldset>
            <div className="finance-actions">
              <Button
                className="btn"
                disabled={!dirty}
                onClick={() => void save("save")}
                busy={busy}
                busyLabel={t("policyEditor.saving", {
                  defaultValue: "Saving…",
                })}
              >
                {t("policyEditor.savePolicyDraft", {
                  defaultValue: "Save policy draft",
                })}
              </Button>
              {!dirty && !busy && (
                <span className="staff-small staff-subtle">
                  {t("policyEditor.noChangesToSave", {
                    defaultValue: "No changes to save.",
                  })}
                </span>
              )}
            </div>
          </fieldset>
          {notice && <Note>{resolveLocalizedText(notice, t, locale)}</Note>}
        </section>
        <section
          ref={previewPanel}
          tabIndex={-1}
          // Read-only preview needs the editor's Preview button: phones hide both (R-088).
          data-editor-region
          className="ui-card finance-card"
          aria-labelledby="policy-preview-heading"
        >
          <CardHead
            id="policy-preview-heading"
            title={t("policyEditor.savedPolicyCustomerPreview", {
              defaultValue: "Saved policy customer preview",
            })}
            note={t("policyEditor.adminWorkspacePrivateCustomerPreview", {
              defaultValue:
                "Admin workspace · Private customer preview · Revision {{version}}",
              version: saved.version,
            })}
          />
          {preview ? (
            <>
              <PolicyPreview policy={saved.draft} />
              <fieldset
                className="finance-form"
                disabled={stale || dirty || unavailable || locked}
                aria-labelledby="policy-publish-heading"
              >
                <fieldset className="busy-fields" disabled={busy}>
                  <h3 className="staff-h4" id="policy-publish-heading">
                    {t("policyEditor.reviewBeforePublishing", {
                      defaultValue: "Review before publishing",
                    })}
                  </h3>
                  <FieldValidation value={ackValidation}>
                    <Check
                      name="reviewed"
                      label={t(
                        "policyEditor.iReviewedTheseExactSavedPaymentAnd",
                        {
                          defaultValue:
                            "I reviewed these exact saved payment and remedy terms for customers",
                        },
                      )}
                      value={reviewed}
                      change={setReviewed}
                    />
                  </FieldValidation>
                </fieldset>
                <div className="finance-actions">
                  <Button
                    className="btn"
                    onClick={() => {
                      if (!reviewed) {
                        setAckIssues([
                          {
                            path: "reviewed",
                            message: localizedText(
                              "ui:consentCheckbox.tickThisBoxToContinue",
                              { defaultValue: "Tick this box to continue." },
                            ),
                          },
                        ]);
                        return;
                      }
                      void save("publish");
                    }}
                    busy={busy}
                    busyLabel={t("policyEditor.publishing", {
                      defaultValue: "Publishing…",
                    })}
                  >
                    {t("policyEditor.publishPaymentPolicy", {
                      defaultValue: "Publish payment policy",
                    })}
                  </Button>
                </div>
              </fieldset>
            </>
          ) : (
            // Hidden below 768 with the rest of the editor (R-088): phones read only.
            <div data-editor-region className="finance-card">
              <p className="staff-small staff-subtle finance-plain">
                {dirty
                  ? t("policyEditor.saveBeforePreview", {
                      defaultValue:
                        "Save your draft to preview it as customers will see it.",
                    })
                  : t("policyEditor.previewBeforePublishing", {
                      defaultValue:
                        "Preview the saved revision as customers will see it before you publish it.",
                    })}
              </p>
              <div className="finance-actions">
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  disabled={dirty || busy || stale || unavailable || locked}
                  onClick={() => {
                    setPreview(true);
                  }}
                >
                  {t("policyEditor.previewSavedPaymentPolicy", {
                    defaultValue: "Preview saved payment policy",
                  })}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </FieldValidation>
  );
}
