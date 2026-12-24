import "../../tests/dialog";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { APIError, get, post } from "../identity/api";
import { emptyConfiguration, emptyField, type Release } from "../catalog/model";
import type { MediaSlotProps } from "../media/slot";
import type { SlotMedia } from "../media/video-model";
import {
  SellAccountDialog,
  draftStep,
  type SellAccountDialogProps,
} from "./sell-dialog";
import { resumeKey } from "../media/video-upload";
import { forgetGrants } from "./sell-media";
import type { Submission } from "./model";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("../media/download", async (original) => ({
  ...(await original<typeof import("../media/download")>()),
  imageGrant: vi.fn(() => Promise.resolve("/api/v1/media/x/content?s=1")),
}));
/* The real slot is covered in media/slot.test.tsx; this stand-in drives the
   dialog through the slot contract (bind, activity, error, input id). */
vi.mock("../media/slot", async (original) => {
  const actual = await original<typeof import("../media/slot")>();
  function StubSlot(props: MediaSlotProps) {
    return (
      <article aria-label={props.title}>
        <input
          id={props.inputId}
          aria-label={`${props.title} file`}
          aria-invalid={props.error ? true : undefined}
        />
        {props.tag && <span>{props.tag}</span>}
        {props.error && <p>{props.error}</p>}
        <span data-testid={`value ${props.title}`}>
          {props.value?.id ?? ""}
        </span>
        {props.removable === false && <span>Not removable</span>}
        <button
          type="button"
          onClick={() => {
            void Promise.resolve(props.bind(`bound-${props.title}`)).catch(
              () => undefined,
            );
          }}
        >
          Bind {props.title}
        </button>
        {(["Clear", "Replace"] as const).map((action) => (
          <button
            key={action}
            type="button"
            onClick={() => {
              void Promise.resolve(
                props.bind(
                  action === "Clear" ? "" : `replacement-${props.title}`,
                ),
              ).catch(() => undefined);
            }}
          >
            {action} {props.title}
          </button>
        ))}
        {(
          [
            ["Upload", "sending", "uploading"],
            ["Check", "checking", "checking"],
            ["Reject", "blocked", "rejected"],
            ["Invalid", "blocked", "invalid"],
            ["Settle", "idle", "ready"],
          ] as const
        ).map(([label, activity, phase]) => (
          <button
            key={label}
            type="button"
            onClick={() => props.onActivity?.(activity, phase)}
          >
            {label} {props.title}
          </button>
        ))}
      </article>
    );
  }
  return { ...actual, MediaSlot: StubSlot };
});

beforeEach(() => {
  // Every test starts from fresh request mocks. `clearAllMocks` (afterEach)
  // only clears calls; queued `mock*Once` values that a test did not consume
  // would otherwise answer the next test's requests.
  vi.mocked(post).mockReset();
  vi.mocked(get).mockReset();
  // A draft reads its live game (is it still taking submissions?).
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.startsWith("/catalog/games/")
        ? release()
        : { messages: [], next: 0, latest: 0 },
    ),
  );
  forgetGrants();
});
afterEach(() => {
  vi.clearAllMocks();
});

const profile: SlotMedia = {
  slot: "profile",
  kind: "image",
  id: "profile-media",
  current: true,
  state: "ready",
  size: 1200,
  content_type: "image/png",
  bound_at: "2026-10-29T00:00:00Z",
};
const video: SlotMedia = {
  ...profile,
  slot: "video",
  kind: "video",
  id: "video-media",
  content_type: "video/mp4",
  duration_ms: 20000,
};
function release(): Release {
  const config = emptyConfiguration("Synthetic game");
  config.intake = {
    name: "Ownership review",
    description: "Ordinary attributes only",
    fields: [
      {
        ...emptyField("region"),
        key: "region",
        label: "Region",
        type: "short_text",
        max_length: 80,
        stage: "order",
        required: true,
      },
    ],
    rules: [],
  };
  return {
    id: "release",
    game_id: "game",
    slug: "synthetic-game",
    version: 1,
    configuration: config,
    paused: false,
    created_at: "2026-09-10T00:00:00Z",
  };
}
function fixture(changes: Partial<Submission> = {}): Submission {
  return {
    submission: {
      id: "submission",
      version: 4,
      title: "Private account",
      game: "Synthetic game",
      slug: "mobile-legends",
      state: "draft",
      created_at: "2026-09-10T00:00:00Z",
      updated_at: "2026-09-10T00:00:00Z",
    },
    offer: release(),
    answers: { region: "Europe" },
    ownership_notes: "",
    ownership_declared: false,
    ownership_statement: "authority",
    note: "",
    conversation_id: "thread",
    media: [],
    ...changes,
  };
}
function open(props: Partial<SellAccountDialogProps> = {}) {
  const handlers = {
    onClose: vi.fn(),
    onSubmitted: vi.fn(),
    onCreated: vi.fn(),
    onSaved: vi.fn(),
    onStep: vi.fn(),
  };
  const view = render(
    <SellAccountDialog
      release={null}
      value={fixture()}
      {...handlers}
      {...props}
    />,
  );
  return { ...handlers, ...view };
}
const button = (name: string) => screen.getByRole("button", { name });

it("creates the draft once, then saves details and opens Uploads", async () => {
  const created = fixture({
    submission: { ...fixture().submission, version: 1 },
  });
  vi.mocked(post)
    .mockResolvedValueOnce(created)
    .mockResolvedValueOnce({
      ...created,
      answers: { region: "Europe" },
      submission: { ...created.submission, version: 2 },
    });
  const { onCreated, onStep } = open({ value: null, release: release() });
  expect(
    screen.getByRole("region", { name: "Sell your Synthetic game account" }),
  ).toBeInTheDocument();
  expect(screen.getByText("Selling help")).toBeInTheDocument();
  expect(screen.getByRole("listitem", { current: "step" })).toHaveTextContent(
    "Account details",
  );
  fireEvent.change(screen.getByLabelText("Title for your listing (required)"), {
    target: { value: "My account" },
  });
  fireEvent.change(screen.getByLabelText("Region (required)"), {
    target: { value: "Europe" },
  });
  fireEvent.click(button("Save and add photos"));
  const heading = await screen.findByRole("heading", {
    name: "Required uploads",
  });
  await waitFor(() => expect(heading).toHaveFocus());
  expect(post).toHaveBeenNthCalledWith(
    1,
    "/submissions",
    expect.objectContaining({
      slug: "synthetic-game",
      release_id: "release",
      title: "My account",
    }),
    expect.anything(),
  );
  expect(post).toHaveBeenNthCalledWith(
    2,
    "/submissions/submission/edit",
    expect.objectContaining({ version: 1, answers: { region: "Europe" } }),
    expect.anything(),
  );
  expect(onCreated).toHaveBeenCalledOnce();
  expect(onStep).toHaveBeenLastCalledWith("media");
  expect(
    screen.getByText("Draft saved", { selector: ".sell-save-status" }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(
      "Hide your login, email and recovery details in every upload.",
    ),
  ).toBeInTheDocument();
  // All four files are in view, the two required ones first (board SellNew).
  const cards = screen.getAllByRole("article");
  expect(cards.map((card) => card.getAttribute("aria-label"))).toEqual([
    "Profile screenshot",
    "Skins video",
    "All seasons match & win rate",
    "Any other",
  ]);
  expect(
    cards.map(
      (card) => within(card).getByText(/^(Required|Optional)$/).textContent,
    ),
  ).toEqual(["Required", "Required", "Optional", "Optional"]);
});

it("retains the identical create request after an uncertain response", async () => {
  vi.mocked(post)
    .mockRejectedValueOnce(new Error("Lost response"))
    .mockRejectedValueOnce(
      Object.assign(new APIError("Request needs review"), { status: 409 }),
    )
    .mockResolvedValueOnce(fixture());
  // Only the create request is under test: no required answers, so no edit follows.
  const optional = release();
  for (const field of optional.configuration.intake?.fields ?? [])
    field.required = false;
  const { onCreated } = open({ value: null, release: optional });
  fireEvent.change(screen.getByLabelText("Title for your listing (required)"), {
    target: { value: "Private review title" },
  });
  fireEvent.click(button("Save and add photos"));
  const retry = await screen.findByRole("button", {
    name: "Check the same submission request",
  });
  expect(
    screen.getByLabelText("Title for your listing (required)"),
  ).toBeDisabled();
  expect(
    screen.getByText(/We couldn’t confirm your submission was saved/),
  ).toBeInTheDocument();
  expect(screen.getByText("Not saved ·")).toBeInTheDocument();
  fireEvent.click(retry);
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(2);
  });
  await waitFor(() => expect(retry).toBeEnabled());
  expect(
    screen.getByLabelText("Title for your listing (required)"),
  ).toBeDisabled();
  fireEvent.click(retry);
  await waitFor(() => {
    expect(onCreated).toHaveBeenCalledOnce();
  });
  expect(vi.mocked(post).mock.calls.map((call) => call[1])).toEqual(
    Array(3).fill(vi.mocked(post).mock.calls[0]?.[1]),
  );
});

