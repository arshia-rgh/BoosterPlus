import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, get, post } from "../identity/api";
import { SellerSettlementReview } from "./seller-settlement";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  delete document.body.dataset.portal;
});

const settlement = {
  required: true,
  decision_id: "",
  decision: "",
  original_minor: "9000",
  payable_minor: "9000",
  decided_at: null,
};
const transfer = {
  id: "payout",
  order_id: "order",
  case_id: "",
  receipt_id: "",
  kind: "seller_payout",
  beneficiary_id: "seller",
  currency: "usd",
  network: "wallet",
  amount: "90.00",
  terms: "Accepted seller agreement remains unchanged.",
  state: "recipient_pending",
  issue: "",
  version: 3,
  recipient: { address: "", memo: "" },
  recipient_at: null,
  approved_at: null,
  created_at: "2026-11-03T00:00:00Z",
  updated_at: "2026-11-03T00:00:00Z",
  seller_settlement: settlement,
};
const evidence = {
  ...settlement,
  beneficiary: { id: "seller", display_name: "Reviewed seller" },
  transfer_id: "payout",
  seller_offer_id: "offer",
  transfer_version: 3,
  refunded_minor: "1234",
  review_token: "review-one",
  may_decide: true,
  history: [],
};
const labels = [
  "Decision reason (staff only)",
  "Accepted agreement basis (staff only)",
  "Evidence and references (staff only)",
  "Seller response or opportunity to respond (staff only)",
] as const;
function deferred() {
  let resolve!: (value: typeof evidence) => void;
  let reject!: (cause: unknown) => void;
  const promise = new Promise<typeof evidence>((done, failed) => {
    resolve = done;
    reject = failed;
  });
  return { promise, resolve, reject };
}
function fillDecision() {
  fireEvent.change(screen.getByLabelText("Settlement decision"), {
    target: { value: "reduce" },
  });
  fireEvent.change(screen.getByLabelText("Reviewed payable amount (USD)"), {
    target: { value: "75.00" },
  });
  for (const label of labels)
    fireEvent.change(screen.getByLabelText(label), {
      target: { value: `Reviewed exact details for ${label}.` },
    });
  fireEvent.click(
    screen.getByLabelText(
      /I reviewed the accepted terms, evidence, seller response/,
    ),
  );
}
function setup() {
  document.body.dataset.portal = "admin";
  let loaded = evidence;
  let pending: ReturnType<typeof deferred> | null = null;
  let current = transfer;
  let visible = true;
  let refreshing = false;
  vi.mocked(get).mockImplementation((path) => {
    if (path !== "/admin/finance/seller-settlements/payout")
      throw new Error(`Unexpected settlement read: ${path}`);
    return pending?.promise ?? Promise.resolve(loaded);
  });
  vi.mocked(post).mockResolvedValue(evidence);
  const reload = vi.fn();
  const tree = () => (
    <MemoryRouter>
      <div hidden={!visible}>
        <SellerSettlementReview
          transfer={current}
          reload={reload}
          refreshing={refreshing}
          visible={visible}
        />
      </div>
    </MemoryRouter>
  );
  const view = render(tree());
  return {
    reload,
    hold() {
      const response = deferred();
      pending = response;
      return {
        resolve(value = evidence) {
          loaded = value;
          pending = null;
          act(() => {
            response.resolve(value);
          });
        },
        reject(cause: unknown) {
          pending = null;
          act(() => {
            response.reject(cause);
          });
        },
      };
    },
    transferVersion(version: number) {
      current = { ...current, version };
      view.rerender(tree());
    },
    visible(value: boolean) {
      visible = value;
      view.rerender(tree());
    },
    refreshing(value: boolean) {
      refreshing = value;
      view.rerender(tree());
    },
  };
}
async function openReview() {
  fireEvent.click(
    screen.getByRole("button", { name: "Review seller settlement" }),
  );
  await waitFor(() =>
    expect(screen.getByLabelText("Settlement decision")).toBeEnabled(),
  );
}

