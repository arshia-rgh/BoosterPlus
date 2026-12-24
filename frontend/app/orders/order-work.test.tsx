import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { get } from "../identity/api";
import { useOrderActivity, useOrderWork, useWorkReadiness } from "./order-work";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});
const copy = (version = 1) => ({
  order_id: "order",
  version,
  order_version: 1,
  access_version: 1,
  pay_agreement_state: "proposed",
});
function Probe({ work }: { work: ReturnType<typeof copy> }) {
  const { reload } = useWorkReadiness("booster", work);
  return <button onClick={reload}>Check again</button>;
}
const reads = () =>
  vi.mocked(get).mock.calls.filter(([path]) => path.includes("/readiness"))
    .length;
const pass = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

it("doesn't refetch on equal poll results: under 14 reads in an hour, not 120", async () => {
  vi.useFakeTimers();
  vi.mocked(get).mockResolvedValue({
    ready: false,
    requirement: "details",
    checked_at: "",
    blockers: [],
  });
  const view = render(<Probe work={copy()} />);
  for (let poll = 0; poll < 120; poll++) {
    await pass(30000);
    // Each poll parses a new, equal object.
    view.rerender(<Probe work={copy()} />);
  }
  expect(reads()).toBeLessThanOrEqual(13);
});

it("reads again as soon as the work really changes", async () => {
  vi.useFakeTimers();
  vi.mocked(get).mockResolvedValue({
    ready: true,
    requirement: "ready",
    checked_at: "",
    blockers: [],
  });
  const view = render(<Probe work={copy()} />);
  await pass(0);
  expect(reads()).toBe(1);
  view.rerender(<Probe work={copy(2)} />);
  await pass(0);
  expect(reads()).toBe(2);
  view.rerender(
    <Probe work={{ ...copy(2), pay_agreement_state: "accepted" }} />,
  );
  await pass(0);
  expect(reads()).toBe(3);
  fireEvent.click(screen.getByRole("button", { name: "Check again" }));
  await pass(0);
  expect(reads()).toBe(4);
});

function AdminProbe() {
  const { work } = useOrderWork({
    audience: "admin",
    orderID: "order",
    enabled: true,
    revision: 1,
  });
  const { data } = useWorkReadiness("admin", work);
  return <output>{data?.blockers.length ?? "loading"}</output>;
}

it("drops the pay blocker within one poll of the booster accepting", async () => {
  vi.useFakeTimers();
  let accepted = false;
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.includes("/readiness")
        ? {
            ready: accepted,
            requirement: "pay_agreement",
            checked_at: "",
            blockers: accepted
              ? []
              : [{ requirement: "pay_agreement", state: "proposed" }],
          }
        : {
            ...copy(),
            pay_agreement_state: accepted ? "accepted" : "proposed",
          },
    ),
  );
  render(<AdminProbe />);
  await pass(0);
  expect(screen.getByRole("status")).toHaveTextContent("1");
  // Accepting bumps neither version, only the pay state in the work view.
  accepted = true;
  await pass(30000);
  expect(screen.getByRole("status")).toHaveTextContent("0");
});

it("reads long histories through the requested revision and resumes from that point", async () => {
  const reads: number[] = [];
  vi.mocked(get).mockImplementation((path) => {
    const after = Number(
      new URL(path, "http://localhost").searchParams.get("after"),
    );
    reads.push(after);
    return Promise.resolve({
      events: Array.from({ length: 50 }, (_, i) => ({
        version: after + i + 1,
      })),
    });
  });
  const hook = renderHook(
    ({ revision }) => useOrderActivity("/orders/a", revision),
    { initialProps: { revision: 2011 } },
  );
  await waitFor(() => {
    expect(hook.result.current.loading).toBe(false);
  });
  expect(hook.result.current.events).toHaveLength(2011);
  expect(reads).toHaveLength(41);
  hook.rerender({ revision: 2013 });
  await waitFor(() => {
    expect(hook.result.current.loading).toBe(false);
  });
  expect(reads.at(-1)).toBe(2011);
  expect(hook.result.current.events.at(-1)?.version).toBe(2013);
  vi.mocked(get).mockRejectedValueOnce(new Error("unavailable"));
  hook.rerender({ revision: 3 });
  await waitFor(() => {
    expect(hook.result.current.loading).toBe(false);
  });
  expect(hook.result.current.events).toHaveLength(0);
});

it("stops paging and keeps the next order free of previous results", async () => {
  let finish: (value: unknown) => void = () => {};
  vi.mocked(get)
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValue({ events: [{ version: 1 }] });
  const hook = renderHook(({ base }) => useOrderActivity(base, 100), {
    initialProps: { base: "/orders/old" },
  });
  hook.rerender({ base: "/orders/new" });
  await waitFor(() => {
    expect(hook.result.current.loading).toBe(false);
  });
  await act(async () => {
    finish({
      events: Array.from({ length: 50 }, (_, i) => ({ version: i + 1 })),
    });
    await Promise.resolve();
  });
  expect(vi.mocked(get).mock.calls.map(([path]) => path)).toEqual([
    "/orders/old/events?after=0&revision=100",
    "/orders/new/events?after=0&revision=100",
  ]);
  expect(hook.result.current.events).toHaveLength(1);
});

it("loads without AbortSignal.any, and ends a read with the page or after 15 seconds (#45)", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("AbortSignal", { timeout: undefined, any: undefined });
  const signals: AbortSignal[] = [];
  vi.mocked(get).mockImplementation((_path, _schema, _portal, signal) => {
    if (!signal) throw new Error("No signal");
    signals.push(signal);
    // The first order answers; the others only end with their signal.
    if (signals.length === 1)
      return Promise.resolve({ events: [{ version: 1 }] });
    return new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => {
        reject(signal.reason as Error);
      });
    });
  });
  const hook = renderHook(({ base }) => useOrderActivity(base, 1), {
    initialProps: { base: "/orders/a" },
  });
  await pass(0);
  expect(hook.result.current).toMatchObject({ loading: false, error: null });
  expect(hook.result.current.events).toHaveLength(1);

  hook.rerender({ base: "/orders/b" });
  await pass(14999);
  expect(signals[1]?.aborted).toBe(false);
  await pass(1);
  expect(hook.result.current).toMatchObject({
    loading: false,
    error: { name: "TimeoutError" },
  });

  hook.rerender({ base: "/orders/c" });
  hook.unmount();
  expect(signals[2]?.aborted).toBe(true);
});