it("focuses an invalid title and permits correction before creating", async () => {
  open({ value: null, release: release() });
  const title = screen.getByLabelText("Title for your listing (required)");
  fireEvent.change(screen.getByLabelText("Region (required)"), {
    target: { value: "Europe" },
  });
  fireEvent.click(button("Save and add photos"));
  await waitFor(() => expect(title).toHaveFocus());
  expect(title).toHaveAttribute("aria-invalid", "true");
  expect(title).toHaveAccessibleDescription(
    expect.stringContaining("1–120 characters"),
  );
  fireEvent.change(title, { target: { value: "x".repeat(130) } });
  expect(title).not.toHaveAttribute("aria-invalid");
  fireEvent.click(button("Save and add photos"));
  await waitFor(() => expect(title).toHaveFocus());
  expect(post).not.toHaveBeenCalled();
  vi.mocked(post).mockRejectedValueOnce(new APIError("Unavailable"));
  fireEvent.change(title, { target: { value: "🎮".repeat(120) } });
  fireEvent.click(button("Save and add photos"));
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(1);
  });
  expect(vi.mocked(post).mock.calls[0]?.[1]).toMatchObject({
    title: "🎮".repeat(120),
  });
});

it("notes each missing required answer beside it and focuses the first", async () => {
  open({ value: null, release: release() });
  fireEvent.change(screen.getByLabelText("Title for your listing (required)"), {
    target: { value: "My account" },
  });
  fireEvent.click(button("Save and add photos"));
  const region = screen.getByLabelText("Region (required)");
  await waitFor(() => expect(region).toHaveFocus());
  expect(region).toHaveAttribute("aria-invalid", "true");
  expect(region).toHaveAccessibleDescription(
    expect.stringContaining("This field is required."),
  );
  expect(post).not.toHaveBeenCalled();
  expect(
    screen.getByRole("heading", { name: "Account details", level: 2 }),
  ).toBeVisible();
  fireEvent.change(region, { target: { value: "Europe" } });
  expect(region).not.toHaveAttribute("aria-invalid");
});

it("counts four or more missing answers once, and never three (R-081)", async () => {
  const many = release();
  for (const [key, label] of [
    ["heroes", "Heroes owned"],
    ["skins", "Skins owned"],
    ["matches", "Ranked matches played"],
  ] as const)
    many.configuration.intake?.fields.push({
      ...emptyField(key),
      label,
      type: "integer",
      stage: "order",
      required: true,
      unit: "1",
    });
  open({ value: null, release: many });
  // An authored unit that is only a number is not shown ("Heroes owned · 1").
  expect(screen.getByLabelText("Heroes owned (required)")).toBeInTheDocument();
  expect(screen.queryByText(/· 1/)).not.toBeInTheDocument();
  fireEvent.click(button("Save and add photos"));
  // Title plus four answers: one compact count, no list of every field.
  expect(
    await screen.findByText("5 fields need an answer"),
  ).toBeInTheDocument();
  expect(screen.queryByLabelText("Fields to check")).not.toBeInTheDocument();
  // The game's own questions come before the title (board SellNew).
  const region = screen.getByLabelText("Region (required)");
  await waitFor(() => expect(region).toHaveFocus());
  fireEvent.change(region, { target: { value: "Europe" } });
  fireEvent.change(screen.getByLabelText("Title for your listing (required)"), {
    target: { value: "My account" },
  });
  fireEvent.click(button("Save and add photos"));
  await waitFor(() =>
    expect(screen.getByLabelText("Heroes owned (required)")).toHaveFocus(),
  );
  // Three left: each says so beside itself, with no count.
  expect(screen.queryByText(/fields need an answer/)).not.toBeInTheDocument();
  expect(screen.getAllByText("This field is required.")).toHaveLength(3);
});

it("accepts 0 for a required total and shows it on Review", () => {
  const value = fixture({ answers: { region: "Europe", total: "0" } });
  value.offer.configuration.intake?.fields.push({
    ...emptyField("total"),
    label: "Total skins",
    type: "integer",
    stage: "order",
    required: true,
  });
  open({ value, initialStep: "review" });
  const row = screen
    .getByText("Total skins", { selector: "th bdi" })
    .closest("th");
  expect(row?.nextElementSibling).toHaveTextContent(/^0$/);
  expect(screen.queryByText("This field is required.")).not.toBeInTheDocument();
});

it("associates server errors with their field and keeps the input", async () => {
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("Review title"), {
      status: 422,
      issues: [{ path: "title", message: "Choose another private title." }],
    }),
  );
  open({ value: null, release: release() });
  const title = screen.getByLabelText("Title for your listing (required)");
  fireEvent.change(title, { target: { value: "My account" } });
  fireEvent.change(screen.getByLabelText("Region (required)"), {
    target: { value: "Europe" },
  });
  fireEvent.click(button("Save and add photos"));
  await waitFor(() => expect(title).toHaveFocus());
  expect(title).toHaveAccessibleDescription(
    expect.stringContaining("Choose another private title."),
  );
  expect(title).toHaveValue("My account");
});

it("applies configured region/server relationships before saving", async () => {
  const value = fixture();
  if (value.offer.configuration.intake)
    value.offer.configuration.intake = {
      name: "Account region",
      description: "",
      fields: [
        {
          ...emptyField("region"),
          label: "Region",
          stage: "order",
          options: [
            { key: "Europe", label: "Europe", units: 0 },
            { key: "Asia", label: "Asia", units: 0 },
          ],
        },
        {
          ...emptyField("server"),
          label: "Server",
          stage: "order",
          options: [
            { key: "EU 1", label: "EU 1", units: 0 },
            { key: "Asia 1", label: "Asia 1", units: 0 },
          ],
        },
      ],
      rules: [
        {
          key: "regions",
          kind: "linked_choices",
          from: "region",
          to: "server",
          from_units: "",
          to_units: "",
          link_mode: "single_parent",
          message: "Choose the correct region",
          links: [
            { parent: "Europe", children: ["EU 1"] },
            { parent: "Asia", children: ["Asia 1"] },
          ],
        },
      ],
    };
  vi.mocked(post).mockResolvedValue({
    ...value,
    answers: { region: "Europe", server: "EU 1" },
  });
  open({ value });
  fireEvent.change(screen.getByLabelText("Server"), {
    target: { value: "EU 1" },
  });
  expect(screen.getByLabelText("Region")).toHaveValue("Europe");
  fireEvent.click(button("Save and add photos"));
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/submissions/submission/edit",
      expect.objectContaining({
        version: 4,
        answers: { region: "Europe", server: "EU 1" },
      }),
      expect.anything(),
    );
  });
});

