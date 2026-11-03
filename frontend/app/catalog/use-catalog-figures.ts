import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { APIError, get } from "../identity/api";
import {
  gameFiguresSchema,
  siteFiguresSchema,
  type CatalogFigures,
} from "./catalog-figures";
import type { Release } from "./model";

const retryDelays = [1_000, 3_000, 10_000];
const initial = { data: null, loading: true, failed: false, retryAt: 0 };

function transient(cause: unknown) {
  if (cause instanceof APIError)
    return cause.status === 408 || cause.status === 429 || cause.status >= 500;
  return (
    cause instanceof TypeError ||
    (cause instanceof Error &&
      ["TimeoutError", "AbortError", "NetworkError"].includes(cause.name))
  );
}

function deadlines(data: CatalogFigures) {
  const activity = data.activity;
  const ends = [Date.parse(data.stale_at)];
  if (
    activity &&
    (activity.orders_floor != null || activity.customers_floor != null)
  )
    ends.push(Date.parse(activity.stale_at));
  return ends;
}

type State = {
  scope: string;
  data: CatalogFigures | null;
  loading: boolean;
  failed: boolean;
  retryAt: number;
};

/** Only public catalog figures can be retained across a transient read failure. */
export function useCatalogFigures(
  release?: Release,
  refreshRelease?: () => void,
) {
  const path = release
    ? `/catalog/games/${encodeURIComponent(release.slug)}/figures`
    : "/site/figures";
  const gameId = release?.game_id;
  const releaseId = release?.id;
  const scope = [path, gameId, releaseId].join("|");
  const [state, setState] = useState<State | null>(null);
  const manual = useRef<(() => void) | null>(null);
  const reload = useCallback(() => manual.current?.(), []);
  const revalidate = useEffectEvent(() => refreshRelease?.());

  useEffect(() => {
    let mounted = true;
    let offline = false;
    let request: AbortController | null = null;
    let data: CatalogFigures | null = null;
    let nextAt = Date.now();
    let notBefore = 0;
    let resumeAt = 0;
    let retries = 0;
    let exhausted = false;
    let renewedDeadline = 0;
    let mismatch = false;
    let resynced = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function publish(loading: boolean, failed = false) {
      setState({
        scope,
        data,
        loading,
        failed,
        retryAt: notBefore > Date.now() ? notBefore : 0,
      });
    }
    function schedule() {
      clearTimeout(timer);
      if (
        !mounted ||
        request ||
        document.hidden ||
        offline ||
        !Number.isFinite(nextAt)
      )
        return;
      const wait = Math.max(nextAt, notBefore) - Date.now();
      if (wait > 0) timer = setTimeout(schedule, Math.min(wait, 2_147_483_647));
      else void read();
    }
    function backoff() {
      const delay = retryDelays.at(retries);
      exhausted = delay == null;
      if (delay == null) {
        nextAt = Infinity;
        // Another public value may still have a genuine freshness boundary.
        if (data)
          nextAt = Math.min(
            ...deadlines(data).filter((at) => at > Date.now()),
            Infinity,
          );
        resumeAt = Date.now() + 10_000;
      } else {
        retries++;
        nextAt = Date.now() + delay;
      }
    }
    function received(fresh: CatalogFigures) {
      data = fresh;
      mismatch = false;
      publish(false);
      const now = Date.now();
      const deadline = Math.min(...deadlines(fresh));
      if (deadline <= now) {
        // A cache may repeatedly return an expired window. Retry it like a temporary failure.
        backoff();
        return;
      }
      retries = 0;
      exhausted = false;
      resynced = false;
      notBefore = 0;
      const lead = Math.min(
        5_000,
        Math.max(0, (deadline - Date.parse(fresh.as_of)) / 10),
      );
      // If an early renewal returns the same snapshot, wait for its actual boundary.
      nextAt = Math.max(
        now + 1_000,
        deadline === renewedDeadline ? deadline : deadline - lead,
      );
      if (nextAt < deadline) renewedDeadline = deadline;
    }
    async function read() {
      const controller = new AbortController();
      request = controller;
      const deadlineError = new DOMException(
        "Figures request timed out",
        "TimeoutError",
      );
      const timeout = setTimeout(() => {
        controller.abort(deadlineError);
      }, 15_000);
      publish(true);
      try {
        const result =
          releaseId != null
            ? await get(path, gameFiguresSchema, "customer", controller.signal)
            : await get(path, siteFiguresSchema, "customer", controller.signal);
        if (!mounted) return;
        if (controller.signal.aborted)
          throw new DOMException("Read interrupted", "AbortError");
        if (
          releaseId != null &&
          (result.game_id !== gameId || result.release_id !== releaseId)
        ) {
          data = null;
          mismatch = true;
          exhausted = false;
          nextAt = Infinity;
          publish(false, true);
          if (!resynced) {
            resynced = true;
            revalidate();
            nextAt = Date.now() + 1_000;
          }
        } else received(result);
      } catch (cause) {
        if (!mounted) return;
        const timedOut = controller.signal.reason === deadlineError;
        if (controller.signal.aborted && !timedOut) {
          nextAt = Date.now();
        } else if (timedOut || transient(cause)) {
          if (cause instanceof APIError && cause.retryAt)
            notBefore = Math.max(notBefore, cause.retryAt);
          backoff();
          if (!(cause instanceof APIError) && !navigator.onLine) offline = true;
          const recovering = !exhausted && !offline;
          publish(!data && recovering, !data && !recovering);
          return;
        } else {
          data = null;
          exhausted = false;
          nextAt = Infinity;
        }
        publish(false, !data);
      } finally {
        clearTimeout(timeout);
        request = null;
        if (mounted) schedule();
      }
    }
    function wake() {
      if (document.hidden) {
        clearTimeout(timer);
        request?.abort();
        return;
      }
      offline = false;
      if (exhausted) {
        retries = 0;
        exhausted = false;
        nextAt = Math.max(Date.now(), resumeAt);
      }
      schedule();
    }
    function pauseOffline() {
      offline = true;
      clearTimeout(timer);
      request?.abort();
      publish(false, !data);
    }
    manual.current = () => {
      if (request || document.hidden) return;
      offline = false;
      if (mismatch) revalidate();
      retries = 0;
      exhausted = false;
      nextAt = Date.now();
      schedule();
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    window.addEventListener("offline", pauseOffline);
    window.addEventListener("focus", wake);
    schedule();
    return () => {
      mounted = false;
      clearTimeout(timer);
      request?.abort();
      manual.current = null;
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("offline", pauseOffline);
      window.removeEventListener("focus", wake);
    };
  }, [scope, path, gameId, releaseId]);

  return { ...(state?.scope === scope ? state : initial), reload };
}
