import "../../tests/dialog";
import { useState } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import DynamicForm from "./dynamic-form";
import {
  emptyConfiguration,
  emptyField,
  emptyVariant,
  type Service,
} from "./model";
import { APIError, get, post, sessionSchema, showUser } from "../identity/api";

/** The form's own step button (the phone bar repeats it; CSS shows one). */
function stepButton(name: string) {
  const own = screen
    .getAllByRole("button", { name })
    .find((element) => !element.closest(".selection-summary"));
  if (!own) throw new Error(`Missing ${name} button`);
  return own;
}

import { anotherPersonSignedIn, liveSession } from "../../tests/another-person";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
afterEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
});
const service: Service = {
  key: "boost",
  name: "Boost",
  description: "",
  evaluator: "manual-review-v1",
  rules: [],
  fields: [
    {
      ...emptyField("goal"),
      type: "short_text",
      label: "Goal",
      stage: "estimate",
      required: true,
    },
    {
      ...emptyField("region"),
      type: "short_text",
      label: "Region",
      stage: "order",
      required: true,
    },
  ],
};
const config = { ...emptyConfiguration("Game"), services: [service] };
function Journey() {
  const [stage, setStage] = useState<"estimate" | "order">("order");
  return (
    <>
      <span data-testid="stage">{stage}</span>
      <DynamicForm
        config={config}
        service={service}
        slug="game"
        releaseID="release"
        stage={stage}
        initialAnswers={{ goal: "Legend", region: "Europe" }}
        journey={{
          edit: () => {
            setStage("estimate");
          },
          review: () => {
            setStage("order");
          },
          invalidate: () => {},
        }}
      />
    </>
  );
}
it.each(["goal", "region"])(
  "retains and focuses rejected %s across its real journey transition",
  async (path) => {
    vi.mocked(get).mockResolvedValue({
      portal: "customer",
      csrf_token: "x".repeat(48),
      user: {
        portal: "customer",
        id: "buyer",
        email: "buyer@example.test",
        display_name: "Buyer",
        role: "customer",
        staff_alias: "",
        suspended: false,
        mfa_enabled: false,
        notify_updates: true,
      },
      google_enabled: false,
      google_linked: false,
      mfa_required: false,
      capabilities: ["account"],
      terms_version: "v1",
      terms_url: "/terms",
    });
    vi.mocked(post).mockImplementation((endpoint) => {
      if (endpoint === "/orders")
        return Promise.reject(
          Object.assign(new APIError("Check the highlighted field."), {
            status: 422,
            issues: [{ path, message: "Use a supported value." }],
          }),
        );
      if (endpoint.endsWith("/estimate"))
        return Promise.resolve({
          release_id: "release",
          evaluator: "manual-review-v1",
          expires_at: "2099-01-01T00:00:00Z",
          outcome: "manual_review",
          currency: "",
          amount_minor: "",
          answers: { goal: "Legend" },
          issues: [],
          lines: [],
        });
      return Promise.resolve({
        answers: { goal: "Legend", region: "Europe" },
        issues: [],
      });
    });
    render(
      <MemoryRouter>
        <Journey />
      </MemoryRouter>,
    );
    fireEvent.click(stepButton("Review order"));
    const submit = await screen.findByRole("button", {
      name: "Request a quote",
    });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(submit);
    const target = await screen.findByLabelText(
      path === "goal" ? "Goal (required)" : "Region (required)",
    );
    await waitFor(() => expect(target).toHaveFocus());
    // Any rejected field closes the review, including an order-stage one.
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(target).toHaveAccessibleDescription("Use a supported value.");
    expect(target).toHaveValue(path === "goal" ? "Legend" : "Europe");
    expect(screen.getByTestId("stage")).toHaveTextContent(
      path === "goal" ? "estimate" : "order",
    );
    expect(post).toHaveBeenCalledWith(
      "/orders",
      expect.anything(),
      expect.anything(),
    );
  },
);

it("reopens a package review after sign-in when its restored answers still pass", async () => {
  window.history.pushState({}, "", "/packages/pack?variant=basic&step=review");
  vi.mocked(get).mockResolvedValue({
    portal: "customer",
    csrf_token: "x".repeat(48),
    user: { id: "buyer", role: "customer" },
    mfa_required: false,
    terms_version: "v1",
    terms_url: "/terms",
  });
  vi.mocked(post).mockResolvedValue({ answers: {}, issues: [] });
  render(
    <MemoryRouter>
      <DynamicForm
        config={config}
        service={service}
        slug="game"
        releaseID="release"
        stage="order"
        pack="pack"
        variant={{
          ...emptyVariant("basic"),
          amount_minor: "1234",
          currency: "USD",
          preset_answers: {},
        }}
      />
    </MemoryRouter>,
  );
  await screen.findByRole("dialog", { name: "Review your order" });
  window.history.pushState({}, "", "/");
});

