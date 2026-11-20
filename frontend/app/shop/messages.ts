import { APIError } from "../identity/api";
import type { LocalizedMessage } from "../i18n/message";
export {
  localizedText as makeMessage,
  resolveLocalizedText as resolveMessage,
  type LocalizedText as Message,
} from "../i18n/message";
/** Only locally constructed errors carry owned presentation metadata. */
export function ownError<T extends APIError>(
  error: T,
  message: LocalizedMessage,
): T {
  error.presentation = message;
  return error;
}
