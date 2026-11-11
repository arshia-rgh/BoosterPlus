import { useEffect, useState } from "react";
import { get } from "../identity/api";
import { z } from "../validation";

const countSchema = z.object({ pending_count: z.number().int().min(0) });
let cached: { at: number; value: number } | null = null;
let pending: Promise<number> | null = null;
let generation = 0;
const listeners = new Set<() => void>();
const fresh = 60_000;

/** Forget the cached count after a decision so navigation shows the new total. */
export function invalidateRequestCount() {
  cached = null;
  pending = null;
  generation++;
  for (const refresh of listeners) refresh();
}
function load() {
  if (cached && Date.now() - cached.at < fresh)
    return Promise.resolve(cached.value);
  if (pending) return pending;
  const current = generation;
  const request = get("/admin/seller-discounts?state=pending", countSchema)
    .then((result) => {
      if (current === generation)
        cached = { at: Date.now(), value: result.pending_count };
      return result.pending_count;
    })
    .finally(() => {
      if (pending === request) pending = null;
    });
  pending = request;
  return pending;
}
/**
 * Waiting seller discount requests for the staff navigation pill. Failures are
 * silent: the pill is a convenience and never blocks navigation.
 */
export function useSellerRequestCount(enabled: boolean) {
  const [count, setCount] = useState(() =>
    cached && Date.now() - cached.at < fresh ? cached.value : 0,
  );
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const refresh = () => {
      const current = generation;
      void load()
        .then((value) => {
          if (active && current === generation) setCount(value);
        })
        .catch(() => undefined);
    };
    listeners.add(refresh);
    refresh();
    return () => {
      active = false;
      listeners.delete(refresh);
    };
  }, [enabled]);
  return enabled ? count : 0;
}
