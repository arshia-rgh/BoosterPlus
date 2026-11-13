import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { command } from "../identity/api";
import { useResource } from "../orders/resource";
import { AlertDirectory, MediaDirectory } from "./directories";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  command: vi.fn(),
}));
const show = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "showModal",
);
const hide = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "close",
);
beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = false;
    },
  });
});
afterAll(() => {
  if (show)
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", show);
  if (hide) Object.defineProperty(HTMLDialogElement.prototype, "close", hide);
});
afterEach(() => vi.clearAllMocks());

function Query() {
  return <output aria-label="Query">{useLocation().search}</output>;
}
const file = {
  id: "aaaaaaaa-0000-4000-8000-000000000001",
  user_id: "user-1",
  conversation_id: "",
  order_id: "order-1",
  state: "queued",
  bound: false,
  size: 2048,
  content_type: "image/png",
  created_at: "2026-11-01T10:00:00Z",
  expires_at: "2026-11-02T10:00:00Z",
  purged_at: null,
};

it("lists media as table rows whose one link opens the file record in the URL", async () => {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: { files: [file], next: "" },
    error: null,
    loading: false,
    reload,
  });
  vi.mocked(command).mockResolvedValue(undefined);
  render(
    <MemoryRouter initialEntries={["/admin/media?state=queued"]}>
      <MediaDirectory />
      <Query />
    </MemoryRouter>,
  );
  const table = screen.getByRole("region", { name: "Media files" });
  const row = within(table).getAllByRole("row")[1];
  if (!row) throw new Error("Missing media row");
  // One link per row; the source order is in the row's actions menu.
  expect(within(row).getAllByRole("link")).toHaveLength(1);
  fireEvent.click(
    within(row).getByRole("button", { name: "Actions for File aaaaaaaa" }),
  );
  expect(
    within(row).getByRole("link", { name: "View source order" }),
  ).toHaveAttribute("href", "/admin/orders/order-1?section=request");
  fireEvent.click(within(row).getByRole("link", { name: "File aaaaaaaa" }));
  expect(screen.getByLabelText("Query")).toHaveTextContent(
    `?state=queued&file=${file.id}`,
  );
  const dialog = await screen.findByRole("dialog", { name: "File aaaaaaaa" });
  expect(
    within(dialog).getByText("2,048 bytes", { exact: false }),
  ).toBeVisible();
  const remove = within(dialog).getByRole("button", {
    name: "Remove unattached upload",
  });
  fireEvent.click(within(dialog).getByRole("checkbox"));
  fireEvent.submit(remove.closest("form") ?? remove);
  await waitFor(() => {
    expect(command).toHaveBeenCalledWith(`/admin/media/${file.id}/remove`, {});
  });
  expect(reload).toHaveBeenCalled();
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Close File aaaaaaaa" }),
  );
  expect(screen.getByLabelText("Query")).toHaveTextContent("?state=queued");
  expect(screen.getByLabelText("Query")).not.toHaveTextContent("file=");
});

it("says so when the URL names a file that is not on this page", () => {
  vi.mocked(useResource).mockReturnValue({
    data: { files: [], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter initialEntries={["/admin/media?file=missing-file"]}>
      <MediaDirectory />
    </MemoryRouter>,
  );
  expect(
    screen.getByText(/This file is not on the current page/),
  ).toBeInTheDocument();
  expect(screen.getByText("No matching media")).toBeInTheDocument();
});

it("suppresses an alert from its record view, then closes it and reports on the list", async () => {
  const reload = vi.fn();
  const subscription = {
    subscription: {
      id: "sub-1",
      version: 3,
      state: "active",
      slug: "mlbb",
      package: "pack",
      variant: "v",
      label: "Weekly pass, Global",
      available: false,
      updated_at: "2026-11-01T10:00:00Z",
    },
    user_id: "customer-1",
    consent_version: "c1",
    suppression_reason: "",
    delivery_state: "sent",
    last_sent_at: null,
  };
  vi.mocked(useResource).mockReturnValue({
    data: { subscriptions: [subscription], next: "" },
    error: null,
    loading: false,
    reload,
  });
  vi.mocked(command).mockResolvedValue(undefined);
  render(
    <MemoryRouter initialEntries={["/admin/alerts?subscription=sub-1"]}>
      <AlertDirectory />
      <Query />
    </MemoryRouter>,
  );
  const dialog = await screen.findByRole("dialog", {
    name: "Weekly pass, Global",
  });
  fireEvent.click(
    within(dialog).getByLabelText(
      "Stop future deliveries for this subscription",
    ),
  );
  const submit = within(dialog).getByRole("button", {
    name: "Suppress availability emails",
  });
  fireEvent.submit(submit.closest("form") ?? submit);
  await waitFor(() => {
    expect(command).toHaveBeenCalledWith("/admin/availability/sub-1/suppress", {
      version: 3,
    });
  });
  expect(reload).toHaveBeenCalled();
  await waitFor(() => {
    expect(screen.getByLabelText("Query")).toBeEmptyDOMElement();
  });
  expect(
    screen.getByText("Future deliveries stopped for Weekly pass, Global."),
  ).toHaveAttribute("role", "status");
});
