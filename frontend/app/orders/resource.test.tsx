import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { z } from "../validation";
import { get } from "../identity/api";
import { useResource } from "./resource";
vi.mock("../identity/api", () => ({
  get: vi.fn(),
  actionVerifiedEvent: "playora:action-verified",
}));
const schema = z.object({ label: z.string() });
it("uses exact public loader data without a hydration request and refreshes explicitly", async () => {
  vi.mocked(get).mockReset().mockResolvedValue({ label: "fresh" });
  const initial = {
    path: "/games/fixture/shop?region=Global",
    data: { label: "streamed" },
  };
  const hook = renderHook(() => useResource(initial.path, schema, initial));
  expect(hook.result.current.data?.label).toBe("streamed");
  expect(hook.result.current.loading).toBe(false);
  expect(get).not.toHaveBeenCalled();
  act(() => {
    hook.result.current.reload();
  });
  await waitFor(() => {
    expect(hook.result.current.data?.label).toBe("fresh");
  });
  expect(get).toHaveBeenCalledTimes(1);
  hook.unmount();
});
it("never uses initial data for another game or query", async () => {
  vi.mocked(get).mockReset().mockResolvedValue({ label: "matching query" });
  const initial = {
    path: "/games/fixture/shop?region=Global",
    data: { label: "wrong query" },
  };
  const hook = renderHook(() =>
    useResource("/games/fixture/shop?region=Indonesia", schema, initial),
  );
  expect(hook.result.current.data).toBeNull();
  await waitFor(() => {
    expect(hook.result.current.data?.label).toBe("matching query");
  });
  expect(get).toHaveBeenCalledTimes(1);
  hook.unmount();
});
it("accepts a new same-URL seed after retry and clears the older failure", async () => {
  vi.mocked(get).mockReset().mockRejectedValue(new Error("temporary outage"));
  const initial = { path: "/games/fixture/shop?", data: { label: "first" } };
  const hook = renderHook(({ seed }) => useResource(seed.path, schema, seed), {
    initialProps: { seed: initial },
  });
  act(() => {
    hook.result.current.reload();
  });
  await waitFor(() => {
    expect(hook.result.current.error).toBeInstanceOf(Error);
  });
  hook.rerender({ seed: { ...initial, data: { label: "new publication" } } });
  expect(hook.result.current.error).toBeNull();
  expect(hook.result.current.data?.label).toBe("new publication");
  expect(get).toHaveBeenCalledTimes(1);
  act(() => {
    hook.result.current.reload();
  });
  await waitFor(() => {
    expect(get).toHaveBeenCalledTimes(2);
  });
  hook.unmount();
});
it("marks refresh immediately pending and ignores responses for a previous private route", async () => {
  vi.mocked(get).mockReset();
  let resolveOld: (value: { label: string }) => void = () => {};
  vi.mocked(get)
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveOld = resolve;
        }),
    )
    .mockResolvedValueOnce({ label: "current private order" })
    .mockRejectedValueOnce(new Error("access revoked"));
  const hook = renderHook(({ path }) => useResource(path, schema), {
    initialProps: { path: "/old" },
  });
  expect(hook.result.current.loading).toBe(true);
  hook.rerender({ path: "/current" });
  await waitFor(() => {
    expect(hook.result.current.data?.label).toBe("current private order");
  });
  await act(async () => {
    resolveOld({ label: "previous customer data" });
    await Promise.resolve();
  });
  expect(hook.result.current.data?.label).toBe("current private order");
  act(() => {
    hook.result.current.reload();
  });
  expect(hook.result.current.loading).toBe(true);
  await waitFor(() => {
    expect(hook.result.current.error).toBeInstanceOf(Error);
  });
  expect(hook.result.current.loading).toBe(false);
  hook.unmount();
});
it("retains an access error throughout retry until a new authorized response arrives", async () => {
  vi.mocked(get).mockReset();
  let finish: (value: { label: string }) => void = () => {};
  const denied = new Error("Access denied");
  vi.mocked(get)
    .mockResolvedValueOnce({ label: "private data" })
    .mockRejectedValueOnce(denied)
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
  const hook = renderHook(() => useResource("/private", schema));
  await waitFor(() => {
    expect(hook.result.current.data?.label).toBe("private data");
  });
  act(() => {
    hook.result.current.reload();
  });
  await waitFor(() => {
    expect(hook.result.current.error).toBe(denied);
  });
  act(() => {
    hook.result.current.reload();
  });
  expect(hook.result.current.loading).toBe(true);
  expect(hook.result.current.error).toBe(denied);
  expect(hook.result.current.data).toBeNull();
  await act(async () => {
    finish({ label: "authorized again" });
    await Promise.resolve();
  });
  expect(hook.result.current.error).toBeNull();
  expect(hook.result.current.data?.label).toBe("authorized again");
  hook.unmount();
});
