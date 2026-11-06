import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { get } from "../identity/api";
import { useOrderWork, useWorkReadiness } from "./order-work";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
afterEach(() => {
  vi.useRealTimers();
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
