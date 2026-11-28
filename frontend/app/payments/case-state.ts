import { useEffect, useState } from "react";
import { get } from "../identity/api";
import { activePortal } from "../identity/portal";
import { caseListSchema } from "./cases-model";

/**
 * The state of the customer's open help request, so the order banner can say
 * whose turn it is. Every case change moves the order version, which rereads.
 * Undefined means the current revision is unconfirmed, null means its read
 * failed, and an empty string means the read confirmed there is no open case.
 */
export function useActiveCaseState(
  orderID: string,
  enabled: boolean,
  revision: number,
) {
  const [value, setValue] = useState<{
    key: string;
    state: string | null;
  } | null>(null);
  const key = `${orderID}:${String(revision)}`;
  if (!enabled && value) setValue(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    get(`/orders/${orderID}/cases`, caseListSchema, activePortal())
      .then((data) => {
        if (active)
          setValue({
            key,
            state:
              data.cases.find((record) => record.state !== "closed")?.state ??
              "",
          });
      })
      .catch(() => {
        if (active) setValue({ key, state: null });
      });
    return () => {
      active = false;
    };
  }, [orderID, enabled, key]);
  return enabled && value?.key === key ? value.state : undefined;
}