it("retains unsaved input on a failed save and offers Retry without inventing a version", async () => {
  vi.mocked(post).mockRejectedValue(
    new APIError("Refresh the changed submission."),
  );
  open();
  fireEvent.change(screen.getByLabelText("Seller notes (optional)"), {
    target: { value: "Private control explanation" },
  });
  fireEvent.click(button("Save and add photos"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Refresh the changed submission.",
  );
  expect(screen.getByLabelText("Seller notes (optional)")).toHaveValue(
    "Private control explanation",
  );
  expect(
    screen.getByRole("heading", { name: "Account details" }).closest("section"),
  ).toBeVisible();
  fireEvent.click(button("Retry"));
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(2);
  });
  for (const call of vi.mocked(post).mock.calls)
    expect(call[1]).toMatchObject({ version: 4 });
});

it("preserves a dirty draft across a newer revision until explicitly discarded", () => {
  const value = fixture();
  const handlers = { onClose: vi.fn(), onSubmitted: vi.fn() };
  const { rerender } = render(
    <SellAccountDialog release={null} value={value} {...handlers} />,
  );
  fireEvent.change(screen.getByLabelText("Title for your listing (required)"), {
    target: { value: "Unsaved ordinary draft" },
  });
  rerender(
    <SellAccountDialog
      release={null}
      value={{
        ...value,
        submission: {
          ...value.submission,
          version: 5,
          title: "Changed by another tab",
        },
      }}
      {...handlers}
    />,
  );
  expect(
    screen.getByLabelText("Title for your listing (required)"),
  ).toHaveValue("Unsaved ordinary draft");
  expect(button("Save and add photos")).toBeDisabled();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "This submission changed",
  );
  fireEvent.click(button("Discard this draft and load current details"));
  expect(
    screen.getByLabelText("Title for your listing (required)"),
  ).toHaveValue("Changed by another tab");
  expect(button("Save and add photos")).toBeEnabled();
});

it("updates an untouched form when current details change", () => {
  const value = fixture();
  const { rerender } = render(
    <SellAccountDialog
      release={null}
      value={value}
      onClose={vi.fn()}
      onSubmitted={vi.fn()}
    />,
  );
  rerender(
    <SellAccountDialog
      release={null}
      value={{
        ...value,
        submission: { ...value.submission, version: 5, title: "Fresh record" },
      }}
      onClose={vi.fn()}
      onSubmitted={vi.fn()}
    />,
  );
  expect(
    screen.getByLabelText("Title for your listing (required)"),
  ).toHaveValue("Fresh record");
});

it("requires a profile picture before Review but lets uploads keep running", async () => {
  open({ value: fixture({ media: [video] }), initialStep: "media" });
  fireEvent.click(button("Review submission"));
  const input = screen.getByLabelText("Profile screenshot file");
  await waitFor(() => expect(input).toHaveFocus());
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(
    within(
      screen.getByRole("article", { name: "Profile screenshot" }),
    ).getByText("Add a profile picture."),
  ).toBeInTheDocument();
  fireEvent.click(button("Upload Profile screenshot"));
  expect(screen.queryByText("Add a profile picture.")).not.toBeInTheDocument();
  fireEvent.click(button("Review submission"));
  expect(await screen.findByRole("heading", { name: "Review" })).toBeVisible();
  // The upload keeps running on the hidden step; submission waits for it.
  fireEvent.click(button("Submit for review"));
  const summary = await screen.findByText(
    "Check the highlighted details before continuing:",
  );
  expect(summary.parentElement).toHaveTextContent(
    "Wait for uploads to finish.",
  );
  expect(post).not.toHaveBeenCalled();
});

it("binds slot uploads without a version change and reports the saved view", async () => {
  const value = fixture({ media: [video] });
  vi.mocked(post).mockResolvedValue({ ...value, media: [profile, video] });
  const { onSaved } = open({ value, initialStep: "media" });
  fireEvent.click(button("Bind Profile screenshot"));
  await waitFor(() => {
    expect(screen.getByTestId("value Profile screenshot")).toHaveTextContent(
      "profile-media",
    );
  });
  expect(post).toHaveBeenCalledWith(
    "/submissions/submission/media",
    { slot: "profile", media_id: "bound-Profile screenshot" },
    expect.anything(),
  );
  expect(onSaved).toHaveBeenCalledOnce();
  fireEvent.click(button("Review submission"));
  expect(await screen.findByRole("heading", { name: "Review" })).toBeVisible();
});

it("summarizes every blocking problem on Review and focuses the summary", async () => {
  open({ initialStep: "review" });
  // Slots stay mounted (hidden) on Review and keep reporting their uploads.
  fireEvent.click(
    screen.getByRole("button", { name: "Reject Any other", hidden: true }),
  );
  fireEvent.click(button("Submit for review"));
  const summary = (
    await screen.findByText("Check the highlighted details before continuing:")
  ).parentElement;
  if (!summary) throw new Error("missing summary");
  await waitFor(() => expect(summary).toHaveFocus());
  expect(
    within(summary)
      .getAllByRole("listitem")
      .map((i) => i.textContent),
  ).toEqual([
    "Add a profile picture.",
    "Add a video of your Elite and higher skins.",
    "Remove or replace files that weren’t accepted.",
    "Tick this box to continue.",
  ]);
  const checkbox = screen.getByRole("checkbox", {
    name: "I control this account and have authority to submit it for review",
  });
  expect(checkbox).toHaveAttribute("aria-invalid", "true");
  fireEvent.click(checkbox);
  expect(summary).not.toHaveTextContent("Tick this box to continue.");
  fireEvent.click(
    within(summary).getByRole("link", { name: "Add a profile picture." }),
  );
  await waitFor(() =>
    expect(screen.getByLabelText("Profile screenshot file")).toHaveFocus(),
  );
  expect(post).not.toHaveBeenCalled();
});

it("asks a new submission to confirm the new ownership sentence", () => {
  open({
    value: fixture({ ownership_statement: "transfer" }),
    initialStep: "review",
  });
  expect(
    screen.getByRole("checkbox", {
      name: "I own this account and can transfer it.",
    }),
  ).not.toBeChecked();
});

it("focuses the ownership checkbox on every submit when it is the only missing item", async () => {
  open({ value: fixture({ media: [profile, video] }), initialStep: "review" });
  const submit = button("Submit for review");
  const check = screen.getByRole("checkbox", {
    name: /I control this account/,
  });
  for (let attempt = 0; attempt < 2; attempt++) {
    submit.focus();
    fireEvent.click(submit);
    await waitFor(() => expect(check).toHaveFocus());
    expect(check).toHaveAccessibleDescription("Tick this box to continue.");
    expect(
      screen.queryByText("Check the highlighted details before continuing:"),
    ).not.toBeInTheDocument();
    fireEvent.click(check);
    expect(check).not.toHaveAttribute("aria-invalid");
    fireEvent.click(check);
  }
  expect(post).not.toHaveBeenCalled();
});

