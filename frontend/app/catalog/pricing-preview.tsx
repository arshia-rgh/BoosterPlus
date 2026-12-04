import type { FieldIssue } from "../ui/form-validation";
import { priceLineLabels } from "../ui/price-line-label";
import { PriceLineText } from "../ui/price-line-text";
import { useI18n } from "../i18n/provider";
import { useEffect, useRef, useState } from "react";
import { post, APIError } from "../identity/api";
import { Action, ErrorNotice } from "./controls";
import {
  estimateSchema,
  type Configuration,
  type Estimate,
  type PriceCase,
  type Service,
} from "./model";

export interface PricingPreviewContext {
  gameID: string;
  revision: number;
}

export default function PricingPreview({
  context,
  config,
  service,
  example,
  path,
  onIssues,
}: {
  context: PricingPreviewContext;
  config: Configuration;
  service: Service;
  example: PriceCase;
  path?: string;
  onIssues?: ((issues: FieldIssue[]) => void) | undefined;
}) {
  const { t, locale, formatMoney } = useI18n("catalogAdmin");
  const fingerprint = JSON.stringify([context, config, service.key, example]);
  const [receipt, setReceipt] = useState<{
    fingerprint: string;
    result?: Estimate;
    error?: unknown;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const current = receipt?.fingerprint === fingerprint ? receipt : null;
  const result = current?.result;
  const lineLabel =
    result &&
    priceLineLabels(result, t, locale, {
      hasSurcharges: !!service.pricing?.surcharges?.length,
    });
  useEffect(() => {
    if (!current || !onIssues) return;
    if (current.error instanceof APIError) onIssues(current.error.issues);
    else if (current.result)
      onIssues(
        current.result.issues.map((issue) => ({
          ...issue,
          path: path ? `${path}.answers.${issue.path}` : issue.path,
        })),
      );
  }, [current, onIssues, path]);
  const matched =
    result?.outcome === example.outcome &&
    (result.outcome !== "estimated" ||
      result.amount_minor === example.amount_minor);
  async function calculate() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setReceipt(null);
    onIssues?.([]);
    try {
      const result = await post(
        `/admin/catalog/games/${encodeURIComponent(context.gameID)}/estimate-preview`,
        {
          release_id: String(context.revision),
          service: service.key,
          answers: example.answers,
          configuration: config,
        },
        estimateSchema,
      );
      setReceipt({ fingerprint, result });
    } catch (error) {
      setReceipt({ fingerprint, error });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      aria-label={t("pricingPreview.priceCheckFor", {
        defaultValue: "Price check for {{key}}",
        key: example.key,
      })}
    >
      <p className="quiet">
        {t("pricingPreview.checkTheseUnsavedRulesWithoutSavingOr", {
          defaultValue:
            "Check these unsaved rules without saving or publishing. Your expected result is kept separately.",
        })}
      </p>
      <Action
        disabled={busy}
        onClick={() => {
          void calculate();
        }}
      >
        {busy
          ? t("pricingPreview.calculating", { defaultValue: "Calculating…" })
          : t("pricingPreview.checkThisPriceExample", {
              defaultValue: "Check this price example",
            })}
      </Action>
      <div aria-live="polite">
        {receipt && !current && (
          <p>
            {t("pricingPreview.theFormOrPricingChangedCheckThis", {
              defaultValue:
                "The form or pricing changed. Check this example again for a current result.",
            })}
          </p>
        )}
        {current?.error != null && (
          <>
            <ErrorNotice error={current.error} />
            {current.error instanceof APIError &&
              current.error.issues.length > 0 && (
                <p>
                  {t(
                    "pricingPreview.correctTheConfigurationIssuesBeforeCheckingThis",
                    {
                      defaultValue:
                        "Correct the configuration issues before checking this example. The draft has not been saved or published.",
                    },
                  )}
                </p>
              )}
          </>
        )}
        {result && (
          <>
            {result.outcome === "invalid" ? (
              <>
                <p>
                  {t("pricingPreview.reviewTheExampleSSelections", {
                    defaultValue: "Review the example’s selections:",
                  })}
                </p>
                <ul>
                  {result.issues.map((issue, i) => (
                    <li key={i}>
                      {service.fields.find((field) => field.key === issue.path)
                        ?.label ??
                        t("pricingPreview.example", {
                          defaultValue: "Example",
                        })}
                      : {issue.message}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                <p>
                  <strong>
                    {t("pricingPreview.actualResult", {
                      defaultValue: "Actual result: {{result}}",
                      result:
                        result.outcome === "estimated"
                          ? formatMoney(result.amount_minor, result.currency)
                          : t("pricingPreview.manualReview", {
                              defaultValue: "Manual review",
                            }),
                    })}
                  </strong>
                </p>
                <p>
                  {matched
                    ? t("pricingPreview.matchesYourExpectedResult", {
                        defaultValue: "Matches your expected result.",
                      })
                    : t("pricingPreview.doesNotMatchYourExpectedResultReview", {
                        defaultValue:
                          "Does not match your expected result. Review the rules or your independently calculated expectation.",
                      })}
                </p>
                {result.lines.length > 0 && lineLabel && (
                  <ul>
                    {result.lines.map((line) => (
                      <li key={line.key}>
                        <PriceLineText value={lineLabel(line)} />:{" "}
                        {/* R23 (D1): the amount takes the money style. */}
                        <span className="money">
                          {formatMoney(line.amount_minor, result.currency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
