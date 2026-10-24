import { useEffect, useState } from "react";
import { get } from "../identity/api";
import { z } from "../validation";

const countSchema = z.object({ pending_count: z.number().int().min(0) });
let cached: { at: number; value: number } | null = null;
let pending: Promise<number> | null = null;
const fresh = 60_000;

/** Forget the cached count after a decision so navigation shows the new total. */
export function invalidateRequestCount() {
  cached = null;
}
function load() {
  pending ??= get("/admin/seller-discounts?state=pending", countSchema)
    .then((result) => {
      cached = { at: Date.now(), value: result.pending_count };
      return result.pending_count;
    })
    .finally(() => {
      pending = null;
    });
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
    if (cached && Date.now() - cached.at < fresh) return;
    let active = true;
    load()
      .then((value) => {
        if (active) setCount(value);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [enabled]);
  return enabled ? count : 0;
}
