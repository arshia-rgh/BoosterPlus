import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { useReducer } from "react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { FirstReview } from "./mine";
import type { OrderReview } from "./model";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
// The form loads on demand; a busy machine must not time that out.
beforeAll(() => import("./form"));
afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});
let served: { data: OrderReview | null; error: Error | null };
async function setup() {
  const value: OrderReview = {
    order_id: "order",
    game: "Mobile Legends",
    title: "Rank boost",
    eligible: true,
    review: null,
    policy: {
      release_id: "release-v2",
      policy: { content: "Synthetic publication rules", fields: [], rules: [] },
      references: [],
    },
  };
  const reload = vi.fn();
  served = { data: value, error: null };
  // As the real hook does: a reload shows what the server answers next.
  vi.mocked(useResource).mockImplementation(() => {
    const [, tick] = useReducer((count: number) => count + 1, 0);
    return {
      ...served,
      loading: false,
      reload: () => {
        reload();
        tick();
      },
    };
  });
  render(
    <MemoryRouter>
      <FirstReview orderID="order" />
    </MemoryRouter>,
  );
  // The form's own code loads on demand.
  await screen.findByRole("radiogroup");
  return reload;
}
it("requires an explicit rating and policy acceptance and submits the bound release", async () => {
  const reload = await setup();
  vi.mocked(post).mockResolvedValue({ review: { id: "sent" } });
  const submit = screen.getByRole("button", {
    name: "Submit review",
  });
  // Five radios, none chosen.
  expect(screen.getAllByRole("radio")).toHaveLength(5);
  for (const star of screen.getAllByRole("radio"))
    expect(star).not.toBeChecked();
  expect(screen.getByText("Choose your rating")).toBeVisible();
  fireEvent.click(submit);
  await waitFor(() =>
    expect(screen.getByRole("radio", { name: "1 star" })).toHaveFocus(),
  );
  expect(screen.getByText("Write your feedback.")).toBeVisible();
  expect(
    screen.getByRole("radiogroup", { name: "Purchase rating" }),
  ).toHaveAttribute("aria-invalid", "true");
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("radio", { name: "1 star" }));
  expect(screen.getByText("1 · Very poor")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Your review"), {
    target: { value: "Honest constructive criticism" },
  });
  fireEvent.click(submit);
  expect(post).not.toHaveBeenCalled();
  expect(
    screen.getByLabelText("My review follows the review policy."),
  ).toHaveAttribute("aria-invalid", "true");
  fireEvent.click(
    screen.getByLabelText("My review follows the review policy."),
  );
  fireEvent.click(submit);
  // The answer itself says it is saved: no second read, no open form.
  await waitFor(() => {
    expect(screen.queryByRole("button", { name: "Submit review" })).toBeNull();
  });
  expect(reload).not.toHaveBeenCalled();
  expect(post).toHaveBeenCalledWith(
    "/orders/order/review",
    expect.objectContaining({
      rating: 1,
      body: "Honest constructive criticism",
      version: 0,
      policy_release_id: "release-v2",
      accept_policy: true,
    }),
    expect.anything(),
  );
});
it("retains customer wording and focuses the local notice after a stale-version failure", async () => {
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  const reload = await setup();
  vi.mocked(post).mockRejectedValue(
    new APIError("The review changed. Refresh before saving."),
  );
  fireEvent.click(screen.getByRole("radio", { name: "2 stars" }));
  fireEvent.change(screen.getByLabelText("Your review"), {
    target: { value: "Keep my unsaved feedback" },
  });
  fireEvent.click(
    screen.getByLabelText("My review follows the review policy."),
  );
  fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent("The review changed."),
  );
  expect(screen.getByLabelText("Your review")).toHaveValue(
    "Keep my unsaved feedback",
  );
  // The notice renders before React's focus effect; await the user-visible
  // outcome rather than depending on this machine's effect scheduling.
  await waitFor(() =>
    expect(
      screen.getByRole("group", { name: "Review could not be submitted" }),
    ).toHaveFocus(),
  );
  expect(reload).not.toHaveBeenCalled();
  expect(post).toHaveBeenCalledTimes(1);
});
it("keeps focus in the last corrected field after a server validation error", async () => {
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  await setup();
  const rejection = new APIError("Correct the highlighted field.");
  rejection.status = 422;
  rejection.issues = [
    { path: "body", message: "Please explain your experience." },
  ];
  vi.mocked(post).mockRejectedValue(rejection);
  fireEvent.click(screen.getByRole("radio", { name: "4 stars" }));
  const body = screen.getByLabelText("Your review");
  fireEvent.change(body, { target: { value: "Initial feedback" } });
  fireEvent.click(
    screen.getByLabelText("My review follows the review policy."),
  );
  fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
  await waitFor(() => {
    expect(body).toHaveAttribute("aria-invalid", "true");
  });
  await waitFor(() => {
    expect(body).toHaveFocus();
  });
  fireEvent.change(body, { target: { value: "My detailed experience." } });
  await waitFor(() => {
    expect(body).not.toHaveAttribute("aria-invalid", "true");
  });
  expect(body).toHaveFocus();
  expect(
    screen.queryByText("Correct the highlighted field."),
  ).not.toBeInTheDocument();
});

