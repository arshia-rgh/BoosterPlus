import { useI18n } from "../i18n/provider";
import { useId, useState } from "react";
import type { MFAEnrollment } from "./mfa-enrollment";
import { PrivateCopy } from "./private-copy";
import "./mfa-setup.css";

/**
 * MFA enrollment (DESIGN §6.9): scan-first with the backend QR, then a
 * "Can't scan? Show setup key" disclosure. The key is rendered only while the
 * disclosure is open, so it never sits hidden in the page.
 */
export function MFASetup({
  enrollment,
  steps = false,
}: {
  enrollment: MFAEnrollment;
  /** The customer Security tab numbers the three steps (Security board). */
  steps?: boolean;
}) {
  const { t } = useI18n("identity");
  const id = useId();
  const [manual, setManual] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <div className="mfa-setup">
      {steps ? (
        <ol className="mfa-setup-steps">
          <li>
            {t("mfaSetup.openYourAuthenticatorApp", {
              defaultValue: "Open your authenticator app.",
            })}
          </li>
          <li>
            {t("mfaSetup.scanThisCodeOrEnterTheSetupKey", {
              defaultValue: "Scan this code, or enter the setup key.",
            })}
          </li>
          <li>
            {t("mfaSetup.typeTheSixDigitCodeItShows", {
              defaultValue: "Type the six-digit code it shows.",
            })}
          </li>
        </ol>
      ) : (
        <p className="mfa-setup-lead">
          {t("mfaSetup.scanThisCodeWithYourAuthenticatorApp", {
            defaultValue:
              "Scan this code with your authenticator app, then enter its six-digit code.",
          })}
        </p>
      )}
      {!imageFailed ? (
        <img
          className="mfa-setup-qr"
          src={enrollment.qr_code}
          alt={t("mfaSetup.authenticatorSetupQRCodeForYourPLAYORA", {
            defaultValue:
              "Authenticator setup QR code for your PLAYORA account",
          })}
          width="240"
          height="240"
          draggable={false}
          onError={() => {
            setImageFailed(true);
          }}
        />
      ) : (
        <p role="status">
          {t("mfaSetup.theQRCodeCouldnTBeDisplayedUse", {
            defaultValue:
              "The QR code couldn’t be displayed. Use the setup key instead.",
          })}
        </p>
      )}
      <p className="mfa-setup-account">
        <strong>{enrollment.issuer}</strong>
        <bdi dir="ltr">{enrollment.account}</bdi>
      </p>
      <div className="mfa-setup-disclosure">
        <button
          className="mfa-setup-fallback"
          type="button"
          aria-expanded={manual}
          aria-controls={`${id}-manual`}
          onClick={() => {
            setManual(!manual);
          }}
        >
          {manual
            ? t("mfaSetup.hideSetupKey", { defaultValue: "Hide setup key" })
            : t("mfaSetup.canTScanShowSetupKey", {
                defaultValue: "Can’t scan? Show setup key",
              })}
        </button>
        <div id={`${id}-manual`} hidden={!manual} className="mfa-setup-manual">
          {manual && (
            <>
              <p>
                {t("mfaSetup.chooseTimeBased6Digits30Seconds", {
                  defaultValue: "Choose Time based (6 digits, 30 seconds).",
                })}
              </p>
              <code dir="ltr">{enrollment.secret}</code>
              <PrivateCopy
                value={enrollment.secret}
                label={t("mfaSetup.copySetupKey", {
                  defaultValue: "Copy setup key",
                })}
                subject="setup key"
              />
            </>
          )}
        </div>
      </div>
      <p className="mfa-setup-expiry">
        {t("mfaSetup.setupExpiresAfter10Minutes", {
          defaultValue: "Setup expires after 10 minutes.",
        })}
      </p>
    </div>
  );
}
