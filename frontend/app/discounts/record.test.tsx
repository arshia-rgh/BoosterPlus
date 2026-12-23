import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import {
  actionVerifiedEvent,
  APIError,
  get,
  post,
  sessionSchema,
  showUser,
} from "../identity/api";
import { EditorLockContext } from "../ui/editor-lock";
import { PageHeaderNote, PageTitleProvider } from "../ui/page-header";
import { AuthorizedIdentity } from "../identity/frame";
import { DiscountRecord, NewDiscount } from "./record";
import { gameID, iso, preview, rule, shopView } from "./test-data";

const dialogMethods = ["showModal", "close"] as const;
const originalDialogMethods = dialogMethods.map(
  (name) =>
    [
      name,
      Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, name),
    ] as const,
);
beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    },
  });
});
afterEach(() => {
  cleanup();
  for (const [name, descriptor] of originalDialogMethods) {
    if (descriptor)
      Object.defineProperty(HTMLDialogElement.prototype, name, descriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
  }
});

import { liveSession } from "../../tests/another-person";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
afterEach(() => {
  vi.clearAllMocks();
});
function session(role: "administrator" | "owner") {
  return sessionSchema.parse({
    portal: "admin",
    user: {
      id: "staff",
      portal: "admin",
      email: "staff@example.test",
      display_name: "Sara",
      staff_alias: "Sara",
      role,
      suspended: false,
      mfa_enabled: true,
      notify_updates: false,
    },
    csrf_token: "a".repeat(64),
    google_enabled: false,
    google_linked: false,
    mfa_required: false,
    capabilities: ["admin"],
    terms_version: "t",
    terms_url: "/terms",
  });
}
function open(
  path: string,
  role: "administrator" | "owner" = "administrator",
  locked = false,
  note?: ReactNode,
) {
  const router = createMemoryRouter(
    [
      { path: "/admin/discounts", element: <p>List page</p> },
      { path: "/admin/discounts/new", element: <NewDiscount /> },
      { path: "/admin/discounts/:id", element: <DiscountRecord /> },
    ],
    { initialEntries: [path] },
  );
  render(
    <AuthorizedIdentity
      value={{ session: session(role), refresh: async () => {} }}
    >
      <EditorLockContext value={locked}>
        {note === undefined ? (
          <RouterProvider router={router} />
        ) : (
          // As the admin shell provides them (#655).
          <PageTitleProvider>
            <PageHeaderNote value={note}>
              <RouterProvider router={router} />
            </PageHeaderNote>
          </PageTitleProvider>
        )}
      </EditorLockContext>
    </AuthorizedIdentity>,
  );
  return router;
}
function serveGet(extra: (path: string) => unknown = () => undefined) {
  vi.mocked(get).mockImplementation((path: string) => {
    const value = extra(path);
    if (value instanceof Error) return Promise.reject(value);
    if (value !== undefined) return Promise.resolve(value);
    if (path.startsWith("/admin/catalog/games"))
      return Promise.resolve({
        games: [{ id: gameID, name: "Mobile Legends" }],
        next: "",
      });
    if (path.startsWith("/admin/discounts/targets"))
      return Promise.resolve({ items: [shopView], next: "" });
    return Promise.reject(new APIError("Unexpected read"));
  });
}
const calls = (path: string) =>
  vi.mocked(post).mock.calls.filter(([called]) => called === path);

it("validates, previews and starts a new category discount with the preview hash", async () => {
  serveGet();
  const created = rule({
    id: "77777777-7777-4777-8777-777777777777",
    version: 1,
  });
  vi.mocked(post).mockImplementation((path: string) =>
    Promise.resolve(path.endsWith("/preview") ? preview() : created),
  );
  const router = open("/admin/discounts/new");
  fireEvent.change(await screen.findByLabelText("Name"), {
    target: { value: "Shop week" },
  });
  fireEvent.change(screen.getByLabelText("Discount"), {
    target: { value: "60" },
  });
  expect(screen.getByText("1–50%.")).toBeVisible();
  expect(
    screen.getByText("You can set up to 50%. Above 50% needs the owner."),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Start discount" }));
  expect(
    await screen.findByText(
      "Discounts above 50% need the owner. Enter 50 or less.",
    ),
  ).toBeVisible();
  expect(
    screen.getByText("Choose what this discount applies to."),
  ).toBeVisible();
  await waitFor(() => {
    expect(screen.getByLabelText("Discount")).toHaveFocus();
  });
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Discount"), {
    target: { value: "15" },
  });
  fireEvent.click(screen.getByRole("radio", { name: /A category/ }));
  fireEvent.change(screen.getByLabelText("Category"), {
    target: { value: "shop" },
  });
  expect(
    screen.getByText("Shop: manual and supplier shop products."),
  ).toBeVisible();
  expect(await screen.findByText("Weekly Diamond Pass")).toBeVisible();
  const previewPanel = await screen.findByRole(
    "region",
    { name: "Price preview" },
    { timeout: 2000 },
  );
  await within(previewPanel).findByRole("cell", { name: "Lower price" });
  expect(previewPanel).toHaveTextContent(
    "The lowest eligible price applies, with one discount per item.",
  );
  expect(previewPanel).toHaveTextContent("Also covered by 1 offer");
  expect(previewPanel).toHaveTextContent("limited by supplier cost");
  expect(previewPanel).toHaveTextContent(
    "better offer \u2068Weekend shop\u2069 · −25%",
  );
  expect(previewPanel).toHaveTextContent("USD 1.70");
  const [, previewBody] = calls("/admin/discounts/preview")[0] ?? [];
  expect(previewBody).toMatchObject({
    definition: { scope: "category", category: "shop", percent: 15 },
  });
  expect(previewBody).not.toHaveProperty("discount_id");
  fireEvent.click(screen.getByRole("button", { name: "Start discount" }));
  await waitFor(() => {
    expect(router.state.location.pathname).toBe(
      `/admin/discounts/${created.id}`,
    );
  });
  const [, body] = calls("/admin/discounts")[0] ?? [];
  expect(body).toMatchObject({
    activate: true,
    preview_hash: "hash-1",
    definition: (previewBody as { definition: unknown }).definition,
  });
  expect(router.state.location.state).toMatchObject({
    discountMessage: {
      key: "discounts:editor.discountStarted",
      defaultValue: "Discount started.",
    },
  });
});

