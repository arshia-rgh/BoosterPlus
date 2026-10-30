import { validMediaOrigin } from "./origin";

/** Operator configuration only; a request can never choose the media host. */
export function configuredMediaOrigin(): string | null {
  return validMediaOrigin(process.env.MEDIA_PUBLIC_ORIGIN);
}
