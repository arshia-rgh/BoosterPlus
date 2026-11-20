import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { useState } from "react";
import { LocalTime } from "../ui/local-time";
import type { z } from "../validation";
import type { depositSchema, routeSchema } from "./model";

export default function DepositInstructions({
  deposit,
  route,
  now,
  currentTime,
  unavailable,
}: {
  deposit: z.infer<typeof depositSchema>;
  route: z.infer<typeof routeSchema>;
  now: number;
  currentTime: () => number;
  unavailable: boolean;
}) {
  const { t, i18n, locale } = useI18n("payments");
  const [feedback, setFeedback] = useState<{
    text: LocalizedText;
    deposit: typeof deposit;
  } | null>(null);
  function setCopied(text: LocalizedText) {
    setFeedback({ text, deposit });
  }
  const expiry = Date.parse(deposit.expires_at);
  const observed = Date.parse(deposit.checked_at);
  const deadline = Date.parse(deposit.valid_until);
  const usable =
    !unavailable &&
    Number.isFinite(now) &&
    Number.isFinite(expiry) &&
    Number.isFinite(observed) &&
    now < expiry &&
    now < deadline &&
    now >= observed &&
    deposit.currency === route.code &&
    deposit.network.toLowerCase() === route.network;
  async function copy(value: string, field: "amount" | "address" | "memo") {
    const label = localizedText(`payments:depositInstructions.${field}`, {
      defaultValue: field.charAt(0).toUpperCase() + field.slice(1),
    });
    if (
      !usable ||
      currentTime() >= Math.min(expiry, deadline) ||
      document.hidden ||
      !navigator.onLine
    ) {
      setCopied(
        localizedText(
          "payments:depositInstructions.instructionsChangedOrExpiredRefreshBeforeCopying",
          {
            defaultValue:
              "Instructions changed or expired. Refresh before copying.",
          },
        ),
      );
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      setCopied(
        localizedText("payments:depositInstructions.copied", {
          defaultValue: "{{label}} copied.",
          label: label,
        }),
      );
    } catch {
      setCopied(
        localizedText(
          "payments:depositInstructions.copyUnavailableSelectTheTextInstead",
          {
            defaultValue:
              "Copy unavailable. Select the {{value}} text instead.",
            value: localizedText(`payments:depositInstructions.${field}Noun`, {
              defaultValue: field,
            }),
          },
        ),
      );
    }
  }
  return (
    <section
      className="deposit-instructions"
      aria-label={t("depositInstructions.providerDepositInstructions", {
        defaultValue: "Provider deposit instructions",
      })}
    >
      <h3>
        {usable
          ? t("depositInstructions.sendYourPayment", {
              defaultValue: "Send your payment",
            })
          : t("depositInstructions.paymentInstructionsNeedARefresh", {
              defaultValue: "Payment instructions need a refresh",
            })}
      </h3>
      <p>
        <Trans
          i18n={i18n}
          t={t}
          i18nKey="depositInstructions.paymentReference"
          defaults="Payment reference: <code/>"
          values={{}}
          components={{ code: <code dir="ltr">{deposit.payment_id}</code> }}
        />
      </p>
      {usable ? (
        <>
          <p className="payment-route-note">
            {t("depositInstructions.sendOnlyOnADifferentAsset", {
              defaultValue:
                "Send only {{label}} on {{network}}. A different asset or network may not be recoverable. Check every field before sending.",
              label: route.label,
              network: route.network,
            })}
          </p>
          <p className="deposit-deadline">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="depositInstructions.sendBeforeDoNotSendAfter"
              defaults="Send before <content/>. Do not send after this deadline. If you have already sent funds, do not send again."
              values={{}}
              components={{
                content: (
                  <time dateTime={deposit.expires_at}>
                    <LocalTime value={deposit.expires_at} />
                  </time>
                ),
              }}
            />
          </p>
          <div className="deposit-grid">
            <figure>
              <img
                src={deposit.qr}
                alt={t("depositInstructions.qRCodeForThePaymentAddress", {
                  defaultValue: "QR code for the payment address",
                })}
                width="256"
                height="256"
              />
              <figcaption>
                {t("depositInstructions.thisQRContainsTheAddressOnlyEnter", {
                  defaultValue:
                    "This QR contains the address only. Enter the exact amount and any required memo separately.",
                })}
              </figcaption>
            </figure>
            <div>
              <div className="deposit-copy-field">
                <h4>
                  {t("depositInstructions.sendExactly", {
                    defaultValue: "Send exactly",
                  })}
                </h4>
                <p>
                  <strong dir="ltr">{deposit.amount}</strong> {route.label}
                </p>
                <button
                  className="button secondary compact"
                  type="button"
                  onClick={() => void copy(deposit.amount, "amount")}
                >
                  {t("depositInstructions.copyAmount", {
                    defaultValue: "Copy amount",
                  })}
                </button>
              </div>
              <div className="deposit-copy-field">
                <h4>
                  {t("depositInstructions.paymentAddress", {
                    defaultValue: "Payment address",
                  })}
                </h4>
                <code dir="ltr">{deposit.address}</code>
                <button
                  className="button secondary compact"
                  type="button"
                  onClick={() => void copy(deposit.address, "address")}
                >
                  {t("depositInstructions.copyAddress", {
                    defaultValue: "Copy address",
                  })}
                </button>
              </div>
              {deposit.memo && (
                <div className="deposit-copy-field">
                  <h4>
                    {t("depositInstructions.requiredMemoDestinationTag", {
                      defaultValue: "Required memo / destination tag",
                    })}
                  </h4>
                  <code dir="ltr">{deposit.memo}</code>
                  <p>
                    {t("depositInstructions.includeThisWithTheTransferItIs", {
                      defaultValue:
                        "Include this with the transfer. It is not included in the QR.",
                    })}
                  </p>
                  <button
                    className="button secondary compact"
                    type="button"
                    onClick={() => void copy(deposit.memo, "memo")}
                  >
                    {t("depositInstructions.copyMemo", {
                      defaultValue: "Copy memo",
                    })}
                  </button>
                </div>
              )}
            </div>
          </div>
          <p className="quiet">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="depositInstructions.providerInformationChecked"
              defaults="Provider information checked <content/>."
              values={{}}
              components={{
                content: (
                  <time dateTime={deposit.checked_at}>
                    <LocalTime value={deposit.checked_at} style="time" />
                  </time>
                ),
              }}
            />
          </p>
        </>
      ) : (
        <p>
          {t("depositInstructions.doNotSendFundsUsingOldInstructions", {
            defaultValue:
              "Do not send funds using old instructions. Reconnect and refresh the payment status. If you already sent funds, wait for reconciliation or contact support before sending anything else.",
          })}
        </p>
      )}
      <p role="status">
        {usable && feedback?.deposit === deposit
          ? resolveLocalizedText(feedback.text, t, locale)
          : ""}
      </p>
    </section>
  );
}