it("stays quiet on the form when restored answers no longer pass after sign-in", async () => {
  window.history.pushState({}, "", "/packages/pack?variant=basic&step=review");
  vi.mocked(post).mockResolvedValue({
    answers: {},
    issues: [{ path: "region", message: "Enter a region." }],
  });
  render(
    <MemoryRouter>
      <DynamicForm
        config={config}
        service={service}
        slug="game"
        releaseID="release"
        stage="order"
        pack="pack"
        variant={{
          ...emptyVariant("basic"),
          amount_minor: "1234",
          currency: "USD",
          preset_answers: {},
          required_fields: ["region"],
        }}
      />
    </MemoryRouter>,
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalled();
  });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByText("Enter a region.")).not.toBeInTheDocument();
  window.history.pushState({}, "", "/");
});

it("merges ranks and their stars into one goal line in the review", async () => {
  const climb: Service = {
    ...service,
    rules: [
      {
        key: "forward",
        kind: "progression",
        message: "",
        from: "from_rank",
        to: "to_rank",
        from_units: "from_stars",
        to_units: "",
      },
    ],
    fields: [
      {
        ...emptyField("from_rank"),
        type: "rank",
        label: "Starting rank",
        stage: "order",
      },
      {
        ...emptyField("from_stars"),
        type: "short_text",
        label: "Current stars",
        unit: "stars",
        stage: "order",
      },
      {
        ...emptyField("to_rank"),
        type: "rank",
        label: "Target rank",
        stage: "order",
      },
      ...service.fields.slice(1),
    ],
  };
  vi.mocked(get).mockResolvedValue({
    portal: "customer",
    csrf_token: "x".repeat(48),
    user: { id: "buyer", role: "customer" },
    mfa_required: false,
    terms_version: "v1",
    terms_url: "/terms",
  });
  const answers = {
    from_rank: "Epic III",
    from_stars: "2",
    to_rank: "Legend V",
    region: "Europe",
  };
  vi.mocked(post).mockResolvedValue({ answers, issues: [] });
  render(
    <MemoryRouter>
      <DynamicForm
        config={config}
        service={climb}
        slug="game"
        releaseID="release"
        stage="order"
        initialAnswers={answers}
      />
    </MemoryRouter>,
  );
  fireEvent.click(stepButton("Review order"));
  const dialog = await screen.findByRole("dialog");
  expect(dialog).toHaveTextContent("GoalEpic III, 2 stars → Legend V");
  expect(dialog).not.toHaveTextContent("Current stars");
  expect(dialog).toHaveTextContent("RegionEurope");
});

it("does not order as someone who signed in in another tab, and says so (#862)", async () => {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.includes("/me/order-requests/")
        ? { order_id: "" }
        : {
            portal: "customer",
            csrf_token: "x".repeat(48),
            user: { id: "buyer", role: "customer" },
            mfa_required: false,
            terms_version: "v1",
            terms_url: "/terms",
          },
    ),
  );
  vi.mocked(post).mockResolvedValue({
    release_id: "release",
    evaluator: "manual-review-v1",
    expires_at: "2099-01-01T00:00:00Z",
    outcome: "manual_review",
    currency: "",
    amount_minor: "",
    answers: { goal: "Legend", region: "Europe" },
    issues: [],
    lines: [],
  });
  render(
    <MemoryRouter>
      <Journey />
    </MemoryRouter>,
  );
  fireEvent.click(stepButton("Review order"));
  const submit = await screen.findByRole("button", {
    name: "Request a quote",
  });
  fireEvent.click(screen.getByRole("checkbox"));
  const writes = await anotherPersonSignedIn();
  fireEvent.click(submit);
  // The session change closes the review; the reason stays on the form.
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  expect(
    screen.getByText(
      "You’re now signed in as someone else, so this was not sent. Check who is signed in before you continue.",
    ),
  ).toBeVisible();
  expect(writes).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

it("gives the reason once when checking the order finds someone else signed in (#862)", async () => {
  await liveSession("customer", () => ({}));
  render(
    <MemoryRouter>
      <Journey />
    </MemoryRouter>,
  );
  // The site header shows who is signed in, so the check itself can be stopped.
  const release = showUser({
    portal: "customer",
    id: "buyer",
    refused: () => {},
    started: () => {},
  });
  fireEvent.click(stepButton("Review order"));
  await screen.findByText(/^You’re now signed in as someone else/);
  await waitFor(() => {
    expect(stepButton("Review order")).toBeEnabled();
  });
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  release();
  vi.unstubAllGlobals();
});

it("leaves the reason a revised request was not sent to its order page (#862)", async () => {
  const answers = { goal: "Legend", region: "Europe" };
  await liveSession("customer", () => ({ answers, issues: [] }));
  const saved = vi.fn(() =>
    post("/orders/order/revise", {}, sessionSchema, "customer"),
  );
  render(
    <MemoryRouter>
      <DynamicForm
        config={config}
        service={service}
        slug="game"
        releaseID="release"
        stage="order"
        initialAnswers={answers}
        onCommit={async () => {
          await saved();
        }}
      />
    </MemoryRouter>,
  );
  fireEvent.click(stepButton("Check selections"));
  const save = await screen.findByRole("button", {
    name: "Save revised request",
  });
  const refused = vi.fn();
  const release = showUser({
    portal: "customer",
    id: "buyer",
    refused,
    started: () => {},
  });
  // The order page reads its session only later: the form is still here.
  window.addEventListener("boosterplus:session-changed", hold, true);
  fireEvent.click(save);
  await waitFor(() => {
    expect(save).toBeEnabled();
  });
  expect(refused).toHaveBeenCalled();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  window.removeEventListener("boosterplus:session-changed", hold, true);
  release();
  vi.unstubAllGlobals();
});
function hold(event: Event) {
  event.stopImmediatePropagation();
}

