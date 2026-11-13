import { useEffect, useState } from "react";
import { get } from "../identity/api";
import { contentSchema } from "../site/model";

export type TermsDocument = { version: string; text: string; date: string };

const versionLabel = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;

/** "/terms?version=…", the full published terms a consent links to. */
export function termsPage(version: string | undefined) {
  return version && versionLabel.test(version)
    ? "/terms?version=" + encodeURIComponent(version)
    : "/terms";
}

/**
 * The published site terms of one version, for the ConsentCheckbox box
 * (DESIGN §6.9). Reads the existing public `/site/legal/versions/:label`
 * content. Anything missing or unreadable leaves the box out; the checkbox
 * label and the full-terms link still name the version.
 */
export function useTermsDocument(version: string | undefined) {
  const [document, setDocument] = useState<TermsDocument | null>(null);
  useEffect(() => {
    if (!version || !versionLabel.test(version)) return;
    const controller = new AbortController();
    void Promise.resolve()
      .then(() =>
        get(
          "/site/legal/versions/" + encodeURIComponent(version),
          contentSchema,
          undefined,
          controller.signal,
        ),
      )
      .then((content) => {
        if (controller.signal.aborted) return;
        const data: unknown = content.data;
        const text =
          typeof data === "object" && data !== null && "text" in data
            ? data.text
            : undefined;
        if (typeof text === "string" && text.trim())
          setDocument({
            version,
            text: text.trim(),
            date:
              typeof content.updated_at === "string" ? content.updated_at : "",
          });
      })
      .catch(() => {
        // The link to the full terms remains; nothing to show in the box.
      });
    return () => {
      controller.abort();
    };
  }, [version]);
  return document?.version === version ? document : null;
}
