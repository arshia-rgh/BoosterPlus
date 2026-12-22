import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { useI18n } from "../i18n/provider";
import { useState } from "react";
import { Button } from "../ui/primitives";

/** Copy happens only on the owner's explicit click; never persist or log values. */
export function PrivateCopy({
  value,
  label,
  subject,
  variant = "secondary",
}: {
  value: string;
  label: string;
  subject: string;
  variant?: "secondary" | "text";
}) {
  const { t, locale } = useI18n("identity");
  const [message, setMessage] = useState<LocalizedText>("");
  return (
    <div className="mfa-copy">
      <Button
        variant={variant}
        onClick={() => {
          void (async () => {
            try {
              await navigator.clipboard.writeText(value);
              setMessage(
                localizedText("identity:privateCopy.copied", {
                  defaultValue: "Copied.",
                }),
              );
            } catch {
              setMessage(
                subject === "codes"
                  ? localizedText("identity:privateCopy.copyCodesFailed", {
                      defaultValue:
                        "Couldn’t copy. Select the codes and copy them.",
                    })
                  : localizedText("identity:privateCopy.copyKeyFailed", {
                      defaultValue:
                        "Couldn’t copy. Select the setup key and copy it.",
                    }),
              );
            }
          })();
        }}
      >
        {label}
      </Button>
      <p role="status" className="quiet">
        {resolveLocalizedText(message, t, locale)}
      </p>
    </div>
  );
}