it("names each editor card by its visible heading for screen readers", async () => {
  serveGet();
  open("/admin/discounts/new");
  await screen.findByLabelText("Name");
  for (const name of ["Discount details", "Applies to", "Schedule"]) {
    const heading = screen.getByRole("heading", { level: 2, name });
    expect(screen.getByRole("group", { name })).toContainElement(heading);
  }
});
it("lets the owner go above 50% and saves an unpreviewed draft", async () => {
  serveGet();
  vi.mocked(post).mockImplementation((path: string) =>
    Promise.resolve(
      path.endsWith("/preview") ? preview() : rule({ status: "draft" }),
    ),
  );
  open("/admin/discounts/new", "owner");
  fireEvent.change(await screen.findByLabelText("Name"), {
    target: { value: "Owner clearance" },
  });
  fireEvent.change(screen.getByLabelText("Discount"), {
    target: { value: "70" },
  });
  expect(screen.getByText("1–90%.")).toBeVisible();
  fireEvent.click(screen.getByRole("radio", { name: /Everything/ }));
  fireEvent.click(screen.getByRole("radio", { name: "Later" }));
  expect(
    screen.getByRole("button", { name: "Schedule discount" }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("radio", { name: "Now" }));
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() => {
    expect(calls("/admin/discounts")).toHaveLength(1);
  });
  expect(calls("/admin/discounts")[0]?.[1]).toMatchObject({
    activate: false,
    definition: { percent: 70, scope: "all" },
  });
  expect(calls("/admin/discounts")[0]?.[1]).not.toHaveProperty("preview_hash");
});

function serveRecord(current = rule()) {
  serveGet((path) => {
    if (path === `/admin/discounts/${current.id}`) return current;
    if (path.startsWith(`/admin/discounts/${current.id}/history`))
      return {
        revisions: [
          {
            version: 3,
            status: "active",
            action: "updated",
            definition: current.definition,
            actor_id: "staff",
            actor_name: "Sara",
            created_at: iso(-1),
          },
          {
            version: 2,
            status: "active",
            action: "activated",
            definition: { ...current.definition, percent: 10 },
            actor_id: "owner",
            actor_name: "Owner",
            created_at: iso(-2),
          },
        ],
      };
    return undefined;
  });
}

