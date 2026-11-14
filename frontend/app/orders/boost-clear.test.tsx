import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Pending = {
  path: string;
  signal: AbortSignal | undefined;
  resolve: (value: unknown) => void;
  reject: (cause: unknown) => void;
};
const calls: Pending[] = [];
vi.mock("../identity/api", () => ({
  get: (
    path: string,
    _schema: unknown,
    _portal: unknown,
    signal?: AbortSignal,
  ) =>
    new Promise((resolve, reject) => {
      calls.push({ path, signal, resolve, reject });
    }),
}));
vi.mock("../identity/portal", () => ({ activePortal: () => "customer" }));

const { useBoostClear } = await import("./moment-signals");

const answer = async (refunds: unknown[], cases: unknown[]) => {
  const batch = calls.splice(0, 2);
  expect(batch.map((call) => call.path)).toEqual([
    "/orders/order-1/refunds",
    "/orders/order-1/cases",
  ]);
  await act(async () => {
    batch[0]?.resolve({ transfers: refunds });
    batch[1]?.resolve({ cases });
    await Promise.resolve();
  });
  return batch;
};

beforeEach(() => {
  calls.length = 0;
});

describe("boost completion clearance (D-3D-4) per order revision", () => {
  it("is clear only for the revision it was read for", async () => {
    const view = renderHook(
      ({ revision }) => useBoostClear("order-1", revision, true),
      { initialProps: { revision: 7 } },
    );
    expect(view.result.current).toBe(false);
    await answer([], []);
    expect(view.result.current).toBe(true);
    // A new revision invalidates the old answer at once and reads again.
    view.rerender({ revision: 8 });
    expect(view.result.current).toBe(false);
    await answer([{ id: "refund-1" }], []);
    expect(view.result.current).toBe(false);
  });
  it("aborts and discards an outdated response", async () => {
    const view = renderHook(
      ({ revision }) => useBoostClear("order-1", revision, true),
      { initialProps: { revision: 3 } },
    );
    const outdated = calls.splice(0, 2);
    view.rerender({ revision: 4 });
    expect(outdated.every((call) => call.signal?.aborted)).toBe(true);
    // The outdated pair answers "clear" late; it must not count.
    await act(async () => {
      outdated[0]?.resolve({ transfers: [] });
      outdated[1]?.resolve({ cases: [] });
      await Promise.resolve();
    });
    expect(view.result.current).toBe(false);
    await answer([], [{ id: "case-1", state: "closed" }]);
    expect(view.result.current).toBe(false);
  });
  it("a failed read keeps it off; disabled reads nothing", async () => {
    const view = renderHook(() => useBoostClear("order-1", 1, true));
    const batch = calls.splice(0, 2);
    await act(async () => {
      batch[0]?.reject(new Error("offline"));
      await Promise.resolve();
    });
    expect(view.result.current).toBe(false);
    renderHook(() => useBoostClear("order-1", 1, false));
    expect(calls).toHaveLength(0);
  });
});
