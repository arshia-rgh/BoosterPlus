import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { emptyConfiguration } from "../catalog/model";
import { APIError, post } from "../identity/api";
import type { Detail } from "../orders/model";
import Handoff, { nextAfterSaving } from "./handoff";
import type { Work } from "./model";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
afterEach(() => vi.resetAllMocks());

const idField = (key: string, label: string) => ({
  key,
  label,
  type: "short_text",
  stage: "fulfillment",
  required: true,
  unit: "",
  help: "",
});
const detail = {
  order: { id: "order", service: "rank_boost" },
  answers: {},
  offer: {
    configuration: {
      ...emptyConfiguration("MLBB"),
      services: [
        {
          key: "rank_boost",
          fields: [
            idField("player_id", "MLBB User ID"),
            idField("zone_id", "Zone ID"),
          ],
        },
      ],
    },
  },
} as unknown as Detail;
const work: Work = {
  coordination_id: "thread",
  coordination_shared: true,
  order_id: "order",
  order_version: 1,
  access_version: 1,
  version: 1,
  game: "MLBB",
  service: "Rank boost",
  state: "queued",
  mode: "account",
  secret_hours: 1,
  alias: "Alex",
  progress: 0,
  completion_pending: false,
  note: "",
  estimated_start: null,
  estimated_finish: null,
  forecast_review: false,
  shared: [],
  updated_at: "2026-11-06T00:00:00Z",
};
const fill = (label: RegExp, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

it("explains why these IDs are needed and warns against passwords", () => {
  render(<Handoff detail={detail} work={work} reload={vi.fn()} />);
  expect(screen.getByRole("heading", { name: "Your game ID" })).toBeVisible();
  expect(
    screen.getByText(
      "Staff use these to confirm the exact account. Never enter a password here; if login access is needed, we'll ask through a protected form in chat.",
    ),
  ).toBeVisible();
});

it("shows real inline errors beside each missing ID, without a request", async () => {
  render(<Handoff detail={detail} work={work} reload={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Save your game ID" }));
  expect(await screen.findByText("Enter your MLBB User ID.")).toBeVisible();
  expect(screen.getByText("Enter your Zone ID.")).toBeVisible();
  expect(post).not.toHaveBeenCalled();
  await waitFor(() => {
    expect(screen.getByLabelText(/MLBB User ID/)).toHaveFocus();
  });
});

it("says Saved and what comes next", async () => {
  vi.mocked(post).mockResolvedValue(work);
  const reload = vi.fn();
  render(
    <Handoff
      detail={detail}
      work={{ ...work, next: { code: "await_access_form" } }}
      reload={reload}
    />,
  );
  fill(/MLBB User ID/, "123456");
  fill(/Zone ID/, "2001");
  fireEvent.click(screen.getByRole("button", { name: "Save your game ID" }));
  const saved = await screen.findByRole("status");
  expect(saved).toHaveTextContent(
    "Saved. Next, we'll ask for your game sign-in.",
  );
  expect(reload).toHaveBeenCalledOnce();
});

it("keeps the draft through a refused save and the reload after it", async () => {
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("This order changed."), {
      status: 409,
      code: "fulfillment_conflict",
    }),
  );
  const reload = vi.fn();
  const view = render(<Handoff detail={detail} work={work} reload={reload} />);
  fill(/MLBB User ID/, "123456");
  fill(/Zone ID/, "2001");
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save your game ID" }));
    await Promise.resolve();
  });
  await screen.findByRole("alert");
  expect(reload).toHaveBeenCalledOnce();
  view.rerender(
    <Handoff
      detail={detail}
      work={{ ...work, version: 2, order_version: 2 }}
      reload={reload}
    />,
  );
  expect(screen.getByLabelText(/MLBB User ID/)).toHaveValue("123456");
  expect(screen.getByLabelText(/Zone ID/)).toHaveValue("2001");
});

it("takes a newer saved copy only when nothing here is unsaved", () => {
  const view = render(<Handoff detail={detail} work={work} reload={vi.fn()} />);
  view.rerender(
    <Handoff
      detail={detail}
      work={{ ...work, version: 2, handoff: { player_id: "999" } }}
      reload={vi.fn()}
    />,
  );
  expect(screen.getByLabelText(/MLBB User ID/)).toHaveValue("999");
  fill(/Zone ID/, "2001");
  view.rerender(
    <Handoff
      detail={detail}
      work={{ ...work, version: 3, handoff: { player_id: "111" } }}
      reload={vi.fn()}
    />,
  );
  expect(screen.getByLabelText(/Zone ID/)).toHaveValue("2001");
  expect(screen.getByLabelText(/MLBB User ID/)).toHaveValue("999");
});

it("shows locked IDs as plain values, not inputs, and says how to change them", () => {
  render(
    <Handoff
      detail={detail}
      work={{
        ...work,
        state: "in_progress",
        handoff: { player_id: "123", zone_id: "2001" },
      }}
      reload={vi.fn()}
    />,
  );
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.getByText("123")).toBeVisible();
  expect(screen.getByText("2001")).toBeVisible();
  expect(
    screen.getByText(
      "Locked now that work has started. Ask support to pause the order if you need to change them.",
    ),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Save your game ID" }),
  ).not.toBeInTheDocument();
});

it("shows a field the server asks for, even when its condition would hide it", () => {
  const hidden = {
    ...detail,
    offer: {
      ...detail.offer,
      configuration: {
        ...detail.offer.configuration,
        services: [
          {
            key: "rank_boost",
            fields: [
              {
                ...idField("zone_id", "Zone ID"),
                required: false,
                visible_when: { field: "never", equals: ["set"] },
              },
            ],
          },
        ],
      },
    },
  } as unknown as Detail;
  const view = render(<Handoff detail={hidden} work={work} reload={vi.fn()} />);
  expect(view.container).toBeEmptyDOMElement();
  view.rerender(
    <Handoff
      detail={hidden}
      work={{ ...work, next: { code: "add_details", fields: ["Zone ID"] } }}
      reload={vi.fn()}
    />,
  );
  expect(screen.getByLabelText(/Zone ID/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Save your game ID" }));
  expect(screen.getByText("Enter your Zone ID.")).toBeVisible();
});

it("says what comes next for each server step", () => {
  const next = (code: NonNullable<Work["next"]>["code"]) =>
    nextAfterSaving({ ...work, next: { code } });
  expect(next("complete_access_form")).toMatch(/private form/);
  expect(next("propose_session")).toMatch(/suggest a time/);
  expect(next("session_proposed")).toMatch(/confirm your suggested time/);
  expect(next("team_working")).toMatch(/Nothing else/);
});
