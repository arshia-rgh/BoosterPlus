import { useId, useState } from "react";
import type { MFAEnrollment } from "./mfa-enrollment";
import { PrivateCopy } from "./private-copy";
import "./mfa-setup.css";

/** The authenticated backend image is private; the manual key is opt-in. */
export function MFASetup({ enrollment }: { enrollment: MFAEnrollment }) {
  const id = useId();
  const [manual, setManual] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <div className="mfa-setup">
      <p>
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
      <button
        className="mfa-setup-fallback"
        type="button"
        aria-expanded={manual}
        aria-controls={`${id}-manual`}
        onClick={() => {
          setManual(!manual);
        }}
      >
        {manual ? "Hide setup key" : "Show setup key"}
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
      <p className="quiet mfa-setup-expiry">Setup expires after 10 minutes.</p>
    </div>
  );
}