it.each(["settlement", "payout"])(
  "refreshes a retained %s review before allowing a decision and preserves its same-token draft",
  async (level) => {
    const rig = setup();
    await openReview();
    fillDecision();
    const submit = screen.getByRole("button", {
      name: "Record settlement decision",
    });
    const reads = vi.mocked(get).mock.calls.length;
    if (level === "settlement")
      fireEvent.click(
        screen.getByRole("button", { name: "Close settlement review" }),
      );
    else rig.visible(false);
    expect(submit).toBeDisabled();
    fireEvent.click(submit);
    expect(post).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledTimes(reads);

    const response = rig.hold();
    if (level === "settlement")
      fireEvent.click(
        screen.getByRole("button", { name: "Review seller settlement" }),
      );
    else rig.visible(true);
    await waitFor(() => {
      expect(get).toHaveBeenCalledTimes(reads + 1);
    });
    expect(submit).toBeDisabled();
    fireEvent.click(submit);
    expect(post).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Reviewed payable amount (USD)")).toHaveValue(
      "75.00",
    );
    for (const label of labels)
      expect(screen.getByLabelText(label)).toHaveValue(
        `Reviewed exact details for ${label}.`,
      );
    response.resolve();
    await waitFor(() => {
      expect(submit).toBeEnabled();
    });
    fireEvent.click(submit);
    await waitFor(() => {
      expect(post).toHaveBeenCalledTimes(1);
    });
    expect(post).toHaveBeenCalledWith(
      "/admin/finance/seller-settlements/payout",
      expect.objectContaining({
        review_token: "review-one",
        decision: "reduce",
        payable_minor: "7500",
        reason: "Reviewed exact details for Decision reason (staff only).",
        basis:
          "Reviewed exact details for Accepted agreement basis (staff only).",
        evidence:
          "Reviewed exact details for Evidence and references (staff only).",
        seller_response:
          "Reviewed exact details for Seller response or opportunity to respond (staff only).",
      }),
      expect.anything(),
    );
    expect(vi.mocked(post).mock.calls[0]?.[1]).toHaveProperty(
      "request_key",
      expect.any(String),
    );
    await waitFor(() => {
      expect(rig.reload).toHaveBeenCalledTimes(1);
      expect(screen.getByLabelText("Settlement decision")).toBeEnabled();
    });
  },
);

it("answers an unticked decision at the box, and gives way to the phone note", async () => {
  setup();
  await openReview();
  fillDecision();
  const box = screen.getByLabelText(
    /I reviewed the accepted terms, evidence, seller response/,
  );
  const submit = screen.getByRole("button", {
    name: "Record settlement decision",
  });
  fireEvent.click(box);
  expect(box).not.toBeChecked();
  fireEvent.click(submit);
  expect(box).toHaveAccessibleDescription("Tick this box to continue.");
  expect(box).toBeInvalid();
  await waitFor(() => {
    expect(box).toHaveFocus();
  });
  // Named once, at the box: no summary repeats it.
  expect(screen.getAllByText("Tick this box to continue.")).toHaveLength(1);
  expect(post).not.toHaveBeenCalled();
  // Below 768 px shell.css hides the form and shows the note (R-088).
  const form = submit.closest("fieldset");
  expect(form).toHaveAttribute("data-edit-entry");
  expect(form?.previousElementSibling).toHaveTextContent(
    "Editing needs a larger screen.",
  );
  for (const amount of document.querySelectorAll(".money"))
    expect(amount.textContent).toMatch(/^USD\u00a0[\d,]+\.\d{2}$/);
  expect(document.querySelectorAll(".money").length).toBeGreaterThanOrEqual(4);
});

