import { publicOrigin } from "./share";

// Canonical authority comes only from operator configuration, never request headers.
export function configuredPublicOrigin(): string | null {
  const explicit = process.env.PUBLIC_SITE_ORIGIN;
  const storefront = process.env.PUBLIC_ORIGIN;
  const preferred = publicOrigin(explicit);
  const fallback = publicOrigin(storefront);
  if (explicit && !preferred) return null;
  if (storefront && !fallback) return null;
  if (preferred && fallback && preferred !== fallback) return null;
  return preferred ?? fallback;
}
