import { localizedText, type LocalizedText } from "../i18n/message";
import { APIError } from "../identity/api";

/** The canvas wording under every unticked consent box (DESIGN §6.9, #644). */
export const consentMissing = () =>
  localizedText("ui:consentCheckbox.tickThisBoxToContinue", {
    defaultValue: "Tick this box to continue.",
  });

/**
 * A missing consent tick, as a field issue the shared validation shows on the
 * checkbox and focuses. Each call is a fresh attempt, so pressing again with
 * the box still empty focuses it again.
 */
export function consentIssue(
  path: string,
  message: LocalizedText = consentMissing(),
) {
  const error = new APIError(
    typeof message === "string" ? message : message.defaultValue,
  );
  if (typeof message !== "string") error.presentation = message;
  error.issues = [{ path, message }];
  return error;
}