it("blocks older evidence after a parent refresh, retains a failed-read draft, and requires consent for a changed review token", async () => {
  const rig = setup();
  await openReview();
  fillDecision();
  const reads = vi.mocked(get).mock.calls.length;
  const oldResponse = rig.hold();
  rig.transferVersion(4);
  await waitFor(() => {
    expect(get).toHaveBeenCalledTimes(reads + 1);
  });
  oldResponse.resolve();
  await waitFor(() =>
    expect(
      screen.queryByText("Loading the current settlement evidence…"),
    ).not.toBeInTheDocument(),
  );
  const submit = screen.getByRole("button", {
    name: "Record settlement decision",
  });
  expect(submit).toBeDisabled();
  fireEvent.click(submit);
  expect(post).not.toHaveBeenCalled();

  const failed = rig.hold();
  fireEvent.click(
    screen.getByRole("button", { name: "Refresh settlement evidence" }),
  );
  failed.reject(new Error("Settlement evidence unavailable"));
  await screen.findByText(/Your settlement draft is kept/);
  expect(screen.getByLabelText("Reviewed payable amount (USD)")).toHaveValue(
    "75.00",
  );
  expect(screen.getByLabelText(labels[0])).toHaveValue(
    `Reviewed exact details for ${labels[0]}.`,
  );
  expect(submit).toBeDisabled();
  fireEvent.click(submit);
  expect(post).not.toHaveBeenCalled();

  const currentResponse = rig.hold();
  fireEvent.click(
    screen.getByRole("button", { name: "Refresh settlement evidence" }),
  );
  currentResponse.resolve({
    ...evidence,
    transfer_version: 4,
    review_token: "review-two",
  });
  await waitFor(() =>
    expect(screen.getByLabelText("Settlement decision")).toBeEnabled(),
  );
  expect(screen.getByLabelText("Settlement decision")).toHaveValue("preserve");
  for (const label of labels)
    expect(screen.getByLabelText(label)).toHaveValue("");
  expect(
    screen.getByLabelText(
      /I reviewed the accepted terms, evidence, seller response/,
    ),
  ).not.toBeChecked();
  fireEvent.click(
    screen.getByRole("button", { name: "Record settlement decision" }),
  );
  expect(
    screen.getByLabelText(
      /I reviewed the accepted terms, evidence, seller response/,
    ),
  ).toHaveAccessibleDescription("Tick this box to continue.");
  expect(post).not.toHaveBeenCalled();
  fillDecision();
  fireEvent.click(
    screen.getByRole("button", { name: "Record settlement decision" }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(1);
  });
  expect(vi.mocked(post).mock.calls[0]?.[1]).toMatchObject({
    review_token: "review-two",
    payable_minor: "7500",
  });
  await waitFor(() => {
    expect(rig.reload).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Settlement decision")).toBeEnabled();
  });
});

it("refreshes after a same-version parent reload and clears retained private evidence and draft on denied access", async () => {
  const rig = setup();
  await openReview();
  fillDecision();
  const reads = vi.mocked(get).mock.calls.length;
  rig.refreshing(true);
  expect(
    screen.getByRole("button", { name: "Record settlement decision" }),
  ).toBeDisabled();
  const response = rig.hold();
  rig.refreshing(false);
  await waitFor(() => {
    expect(get).toHaveBeenCalledTimes(reads + 1);
  });
  const denied = new APIError("Access denied");
  denied.status = 403;
  denied.code = "permission_denied";
  response.reject(denied);
  await waitFor(() =>
    expect(
      screen.queryByLabelText("Settlement decision"),
    ).not.toBeInTheDocument(),
  );
  expect(
    screen.queryByRole("link", { name: /Reviewed seller/ }),
  ).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
  const recovered = rig.hold();
  fireEvent.click(
    screen.getByRole("button", { name: "Refresh settlement evidence" }),
  );
  recovered.resolve();
  await waitFor(() =>
    expect(screen.getByLabelText("Settlement decision")).toBeEnabled(),
  );
  for (const label of labels)
    expect(screen.getByLabelText(label)).toHaveValue("");
  expect(
    screen.getByLabelText(
      /I reviewed the accepted terms, evidence, seller response/,
    ),
  ).not.toBeChecked();
});
