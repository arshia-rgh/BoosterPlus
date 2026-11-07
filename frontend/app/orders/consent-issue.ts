import { APIError } from "../identity/api";

/**
 * A missing consent tick, as a field issue the shared validation shows on the
 * checkbox and focuses. Each call is a fresh attempt, so pressing again with
 * the box still empty focuses it again.
 */
export function consentIssue(path: string, message: string) {
  const error = new APIError(message);
  error.issues = [{ path, message }];
  return error;
}
