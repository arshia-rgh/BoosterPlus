import { useId, useState } from "react";
import type { MFAEnrollment } from "./mfa-enrollment";
import { PrivateCopy } from "./private-copy";
import "./mfa-setup.css";

/**
 * MFA enrollment (DESIGN §6.9): scan-first with the backend QR, then a
 * "Can't scan? Show setup key" disclosure. The key is rendered only while the
 * disclosure is open, so it never sits hidden in the page.
 */
export function MFASetup({ enrollment }: { enrollment: MFAEnrollment }) {
  const id = useId();
  const [manual, setManual] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <div className="mfa-setup">
      <p className="mfa-setup-lead">
        Scan this code with your authenticator app, then enter its six-digit
        code.
      </p>
      {!imageFailed ? (
        <img
          className="mfa-setup-qr"
          src={enrollment.qr_code}
          alt="Authenticator setup QR code for your PLAYORA account"
          width="240"
          height="240"
          draggable={false}
          onError={() => {
            setImageFailed(true);
          }}
        />
      ) : (
        <p role="status">
          The QR code couldn’t be displayed. Use the setup key instead.
        </p>
      )}
      <p className="mfa-setup-account">
        <strong>{enrollment.issuer}</strong>
        <span>{enrollment.account}</span>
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
          {manual ? "Hide setup key" : "Can’t scan? Show setup key"}
        </button>
        <div id={`${id}-manual`} hidden={!manual} className="mfa-setup-manual">
          {manual && (
            <>
              <p>Choose Time based (6 digits, 30 seconds).</p>
              <code>{enrollment.secret}</code>
              <PrivateCopy
                value={enrollment.secret}
                label="Copy setup key"
                subject="setup key"
              />
            </>
          )}
        </div>
      </div>
      <p className="mfa-setup-expiry">Setup expires after 10 minutes.</p>
    </div>
  );
}
