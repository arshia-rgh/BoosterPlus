import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { emptyConfiguration, type Release } from "./model";
import { useCatalogFigures } from "./use-catalog-figures";

const start = Date.UTC(2026, 10, 3, 10);
const game: Release = {
  id: "release",
  game_id: "game",
  slug: "example",
  version: 1,
  paused: false,
  created_at: new Date(start).toISOString(),
  configuration: emptyConfiguration("Example"),
};
const iso = (offset: number) => new Date(start + offset).toISOString();
function snapshot(stale = 300_000) {
  return {
    as_of: new Date(Date.now()).toISOString(),
    stale_at: iso(stale),
    services: ["boost"],
    region_examples: [],
    support_24_7: true,
    offer_floor: 100,
  };
}
async function tick(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}
function fetchFixture() {
  const read = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", read);
  return read;
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(start);
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it.each([undefined, game])(
  "recovers a first-read outage on either public figures path",
  async (release) => {
    const read = fetchFixture();
    const value = release
      ? { ...snapshot(), game_id: release.game_id, release_id: release.id }
      : snapshot();
    read
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(Response.json(value));
    const hook = renderHook(() => useCatalogFigures(release));
    await tick(0);
    expect(hook.result.current.failed).toBe(false);
    expect(hook.result.current.loading).toBe(true);
    await tick(999);
    expect(read).toHaveBeenCalledTimes(1);
    await tick(1);
    expect(hook.result.current.data?.offer_floor).toBe(100);
    expect(read.mock.calls[1]?.[0]).toBe(
      release
        ? "/api/v1/catalog/games/example/figures"
        : "/api/v1/site/figures",
    );
    hook.unmount();
  },
);

it("honors Retry-After on manual, focus and online retries", async () => {
  const read = fetchFixture();
  read
    .mockResolvedValueOnce(
      new Response("", { status: 429, headers: { "Retry-After": "45" } }),
    )
    .mockResolvedValueOnce(Response.json(snapshot()));
  const hook = renderHook(() => useCatalogFigures());
  await tick(0);
  act(() => {
    hook.result.current.reload();
    window.dispatchEvent(new Event("online"));
    window.dispatchEvent(new Event("focus"));
  });
  expect(hook.result.current.retryAt).toBe(start + 45_000);
  await tick(44_999);
  expect(read).toHaveBeenCalledTimes(1);
  await tick(1);
  expect(hook.result.current.data?.offer_floor).toBe(100);
  hook.unmount();
});

it.each([401, 403, 404, 200])(
  "withholds previous data and stops automatic reads after HTTP %i or invalid figures",
  async (status) => {
    const read = fetchFixture();
    read
      .mockResolvedValueOnce(Response.json(snapshot(10_000)))
      .mockResolvedValueOnce(Response.json({ bad: "shape" }, { status }))
      .mockResolvedValueOnce(Response.json(snapshot()));
    const hook = renderHook(() => useCatalogFigures());
    await tick(0);
    await tick(9000);
    expect(hook.result.current.data).toBeNull();
    expect(hook.result.current.failed).toBe(true);
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    await tick(60_000);
    expect(read).toHaveBeenCalledTimes(2);
    act(() => hook.result.current.reload());
    await tick(0);
    expect(hook.result.current.data?.offer_floor).toBe(100);
    hook.unmount();
  },
);

it("uses the earlier activity deadline, retains valid catalog data through a transient loss, and retries", async () => {
  const read = fetchFixture();
  const first = {
    ...snapshot(),
    activity: { stale_at: iso(10_000), window_days: 30, orders_floor: 25 },
  };
  read
    .mockResolvedValueOnce(Response.json(first))
    .mockRejectedValueOnce(new TypeError("Connection lost"))
    .mockResolvedValueOnce(Response.json({ ...snapshot(), offer_floor: 200 }));
  const hook = renderHook(() => useCatalogFigures());
  await tick(8999);
  expect(read).toHaveBeenCalledTimes(1);
  await tick(1);
  expect(read).toHaveBeenCalledTimes(2);
  expect(hook.result.current.failed).toBe(false);
  expect(hook.result.current.data?.offer_floor).toBe(100);
  await tick(1000);
  expect(hook.result.current.data?.offer_floor).toBe(200);
  hook.unmount();
});

it("allows visible initial and renewal reads when the browser reports offline but the origin responds", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  const read = fetchFixture();
  read
    .mockResolvedValueOnce(Response.json(snapshot(10_000)))
    .mockResolvedValueOnce(Response.json({ ...snapshot(), offer_floor: 250 }));
  const hook = renderHook(() => useCatalogFigures());
  await tick(0);
  expect(hook.result.current.data?.offer_floor).toBe(100);
  await tick(9_000);
  expect(hook.result.current.data?.offer_floor).toBe(250);
  hook.unmount();
});

