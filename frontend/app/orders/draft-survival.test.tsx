import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { emptyConfiguration } from "../catalog/model";
import { APIError, post } from "../identity/api";
import { detailSchema, type Detail } from "./model";
import { Decisions, RequestDetails } from "./parts";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
const mounts = vi.fn();
vi.mock("../catalog/dynamic-form", async (original) => {
  const { useEffect } = await import("react");
  return {
    ...(await original<typeof import("../catalog/dynamic-form")>()),
    default: function DraftForm({
      onCommit,
    }: {
      onCommit?: (answers: object, coupon: string) => Promise<void>;
    }) {
      useEffect(() => {
        mounts();
      }, []);
      return (
        <>
          <label>
            Draft
            <textarea />
          </label>
          <button
            onClick={() => {
              void onCommit?.({ note: "Mine" }, "").catch(() => undefined);
            }}
          >
            Save revised request
          </button>
        </>
      );
    },
  };
});
afterEach(() => vi.clearAllMocks());
const price = {
  quote_id: "quote",
  revision: 1,
  currency: "USD",
  subtotal_minor: "100",
  amount_minor: "100",
  lines: [],
  scope: "Scope",
  reason: "Reason",
  delivery_min_hours: 1,
  delivery_max_hours: 2,
  expires_at: "2099-01-01T00:00:00Z",
  terms_version: "terms",
};
const detail = (version: number, state = "needs_information"): Detail =>
  detailSchema.parse({
    order: {
      id: "order",
      version,
      kind: "custom",
      state,
      slug: "game",
      service: "boost",
      package: "",
      variant: "",
      game_name: "Game",
      created_at: "2026-11-06T00:00:00Z",
      updated_at: "2026-11-06T00:00:00Z",
    },
    offer: {
      id: "release",
      game_id: "game",
      slug: "game",
      version: 1,
      paused: false,
      created_at: "2026-11-06T00:00:00Z",
      configuration: {
        ...emptyConfiguration("Game"),
        services: [
          {
            key: "boost",
            name: "Boost",
            description: "",
            evaluator: "manual-review-v1",
            fields: [],
            rules: [],
          },
        ],
      },
    },
    answers: {},
    coupon_code: "",
    estimate: {
      release_id: "release",
      version: 1,
      evaluator: "manual-review-v1",
      expires_at: "2099-01-01T00:00:00Z",
      outcome: "manual_review",
      currency: "",
      amount_minor: "0",
      answers: {},
      lines: [],
      issues: [],
    },
    ...(state === "quoted"
      ? { quote: { id: "quote", state: "offered", data: price } }
      : {}),
  });

it("keeps an open request editor and draft when an admin changes the order", () => {
  const view = render(
    <MemoryRouter>
      <RequestDetails detail={detail(2)} admin={false} done={vi.fn()} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Revise request" }));
  const draft = screen.getByLabelText("Draft");
  fireEvent.change(draft, { target: { value: "Half typed" } });
  expect(screen.queryByText(/This order changed/)).not.toBeInTheDocument();
  view.rerender(
    <MemoryRouter>
      <RequestDetails
        detail={detail(3, "quoted")}
        admin={false}
        done={vi.fn()}
      />
    </MemoryRouter>,
  );
  expect(screen.getByLabelText("Draft")).toBe(draft);
  expect(draft).toHaveValue("Half typed");
  expect(mounts).toHaveBeenCalledOnce();
  expect(screen.getByRole("status")).toHaveTextContent(
    "This order changed while you were editing.",
  );
});

it("won't save over a quote the customer hasn't seen until they choose to", async () => {
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("This order changed."), {
      status: 409,
      code: "order_conflict",
    }),
  );
  vi.mocked(post).mockResolvedValue({});
  const done = vi.fn();
  const mount = (current: Detail) => (
    <MemoryRouter>
      <RequestDetails detail={current} admin={false} done={done} />
    </MemoryRouter>
  );
  const view = render(mount(detail(2)));
  fireEvent.click(screen.getByRole("button", { name: "Revise request" }));
  view.rerender(mount(detail(3, "quoted")));
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Save revised request" }),
    );
    await Promise.resolve();
  });
  // The first save carries the version the draft began from, so it's refused.
  expect(vi.mocked(post).mock.calls[0]?.[1]).toMatchObject({ version: 2 });
  expect(done).toHaveBeenCalledOnce();
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Replace the latest with my changes",
    }),
  );
  // Choosing to replace sends nothing: only the form's own Save does.
  expect(post).toHaveBeenCalledOnce();
  expect(screen.getByRole("status")).toHaveTextContent(
    "Your changes will replace the latest version.",
  );
  expect(screen.getByLabelText("Draft")).toBeVisible();
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Save revised request" }),
    );
    await Promise.resolve();
  });
  expect(vi.mocked(post).mock.calls[1]?.[1]).toMatchObject({
    version: 3,
    answers: { note: "Mine" },
  });
  expect(screen.queryByLabelText("Draft")).not.toBeInTheDocument();
});

it("clears acceptance when the order changes, and says so", () => {
  const view = render(
    <MemoryRouter>
      <Decisions detail={detail(2, "quoted")} admin={false} done={vi.fn()} />
    </MemoryRouter>,
  );
  const consent = screen.getByRole("checkbox", {
    name: "I accept this quote and its terms (version terms)",
  });
  fireEvent.click(consent);
  expect(consent).toBeChecked();
  view.rerender(
    <MemoryRouter>
      <Decisions detail={detail(3, "quoted")} admin={false} done={vi.fn()} />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("checkbox", {
      name: "I accept this quote and its terms (version terms)",
    }),
  ).not.toBeChecked();
  expect(document.querySelector(".consent-changed")).toHaveTextContent(
    "Price changed. Please review and accept again.",
  );
  fireEvent.click(
    screen.getByRole("checkbox", {
      name: "I accept this quote and its terms (version terms)",
    }),
  );
  expect(document.querySelector(".consent-changed")).toBeNull();
  expect(post).not.toHaveBeenCalled();
});

it("says nothing when no acceptance was lost", () => {
  const view = render(
    <MemoryRouter>
      <Decisions detail={detail(2, "quoted")} admin={false} done={vi.fn()} />
    </MemoryRouter>,
  );
  view.rerender(
    <MemoryRouter>
      <Decisions detail={detail(3, "quoted")} admin={false} done={vi.fn()} />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});