it("keeps the activity readable on a phone, where the editor is hidden (R-088)", async () => {
  serveRecord(rule());
  open(`/admin/discounts/${rule().id}`, "administrator", true);
  const activity = await screen.findByRole("heading", { name: "Activity" });
  // Outside the locked editor region, which the shell hides below 768.
  expect(activity.closest("[data-editor-region]")).toBeNull();
  expect(await screen.findByText("Discount: 10% → 15%")).toBeVisible();
  // The summary and the action message stay outside the hidden region too.
  const summary = document.querySelector(".discount-record-summary");
  expect(summary).toHaveTextContent("15%");
  expect(summary?.closest("[data-editor-region]")).toBeNull();
  const message = document.querySelector(".discount-message");
  expect(message?.closest("[data-editor-region]")).toBeNull();
});

// Card #655: the record owns the h1, so the phone notice sits right under
// the record's own header, once.
it("puts the phone notice under the discount record's title", async () => {
  serveRecord(rule());
  open(
    `/admin/discounts/${rule().id}`,
    "administrator",
    true,
    <p role="note">Phone notice</p>,
  );
  await screen.findByRole("heading", { level: 1 });
  const notes = screen.getAllByRole("note");
  expect(notes).toHaveLength(1);
  expect(notes[0]?.previousElementSibling).toHaveClass(
    "discount-record-heading",
  );
});

it("shows the activity under the preview only once the first preview has settled (no layout shift)", async () => {
  serveRecord(rule());
  let answer: (value: unknown) => void = () => undefined;
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((resolve) => {
        answer = resolve;
      }),
  );
  open(`/admin/discounts/${rule().id}`);
  await screen.findByRole("heading", {
    level: 1,
    name: "Discount \u2068Autumn boost sale\u2069",
  });
  await waitFor(() => {
    expect(calls("/admin/discounts/preview")).not.toHaveLength(0);
  });
  expect(
    screen.queryByRole("heading", { name: "Activity" }),
  ).not.toBeInTheDocument();
  await act(async () => {
    answer(preview());
    await Promise.resolve();
  });
  expect(
    await screen.findByRole("heading", { name: "Activity" }),
  ).toBeVisible();
});

it("edits a live rule with a fresh preview hash and shows the live warning", async () => {
  const current = rule();
  serveRecord(current);
  vi.mocked(post).mockImplementation((path: string) =>
    Promise.resolve(
      path.endsWith("/preview")
        ? preview({ preview_hash: "hash-live" })
        : rule({
            version: 4,
            definition: { ...rule().definition, percent: 20 },
          }),
    ),
  );
  open(`/admin/discounts/${rule().id}`);
  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "Discount \u2068Autumn boost sale\u2069",
    }),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "Pause" })).toBeEnabled();
  const save = screen.getByRole("button", { name: "Save changes" });
  expect(save).toBeDisabled();
  // #637: the hidden busy copy already reads "Saving…", so the width holds.
  expect(
    save.querySelector('.ui-button-label[data-visible="false"]'),
  ).toHaveTextContent("Saving…");
  // Activity appears once the first preview settles (no layout shift).
  expect(
    await screen.findByRole("heading", { name: "Activity" }),
  ).toBeVisible();
  expect(await screen.findByText("Discount: 10% → 15%")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Discount"), {
    target: { value: "20" },
  });
  expect(
    await screen.findByText(
      "New purchases use these prices. Existing orders keep their agreed price.",
    ),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "Pause" })).toBeDisabled();
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("Changes saved.")).toBeVisible();
  // The preview sent just before the save (a fresh one for version 4 follows it).
  const sent = vi.mocked(post).mock.calls.map(([path]) => path);
  const saveAt = sent.indexOf(`/admin/discounts/${rule().id}/save`);
  const previewAt = sent.lastIndexOf("/admin/discounts/preview", saveAt);
  expect(previewAt).toBeGreaterThanOrEqual(0);
  expect(vi.mocked(post).mock.calls.at(previewAt)?.[1]).toMatchObject({
    discount_id: rule().id,
    version: 3,
  });
  expect(calls(`/admin/discounts/${rule().id}/save`)[0]?.[1]).toMatchObject({
    version: 3,
    preview_hash: "hash-live",
    definition: { percent: 20, starts_at: current.definition.starts_at },
  });
  expect(screen.getByLabelText("Discount")).toHaveValue("20");
});