it("withholds hidden or explicitly offline reads, catches up on return, and cancels on unmount", async () => {
  const read = fetchFixture();
  read
    .mockResolvedValueOnce(Response.json(snapshot(10_000)))
    .mockResolvedValueOnce(
      Response.json({ ...snapshot(120_000), offer_floor: 250 }),
    )
    .mockImplementation(() => new Promise<Response>(() => {}));
  const hook = renderHook(() => useCatalogFigures());
  await tick(0);
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await tick(60_000);
  expect(read).toHaveBeenCalledTimes(1);
  hidden.mockReturnValue(false);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await tick(0);
  expect(hook.result.current.data?.offer_floor).toBe(250);
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  act(() => {
    window.dispatchEvent(new Event("offline"));
  });
  await tick(90_000);
  expect(read).toHaveBeenCalledTimes(2);
  act(() => {
    window.dispatchEvent(new Event("online"));
  });
  expect(read).toHaveBeenCalledTimes(3);
  const signal = read.mock.calls[2]?.[1]?.signal;
  hook.unmount();
  expect(signal?.aborted).toBe(true);
  await tick(60_000);
  expect(read).toHaveBeenCalledTimes(3);
});

it("pauses after an actual network failure while signaled offline and accepts a manual probe", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  const read = fetchFixture();
  read
    .mockRejectedValueOnce(new TypeError("Network error"))
    .mockResolvedValueOnce(Response.json(snapshot()));
  const hook = renderHook(() => useCatalogFigures());
  await tick(30_000);
  expect(read).toHaveBeenCalledTimes(1);
  expect(hook.result.current.failed).toBe(true);
  act(() => {
    hook.result.current.reload();
  });
  await tick(0);
  expect(hook.result.current.data?.offer_floor).toBe(100);
  hook.unmount();
});
it("bounds repeated stale responses and repeated network failures", async () => {
  const read = fetchFixture();
  read.mockImplementation(() =>
    Promise.resolve(Response.json(snapshot(-1000))),
  );
  const hook = renderHook(() => useCatalogFigures());
  await tick(60_000);
  expect(read).toHaveBeenCalledTimes(4);
  read.mockRejectedValue(new TypeError("Offline"));
  act(() => {
    window.dispatchEvent(new Event("focus"));
  });
  await tick(60_000);
  expect(read).toHaveBeenCalledTimes(8);
  hook.unmount();
});

it("retries interrupted bodies and timed-out reads without retrying malformed JSON", async () => {
  const read = fetchFixture();
  const brokenBody = new Response(
    new ReadableStream({
      start(c) {
        c.error(new TypeError("Interrupted"));
      },
    }),
  );
  read
    .mockResolvedValueOnce(brokenBody)
    .mockImplementationOnce(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => {
              reject(new DOMException("Aborted", "AbortError"));
            },
            { once: true },
          );
        }),
    )
    .mockResolvedValueOnce(new Response("invalid"));
  const hook = renderHook(() => useCatalogFigures());
  await tick(1000);
  expect(read).toHaveBeenCalledTimes(2);
  await tick(18_000);
  expect(read).toHaveBeenCalledTimes(3);
  await tick(60_000);
  expect(read).toHaveBeenCalledTimes(3);
  expect(hook.result.current.failed).toBe(true);
  hook.unmount();
});

it("does not spin when an already-aborted read still delivers a response", async () => {
  const read = fetchFixture();
  let finish: (r: Response) => void = () => {};
  read
    .mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValueOnce(Response.json(snapshot()));
  const hook = renderHook(() => useCatalogFigures());
  await tick(16_000);
  await act(async () => {
    finish(Response.json(snapshot()));
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(hook.result.current.data).toBeNull();
  await tick(999);
  expect(read).toHaveBeenCalledTimes(1);
  await tick(1);
  expect(hook.result.current.data?.offer_floor).toBe(100);
  hook.unmount();
});

it("resyncs at most once automatically for repeated release mismatches", async () => {
  const read = fetchFixture();
  const mismatch = {
    ...snapshot(),
    game_id: game.game_id,
    release_id: "other",
  };
  read.mockImplementation(() => Promise.resolve(Response.json(mismatch)));
  const resync = vi.fn();
  const hook = renderHook(() => useCatalogFigures(game, resync));
  await tick(60_000);
  expect(read).toHaveBeenCalledTimes(2);
  expect(resync).toHaveBeenCalledOnce();
  expect(hook.result.current.data).toBeNull();
  act(() => {
    hook.result.current.reload();
  });
  await tick(0);
  expect(resync).toHaveBeenCalledTimes(2);
  expect(read).toHaveBeenCalledTimes(3);
  hook.unmount();
});

it("re-arms automatic game resync only after a matching current snapshot", async () => {
  const read = fetchFixture();
  const record = { ...snapshot(10_000), game_id: game.game_id };
  read
    .mockResolvedValueOnce(Response.json({ ...record, release_id: "other" }))
    .mockResolvedValueOnce(Response.json({ ...record, release_id: game.id }))
    .mockResolvedValueOnce(
      Response.json({ ...record, release_id: "new-version" }),
    )
    .mockResolvedValueOnce(
      Response.json({ ...record, release_id: "new-version" }),
    );
  const resync = vi.fn();
  const hook = renderHook(() => useCatalogFigures(game, resync));
  await tick(1000);
  expect(hook.result.current.data?.offer_floor).toBe(100);
  expect(resync).toHaveBeenCalledOnce();
  await tick(60_000);
  expect(read).toHaveBeenCalledTimes(4);
  expect(resync).toHaveBeenCalledTimes(2);
  expect(hook.result.current.data).toBeNull();
  hook.unmount();
});