it("saves the permission, submits the acknowledged revision and reports success", async () => {
  const value = fixture({ media: [profile, video] }),
    saved = {
      ...value,
      ownership_declared: true,
      submission: { ...value.submission, version: 5 },
    };
  vi.mocked(post)
    .mockResolvedValueOnce(saved)
    .mockResolvedValueOnce({
      ...saved,
      submission: { ...saved.submission, version: 6, state: "submitted" },
    });
  const { onSubmitted } = open({ value, initialStep: "review" });
  expect(screen.getByRole("row", { name: "Uploads 2 files" })).toBeVisible();
  fireEvent.click(
    screen.getByRole("checkbox", {
      name: "I control this account and have authority to submit it for review",
    }),
  );
  fireEvent.click(button("Submit for review"));
  await waitFor(() => {
    expect(onSubmitted).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenNthCalledWith(
    1,
    "/submissions/submission/edit",
    // The server checks which sentence this tick stood beside.
    expect.objectContaining({
      version: 4,
      ownership_declared: true,
      ownership_statement: "authority",
    }),
    expect.anything(),
  );
  expect(post).toHaveBeenNthCalledWith(
    2,
    "/submissions/submission/submit",
    { version: 5, note: "" },
    expect.anything(),
  );
});

it("returns server field problems to their step and keeps the saved revision", async () => {
  const value = fixture({ media: [profile, video], ownership_declared: true });
  const error = new APIError("Complete the highlighted account details.");
  error.status = 422;
  error.issues = [{ path: "region", message: "Select the account region." }];
  vi.mocked(post).mockRejectedValueOnce(error);
  open({ value, initialStep: "review" });
  fireEvent.click(button("Submit for review"));
  const region = await screen.findByLabelText("Region (required)");
  await waitFor(() => expect(region).toHaveFocus());
  expect(region).toHaveAttribute("aria-invalid", "true");
  expect(region).toHaveAccessibleDescription("Select the account region.");
  expect(
    screen.getByRole("heading", { name: "Account details" }),
  ).toBeVisible();
  const missing = new APIError("Add a profile picture before submitting.");
  missing.status = 422;
  missing.issues = [
    {
      path: "media.profile",
      message: "Add a profile picture before submitting.",
    },
  ];
  vi.mocked(post).mockRejectedValueOnce(missing);
  fireEvent.click(button("Save and add photos"));
  await screen.findByRole("heading", { name: "Required uploads" });
  fireEvent.click(button("Review submission"));
  await screen.findByRole("heading", { name: "Review" });
  fireEvent.click(button("Submit for review"));
  expect(
    await screen.findByRole("link", { name: "Add a profile picture." }),
  ).toBeInTheDocument();
});

it("shows requested changes and resubmits while keeping the profile picture", async () => {
  open({
    value: fixture({
      submission: { ...fixture().submission, state: "needs_information" },
      note: "Please add your current rank.",
      media: [profile, video],
    }),
  });
  expect(
    screen.getByRole("region", { name: "Requested changes" }),
  ).toHaveTextContent("Please add your current rank.");
  expect(
    within(
      screen.getByRole("article", { name: "Profile screenshot", hidden: true }),
    ).getByText("Not removable"),
  ).toBeInTheDocument();
  fireEvent.click(button("Save and add photos"));
  await screen.findByRole("heading", { name: "Required uploads" });
  expect(
    screen.getByText("Requested changes", { selector: "strong" }),
  ).toBeVisible();
  fireEvent.click(button("Review submission"));
  expect(
    await screen.findByRole("button", { name: "Resubmit for review" }),
  ).toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

it("keeps the form open while the final submission is in flight", async () => {
  const draft = fixture({ ownership_declared: true, media: [profile, video] });
  let finish!: (value: Submission) => void;
  const pending = new Promise<Submission>((resolve) => {
    finish = resolve;
  });
  vi.mocked(post).mockReturnValueOnce(pending);
  const { onSubmitted } = open({
    value: draft,
    initialStep: "review",
  });
  fireEvent.click(button("Submit for review"));
  expect(button("Back")).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Uploads" })).toBeNull();
  await act(async () => {
    finish({
      ...draft,
      submission: { ...draft.submission, version: 5, state: "submitted" },
    });
    await pending;
  });
  expect(onSubmitted).toHaveBeenCalledOnce();
  expect(post).toHaveBeenCalledOnce();
});

it("notes earlier message screenshots on the photos step", async () => {
  const messages = {
    messages: [
      {
        purpose: "message",
        id: "m",
        sequence: 1,
        sender_label: "You",
        sender_role: "customer",
        visibility: "public",
        body: "Account screenshots submitted for private staff review.",
        attachments: ["image"],
        created_at: "2026-09-10T00:00:00Z",
      },
    ],
    next: 0,
    latest: 1,
  };
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(path.startsWith("/catalog/games/") ? release() : messages),
  );
  open({ initialStep: "media" });
  expect(
    await screen.findByText("Earlier screenshots stay in Messages."),
  ).toBeInTheDocument();
  expect(get).toHaveBeenCalledWith(
    "/conversations/thread/messages?after=0",
    expect.anything(),
  );
});

it("moves between steps with the stepper and the text form", async () => {
  await act(async () => {
    open({
      value: fixture({ media: [profile, video] }),
      initialStep: "review",
    });
    await Promise.resolve();
  });
  expect(screen.getByRole("listitem", { current: "step" })).toHaveTextContent(
    "Review",
  );
  const steps = screen.getByRole("list", { name: "Sell steps" });
  fireEvent.click(
    within(steps).getByRole("button", { name: /Account details/ }),
  );
  expect(
    await screen.findByRole("heading", { name: "Account details" }),
  ).toBeVisible();
  // The steps lead back only; the form's own button leads on.
  expect(within(steps).queryByRole("button", { name: /Uploads/ })).toBeNull();
  fireEvent.click(button("Save and add photos"));
  expect(
    await screen.findByRole("heading", { name: "Required uploads" }),
  ).toBeVisible();
  fireEvent.click(button("Back"));
  expect(
    await screen.findByRole("heading", { name: "Account details" }),
  ).toBeVisible();
});

function optionalSkins(): Submission {
  const value = fixture();
  value.offer.configuration.intake = {
    name: "Account details",
    description: "",
    rules: [],
    fields: [
      {
        ...emptyField("skins"),
        key: "skins",
        label: "Skin collection (optional)",
        type: "cosmetics",
        stage: "order",
        required: false,
        options: [{ key: "Collector", label: "Collector", units: 0 }],
      },
    ],
  };
  return value;
}
it("offers skin groups directly and preserves an omitted optional collection", async () => {
  const value = optionalSkins();
  vi.mocked(post).mockResolvedValue(value);
  open({ value });
  expect(button("Add skin group")).toBeEnabled();
  expect(screen.queryByLabelText("Skin category 1")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Title for your listing (required)"), {
    target: { value: "Skins account" },
  });
  fireEvent.click(button("Save and add photos"));
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/submissions/submission/edit",
      expect.objectContaining({ answers: {} }),
      expect.anything(),
    );
  });
});
it("focuses an optional field rejected by the server", async () => {
  const value = fixture();
  const field = {
    ...emptyField("nickname"),
    label: "Nickname",
    stage: "order" as const,
    type: "short_text" as const,
    required: false,
  };
  value.offer.configuration.intake?.fields.push(field);
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("Check details"), {
      status: 422,
      issues: [{ path: field.key, message: "Choose a different nickname." }],
    }),
  );
  open({ value });
  fireEvent.change(screen.getByLabelText("Title for your listing (required)"), {
    target: { value: "Updated name" },
  });
  fireEvent.click(button("Save and add photos"));
  const nickname = screen.getByLabelText(/Nickname/);
  await waitFor(() => expect(nickname).toHaveFocus());
  expect(nickname).toHaveAccessibleDescription("Choose a different nickname.");
});