it("keeps the activity in place after a save while the new preview loads", async () => {
  serveRecord();
  let saved = false;
  vi.mocked(post).mockImplementation((path: string) => {
    if (path.endsWith("/save")) {
      saved = true;
      return Promise.resolve(
        rule({ version: 4, definition: { ...rule().definition, percent: 20 } }),
      );
    }
    // The re-keyed editor's first preview never answers.
    return saved
      ? new Promise(() => {})
      : Promise.resolve(preview({ preview_hash: "hash-live" }));
  });
  open(`/admin/discounts/${rule().id}`);
  expect(
    await screen.findByRole("heading", { name: "Activity" }),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText("Discount"), {
    target: { value: "20" },
  });
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("Changes saved.")).toBeVisible();
  // Activity appears once the first preview settles (no layout shift).
  expect(
    await screen.findByRole("heading", { name: "Activity" }),
  ).toBeVisible();
});

it("keeps the draft on a version conflict and offers Load latest", async () => {
  serveRecord();
  vi.mocked(post).mockImplementation((path: string) => {
    if (path.endsWith("/preview")) return Promise.resolve(preview());
    const conflict = new APIError("changed");
    conflict.status = 409;
    return Promise.reject(conflict);
  });
  open(`/admin/discounts/${rule().id}`);
  fireEvent.change(await screen.findByLabelText("Name"), {
    target: { value: "Renamed sale" },
  });
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(
    await screen.findByText(
      "This discount changed since you opened it. Review the latest version.",
    ),
  ).toBeVisible();
  expect(screen.getByLabelText("Name")).toHaveValue("Renamed sale");
  fireEvent.click(screen.getByRole("button", { name: "Load latest" }));
  await waitFor(() => {
    expect(screen.getByLabelText("Name")).toHaveValue("Autumn boost sale");
  });
});

it("confirms End now and starts a scheduled rule with a preview hash", async () => {
  serveRecord();
  vi.mocked(post).mockImplementation((path: string) =>
    Promise.resolve(
      path.endsWith("/preview")
        ? preview({ preview_hash: "hash-start" })
        : path.endsWith("/end")
          ? rule({ version: 4, status: "ended" })
          : rule({ version: 5 }),
    ),
  );
  open(`/admin/discounts/${rule().id}`);
  fireEvent.click(await screen.findByRole("button", { name: "End now" }));
  const confirm = screen.getByRole("dialog", {
    name: "End \u2068Autumn boost sale\u2069 now?",
  });
  expect(confirm).toHaveTextContent(
    "End \u2068Autumn boost sale\u2069 now?This discount stops applying to new purchases. Other eligible discounts still apply. Orders already placed keep their price.",
  );
  fireEvent.click(
    within(confirm).getByRole("button", { name: "Keep it running" }),
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "End now" }));
  fireEvent.click(
    within(
      screen.getByRole("dialog", {
        name: "End \u2068Autumn boost sale\u2069 now?",
      }),
    ).getByRole("button", { name: "End now" }),
  );
  expect(await screen.findByText("Discount ended.")).toBeVisible();
  expect(calls(`/admin/discounts/${rule().id}/end`)[0]?.[1]).toEqual({
    version: 3,
  });
  expect(screen.getByRole("button", { name: "Archive" })).toBeVisible();
});

it("starts a scheduled rule now after a fresh server preview", async () => {
  const scheduled = rule({
    phase: "scheduled",
    definition: { ...rule().definition, starts_at: iso(2) },
  });
  serveRecord(scheduled);
  vi.mocked(post).mockImplementation((path: string) =>
    Promise.resolve(
      path.endsWith("/preview")
        ? preview({ preview_hash: "hash-start" })
        : rule({ version: 4 }),
    ),
  );
  open(`/admin/discounts/${scheduled.id}`);
  fireEvent.click(await screen.findByRole("button", { name: "Start now" }));
  expect(await screen.findByText("Discount started.")).toBeVisible();
  expect(calls(`/admin/discounts/${scheduled.id}/activate`)[0]?.[1]).toEqual({
    version: 3,
    preview_hash: "hash-start",
  });
});

