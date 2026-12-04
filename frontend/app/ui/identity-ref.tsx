import { useId, useState } from "react";
import { useI18n } from "../i18n/provider";
import "./identity-ref.css";

/**
 * A staff identity column (R-090): the 8-character reference in mono, with
 * the full ID in a tooltip that a keyboard reaches (the reference is a
 * button) and that copies the full ID when pressed. The order summary
 * carries no names yet (plan §6.1), so the reference is what is shown.
 */
export function IdentityRef({
  kind,
  id,
  name,
}: {
  kind: string;
  id: string;
  /** H3 (round 10): the person's name when the backend sends one, shown
      first; the mono reference keeps its tooltip and copy. */
  name?: string | undefined;
}) {
  const { t } = useI18n("ui");
  const shown = name?.trim();
  const tip = useId();
  const [copied, setCopied] = useState(false);
  return (
    <span className="identity-ref">
      {shown && <span className="identity-ref-name">{shown}</span>}
      <button
        type="button"
        className="identity-ref-button"
        aria-describedby={tip}
        aria-label={
          shown
            ? t("ui:identityRef.namedLabel", {
                defaultValue:
                  "{{kind}} {{name}}, reference {{reference}}, copy full ID",
                kind,
                name: shown,
                reference: id.slice(0, 8),
              })
            : t("ui:identityRef.label", {
                defaultValue: "{{kind}} {{reference}}, copy full ID",
                kind,
                reference: id.slice(0, 8),
              })
        }
        onClick={() => {
          void navigator.clipboard.writeText(id).then(
            () => {
              setCopied(true);
            },
            () => undefined,
          );
        }}
        onBlur={() => {
          setCopied(false);
        }}
      >
        {id.slice(0, 8)}
      </button>
      <span role="tooltip" id={tip} className="identity-ref-tip">
        {copied
          ? t("ui:identityRef.copied", { defaultValue: "Copied" })
          : t("ui:identityRef.fullId", {
              defaultValue: "{{kind}} ID {{id}}",
              kind,
              id,
            })}
      </span>
      {/* Round 9 note: announced like the customer record's Copy. */}
      <span role="status" className="ui-visually-hidden">
        {copied
          ? t("ui:identityRef.copiedStatus", {
              defaultValue: "{{kind}} ID copied.",
              kind,
            })
          : ""}
      </span>
    </span>
  );
}
