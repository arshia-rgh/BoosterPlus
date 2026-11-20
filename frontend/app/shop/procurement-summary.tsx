import { createTranslator, type Translator } from "../i18n/runtime";
import { usdDecimal } from "./price-format";
import { useI18n } from "../i18n/provider";
import { z } from "../validation";
import { LocalTime } from "../ui/local-time";

export const procurementSchema = z.object({
  stage: z.string(),
  offer_id: z.string().optional(),
  selected_at: z.string().optional(),
  ceiling_usd: z.string().optional(),
  actual_usd: z.string().optional(),
  variance_usd: z.string().optional(),
});

export function supplierName(
  connection: string,
  t: Translator = createTranslator("en", undefined, "shop"),
): string {
  if (connection === "fazercards-production")
    return t("shop:procurementSummary.fazerCardsProduction", {
      defaultValue: "FazerCards · Production",
    });
  if (connection === "nexus-production")
    return t("shop:procurementSummary.nexusProduction", {
      defaultValue: "Nexus · Production",
    });
  if (connection === "nexus-sandbox")
    return t("shop:procurementSummary.nexusSandbox", {
      defaultValue: "Nexus · Sandbox",
    });
  if (connection === "vendoria-test")
    return t("shop:procurementSummary.vendoriaTest", {
      defaultValue: "Vendoria · Test",
    });
  return t("shop:procurementSummary.savedSupplier", {
    defaultValue: "Saved supplier",
  });
}

export function ProcurementSummary({
  value,
  connection,
}: {
  value: z.infer<typeof procurementSchema>;
  connection: string;
}) {
  const { t, locale } = useI18n("shop");
  if (value.stage !== "selected")
    return (
      <section
        className="supplier-procurement"
        aria-label={t("procurementSummary.purchaseSource", {
          defaultValue: "Purchase source",
        })}
      >
        <h4>
          {t("procurementSummary.purchaseSource", {
            defaultValue: "Purchase source",
          })}
        </h4>
        <p>
          {value.stage === "held"
            ? t("procurementSummary.deliveryAvailabilityNeedsStaffReview", {
                defaultValue: "Delivery availability needs staff review.",
              })
            : value.stage === "abandoned" || value.stage === "cancelled"
              ? t("procurementSummary.noSupplierPurchaseWasStarted", {
                  defaultValue: "No supplier purchase was started.",
                })
              : t(
                  "procurementSummary.checkingDeliveryAvailabilityASourceWillBe",
                  {
                    defaultValue:
                      "Checking delivery availability. A source will be selected after verified payment.",
                  },
                )}
        </p>
      </section>
    );
  const variance = value.variance_usd;
  const above =
    !!variance &&
    !variance.startsWith("-") &&
    variance !== "0" &&
    !/^0\.0+$/.test(variance);
  return (
    <section
      className="supplier-procurement"
      aria-label={t("procurementSummary.purchaseSource", {
        defaultValue: "Purchase source",
      })}
    >
      <h4>
        {t("procurementSummary.purchaseSource", {
          defaultValue: "Purchase source",
        })}
      </h4>
      <dl>
        <div>
          <dt>{t("procurementSummary.source", { defaultValue: "Source" })}</dt>
          <dd>{supplierName(connection, t)}</dd>
        </div>
        <div>
          <dt>
            {t("procurementSummary.offerReference", {
              defaultValue: "Offer reference",
            })}
          </dt>
          <dd>
            {value.offer_id ??
              t("procurementSummary.notRecorded", {
                defaultValue: "Not recorded",
              })}
          </dd>
        </div>
        <div>
          <dt>
            {t("procurementSummary.selectedAt", {
              defaultValue: "Selected at",
            })}
          </dt>
          <dd>
            {value.selected_at ? (
              <time dateTime={value.selected_at}>
                <LocalTime value={value.selected_at} />
              </time>
            ) : (
              t("procurementSummary.notRecorded", {
                defaultValue: "Not recorded",
              })
            )}
          </dd>
        </div>
        <div>
          <dt>
            {t("procurementSummary.savedProcurementCeiling", {
              defaultValue: "Saved procurement ceiling",
            })}
          </dt>
          <dd>
            {value.ceiling_usd
              ? usdDecimal(value.ceiling_usd, t, locale)
              : t("procurementSummary.notRecorded", {
                  defaultValue: "Not recorded",
                })}
          </dd>
        </div>
        <div>
          <dt>
            {t("procurementSummary.actualSupplierCost", {
              defaultValue: "Actual supplier cost",
            })}
          </dt>
          <dd>
            {value.actual_usd
              ? usdDecimal(value.actual_usd, t, locale)
              : t("procurementSummary.notConfirmed", {
                  defaultValue: "Not confirmed",
                })}
          </dd>
        </div>
        <div>
          <dt>
            {t("procurementSummary.costVariance", {
              defaultValue: "Cost variance",
            })}
          </dt>
          <dd>
            {variance
              ? above
                ? t("procurementSummary.aboveCeiling", {
                    defaultValue: "{{amount}} above saved ceiling",
                    amount: usdDecimal(variance, t, locale),
                  })
                : variance.startsWith("-")
                  ? t("procurementSummary.belowCeiling", {
                      defaultValue: "{{amount}} below saved ceiling",
                      amount: usdDecimal(variance.slice(1), t, locale),
                    })
                  : t("procurementSummary.matchesSavedCeiling", {
                      defaultValue: "Matches saved ceiling",
                    })
              : t("procurementSummary.notConfirmed", {
                  defaultValue: "Not confirmed",
                })}
          </dd>
        </div>
      </dl>
      {above && connection === "fazercards-production" && (
        <p>
          {t(
            "procurementSummary.pLAYORACoversThisDifferenceTheAcceptedCustomer",
            {
              defaultValue:
                "PLAYORA covers this difference. The accepted customer total is unchanged.",
            },
          )}
        </p>
      )}
      <p className="quiet">
        {t("procurementSummary.thisSourceIsFixedForThisPurchase", {
          defaultValue:
            "This source is fixed for this purchase. It receives one purchase request only; later checks are read-only and never switch source.",
        })}
      </p>
    </section>
  );
}