it("keeps what was typed when the review changed elsewhere, and asks for the tick again", async () => {
  const reload = await setup();
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("changed"), {
      code: "review_conflict",
      status: 409,
    }),
  );
  fireEvent.click(screen.getByRole("radio", { name: "4 stars" }));
  fireEvent.change(screen.getByLabelText("Your review"), {
    target: { value: "Typed before the change" },
  });
  const tick = () =>
    screen.getByLabelText("My review follows the review policy.");
  fireEvent.click(tick());
  fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
  const notice = await screen.findByRole("alert");
  expect(notice).toHaveTextContent("This review changed.");
  expect(tick()).not.toBeChecked();
  // The refresh finds a newer policy: the form is the same one, not a new one.
  const data = served.data;
  const policy = data?.policy;
  if (!policy) throw new Error("no policy");
  const next = { ...data, policy: { ...policy, release_id: "release-v3" } };
  served = { data: next, error: null };
  fireEvent.click(screen.getByRole("button", { name: "Refresh review" }));
  await waitFor(() => {
    expect(screen.queryByRole("alert")).toBeNull();
  });
  expect(reload).toHaveBeenCalledOnce();
  expect(screen.getByLabelText("Your review")).toHaveValue(
    "Typed before the change",
  );
  expect(screen.getByRole("radio", { name: "4 stars" })).toBeChecked();
  vi.mocked(post).mockResolvedValue({ review: { id: "sent" } });
  fireEvent.click(tick());
  fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
  await waitFor(() => {
    expect(post).toHaveBeenLastCalledWith(
      "/orders/order/review",
      expect.objectContaining({
        policy_release_id: "release-v3",
        body: "Typed before the change",
      }),
      expect.anything(),
    );
  });
});

it("keeps the typed review when the refresh fails or the purchase stops qualifying", async () => {
  await setup();
  const { data } = served;
  if (!data) throw new Error("no review");
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("changed"), { code: "review_conflict" }),
  );
  fireEvent.click(screen.getByRole("radio", { name: "4 stars" }));
  fireEvent.change(screen.getByLabelText("Your review"), {
    target: { value: "Typed before the change" },
  });
  fireEvent.click(
    screen.getByLabelText("My review follows the review policy."),
  );
  fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
  served = { data: null, error: new Error("Connection interrupted") };
  fireEvent.click(
    await screen.findByRole("button", { name: "Refresh review" }),
  );
  expect(screen.getByLabelText("Your review")).toHaveValue(
    "Typed before the change",
  );
  served = { data: { ...data, eligible: false }, error: null };
  fireEvent.click(screen.getByRole("button", { name: "Refresh review" }));
  expect(await screen.findByText("Typed before the change")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Submit review" })).toBeNull();
});
