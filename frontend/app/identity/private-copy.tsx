import { useState } from "react";
import { Button } from "../ui/primitives";

/** Copy happens only on the owner's explicit click; never persist or log values. */
export function PrivateCopy({
  value,
  label,
  subject,
}: {
  value: string;
  label: string;
  subject: string;
}) {
  const [message, setMessage] = useState("");
  return (
    <div className="mfa-copy">
      <Button
        variant="secondary"
        onClick={() => {
          void (async () => {
            try {
              await navigator.clipboard.writeText(value);
              setMessage("Copied.");
            } catch {
              setMessage(
                `Couldn’t copy. Select the ${subject} and copy ${subject === "codes" ? "them" : "it"}.`,
              );
            }
          })();
        }}
      >
        {label}
      </Button>
      <p role="status" className="quiet">
        {message}
      </p>
    </div>
  );
}