it("edits saved skin groups and can remove the final optional group", async () => {
  const value = optionalSkins();
  value.answers = {
    skins: {
      groups: [
        { category: "Collector", count: "2", names: ["Aldous", "Yu Zhong"] },
      ],
    },
  };
  vi.mocked(post).mockResolvedValue({
    ...value,
    answers: { skins: { groups: [] } },
  });
  open({ value });
  expect(screen.getByLabelText("Quantity in group 1")).toHaveValue("2");
  fireEvent.click(button("Remove skin group 1"));
  expect(screen.queryByLabelText("Skin category 1")).not.toBeInTheDocument();
  fireEvent.click(button("Save and add photos"));
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/submissions/submission/edit",
      expect.objectContaining({ answers: { skins: { groups: [] } } }),
      expect.anything(),
    );
  });
});

it("reopens a draft on its first incomplete step", () => {
  // Details incomplete (required Region unanswered): Account.
  expect(draftStep(fixture({ answers: {}, media: [profile, video] }))).toBe(
    "account",
  );
  const answered = { answers: { region: "Europe" } };
  // Details complete, Profile missing: Uploads.
  expect(draftStep(fixture(answered))).toBe("media");
  // Details complete, an upload still being checked: Uploads.
  expect(
    draftStep(
      fixture({
        ...answered,
        media: [
          profile,
          { ...profile, slot: "other", id: "other", state: "processing" },
        ],
      }),
    ),
  ).toBe("media");
  // Complete: Review.
  expect(
    draftStep(
      fixture({
        ...answered,
        media: [profile, { ...profile, slot: "other", state: "rejected" }],
      }),
    ),
  ).toBe("media");
  expect(draftStep(fixture({ ...answered, media: [profile, video] }))).toBe(
    "review",
  );
  // An unfinished video upload on this device: Uploads.
  const key = resumeKey("submission", "video");
  localStorage.setItem(
    key,
    JSON.stringify({
      request_key: "resume",
      size: 10,
      lastModified: 1,
      saved_at: Date.now(),
    }),
  );
  try {
    expect(draftStep(fixture({ ...answered, media: [profile, video] }))).toBe(
      "media",
    );
  } finally {
    localStorage.removeItem(key);
  }
  // Requested changes always start on Account (the note is there).
  expect(
    draftStep(
      fixture({
        ...answered,
        media: [profile, video],
        submission: { ...fixture().submission, state: "needs_information" },
      }),
    ),
  ).toBe("account");
});

it("lists the answers and the file count for review, with the seller commission", () => {
  open({
    value: fixture({
      media: [profile, video],
      ownership_notes: "Bound to one email.",
    }),
    initialStep: "review",
  });
  const rows = within(screen.getByRole("table")).getAllByRole("row");
  expect(rows.map((row) => row.textContent)).toEqual([
    "DetailValue",
    "GameSynthetic game",
    "Title for your listingPrivate account",
    "RegionEurope",
    "Seller notesBound to one email.",
    "Uploads2 files",
  ]);
  expect(
    screen.getByText(
      "Our team reviews it and sends a proposal. A 10% seller commission applies when it sells.",
    ),
  ).toBeVisible();
});

it("shows one bar for all files while any is uploading", () => {
  open({ value: fixture({ media: [profile] }), initialStep: "media" });
  expect(screen.queryByRole("progressbar")).toBeNull();
  fireEvent.click(button("Upload Skins video"));
  // The ready profile counts as done, so the video is the second of two.
  const bar = screen.getByRole("progressbar", { name: "Uploading 2 of 2" });
  expect(bar).toHaveAttribute("value", "50");
  // A file being checked was sent: the count never goes down.
  fireEvent.click(button("Upload Profile screenshot"));
  expect(
    screen.getByRole("progressbar", { name: "Uploading 1 of 2" }),
  ).toBeVisible();
  fireEvent.click(button("Check Profile screenshot"));
  expect(
    screen.getByRole("progressbar", { name: "Uploading 2 of 2" }),
  ).toHaveAttribute("value", "50");
  fireEvent.click(button("Settle Skins video"));
  expect(screen.queryByRole("progressbar")).toBeNull();
});

it("keeps a draft readable but not sendable while its game is paused", async () => {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.startsWith("/catalog/games/")
        ? { ...release(), paused: true }
        : { messages: [], next: 0, latest: 0 },
    ),
  );
  open({
    value: fixture({ media: [profile, video], ownership_declared: true }),
    initialStep: "review",
  });
  expect(
    await screen.findByText(
      "This game is not accepting new submissions right now. Your draft is kept.",
    ),
  ).toBeVisible();
  await waitFor(() => {
    expect(button("Submit for review")).toBeDisabled();
  });
  expect(screen.getByRole("row", { name: "Region Europe" })).toBeVisible();
  fireEvent.click(button("Back"));
  expect(button("Review submission")).toBeEnabled();
});

it("puts the save status first in the footer, then Back and the one action", () => {
  open({ value: fixture({ media: [profile, video] }), initialStep: "media" });
  const footer = document.querySelector(".sell-footer");
  expect(footer?.firstElementChild).toHaveClass("sell-save-status");
  const actions = footer?.querySelector(".sell-actions");
  expect(footer?.lastElementChild).toBe(actions);
  expect(actions?.children.item(0)).toHaveTextContent("Back");
  expect(actions?.children.item(1)).toHaveTextContent("Review submission");
});

it("focuses the current step heading when it opens", async () => {
  open({ value: fixture({ media: [profile, video] }), initialStep: "media" });
  await waitFor(() => {
    expect(
      screen.getByRole("heading", { name: "Required uploads" }),
    ).toHaveFocus();
  });
});

it("isolates staff-authored questions, help and notes from the page direction (#617)", () => {
  const offer = release();
  const intake = offer.configuration.intake;
  const [region] = intake?.fields ?? [];
  if (!intake || !region) throw new Error("fixture");
  region.label = "Which region?";
  region.help = "Shown in your profile!";
  intake.description = "Need help?";
  intake.fields.push({
    ...region,
    key: "linked",
    label: "Any linked emails?",
    type: "radio",
    options: [{ key: "none", label: "None!", units: 0 }],
  });
  open({
    value: fixture({
      offer,
      submission: { ...fixture().submission, state: "needs_information" },
      note: "Which server?",
      media: [profile, video],
    }),
  });
  for (const text of [
    "Which region?",
    "Shown in your profile!",
    "Any linked emails?",
  ])
    for (const node of screen.getAllByText(text))
      expect(node.closest("bdi")).not.toBeNull();
  for (const text of ["Need help?", "Which server?"])
    for (const node of screen.getAllByText(text))
      expect(node).toHaveAttribute("dir", "auto");
});

it("never takes focus from a field or prompt that already has it", async () => {
  open();
  const title = screen.getByLabelText("Title for your listing (required)");
  title.focus();
  // Two frames: the opening focus frame has run by then.
  await new Promise((resolve) => requestAnimationFrame(resolve));
  await new Promise((resolve) => requestAnimationFrame(resolve));
  expect(title).toHaveFocus();
});

