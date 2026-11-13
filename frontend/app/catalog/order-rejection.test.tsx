import "../../tests/dialog";
import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import DynamicForm from "./dynamic-form";
import {
  emptyConfiguration,
  emptyField,
  emptyVariant,
  type Service,
} from "./model";
import { APIError, get, post } from "../identity/api";

/** The form's own step button (the phone bar repeats it; CSS shows one). */
function stepButton(name: string) {
  const own = screen
    .getAllByRole("button", { name })
    .find((element) => !element.closest(".selection-summary"));
  if (!own) throw new Error(`Missing ${name} button`);
  return own;
}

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
