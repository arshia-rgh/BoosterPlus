import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { get } from "../identity/api";
import { invalidateRequestCount, useSellerRequestCount } from "./request-count";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));

afterEach(() => {
  cleanup();
  invalidateRequestCount();
  vi.resetAllMocks();
});

function deferredCount() {
  let resolve!: (value: { pending_count: number }) => void;
  const promise = new Promise<{ pending_count: number }>((done) => {
    resolve = done;
  });
  return {
    promise,
    async finish(value: number) {
      await act(async () => {
        resolve({ pending_count: value });
        await promise;
      });
    },
  };
}

it("refreshes every mounted consumer after a decision with one shared read", async () => {
  vi.mocked(get)
    .mockResolvedValueOnce({ pending_count: 2 })
    .mockResolvedValueOnce({ pending_count: 1 });
  const first = renderHook(() => useSellerRequestCount(true));
  const second = renderHook(() => useSellerRequestCount(true));
  await waitFor(() => {
    expect(first.result.current).toBe(2);
    expect(second.result.current).toBe(2);
  });
  expect(get).toHaveBeenCalledTimes(1);
  act(invalidateRequestCount);
  await waitFor(() => {
    expect(first.result.current).toBe(1);
    expect(second.result.current).toBe(1);
  });
  expect(get).toHaveBeenCalledTimes(2);
});

it("does not let an older completion clear the current shared request", async () => {
  const old = deferredCount();
  const current = deferredCount();
  vi.mocked(get)
    .mockReturnValueOnce(old.promise)
    .mockReturnValueOnce(current.promise);
  const first = renderHook(() => useSellerRequestCount(true));
  act(invalidateRequestCount);
  expect(get).toHaveBeenCalledTimes(2);
  await old.finish(5);
  expect(first.result.current).toBe(0);
  const second = renderHook(() => useSellerRequestCount(true));
  expect(get).toHaveBeenCalledTimes(2);
  await current.finish(1);
  expect(first.result.current).toBe(1);
  expect(second.result.current).toBe(1);
});

it("keeps a newer count and cache when the pre-decision request finishes last", async () => {
  const old = deferredCount();
  const current = deferredCount();
  vi.mocked(get)
    .mockReturnValueOnce(old.promise)
    .mockReturnValueOnce(current.promise);
  const first = renderHook(() => useSellerRequestCount(true));
  act(invalidateRequestCount);
  await current.finish(1);
  await old.finish(5);
  expect(first.result.current).toBe(1);
  first.unmount();
  const next = renderHook(() => useSellerRequestCount(true));
  await act(() => Promise.resolve());
  expect(next.result.current).toBe(1);
  expect(get).toHaveBeenCalledTimes(2);
});

it("unsubscribes disabled and unmounted consumers and recovers after a failed refresh", async () => {
  vi.mocked(get)
    .mockResolvedValueOnce({ pending_count: 2 })
    .mockRejectedValueOnce(new Error("unavailable"))
    .mockResolvedValueOnce({ pending_count: 1 });
  const hook = renderHook(({ enabled }) => useSellerRequestCount(enabled), {
    initialProps: { enabled: true },
  });
  await waitFor(() => {
    expect(hook.result.current).toBe(2);
  });
  hook.rerender({ enabled: false });
  act(invalidateRequestCount);
  expect(hook.result.current).toBe(0);
  expect(get).toHaveBeenCalledTimes(1);
  hook.rerender({ enabled: true });
  await act(() => Promise.resolve());
  expect(get).toHaveBeenCalledTimes(2);
  act(invalidateRequestCount);
  await waitFor(() => {
    expect(hook.result.current).toBe(1);
  });
  hook.unmount();
  act(invalidateRequestCount);
  expect(get).toHaveBeenCalledTimes(3);
});
