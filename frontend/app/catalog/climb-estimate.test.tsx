import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import prepared from "../../tests/fixtures/mlbb-catalog/configuration.json";
import { post } from "../identity/api";
import DynamicForm from "./dynamic-form";
import { configurationSchema, optionsFor, type Answers } from "./model";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));

const config = configurationSchema.parse(prepared.configuration);
const service = config.services[0];
if (!service) throw new Error("Missing rank service fixture");
const first = (key: string) => {
  const field = service.fields.find((item) => item.key === key);
  const option = field ? optionsFor(field, config)[0] : undefined;
  if (!option) throw new Error(`No option for ${key}`);
  return option.key;
};
const rank = service.fields.find((item) => item.key === "from_rank");
if (!rank) throw new Error("Missing rank field");
const mythic = optionsFor(rank, config).find(
  (option) => option.label === "Mythic",
)?.key;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.mocked(post).mockResolvedValue({
    release_id: "r",
    version: 1,
    evaluator: "pricing-v1",
    outcome: "estimated",
    currency: "USD",
    amount_minor: "670",
    expires_at: "2099-01-01T00:00:00Z",
    answers: {},
    lines: [],
    issues: [],
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

it("never estimates a goal below the current rank by stars, with every preference filled (R-042)", async () => {
  const answers: Answers = {
    from_rank: mythic ?? "",
    from_units: "20",
    to_rank: mythic ?? "",
    to_units: "10",
    fulfillment_mode: first("fulfillment_mode"),
    region: first("region"),
    server: first("server"),
    delivery_min_hours: "24",
    delivery_max_hours: "72",
  };
  render(
    <DynamicForm
      config={config}
      service={service}
      releaseID="r"
      slug="mobile-legends"
      initialAnswers={answers}
      journey={{ review: vi.fn(), invalidate: vi.fn(), edit: vi.fn() }}
    />,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(post).not.toHaveBeenCalled();
  const summary = screen.getByLabelText("Selection summary");
  expect(summary).not.toHaveTextContent("USD");
  // Raising the goal above the current stars brings the estimate back.
  fireEvent.change(screen.getByRole("spinbutton", { name: /Goal stars/ }), {
    target: { value: "21" },
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  const call = vi.mocked(post).mock.calls.at(-1);
  expect(call?.[0]).toBe("/catalog/games/mobile-legends/estimate");
  expect((call?.[1] as { answers: Answers }).answers).toMatchObject({
    from_units: "20",
    to_units: "21",
  });
});