it.each([
  ["a phone (locked editor)", true],
  ["a wide screen", false],
])(
  "shows revisions newer than its first load after a reload on %s, with older pages open (#665)",
  async (_, locked) => {
    const current = rule();
    const revision = (version: number, actor = "Sara") => ({
      version,
      status: "active",
      action: "updated",
      definition: { ...current.definition, percent: 10 + (version % 5) },
      actor_id: "staff",
      actor_name: actor,
      created_at: iso(-30 + version),
    });
    // Another staff member's revision 23 exists only after the reload.
    let newest = 22;
    serveGet((path) => {
      if (path === `/admin/discounts/${current.id}`) return current;
      if (path.startsWith(`/admin/discounts/${current.id}/history?before=`))
        return { revisions: [revision(2), revision(1)] };
      if (path.startsWith(`/admin/discounts/${current.id}/history`))
        return {
          revisions: Array.from({ length: 20 }, (_, i) =>
            revision(newest - i, newest - i === 23 ? "Nadia" : "Sara"),
          ),
        };
      return undefined;
    });
    // Resources listen for checks on the portal they were read from.
    document.body.dataset.portal = "admin";
    onTestFinished(() => {
      delete document.body.dataset.portal;
    });
    // The locked (phone) layout keeps the card outside the editor (R-088).
    open(`/admin/discounts/${current.id}`, "administrator", locked);
    fireEvent.click(
      await screen.findByRole("button", { name: "Older activity" }),
    );
    const timeline = () =>
      document.querySelector(".discount-timeline") as HTMLElement;
    await waitFor(() => {
      expect(timeline().children).toHaveLength(22);
    });
    newest = 23;
    // An authenticator check on the staff portal rereads its resources.
    act(() => {
      window.dispatchEvent(
        new CustomEvent(actionVerifiedEvent, { detail: { portal: "admin" } }),
      );
    });
    await waitFor(() => {
      expect(within(timeline()).getByText(/Nadia/)).toBeInTheDocument();
    });
    expect(timeline().firstElementChild).toHaveTextContent("Nadia");
    // Older pages start again from the newest, without repeated entries.
    expect(timeline().children).toHaveLength(20);
    expect(
      screen.getByRole("button", { name: "Older activity" }),
    ).toBeInTheDocument();
  },
);

it("starts again from the newest revisions when a check lands while an older page loads (#665)", async () => {
  const current = rule();
  const revision = (version: number, actor = "Sara") => ({
    version,
    status: "active",
    action: "updated",
    definition: { ...current.definition, percent: 10 + (version % 5) },
    actor_id: "staff",
    actor_name: actor,
    created_at: iso(-30 + version),
  });
  let newest = 22;
  serveGet((path) => {
    if (path === `/admin/discounts/${current.id}`) return current;
    // The older page never answers: the check lands while it loads.
    if (path.startsWith(`/admin/discounts/${current.id}/history?before=`))
      return new Promise(() => undefined);
    if (path.startsWith(`/admin/discounts/${current.id}/history`))
      return {
        revisions: Array.from({ length: 20 }, (_, i) =>
          revision(newest - i, newest - i === 23 ? "Nadia" : "Sara"),
        ),
      };
    return undefined;
  });
  document.body.dataset.portal = "admin";
  onTestFinished(() => {
    delete document.body.dataset.portal;
  });
  open(`/admin/discounts/${current.id}`, "administrator", true);
  fireEvent.click(
    await screen.findByRole("button", { name: "Older activity" }),
  );
  newest = 23;
  act(() => {
    window.dispatchEvent(
      new CustomEvent(actionVerifiedEvent, { detail: { portal: "admin" } }),
    );
  });
  const timeline = () =>
    document.querySelector(".discount-timeline") as HTMLElement;
  await waitFor(() => {
    expect(timeline().firstElementChild).toHaveTextContent("Nadia");
  });
  expect(timeline().children).toHaveLength(20);
});