it("drops problems for fields that become hidden or no longer required", async () => {
  const dependent = release();
  dependent.configuration.intake = {
    name: "Account details",
    description: "",
    fields: [
      {
        ...emptyField("platform"),
        key: "platform",
        label: "Platform",
        type: "radio",
        stage: "order",
        required: false,
        options: [
          { key: "mobile", label: "Mobile", units: 0 },
          { key: "pc", label: "PC", units: 0 },
        ],
      },
      {
        ...emptyField("server"),
        key: "server",
        label: "Server",
        type: "short_text",
        stage: "order",
        required: true,
        max_length: 40,
        visible_when: {
          op: "eq",
          field: "platform",
          values: ["mobile"],
          children: [],
        },
      },
      {
        ...emptyField("device"),
        key: "device",
        label: "Device",
        type: "short_text",
        stage: "order",
        required: false,
        max_length: 40,
        required_when: {
          op: "eq",
          field: "platform",
          values: ["mobile"],
          children: [],
        },
      },
    ],
    rules: [],
  };
  open({ value: null, release: dependent });
  fireEvent.change(screen.getByLabelText("Title for your listing (required)"), {
    target: { value: "My account" },
  });
  expect(
    screen
      .getByRole("radio", { name: "Mobile" })
      .closest(".sell-optional-details"),
  ).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "Mobile" }));
  fireEvent.click(button("Save and add photos"));
  const server = await screen.findByLabelText(/^Server/);
  await waitFor(() => expect(server).toHaveFocus());
  expect(server).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByLabelText(/^Device/)).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(screen.getAllByText("This field is required.").length).toBeGreaterThan(
    0,
  );
  // Switching the parent hides Server and makes Device optional: neither the
  // summary nor the fields keep a problem the customer cannot see or fix.
  fireEvent.click(screen.getByRole("radio", { name: "PC" }));
  await waitFor(() => {
    expect(screen.queryByText("This field is required.")).toBeNull();
  });
  expect(screen.queryByLabelText(/^Server/)).toBeNull();
  expect(screen.getByLabelText(/^Device/)).not.toHaveAttribute("aria-invalid");
  expect(
    screen.queryByText("Check the highlighted details before continuing:"),
  ).toBeNull();
  expect(post).not.toHaveBeenCalled();
});

const videoTitle = "Skins video";
it("requires the current video and focuses its own file input from Photos and Review", async () => {
  open({
    value: fixture({ media: [profile, { ...video, current: false }] }),
    initialStep: "media",
  });
  fireEvent.click(button("Review submission"));
  const input = screen.getByLabelText(`${videoTitle} file`);
  await waitFor(() => expect(input).toHaveFocus());
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByLabelText("Profile screenshot file")).not.toHaveAttribute(
    "aria-invalid",
  );
  expect(post).not.toHaveBeenCalled();
});

it("links the missing-video summary to the video input", async () => {
  open({
    value: fixture({ media: [profile], ownership_declared: true }),
    initialStep: "review",
  });
  fireEvent.click(button("Submit for review"));
  const link = await screen.findByRole("link", {
    name: "Add a video of your Elite and higher skins.",
  });
  fireEvent.click(link);
  const input = screen.getByLabelText(`${videoTitle} file`);
  await waitFor(() => expect(input).toHaveFocus());
  expect(link).toHaveAttribute("href", `#${input.id}`);
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(post).not.toHaveBeenCalled();
});

it.each(["Upload", "Check"])(
  "keeps %s video progress truthful and prevents submission until the ready file is bound",
  async (action) => {
    const value = fixture({ media: [profile], ownership_declared: true });
    open({ value, initialStep: "media" });
    fireEvent.click(button(`${action} ${videoTitle}`));
    fireEvent.click(button("Review submission"));
    await screen.findByRole("heading", { name: "Review" });
    fireEvent.click(button("Submit for review"));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Wait for uploads to finish.",
    );
    expect(
      screen.queryByRole("link", {
        name: "Add a video of your Elite and higher skins.",
      }),
    ).toBeNull();
    expect(post).not.toHaveBeenCalled();
    // Reporting idle alone is insufficient: the submission must contain the bound ready video.
    fireEvent.click(
      screen.getByRole("button", {
        name: `Settle ${videoTitle}`,
        hidden: true,
      }),
    );
    fireEvent.click(button("Submit for review"));
    expect(post).not.toHaveBeenCalled();
    vi.mocked(post).mockResolvedValueOnce({
      ...value,
      media: [profile, video],
    });
    fireEvent.click(
      screen.getByRole("button", { name: `Bind ${videoTitle}`, hidden: true }),
    );
    await waitFor(() =>
      expect(screen.getByTestId(`value ${videoTitle}`)).toHaveTextContent(
        "video-media",
      ),
    );
    vi.mocked(post).mockResolvedValueOnce({
      ...value,
      media: [profile, video],
      submission: { ...value.submission, state: "submitted" },
    });
    fireEvent.click(button("Submit for review"));
    await waitFor(() => {
      expect(post).toHaveBeenLastCalledWith(
        "/submissions/submission/submit",
        { version: 4, note: "" },
        expect.anything(),
      );
    });
  },
);

it.each(["pending", "processing", "scan_failed"])(
  "waits for a persisted %s video without calling it missing",
  (state) => {
    open({
      value: fixture({
        media: [profile, { ...video, state }],
        ownership_declared: true,
      }),
      initialStep: "review",
    });
    fireEvent.click(button("Submit for review"));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Wait for uploads to finish.",
    );
    expect(
      screen.queryByRole("link", {
        name: "Add a video of your Elite and higher skins.",
      }),
    ).toBeNull();
    expect(post).not.toHaveBeenCalled();
  },
);

it.each(["Upload", "Check"])(
  "keeps a server video error linked to its input, hides it during %s progress, then clears after bind",
  async (action) => {
    const value = fixture({
      media: [profile, video],
      ownership_declared: true,
    });
    const error = Object.assign(new APIError("Required video unavailable"), {
      status: 422,
      issues: [{ path: "media.video", message: "Video is required" }],
    });
    vi.mocked(post).mockRejectedValueOnce(error);
    open({ value, initialStep: "review" });
    fireEvent.click(button("Submit for review"));
    fireEvent.click(
      await screen.findByRole("link", {
        name: "Add a video of your Elite and higher skins.",
      }),
    );
    const input = screen.getByLabelText(`${videoTitle} file`);
    await waitFor(() => expect(input).toHaveFocus());
    expect(input).toHaveAttribute("aria-invalid", "true");
    fireEvent.click(button(`${action} ${videoTitle}`));
    expect(input).not.toHaveAttribute("aria-invalid");
    fireEvent.click(button("Review submission"));
    expect(
      await screen.findByRole("heading", { name: "Review" }),
    ).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Wait for uploads to finish.",
    );
    expect(
      screen.queryByRole("link", {
        name: "Add a video of your Elite and higher skins.",
      }),
    ).toBeNull();
    expect(post).toHaveBeenCalledOnce();
    fireEvent.click(button("Back"));
    fireEvent.click(button(`Settle ${videoTitle}`));
    expect(input).toHaveAttribute("aria-invalid", "true");
    vi.mocked(post).mockResolvedValueOnce(value);
    fireEvent.click(button(`Bind ${videoTitle}`));
    await waitFor(() => expect(input).not.toHaveAttribute("aria-invalid"));
  },
);

it.each(["missing", "superseded", "processing", "rejected", "scan_failed"])(
  "reopens Photos for a %s required video",
  (state) => {
    const media =
      state === "missing"
        ? [profile]
        : [
            profile,
            {
              ...video,
              current: state !== "superseded",
              state: state === "superseded" ? "ready" : state,
            },
          ];
    expect(draftStep(fixture({ media }))).toBe("media");
  },
);

