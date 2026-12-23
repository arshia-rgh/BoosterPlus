import { activePortal } from "../identity/portal";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import type { z } from "../validation";
import { actionVerifiedEvent, get, query } from "../identity/api";
/** A record can wait for its mounted section's initial reads behind one skeleton. */
export const InitialReadScope = createContext<(() => () => void) | null>(null);

/** Validated anonymous loader data, scoped to the exact public request URL. */
export type ResourceSeed<T> = { path: string; data: T };
// Private data is held in component memory and discarded on route/session unmount.
export function useResource<T>(
  path: string,
  schema: z.ZodType<T>,
  initial?: ResourceSeed<T> | null,
  /** JSON filters that must not appear in the request's address (#846). */
  body?: string,
): {
  data: T | null;
  error: unknown;
  loading: boolean;
  reload: () => void;
  requestedAt?: number | undefined;
} {
  const portal = activePortal();
  const scopedPath = `${portal}:${path}${body ?? ""}`;
  const [value, setValue] = useState<{
      path: string;
      revision: number;
      data: T;
      requestedAt: number;
    } | null>(null),
    [failure, setFailure] = useState<{
      path: string;
      revision: number;
      cause: unknown;
    } | null>(null),
    [revision, setRevision] = useState(0),
    [ignoredSeed, setIgnoredSeed] = useState<ResourceSeed<T> | null>(null);
  const seeded =
    portal === "customer" && initial?.path === path && initial !== ignoredSeed
      ? initial
      : null;
  useEffect(() => {
    if (seeded) return;
    let active = true;
    const requestedAt = performance.now();
    void (
      body === undefined
        ? get(path, schema, portal)
        : query(path, body, schema, portal)
    )
      .then((data) => {
        if (active) {
          setValue({ path: scopedPath, revision, data, requestedAt });
          setFailure(null);
        }
      })
      .catch((cause: unknown) => {
        if (active) setFailure({ path: scopedPath, revision, cause });
      });
    return () => {
      active = false;
    };
  }, [path, body, schema, revision, portal, scopedPath, seeded]);
  const reload = useCallback(() => {
    // An explicit retry bypasses this generation only. A subsequent committed
    // loader result for the same URL is authoritative again.
    setIgnoredSeed(initial ?? null);
    if (seeded) {
      // The current loader result has already superseded earlier responses and
      // failures. Do not revive those when explicitly refreshing this result.
      setValue(null);
      setFailure(null);
    }
    setRevision((v) => v + 1);
  }, [initial, seeded]);
  useEffect(() => {
    const verified = (event: Event) => {
      const detail: unknown =
        event instanceof CustomEvent ? event.detail : null;
      if (
        typeof detail === "object" &&
        detail !== null &&
        "portal" in detail &&
        detail.portal === portal
      )
        reload();
    };
    window.addEventListener(actionVerifiedEvent, verified);
    return () => {
      window.removeEventListener(actionVerifiedEvent, verified);
    };
  }, [portal, reload]);
  const failed = failure?.path === scopedPath && failure.revision === revision;
  const track = useContext(InitialReadScope);
  const firstRead =
    !seeded && value?.path !== scopedPath && failure?.path !== scopedPath;
  useLayoutEffect(() => {
    if (track && firstRead) return track();
  }, [track, firstRead]);
  return {
    requestedAt: value?.path === scopedPath ? value.requestedAt : undefined,
    data: seeded
      ? seeded.data
      : value?.path === scopedPath && failure?.path !== scopedPath
        ? value.data
        : null,
    // A retry must not briefly expose cached private data after an access failure.
    error: !seeded && failure?.path === scopedPath ? failure.cause : null,
    loading:
      !seeded &&
      !(value?.path === scopedPath && value.revision === revision) &&
      !failed,
    reload,
  };
}
