import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { APIError, get, post, sessionSchema } from "../identity/api";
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
function open(path: string, role: "administrator" | "owner" = "administrator") {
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
      <RouterProvider router={router} />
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
  expect(screen.getByText("1–50%. Above 50% needs the owner.")).toBeVisible();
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
  fireEvent.click(screen.getByRole("radio", { name: "Shop" }));
  expect(
    screen.getByText("Shop: manual and supplier shop products."),
  ).toBeVisible();
  expect(await screen.findByText("Weekly Diamond Pass")).toBeVisible();
  const previewPanel = await screen.findByRole(
    "region",
    { name: "Price preview" },
    { timeout: 2000 },
  );
  await within(previewPanel).findByText("Lower price");
  expect(previewPanel).toHaveTextContent(
    "The lowest eligible price applies, with one discount per item.",
  );
  expect(previewPanel).toHaveTextContent("Also covered by 1 offer");
  expect(previewPanel).toHaveTextContent("Limited by supplier cost");
  expect(previewPanel).toHaveTextContent(
    "Better offer: Weekend shop · 25% off",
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
  fireEvent.click(screen.getByText(/^Change schedule/));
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
    await screen.findByRole("heading", { level: 2, name: "Autumn boost sale" }),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "Pause" })).toBeEnabled();
  expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  fireEvent.click(await screen.findByText("Activity"));
  expect(await screen.findByText("Discount: 10% → 15%")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Discount"), {
    target: { value: "20" },
  });
  expect(
    screen.getByText(
      "New purchases use these prices. Existing orders keep their agreed price.",
    ),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "Pause" })).toBeDisabled();
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("Changes saved.")).toBeVisible();
  const [, previewBody] = calls("/admin/discounts/preview").at(-1) ?? [];
  expect(previewBody).toMatchObject({ discount_id: rule().id, version: 3 });
  expect(calls(`/admin/discounts/${rule().id}/save`)[0]?.[1]).toMatchObject({
    version: 3,
    preview_hash: "hash-live",
    definition: { percent: 20, starts_at: current.definition.starts_at },
  });
  expect(screen.getByLabelText("Discount")).toHaveValue("20");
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
    name: "End Autumn boost sale now?",
  });
  expect(confirm).toHaveTextContent(
    "End Autumn boost sale now?This discount stops applying to new purchases. Other eligible discounts still apply. Orders already placed keep their price.",
  );
  fireEvent.click(
    within(confirm).getByRole("button", { name: "Keep it running" }),
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "End now" }));
  fireEvent.click(
    within(
      screen.getByRole("dialog", { name: "End Autumn boost sale now?" }),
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