it("keeps the previous ready video usable after an invalid replacement", async () => {
  const value = fixture({ media: [profile, video], ownership_declared: true });
  open({ value, initialStep: "media" });
  fireEvent.click(button(`Invalid ${videoTitle}`));
  fireEvent.click(button("Review submission"));
  // The earlier ready file still counts.
  expect(
    await screen.findByRole("row", { name: "Uploads 2 files" }),
  ).toBeVisible();
  vi.mocked(post).mockResolvedValueOnce({
    ...value,
    submission: { ...value.submission, state: "submitted" },
  });
  fireEvent.click(button("Submit for review"));
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/submissions/submission/submit",
      { version: 4, note: "" },
      expect.anything(),
    );
  });
});

function mediaReply() {
  let resolve!: (value: Submission) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<Submission>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

it("preserves both ready slots and coherent callbacks when bind responses arrive in reverse order", async () => {
  const value = fixture();
  const picture = mediaReply(),
    clip = mediaReply();
  vi.mocked(post)
    .mockReturnValueOnce(picture.promise)
    .mockReturnValueOnce(clip.promise);
  const { onSaved } = open({ value, initialStep: "media" });
  fireEvent.click(button("Bind Profile screenshot"));
  fireEvent.click(button(`Bind ${videoTitle}`));
  expect(post).toHaveBeenCalledTimes(2);
  // Profile committed first; its older full snapshot arrives last.
  await act(async () => {
    clip.resolve({ ...value, media: [profile, video] });
    await clip.promise;
  });
  await act(async () => {
    picture.resolve({ ...value, media: [profile] });
    await picture.promise;
  });
  expect(screen.getByTestId("value Profile screenshot")).toHaveTextContent(
    profile.id,
  );
  expect(screen.getByTestId(`value ${videoTitle}`)).toHaveTextContent(video.id);
  expect(onSaved).toHaveBeenCalledTimes(2);
  const saved = onSaved.mock.calls.at(-1)?.[0] as Submission | undefined;
  expect(saved?.media).toEqual(expect.arrayContaining([profile, video]));
  fireEvent.click(button("Review submission"));
  expect(await screen.findByRole("heading", { name: "Review" })).toBeVisible();
});

it.each(["replacement", "removal"])(
  "preserves a confirmed video %s against a late unrelated slot snapshot",
  async (operation) => {
    const value = fixture({ media: [profile, video] });
    const picture = mediaReply(),
      clip = mediaReply();
    const updatedVideo = { ...video, id: "new-video" };
    vi.mocked(post)
      .mockReturnValueOnce(picture.promise)
      .mockReturnValueOnce(clip.promise);
    const { onSaved } = open({ value, initialStep: "media" });
    fireEvent.click(button("Bind Profile screenshot"));
    fireEvent.click(
      button(`${operation === "removal" ? "Clear" : "Replace"} ${videoTitle}`),
    );
    await act(async () => {
      clip.resolve({
        ...value,
        media: operation === "removal" ? [profile] : [profile, updatedVideo],
      });
      await clip.promise;
    });
    await act(async () => {
      picture.resolve(value);
      await picture.promise;
    });
    const expected = operation === "removal" ? "" : updatedVideo.id;
    expect(screen.getByTestId(`value ${videoTitle}`).textContent).toBe(
      expected,
    );
    const last = onSaved.mock.calls.at(-1)?.[0] as Submission;
    expect(
      last.media.find((item) => item.slot === "video" && item.current)?.id ??
        "",
    ).toBe(expected);
    fireEvent.click(button("Review submission"));
    if (operation === "removal")
      await waitFor(() =>
        expect(screen.getByLabelText(`${videoTitle} file`)).toHaveFocus(),
      );
    else
      expect(
        await screen.findByRole("heading", { name: "Review" }),
      ).toBeVisible();
  },
);

it("orders a replacement then removal of the same slot without serializing other slots", async () => {
  const value = fixture({ media: [profile, video] });
  const replacement = mediaReply(),
    removal = mediaReply();
  vi.mocked(post)
    .mockReturnValueOnce(replacement.promise)
    .mockReturnValueOnce(removal.promise);
  open({ value, initialStep: "media" });
  fireEvent.click(button(`Replace ${videoTitle}`));
  fireEvent.click(button(`Clear ${videoTitle}`));
  expect(post).toHaveBeenCalledTimes(1);
  await act(async () => {
    replacement.resolve({
      ...value,
      media: [profile, { ...video, id: "new-video" }],
    });
    await replacement.promise;
  });
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(2);
  });
  expect(post).toHaveBeenLastCalledWith(
    "/submissions/submission/media",
    { slot: "video", media_id: "" },
    expect.anything(),
  );
  await act(async () => {
    removal.resolve({ ...value, media: [profile] });
    await removal.promise;
  });
  expect(screen.getByTestId(`value ${videoTitle}`)).toBeEmptyDOMElement();
  expect(screen.getByTestId("value Profile screenshot")).toHaveTextContent(
    profile.id,
  );
});

it("retains a confirmed video across a later full account-save snapshot", async () => {
  const value = fixture({ media: [profile] });
  const edit = mediaReply(),
    clip = mediaReply();
  vi.mocked(post)
    .mockReturnValueOnce(edit.promise)
    .mockReturnValueOnce(clip.promise);
  const { onSaved } = open({ value });
  fireEvent.change(screen.getByLabelText("Title for your listing (required)"), {
    target: { value: "Updated title" },
  });
  fireEvent.click(button("Save and add photos"));
  fireEvent.click(
    screen.getByRole("button", { name: `Bind ${videoTitle}`, hidden: true }),
  );
  await act(async () => {
    clip.resolve({ ...value, media: [profile, video] });
    await clip.promise;
  });
  await act(async () => {
    edit.resolve({
      ...value,
      submission: { ...value.submission, title: "Updated title", version: 5 },
    });
    await edit.promise;
  });
  await screen.findByRole("heading", { name: "Required uploads" });
  expect(screen.getByTestId(`value ${videoTitle}`)).toHaveTextContent(video.id);
  const saved = onSaved.mock.calls.at(-1)?.[0] as Submission | undefined;
  expect(saved?.submission.version).toBe(5);
  expect(saved?.media).toEqual(expect.arrayContaining([profile, video]));
  fireEvent.click(button("Review submission"));
  expect(await screen.findByRole("heading", { name: "Review" })).toBeVisible();
});

it("does not run a queued mutation after an uncertain failure and allows an explicit retry", async () => {
  const value = fixture({ media: [profile, video] });
  const pending = mediaReply();
  vi.mocked(post).mockReturnValueOnce(pending.promise);
  const { onSaved } = open({ value, initialStep: "media" });
  fireEvent.click(button(`Replace ${videoTitle}`));
  fireEvent.click(button(`Clear ${videoTitle}`));
  await act(async () => {
    pending.reject(new Error("Lost response"));
    await pending.promise.catch(() => undefined);
  });
  expect(post).toHaveBeenCalledTimes(1);
  expect(onSaved).not.toHaveBeenCalled();
  expect(screen.getByTestId(`value ${videoTitle}`)).toHaveTextContent(video.id);
  vi.mocked(post).mockResolvedValueOnce({
    ...value,
    media: [profile, { ...video, id: "retry-video" }],
  });
  fireEvent.click(button(`Replace ${videoTitle}`));
  await waitFor(() =>
    expect(screen.getByTestId(`value ${videoTitle}`)).toHaveTextContent(
      "retry-video",
    ),
  );
  expect(post).toHaveBeenCalledTimes(2);
  expect(onSaved).toHaveBeenCalledOnce();
});

