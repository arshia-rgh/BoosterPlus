import { useI18n } from "../i18n/provider";
import { useContext, useEffect, useRef, useState } from "react";
import { useEditorLock } from "../ui/editor-lock";
import { AuthorizedIdentity } from "../identity/frame";
import { post } from "../identity/api";
import { ErrorNotice } from "../catalog/controls";
import { connectionSchema, type Connection } from "./model";
export function PurchasingControl({
  connection,
  changed,
  hideStatus = false,
}: {
  connection: Connection;
  changed: () => void;
  hideStatus?: boolean;
}) {
  const { t } = useI18n("suppliers");
  const identity = useContext(AuthorizedIdentity),
    alive = useRef(true),
    lock = useRef(false);
  const [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const owner = identity?.session.user?.role === "owner";
  const locked = useEditorLock();
  const environment = connection.testing
    ? t("purchasing.sandbox", { defaultValue: "Sandbox" })
    : "live";
  const fazer = connection.id === "fazercards-production";
  const supplierName = fazer ? "FazerCards" : "Nexus";
  const supported =
    fazer ||
    connection.id === "nexus-sandbox" ||
    connection.id === "nexus-production";
  const allowed = connection.purchase_allowed ?? !fazer;
  if (fazer && !allowed && !connection.purchases_enabled)
    return (
      <div className="supplier-purchasing">
        {!hideStatus && (
          <strong>
            {t("purchasing.livePurchasingDisabled", {
              defaultValue: "Live purchasing disabled",
            })}
          </strong>
        )}
        <p className="quiet">
          {t("purchasing.catalogAccessOnlyYouCanReviewAnd", {
            defaultValue:
              "Catalog access only. You can review and link offers; delivery is not enabled in this deployment. Trial access uses the live environment.",
          })}
        </p>
      </div>
    );
  return (
    <div className="supplier-purchasing">
      {!hideStatus && (
        <strong>
          {connection.purchases_enabled
            ? connection.testing
              ? t("purchasing.sandboxPurchasingEnabled", {
                  defaultValue: "Sandbox purchasing enabled",
                })
              : t("purchasing.livePurchasingEnabled", {
                  defaultValue: "Live purchasing enabled",
                })
            : connection.testing
              ? t("purchasing.newSandboxPurchasesPaused", {
                  defaultValue: "New Sandbox purchases paused",
                })
              : t("purchasing.newLivePurchasesPaused", {
                  defaultValue: "New live purchases paused",
                })}
        </strong>
      )}
      <p className="quiet">
        {connection.testing
          ? t("purchasing.sandboxPurchasesUseTestFundsOnly", {
              defaultValue: "Sandbox purchases use test funds only.",
            })
          : t("purchasing.livePurchasesSpendYourBalanceFundBefore", {
              defaultValue:
                "Live purchases spend your {{supplierName}} balance. Fund {{supplierName1}} before accepting customer orders.",
              supplierName: supplierName,
              supplierName1: supplierName,
            })}
      </p>
      {fazer && (
        <p className="quiet">
          {t("purchasing.playerIDTopUpsOnlyDigitalCodesAreNot", {
            defaultValue:
              "Player-ID top-ups only. Digital codes are not enabled for purchase.",
          })}
        </p>
      )}
      <p className="quiet">
        {t("purchasing.existingDeliveriesContinueToUpdateWhilePaused", {
          defaultValue: "Existing deliveries continue to update while paused.",
        })}
      </p>
      {owner &&
        supported &&
        !connection.purchases_enabled &&
        (!allowed || !connection.configured || !connection.current_import) && (
          <p className="quiet">
            {!allowed
              ? t("purchasing.purchasingIsNotEnabledInThisDeployment", {
                  defaultValue: "Purchasing is not enabled in this deployment.",
                })
              : !connection.configured
                ? t("purchasing.isNotConfigured", {
                    defaultValue: "{{supplierName}} is not configured.",
                    supplierName: supplierName,
                  })
                : t("purchasing.importTheCatalogBeforeEnablingPurchases", {
                    defaultValue:
                      "Import the catalog before enabling purchases.",
                  })}
          </p>
        )}
      <ErrorNotice error={error} />
      {owner && supported && !locked && (
        // Secondary: Import private catalog is the page's one primary (DESIGN §6.1).
        <button
          type="button"
          className="btn"
          data-variant="secondary"
          disabled={
            busy ||
            (!connection.purchases_enabled &&
              (!allowed ||
                !connection.configured ||
                !connection.current_import))
          }
          onClick={() => {
            if (lock.current) return;
            lock.current = true;
            setBusy(true);
            setError(null);
            void post(
              `/admin/shop/suppliers/${connection.id}/purchasing`,
              {
                version: connection.version,
                enabled: !connection.purchases_enabled,
              },
              connectionSchema,
              "admin",
              () => alive.current,
            )
              .then(() => {
                if (alive.current) changed();
              })
              .catch((cause: unknown) => {
                if (alive.current) setError(cause);
              })
              .finally(() => {
                lock.current = false;
                if (alive.current) setBusy(false);
              });
          }}
        >
          {busy
            ? connection.purchases_enabled
              ? t("purchasing.pausing", { defaultValue: "Pausing…" })
              : t("purchasing.enabling", { defaultValue: "Enabling…" })
            : connection.purchases_enabled
              ? t("purchasing.pauseNewPurchases", {
                  defaultValue: "Pause new {{environment}} purchases",
                  environment: environment,
                })
              : t("purchasing.enablePurchases", {
                  defaultValue: "Enable {{environment}} purchases",
                  environment: environment,
                })}
        </button>
      )}
    </div>
  );
}
