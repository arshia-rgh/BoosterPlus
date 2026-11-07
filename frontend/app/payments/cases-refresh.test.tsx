import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { get, post } from "../identity/api";
import type { Detail } from "../orders/model";
import Cases from "./cases";
import "../../tests/dialog";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("./refunds", () => ({ default: () => null }));
afterEach(() => {
  vi.clearAllMocks();
  delete document.body.dataset.portal;
});

const detail = {
  order: { id: "order", version: 1 },
  contract: { id: "contract" },
} as Detail;
const initialCase = {
  id: "case-one",
  order_id: "order",
  kind: "cancellation",
  state: "open",
  version: 2,
  outcome: "",
  appeals: 0,
  appeal_until: null as string | null,
  policy: null,
  created_at: "2026-11-03T10:00:00Z",
  updated_at: "2026-11-03T11:00:00Z",
};
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

it.each([false, true])(
  "refreshes retained case details without losing the draft or posting an older version (admin=%s)",
  async (admin) => {
    document.body.dataset.portal = admin ? "admin" : "customer";
    const prefix = admin ? "/admin" : "";
    let listed = initialCase;
    let loaded = { case: initialCase, events: [], next: 0 };
    let pending: ReturnType<typeof deferred<typeof loaded>> | null = null;
    const detailReads = vi.fn();
    vi.mocked(get).mockImplementation((path) => {
      if (path === `${prefix}/orders/order/cases`)
        return Promise.resolve({ cases: [listed] });
      if (path === `${prefix}/cases/case-one?after=0`) {
        detailReads();
        return pending?.promise ?? Promise.resolve(loaded);
      }
      if (path === `${prefix}/orders/order/refunds`)
        return Promise.resolve({ transfers: [] });
      if (path.startsWith("/admin/finance/booster-earnings?"))
        return Promise.resolve({ earnings: [], next: "" });
      throw new Error(`Unexpected case read: ${path}`);
    });
    vi.mocked(post).mockResolvedValue(initialCase);
    render(
      <Cases detail={detail} admin={admin} owner={false} changed={vi.fn()} />,
    );
    const summary = await screen.findByRole("region", {
      name: admin ? "Selected service case" : "Active service case",
    });
    await waitFor(() => {
      expect(detailReads).toHaveBeenCalledTimes(1);
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: admin ? "Review case" : "Open case",
      }),
    );
    let fieldName = admin ? "Message to the customer" : "Your reply";
    await waitFor(() => expect(screen.getByLabelText(fieldName)).toBeEnabled());
    fireEvent.change(screen.getByLabelText(fieldName), {
      target: { value: "Keep this reply while the resolution is refreshed." },
    });
    if (admin)
      fireEvent.change(
        screen.getByLabelText("Staff note (only staff see this)"),
        {
          target: { value: "Keep this private review rationale too." },
        },
      );
    const close = () =>
      fireEvent.click(
        screen.getByRole("button", {
          name: admin ? "Close case review" : "Close form",
        }),
      );
    close();

    listed = {
      ...initialCase,
      version: 3,
      state: "decided",
      outcome: "cancel",
      appeal_until: new Date(Date.now() + 86400000).toISOString(),
    };
    pending = deferred<typeof loaded>();
    const readsBeforeRefresh = detailReads.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() =>
      expect(
        within(summary).getByText(admin ? "Decision sent" : "Your turn"),
      ).toBeVisible(),
    );
    expect(detailReads).toHaveBeenCalledTimes(readsBeforeRefresh);
    fireEvent.click(
      screen.getByRole("button", {
        name: admin ? "Review case" : "See decision",
      }),
    );
    await waitFor(() => {
      expect(detailReads).toHaveBeenCalledTimes(readsBeforeRefresh + 1);
    });
    expect(screen.getByLabelText(fieldName)).toHaveValue(
      "Keep this reply while the resolution is refreshed.",
    );
    expect(screen.getByLabelText(fieldName)).toBeDisabled();
    // The stale read still shows the older open case, so nothing is sent.
    fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
    expect(post).not.toHaveBeenCalled();
    loaded = { ...loaded, case: listed };
    const response = pending;
    pending = null;
    await act(async () => {
      response.resolve(loaded);
      await response.promise;
    });
    // In the decided state the customer's draft is kept as the appeal reason.
    if (!admin) fieldName = "Why you're appealing";
    await waitFor(() => expect(screen.getByLabelText(fieldName)).toBeEnabled());
    expect(screen.getByLabelText(fieldName)).toHaveValue(
      "Keep this reply while the resolution is refreshed.",
    );
    if (admin)
      expect(
        screen.getByLabelText("Staff note (only staff see this)"),
      ).toHaveValue("Keep this private review rationale too.");

    if (admin) {
      // A parent refresh must also invalidate an already open review. Even a
      // completed but older detail response cannot authorize a stale decision.
      listed = { ...listed, version: 4 };
      pending = deferred<typeof loaded>();
      const readsBeforeOpenRefresh = detailReads.mock.calls.length;
      fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
      await waitFor(() => {
        expect(detailReads).toHaveBeenCalledTimes(readsBeforeOpenRefresh + 1);
      });
      const older = pending;
      pending = null;
      await act(async () => {
        older.resolve(loaded);
        await older.promise;
      });
      expect(screen.getByLabelText(fieldName)).toBeDisabled();
      fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
      expect(post).not.toHaveBeenCalled();
      loaded = { ...loaded, case: listed };
    }

    // A repeat review must read again even when the list version is unchanged.
    close();
    pending = deferred<typeof loaded>();
    const readsBeforeReopen = detailReads.mock.calls.length;
    fireEvent.click(
      screen.getByRole("button", {
        name: admin ? "Review case" : "See decision",
      }),
    );
    await waitFor(() => {
      expect(detailReads).toHaveBeenCalledTimes(readsBeforeReopen + 1);
    });
    expect(screen.getByLabelText(fieldName)).toBeDisabled();
    const reopened = pending;
    pending = null;
    await act(async () => {
      reopened.resolve(loaded);
      await reopened.promise;
    });
    const action = screen.getByRole("button", {
      name: admin ? "Send reply" : "Accept",
    });
    await waitFor(() => expect(action).toBeEnabled());
    fireEvent.click(action);
    await waitFor(() => {
      expect(post).toHaveBeenCalledTimes(1);
    });
    expect(post).toHaveBeenCalledWith(
      `${prefix}/cases/case-one/${admin ? "reply" : "accept"}`,
      expect.objectContaining({
        version: listed.version,
        // Accepting needs no typed note; the appeal draft is not sent.
        note: admin ? "Keep this reply while the resolution is refreshed." : "",
        ...(admin
          ? { internal_rationale: "Keep this private review rationale too." }
          : {}),
      }),
      expect.anything(),
    );
  },
);