it("does not apply late media replies or dispatch queued mutations after the dialog unmounts", async () => {
  const value = fixture({ media: [profile, video] });
  const pending = mediaReply();
  vi.mocked(post).mockReturnValueOnce(pending.promise);
  const { onSaved, unmount } = open({ value, initialStep: "media" });
  fireEvent.click(button(`Replace ${videoTitle}`));
  fireEvent.click(button(`Clear ${videoTitle}`));
  unmount();
  await act(async () => {
    pending.resolve(value);
    await pending.promise;
  });
  expect(post).toHaveBeenCalledTimes(1);
  expect(onSaved).not.toHaveBeenCalled();
});

it("does not start a queued media mutation after its route changes", async () => {
  const original = location.pathname + location.search + location.hash;
  const value = fixture({ media: [profile, video] });
  const pending = mediaReply();
  vi.mocked(post).mockReturnValueOnce(pending.promise);
  open({ value, initialStep: "media" });
  fireEvent.click(button(`Replace ${videoTitle}`));
  fireEvent.click(button(`Clear ${videoTitle}`));
  history.replaceState(null, "", "/account");
  try {
    await act(async () => {
      pending.resolve(value);
      await pending.promise;
    });
    expect(post).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId(`value ${videoTitle}`)).toHaveTextContent(
      video.id,
    );
  } finally {
    history.replaceState(null, "", original);
  }
});

it.each([9, 10])(
  "protects a confirmed slot from a snapshot started at %i before or tied with its acknowledgement",
  async (requestedAt) => {
    const clock = vi.spyOn(performance, "now").mockReturnValue(10);
    try {
      const value = fixture({ media: [profile] });
      vi.mocked(post).mockResolvedValueOnce({
        ...value,
        media: [profile, video],
      });
      const view = open({ value, valueRequestedAt: 1, initialStep: "media" });
      fireEvent.click(button(`Bind ${videoTitle}`));
      await waitFor(() =>
        expect(screen.getByTestId(`value ${videoTitle}`)).toHaveTextContent(
          video.id,
        ),
      );
      clock.mockReturnValue(20);
      view.rerender(
        <SellAccountDialog
          release={null}
          value={{ ...value }}
          valueRequestedAt={requestedAt}
          initialStep="media"
          onClose={view.onClose}
          onSubmitted={view.onSubmitted}
        />,
      );
      expect(screen.getByTestId(`value ${videoTitle}`)).toHaveTextContent(
        video.id,
      );
    } finally {
      clock.mockRestore();
    }
  },
);

it.each(["clear", "replacement", "rejected", "processing"])(
  "allows a later-started authoritative refresh to report video %s at the same submission revision",
  async (change) => {
    const clock = vi.spyOn(performance, "now").mockReturnValue(10);
    try {
      const value = fixture({ media: [profile], ownership_declared: true });
      vi.mocked(post).mockResolvedValueOnce({
        ...value,
        media: [profile, video],
      });
      const view = open({ value, valueRequestedAt: 1, initialStep: "media" });
      fireEvent.click(button(`Bind ${videoTitle}`));
      await waitFor(() =>
        expect(screen.getByTestId(`value ${videoTitle}`)).toHaveTextContent(
          video.id,
        ),
      );
      clock.mockReturnValue(20);
      const updated =
        change === "clear"
          ? []
          : [
              {
                ...video,
                id: change === "replacement" ? "external-video" : video.id,
                state: ["processing", "rejected"].includes(change)
                  ? change
                  : "ready",
              },
            ];
      view.rerender(
        <SellAccountDialog
          release={null}
          value={{ ...value, media: [profile, ...updated] }}
          valueRequestedAt={20}
          initialStep="media"
          onClose={view.onClose}
          onSubmitted={view.onSubmitted}
        />,
      );
      expect(screen.getByTestId(`value ${videoTitle}`).textContent).toBe(
        updated[0]?.id ?? "",
      );
      fireEvent.click(button("Review submission"));
      if (change === "clear" || change === "rejected")
        await waitFor(() =>
          expect(screen.getByLabelText(`${videoTitle} file`)).toHaveFocus(),
        );
      else {
        expect(
          await screen.findByRole("heading", { name: "Review" }),
        ).toBeVisible();
        if (change === "processing") {
          fireEvent.click(button("Submit for review"));
          expect(screen.getByRole("alert")).toHaveTextContent(
            "Wait for uploads to finish.",
          );
        }
      }
      expect(post).toHaveBeenCalledTimes(1);
    } finally {
      clock.mockRestore();
    }
  },
);

it("lets a fresh read advance a pending video to ready without changing the submission revision", async () => {
  const value = fixture({
    media: [profile, { ...video, state: "processing" }],
  });
  const view = open({ value, valueRequestedAt: 1, initialStep: "media" });
  view.rerender(
    <SellAccountDialog
      release={null}
      value={{ ...value, media: [profile, video] }}
      valueRequestedAt={2}
      initialStep="media"
      onClose={view.onClose}
      onSubmitted={view.onSubmitted}
    />,
  );
  fireEvent.click(button("Review submission"));
  expect(await screen.findByRole("heading", { name: "Review" })).toBeVisible();
  expect(screen.getByRole("row", { name: "Uploads 2 files" })).toBeVisible();
});

it("lets a full save started after a media acknowledgement reflect a server-side clear", async () => {
  const clock = vi.spyOn(performance, "now").mockReturnValue(10);
  try {
    const value = fixture({ media: [profile] });
    vi.mocked(post).mockResolvedValueOnce({
      ...value,
      media: [profile, video],
    });
    open({ value, valueRequestedAt: 1, initialStep: "media" });
    fireEvent.click(button(`Bind ${videoTitle}`));
    await waitFor(() =>
      expect(screen.getByTestId(`value ${videoTitle}`)).toHaveTextContent(
        video.id,
      ),
    );
    clock.mockReturnValue(20);
    fireEvent.click(button("Back"));
    fireEvent.change(
      screen.getByLabelText("Title for your listing (required)"),
      {
        target: { value: "Updated title" },
      },
    );
    vi.mocked(post).mockResolvedValueOnce({
      ...value,
      submission: { ...value.submission, title: "Updated title", version: 5 },
    });
    fireEvent.click(button("Save and add photos"));
    await screen.findByRole("heading", { name: "Required uploads" });
    expect(screen.getByTestId(`value ${videoTitle}`)).toBeEmptyDOMElement();
    fireEvent.click(button("Review submission"));
    await waitFor(() =>
      expect(screen.getByLabelText(`${videoTitle} file`)).toHaveFocus(),
    );
  } finally {
    clock.mockRestore();
  }
});

it("ignores a late reply after the mounted dialog changes submission identity", async () => {
  const value = fixture({ media: [profile] });
  const pending = mediaReply();
  vi.mocked(post).mockReturnValueOnce(pending.promise);
  const view = open({ value, initialStep: "media" });
  fireEvent.click(button(`Bind ${videoTitle}`));
  const other = {
    ...value,
    submission: { ...value.submission, id: "other-submission" },
    media: [profile],
  };
  view.rerender(
    <SellAccountDialog
      release={null}
      value={other}
      valueRequestedAt={performance.now()}
      initialStep="media"
      onClose={view.onClose}
      onSubmitted={view.onSubmitted}
      onSaved={view.onSaved}
    />,
  );
  await act(async () => {
    pending.resolve({ ...value, media: [profile, video] });
    await pending.promise;
  });
  expect(view.onSaved).not.toHaveBeenCalled();
  expect(screen.getByTestId(`value ${videoTitle}`)).toBeEmptyDOMElement();
});
