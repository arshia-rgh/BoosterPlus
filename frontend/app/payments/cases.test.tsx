import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import type { Detail } from "../orders/model";
import Cases from "./cases";
import "../../tests/dialog";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("./refunds", () => ({ default: () => null }));
afterEach(() => vi.clearAllMocks());
// These are the only fields consumed by an empty customer case list.
const detail = {
  order: { id: "order", version: 1 },
  contract: { id: "contract" },
} as Detail;
it("reveals the invalid case field, retains the draft and does not open a case", async () => {
  vi.mocked(useResource).mockReturnValue({
    data: { cases: [] },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  render(
    <Cases detail={detail} admin={false} owner={false} changed={vi.fn()} />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Request a service review" }),
  );
  const field = screen.getByLabelText("Describe your case");
  fireEvent.change(field, { target: { value: "short" } });
  fireEvent.click(screen.getByRole("button", { name: "Open service case" }));
  await waitFor(() => expect(field).toHaveFocus());
  expect(field).toHaveValue("short");
  expect(field).toHaveAttribute("aria-invalid", "true");
  expect(field).toHaveAccessibleDescription(/10–2,000 characters/);
  expect(post).not.toHaveBeenCalled();
});

it("prioritizes an active case, retains its reply draft across close and keeps history on demand", () => {
  const record = {
    id: "case-one",
    order_id: "order",
    kind: "dispute",
    state: "awaiting_customer",
    version: 2,
    outcome: "",
    appeals: 0,
    appeal_until: null,
    policy: null,
    created_at: "2026-11-03T10:00:00Z",
    updated_at: "2026-11-03T11:00:00Z",
  };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("/cases/case-one")
      ? {
          case: record,
          events: [
            {
              id: "event-one",
              role: "staff",
              action: "reply",
              note: "Please describe the access issue.",
              created_at: "2026-11-03T11:00:00Z",
            },
          ],
          next: 0,
        }
      : { cases: [record] },
    loading: false,
    error: null,
    reload: vi.fn(),
  }));
  render(
    <Cases detail={detail} admin={false} owner={false} changed={vi.fn()} />,
  );
  expect(
    screen.getByRole("region", { name: "Active service case" }),
  ).toHaveTextContent("Your reply is needed");
  expect(
    screen.queryByRole("button", { name: "Request a service review" }),
  ).not.toBeInTheDocument();
  const trigger = screen.getByRole("button", { name: "View case & reply" });
  trigger.focus();
  fireEvent.click(trigger);
  expect(
    screen.getByRole("dialog", { name: "Service case · Your reply is needed" }),
  ).toBeVisible();
  expect(
    screen.getByText("Please describe the access issue."),
  ).not.toBeVisible();
  fireEvent.click(screen.getByText("Case updates · 1 shown"));
  expect(screen.getByText("Please describe the access issue.")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Case message"), {
    target: { value: "Retain my detailed reply." },
  });
  fireEvent.click(
    screen.getByRole("button", {
      name: "Close Service case · Your reply is needed",
    }),
  );
  expect(trigger).toHaveFocus();
  fireEvent.click(trigger);
  expect(screen.getByLabelText("Case message")).toHaveValue(
    "Retain my detailed reply.",
  );
  expect(post).not.toHaveBeenCalled();
});

it("keeps staff replies inline, retains drafts on close, and guards a case switch without requiring rationale for replies", async () => {
  const one = {
    id: "case-one",
    order_id: "order",
    kind: "dispute",
    state: "open",
    version: 2,
    outcome: "",
    appeals: 0,
    appeal_until: null,
    policy: null,
    created_at: "2026-11-03T10:00:00Z",
    updated_at: "2026-11-03T11:00:00Z",
  };
  const two = { ...one, id: "case-two", state: "closed" };
  const firstDetail = { case: one, events: [], next: 0 },
    secondDetail = { case: two, events: [], next: 0 },
    list = { cases: [one, two] };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("/cases/case-")
      ? path.includes("case-one")
        ? firstDetail
        : secondDetail
      : list,
    loading: false,
    error: null,
    reload: vi.fn(),
  }));
  vi.mocked(post).mockResolvedValue(one);
  render(<Cases detail={detail} admin owner={false} changed={vi.fn()} />);
  expect(screen.getByLabelText("Customer explanation")).not.toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Review case" }));
  expect(screen.getByLabelText("Customer explanation")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Customer explanation"), {
    target: { value: "Retain this detailed staff reply." },
  });
  fireEvent.click(screen.getByRole("button", { name: "Close case review" }));
  fireEvent.click(screen.getByRole("button", { name: "Review case" }));
  expect(screen.getByLabelText("Customer explanation")).toHaveValue(
    "Retain this detailed staff reply.",
  );
  fireEvent.change(screen.getByLabelText("Service case"), {
    target: { value: "case-two" },
  });
  expect(
    screen.getByRole("dialog", { name: "Keep your case draft?" }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Stay on this case" }));
  expect(screen.getByLabelText("Service case")).toHaveValue("case-one");
  fireEvent.click(screen.getByRole("button", { name: "Send case reply" }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(1);
  });
  expect(post).toHaveBeenCalledWith(
    "/admin/cases/case-one/reply",
    expect.objectContaining({
      note: "Retain this detailed staff reply.",
      internal_rationale: "",
      version: 2,
    }),
    expect.anything(),
  );
  await waitFor(() => {
    expect(screen.getByLabelText("Customer explanation")).toHaveValue("");
  });
});

it("retains a staff reply through case-list and case-detail refresh failures without allowing a stale decision", async () => {
  const record = {
    id: "case-one",
    order_id: "order",
    kind: "dispute",
    state: "open",
    version: 2,
    outcome: "",
    appeals: 0,
    appeal_until: null,
    policy: null,
    created_at: "2026-11-03T10:00:00Z",
    updated_at: "2026-11-03T11:00:00Z",
  };
  let failed = false;
  const caseDetail = { case: record, events: [], next: 0 },
    list = { cases: [record] };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: failed ? null : path.includes("/cases/case-one") ? caseDetail : list,
    loading: false,
    error: failed ? new Error("Read unavailable") : null,
    reload: vi.fn(),
  }));
  const view = render(
    <Cases detail={detail} admin owner={false} changed={vi.fn()} />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Review case" }));
  fireEvent.change(screen.getByLabelText("Customer explanation"), {
    target: { value: "Retain this case reply through refresh failure." },
  });
  failed = true;
  view.rerender(
    <Cases detail={detail} admin owner={false} changed={vi.fn()} />,
  );
  expect(screen.getByLabelText("Customer explanation")).toHaveValue(
    "Retain this case reply through refresh failure.",
  );
  expect(screen.getByLabelText("Customer explanation")).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Propose case decision" }),
  ).toBeDisabled();
  failed = false;
  view.rerender(
    <Cases detail={detail} admin owner={false} changed={vi.fn()} />,
  );
  await waitFor(() => {
    expect(screen.getByLabelText("Customer explanation")).toBeEnabled();
  });
  expect(screen.getByLabelText("Customer explanation")).toHaveValue(
    "Retain this case reply through refresh failure.",
  );
  expect(post).not.toHaveBeenCalled();
});
