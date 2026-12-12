import { useId, useState } from "react";
import { useI18n } from "../i18n/provider";
import "./identity-ref.css";

/**
 * A staff identity column (R-090: people by name, never an ID fragment).
 * The person's name is a button with the full ID in a tooltip that a
 * keyboard reaches, and pressing it copies the full ID. A `person` without
 * a name reads "No name"; anything else without a name falls back to the
 * 8-character reference in mono.
 */
export function IdentityRef({
  kind,
  id,
  name,
  person,
}: {
  kind: string;
  id: string;
  /** The person's name when the backend sends one. */
  name?: string | undefined;
  /** Card #150: a person; one with no name reads "No name". */
  person?: boolean;
}) {
  const { t } = useI18n("ui");
  const shown =
    name?.trim() ||
    (person
      ? t("ui:identityRef.noName", { defaultValue: "No name" })
      : undefined);
  const tip = useId();
  const [copied, setCopied] = useState(false);
  return (
    <span className="identity-ref">
      <button
        type="button"
        className="identity-ref-button"
        data-named={shown ? "" : undefined}
        data-unnamed={shown && !name?.trim() ? "" : undefined}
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
        {shown ?? id.slice(0, 8)}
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