it("keeps focus in the activity once Older activity loads the last page", async () => {
  const current = rule();
  const revision = (version: number) => ({
    version,
    status: "active",
    action: "updated",
    definition: { ...current.definition, percent: 10 + (version % 5) },
    actor_id: "staff",
    actor_name: "Sara",
    created_at: iso(-version),
  });
  serveGet((path) => {
    if (path === `/admin/discounts/${current.id}`) return current;
    if (path.startsWith(`/admin/discounts/${current.id}/history?before=`))
      return { revisions: [revision(2), revision(1)] };
    if (path.startsWith(`/admin/discounts/${current.id}/history`))
      return {
        revisions: Array.from({ length: 20 }, (_, i) => revision(22 - i)),
      };
    return undefined;
  });
  open(`/admin/discounts/${current.id}`);
  const older = await screen.findByRole("button", { name: "Older activity" });
  older.focus();
  // Record where focus is the moment the button leaves the page: it must
  // already be on the list, never on the body in between (#574).
  let focusWhenGone: Element | null = null;
  const watch = new MutationObserver(() => {
    if (!older.isConnected && !focusWhenGone)
      focusWhenGone = document.activeElement;
  });
  watch.observe(document.body, { childList: true, subtree: true });
  try {
    fireEvent.click(older);
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "Older activity" }),
      ).toBeNull();
      expect(document.querySelector(".discount-timeline")).toHaveFocus();
    });
  } finally {
    watch.disconnect();
  }
  expect(focusWhenGone).toBe(document.querySelector(".discount-timeline"));
});

it("keeps Older activity in place and focused while a full older page loads", async () => {
  const current = rule();
  const revision = (version: number) => ({
    version,
    status: "active",
    action: "updated",
    definition: { ...current.definition, percent: 10 + (version % 5) },
    actor_id: "staff",
    actor_name: "Sara",
    created_at: iso(-version),
  });
  let release: (value: unknown) => void = () => {};
  serveGet((path) => {
    if (path === `/admin/discounts/${current.id}`) return current;
    if (path.startsWith(`/admin/discounts/${current.id}/history?before=`))
      return new Promise((resolve) => {
        release = resolve;
      });
    if (path.startsWith(`/admin/discounts/${current.id}/history`))
      return {
        revisions: Array.from({ length: 20 }, (_, i) => revision(45 - i)),
      };
    return undefined;
  });
  open(`/admin/discounts/${current.id}`);
  const older = await screen.findByRole("button", { name: "Older activity" });
  older.focus();
  fireEvent.click(older);
  // Still mounted (busy) while the older page loads, so focus stays on it.
  await waitFor(() => {
    expect(older).toBeInTheDocument();
    expect(older).toHaveFocus();
  });
  release({
    revisions: Array.from({ length: 20 }, (_, i) => revision(25 - i)),
  });
  // More pages remain: the same button keeps focus once the page is in.
  await waitFor(() => {
    expect(
      document.querySelectorAll(".discount-timeline > li").length,
    ).toBeGreaterThan(20);
  });
  expect(older).toBeInTheDocument();
  expect(older).toHaveFocus();
});

const activity = () => screen.getByRole("region", { name: "Activity" });
function serveFailingOlderPage(
  current: ReturnType<typeof rule>,
  fullRetry = false,
  failures = 1,
) {
  const revision = (version: number) => ({
    version,
    status: "active",
    action: "updated",
    definition: { ...current.definition, percent: 10 + (version % 5) },
    actor_id: "staff",
    actor_name: "Sara",
    created_at: iso(-version),
  });
  let olderReads = 0;
  serveGet((path) => {
    if (path === `/admin/discounts/${current.id}`) return current;
    if (path.startsWith(`/admin/discounts/${current.id}/history?before=`)) {
      olderReads += 1;
      return olderReads <= failures
        ? new APIError("Temporarily unavailable")
        : {
            revisions: fullRetry
              ? Array.from({ length: 20 }, (_, i) => revision(25 - i))
              : [revision(2), revision(1)],
          };
    }
    if (path.startsWith(`/admin/discounts/${current.id}/history`))
      return {
        revisions: Array.from({ length: 20 }, (_, i) =>
          revision((fullRetry ? 45 : 22) - i),
        ),
      };
    return undefined;
  });
  return () => olderReads;
}