/** The form is open for the buyer when another tab signs someone else in. */
async function reviewedByBuyer(wait: number, recovery: number) {
  const person = { id: "buyer" };
  const later = <T,>(value: () => T, ms: number) =>
    new Promise<T>((resolve) => {
      const answer = value();
      setTimeout(() => {
        resolve(answer);
      }, ms);
    });
  vi.mocked(get).mockImplementation((path) =>
    path.includes("/me/order-requests/")
      ? later(() => ({ order_id: "" }), recovery)
      : later(
          () => ({
            portal: "customer",
            csrf_token: "x".repeat(48),
            user: { id: person.id, role: "customer" },
            mfa_required: false,
            terms_version: "v1",
            terms_url: "/terms",
          }),
          wait,
        ),
  );
  vi.mocked(post).mockResolvedValue({
    release_id: "release",
    evaluator: "manual-review-v1",
    expires_at: "2099-01-01T00:00:00Z",
    outcome: "manual_review",
    currency: "",
    amount_minor: "",
    answers: { goal: "Legend", region: "Europe" },
    issues: [],
    lines: [],
  });
  render(
    <MemoryRouter>
      <Journey />
    </MemoryRouter>,
  );
  fireEvent.click(stepButton("Review order"));
  const submit = await screen.findByRole("button", {
    name: "Request a quote",
  });
  fireEvent.click(await screen.findByRole("checkbox"));
  const writes = await anotherPersonSignedIn();
  person.id = "someone-else";
  return { submit, writes };
}
// Clicking back into a window also focuses it, and the form then rereads who
// is signed in, before or after its own lookup of a saved order.
it.each([
  ["at the same time as", 30, 30],
  ["before", 10, 60],
  ["after", 60, 10],
])(
  "does not order as someone else when the session is reread %s the saved order (#862)",
  async (_, wait, recovery) => {
    const { submit, writes } = await reviewedByBuyer(wait, recovery);
    window.dispatchEvent(new Event("focus"));
    submit.click();
    expect(
      await screen.findByText(
        "You’re now signed in as someone else, so this was not sent. Check who is signed in before you continue.",
        undefined,
        { timeout: 4000 },
      ),
    ).toBeVisible();
    expect(writes).not.toHaveBeenCalled();
    // Not the "Resume your request" heading, if that card came up too.
    await waitFor(() => {
      expect(
        screen.getByText(/signed in as someone else/).closest("[tabindex]"),
      ).toHaveFocus();
    });
    vi.unstubAllGlobals();
  },
);
const estimate = {
  release_id: "release",
  version: 1,
  evaluator: "manual-review-v1",
  expires_at: "2099-01-01T00:00:00Z",
  outcome: "manual_review",
  currency: "",
  amount_minor: "",
  answers: { goal: "Legend", region: "Europe" },
  issues: [],
  lines: [],
};
async function live() {
  const session = await liveSession("customer", (url) =>
    url.includes("order-requests")
      ? { order_id: "" }
      : url.endsWith("/estimate")
        ? estimate
        : { answers: { goal: "Legend", region: "Europe" }, issues: [] },
  );
  // The header reads the session too, whatever this form is doing.
  const header = () => get("/auth/session", sessionSchema, "customer");
  await header();
  render(
    <MemoryRouter>
      <Journey />
    </MemoryRouter>,
  );
  expect(await screen.findByDisplayValue("Europe")).toBeInTheDocument();
  return { session, header };
}
it("drops the order details when someone else is found signed in, with the review closed (#862)", async () => {
  const { session, header } = await live();
  session.id = "second-person";
  await act(async () => {
    await header();
  });
  expect(screen.queryByDisplayValue("Europe")).not.toBeInTheDocument();
  vi.unstubAllGlobals();
});
it("drops them after a failed session read and a retry, with the review open (#862)", async () => {
  const { session } = await live();
  fireEvent.click(stepButton("Review order"));
  await screen.findByRole("button", { name: "Request a quote" });
  session.offline = true;
  session.id = "second-person";
  fireEvent.focus(window);
  const retry = await screen.findByRole("button", {
    name: "Check sign-in again",
  });
  session.offline = false;
  fireEvent.click(retry);
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  expect(screen.queryByDisplayValue("Europe")).not.toBeInTheDocument();
  expect(session.writes.filter((write) => write.endsWith("/orders"))).toEqual(
    [],
  );
  vi.unstubAllGlobals();
});
