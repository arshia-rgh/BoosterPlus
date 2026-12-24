import { useCallback, useEffect, useRef, useState } from "react";
import { actionVerifiedEvent, APIError, get } from "../identity/api";
import { denied } from "../support/chat-state";
import {
  readinessSchema,
  workSchema,
  type Readiness,
  type Work,
} from "../fulfillment/model";
import { eventsSchema, type OrderEvent } from "./model";

const pollEvery = 30000;

/** Re-reads on a timer while the tab is visible, and when it becomes visible. */
function usePoll(read: () => void, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const refresh = () => {
      if (!document.hidden) read();
    };
    const timer = window.setInterval(refresh, pollEvery);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [read, enabled]);
}

export interface OrderWorkState {
  work: Work | null;
  /** No booster has been assigned yet. */
  missing: boolean;
  error: unknown;
  /** The first read has finished, whatever its outcome. */
  checked: boolean;
  reload: () => void;
}

/**
 * One order's work, for its banner and its panel to share. A failed read keeps
 * the last good copy so an open form survives it; only lost access clears it.
 */
export function useOrderWork({
  audience,
  orderID,
  enabled,
  revision,
}: {
  audience: "customer" | "admin";
  orderID: string;
  enabled: boolean;
  revision: number;
}): OrderWorkState {
  const [work, setWork] = useState<Work | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [checked, setChecked] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);
  const path = `${audience === "admin" ? "/admin" : ""}/fulfillment/${orderID}`;
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void get(path, workSchema)
      .then((next) => {
        if (!active) return;
        setWork(next);
        setMissing(false);
        setError(null);
        setChecked(true);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        const absent =
          cause instanceof APIError &&
          (cause.status === 404 || cause.code === "not_found");
        setMissing(absent);
        if (absent || denied(cause)) setWork(null);
        setError(absent ? null : cause);
        setChecked(true);
      });
    return () => {
      active = false;
    };
  }, [enabled, path, revision, attempt]);
  usePoll(reload, enabled);
  useEffect(() => {
    if (!enabled) return;
    window.addEventListener(actionVerifiedEvent, reload);
    return () => {
      window.removeEventListener(actionVerifiedEvent, reload);
    };
  }, [enabled, reload]);
  return { work, missing, error, checked, reload };
}

export interface WorkReadinessState {
  data: Readiness | null;
  error: unknown;
  reload: () => void;
}

/** Answering a form changes nothing in the work view, so check slowly as well. */
const readinessSafetyEvery = 5 * 60 * 1000;

/**
 * Staff readiness. It re-reads when the work actually changes, never because a
 * poll returned an equal copy, so polling can't use up the read budget.
 */
export function useWorkReadiness(
  audience: "booster" | "admin",
  work: Pick<
    Work,
    | "order_id"
    | "version"
    | "order_version"
    | "access_version"
    | "pay_agreement_state"
    | "next_session"
  > | null,
): WorkReadinessState {
  const [data, setData] = useState<Readiness | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);
  const orderID = work?.order_id;
  const revision = work
    ? [
        work.version,
        work.order_version,
        work.access_version,
        work.pay_agreement_state ?? "",
        work.next_session?.id ?? "",
      ].join(":")
    : "";
  useEffect(() => {
    if (!orderID) return;
    let active = true;
    void get(`/${audience}/fulfillment/${orderID}/readiness`, readinessSchema)
      .then((next) => {
        if (!active) return;
        setData(next);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (denied(cause)) setData(null);
        setError(cause);
      });
    return () => {
      active = false;
    };
  }, [audience, orderID, revision, attempt]);
  useEffect(() => {
    if (!orderID) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) reload();
    }, readinessSafetyEvery);
    return () => {
      window.clearInterval(timer);
    };
  }, [orderID, reload]);
  return { data, error, reload };
}

export interface OrderActivity {
  /** Oldest first, as the server sends them. */
  events: OrderEvent[];
  loading: boolean;
  error: unknown;
  reload: () => void;
}

const eventPageSize = 50;
interface ActivitySnapshot {
  base: string;
  revision: number;
  attempt: number;
  events: OrderEvent[];
}

/** Ends with `parent`, or after `ms`. Safari before 17.4 and other supported
 * browsers have no `AbortSignal.any` (card #45). */
function endsWithin(parent: AbortSignal, ms: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new DOMException("Timed out", "TimeoutError"));
  }, ms);
  parent.addEventListener("abort", () => {
    clearTimeout(timer);
    controller.abort(parent.reason);
  });
  return controller.signal;
}

/** All of an order's events. The route pages oldest first, 50 at a time. */
export function useOrderActivity(
  base: string,
  revision: number,
): OrderActivity {
  const snapshot = useRef<ActivitySnapshot | null>(null);
  const [view, setView] = useState<{
    base: string;
    key: string;
    revision: number;
    events: OrderEvent[];
    error: unknown;
  }>({ base: "", key: "", revision: 0, events: [], error: null });
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);
  const key = `${base}:${String(revision)}:${String(attempt)}`;
  useEffect(() => {
    const controller = new AbortController();
    const previous = snapshot.current;
    // Rebuild on manual refresh, revision rollback, or order/audience change.
    const prefix =
      previous?.base === base &&
      previous.attempt === attempt &&
      previous.revision <= revision
        ? previous.events
        : [];
    if (previous?.base !== base || previous.revision > revision)
      snapshot.current = null;
    async function read() {
      const all = [...prefix];
      let after = all.at(-1)?.version ?? 0;
      do {
        const result = await get(
          `${base}/events?after=${String(after)}&revision=${String(revision)}`,
          eventsSchema,
          undefined,
          endsWithin(controller.signal, 15000),
        );
        if (controller.signal.aborted) return;
        for (const event of result.events) {
          if (!Number.isSafeInteger(event.version) || event.version <= after)
            throw new Error("Order activity returned an invalid cursor.");
          if (event.version > revision) break;
          all.push(event);
          after = event.version;
        }
        if (
          result.events.length < eventPageSize ||
          (result.events.at(-1)?.version ?? 0) >= revision
        )
          break;
      } while (after < revision);
      snapshot.current = { base, revision, attempt, events: all };
      setView({ base, key, revision, events: all, error: null });
    }
    void read().catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      if (denied(cause)) snapshot.current = null;
      setView({
        base,
        key,
        revision,
        events: snapshot.current?.events ?? [],
        error: cause,
      });
    });
    return () => {
      controller.abort();
    };
  }, [base, revision, attempt, key]);
  return {
    events: view.base === base && view.revision <= revision ? view.events : [],
    loading: view.key !== key,
    error: view.base === base ? view.error : null,
    reload,
  };
}