it("retries a failed older page once from Older activity, without repeating entries", async () => {
  const current = rule();
  const olderReads = serveFailingOlderPage(current);
  open(`/admin/discounts/${current.id}`);
  const older = await screen.findByRole("button", { name: "Older activity" });
  older.focus();
  fireEvent.click(older);
  await within(activity()).findByRole("alert");
  // The failed page leaves the button, and focus, where they were.
  expect(older).toHaveFocus();
  fireEvent.click(older);
  await waitFor(() => {
    expect(screen.queryByRole("button", { name: "Older activity" })).toBeNull();
  });
  expect(olderReads()).toBe(2);
  expect(document.querySelectorAll(".discount-timeline > li")).toHaveLength(22);
  await waitFor(() => {
    expect(document.querySelector(".discount-timeline")).toHaveFocus();
  });
});

it("moves focus to the activity when Try again succeeds and its alert goes", async () => {
  const current = rule();
  // A full page: Older activity stays, so only the retry moves focus.
  const olderReads = serveFailingOlderPage(current, true);
  open(`/admin/discounts/${current.id}`);
  fireEvent.click(
    await screen.findByRole("button", { name: "Older activity" }),
  );
  const alert = await within(activity()).findByRole("alert");
  const retry = within(alert).getByRole("button", { name: "Try again" });
  retry.focus();
  // Focus must already be on the list the moment the alert goes.
  let focusWhenGone: Element | null = null;
  const watch = new MutationObserver(() => {
    if (!retry.isConnected && !focusWhenGone)
      focusWhenGone = document.activeElement;
  });
  watch.observe(document.body, { childList: true, subtree: true });
  try {
    fireEvent.click(retry);
    await waitFor(() => {
      expect(within(activity()).queryByRole("alert")).toBeNull();
      expect(document.querySelector(".discount-timeline")).toHaveFocus();
    });
  } finally {
    watch.disconnect();
  }
  expect(focusWhenGone).toBe(document.querySelector(".discount-timeline"));
  expect(olderReads()).toBe(2);
});

it("leaves focus where staff moved on while a short older page loaded", async () => {
  const current = rule();
  const revision = (version: number) => ({
    version,
    status: "active",
    action: "updated",
    definition: { ...current.definition, percent: 10 + (version % 5) },
    actor_id: "staff",
    actor_name: "Sara",
    created_at: iso(-version),
  });
  let release: (value: unknown) => void = () => {};
  serveGet((path) => {
    if (path === `/admin/discounts/${current.id}`) return current;
    if (path.startsWith(`/admin/discounts/${current.id}/history?before=`))
      return new Promise((resolve) => {
        release = resolve;
      });
    if (path.startsWith(`/admin/discounts/${current.id}/history`))
      return {
        revisions: Array.from({ length: 20 }, (_, i) => revision(22 - i)),
      };
    return undefined;
  });
  open(`/admin/discounts/${current.id}`);
  const older = await screen.findByRole("button", { name: "Older activity" });
  older.focus();
  fireEvent.click(older);
  // Staff move on while the page loads (Tab into the editor, say).
  const elsewhere = screen
    .getAllByRole("button")
    .find((button) => !activity().contains(button));
  if (!elsewhere) throw new Error("expected a control outside the activity");
  elsewhere.focus();
  release({ revisions: [revision(2), revision(1)] });
  // The short last page removes the button but leaves focus where they are.
  await waitFor(() => {
    expect(screen.queryByRole("button", { name: "Older activity" })).toBeNull();
  });
  expect(elsewhere).toHaveFocus();
});

it("lets a later Older activity press, not a failed Try again, decide the focus", async () => {
  const current = rule();
  const olderReads = serveFailingOlderPage(current, true, 2);
  open(`/admin/discounts/${current.id}`);
  const older = await screen.findByRole("button", { name: "Older activity" });
  fireEvent.click(older);
  const alert = await within(activity()).findByRole("alert");
  fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
  await waitFor(() => {
    expect(olderReads()).toBe(2);
  });
  await within(activity()).findByRole("alert");
  older.focus();
  fireEvent.click(older);
  await waitFor(() => {
    expect(
      document.querySelectorAll(".discount-timeline > li").length,
    ).toBeGreaterThan(20);
  });
  // A full page: the button stays, and so does focus.
  expect(older).toBeInTheDocument();
  expect(older).toHaveFocus();
});

