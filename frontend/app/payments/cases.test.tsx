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