it.each([
  ["live", {}],
  ["scheduled", { phase: "scheduled" }],
] as const)(
  "keeps focus in the status actions, off the opposite action, after Pause on a %s rule (#637)",
  async (_, overrides) => {
    const shown = rule(overrides);
    serveRecord(shown);
    vi.mocked(post).mockImplementation((path: string) =>
      Promise.resolve(
        path.endsWith("/preview")
          ? preview()
          : rule({ status: "paused", version: 4 }),
      ),
    );
    open(`/admin/discounts/${shown.id}`);
    const pause = await screen.findByRole("button", { name: "Pause" });
    pause.focus();
    fireEvent.click(pause);
    expect(await screen.findByText("Discount paused.")).toBeVisible();
    expect(
      screen.getByRole("group", { name: "Discount status actions" }),
    ).toHaveFocus();
  },
);

it("keeps focus on End now while ending and then moves it to the status actions (#637)", async () => {
  serveRecord();
  let finish: (value: unknown) => void = () => undefined;
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  open(`/admin/discounts/${rule().id}`);
  const opener = await screen.findByRole("button", { name: "End now" });
  opener.focus();
  fireEvent.click(opener);
  fireEvent.click(
    within(
      screen.getByRole("dialog", {
        name: "End \u2068Autumn boost sale\u2069 now?",
      }),
    ).getByRole("button", { name: "End now" }),
  );
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  const ending = screen.getByRole("button", { name: "Ending…" });
  expect(ending).toHaveAttribute("aria-busy", "true");
  expect(ending).not.toBeDisabled();
  expect(ending).toHaveFocus();
  finish(rule({ version: 4, status: "ended" }));
  expect(await screen.findByText("Discount ended.")).toBeVisible();
  expect(
    screen.getByRole("group", { name: "Discount status actions" }),
  ).toHaveFocus();
});

// Both actions send a preview or a save first, and the change second.
it.each([
  ["Start now", "from its status actions"],
  ["Start discount", "from the editor"],
])(
  "does not finish %s (%s) as an administrator who signed in meanwhile (#862)",
  async (name) => {
    const scheduled =
      name === "Start now"
        ? rule({
            phase: "scheduled",
            definition: { ...rule().definition, starts_at: iso(2) },
          })
        : rule({ status: "draft", phase: "scheduled" });
    const shown = (id: string) =>
      showUser({
        portal: "admin",
        id,
        refused: () => {},
        started: () => {},
      });
    document.body.dataset.portal = "admin";
    let leave = () => {};
    onTestFinished(() => {
      delete document.body.dataset.portal;
      leave();
      vi.unstubAllGlobals();
    });
    let pressed = false;
    const live = await liveSession("admin", (url) => {
      if (url.endsWith("/preview")) {
        // Someone else signs in, and the page has already switched to them.
        if (pressed) {
          live.id = "second-person";
          leave();
          leave = shown("second-person");
        }
        return preview({ preview_hash: "hash" });
      }
      if (url.includes("/history")) return { revisions: [] };
      if (url.includes("/catalog/games"))
        return { games: [{ id: gameID, name: "Mobile Legends" }], next: "" };
      if (url.includes("/targets")) return { items: [shopView], next: "" };
      return scheduled;
    });
    leave = shown("first-person");
    open(`/admin/discounts/${scheduled.id}`);
    const button = await screen.findByRole("button", { name });
    await waitFor(() => {
      expect(button).toBeEnabled();
    });
    pressed = true;
    fireEvent.click(button);
    expect(
      (
        await screen.findAllByText(
          "You’re now signed in as someone else, so this was not sent. Check who is signed in before you continue.",
        )
      )[0],
    ).toBeVisible();
    expect(live.writes.some((write) => write.endsWith("/activate"))).toBe(
      false,
    );
  },
);
