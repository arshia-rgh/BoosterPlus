import "../../tests/dialog";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fixtureDefaults } from "../../tests/fixtures/seller-offer/data";
import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";
import { APIError, get, post } from "../identity/api";
import type { Offer, SellerTerms } from "../resale/model";
import { ProposeAgreement, StaffAgreement } from "./admin-agreement";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
const terms: SellerTerms = {
  ...fixtureDefaults.seller_consignment,
  currency: "usd",
  network: "wallet",
  amount: "216.000000",
  payout_delay_hours: 24,
  payout_deadline_hours: 48,
  commission: {
    version: "account_commission_v1",
    base_minor: "24000",
    fee_minor: "2400",
    net_minor: "21600",
    rate: "1",
    rate_source: "PLAYORA USD wallet",
    quoted_at: "2026-12-01T00:00:00Z",
    net_amount: "216.000000",
  },
};
const offer = (change: Partial<Offer> = {}): Offer => ({
  id: "offer",
  submission_id: "submission",
  version: 3,
  state: "offered",
  terms,
  expires_at: "2099-01-01T00:00:00Z",
  accepted_at: null,
  control_verified_at: null,
  created_at: "2026-12-02T00:00:00Z",
  ...change,
});
beforeEach(() => {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.endsWith("account-agreement-defaults")
        ? fixtureDefaults
        : { events: [] },
    ),
  );
});
afterEach(() => vi.resetAllMocks());

function agreement(value: Offer, owner = true, earlier: Offer[] = []) {
  const withdrawn = vi.fn();
  render(
    <MemoryRouter>
      <StaffAgreement
        offer={value}
        earlier={earlier}
        owner={owner}
        withdrawn={withdrawn}
      />
    </MemoryRouter>,
  );
  return withdrawn;
}
const readTerms = () =>
  fireEvent.click(screen.getByRole("button", { name: "Read full terms" }));
const fact = (name: string) =>
  screen.getByText(name, { selector: "dt" }).nextElementSibling;

it("shows staff every exact figure and term the seller was sent", () => {
  agreement(offer());
  expect(screen.getByText("Waiting for the seller")).toBeVisible();
  expect(fact("USD base price")).toHaveTextContent("USD 240.00");
  expect(fact("Seller commission (10%)")).toHaveTextContent("− USD 24.00");
  expect(fact("Seller receives")).toHaveTextContent("USD 216.00");
  expect(fact("Payment arrangement")).toHaveTextContent(
    "Pay after buyer delivery and initial inspection",
  );
  expect(fact("Payout delay")).toHaveTextContent("24 hours after eligibility");
  expect(fact("Payout target")).toHaveTextContent("48 hours after eligibility");
  // Closed at first, so the messages below stay near.
  expect(screen.queryByText(terms.proceeds_basis)).toBeNull();
  readTerms();
  expect(screen.getByText(terms.proceeds_basis)).toBeVisible();
  expect(screen.getByText(/we aim to start the seller’s payout/)).toBeVisible();
});

it.each([
  ["consignment", null, /the buyer has acknowledged delivery/],
  ["buy_first", null, /received the account details securely/],
  ["buy_first", "2026-01-01T08:00:00Z", /recorded handover milestone/],
] as const)(
  "names what starts the payout of a %s agreement (%s)",
  (model, control_verified_at, trigger) => {
    agreement(offer({ terms: { ...terms, model }, control_verified_at }));
    readTerms();
    expect(screen.getByText(trigger)).toBeVisible();
  },
);

it("keeps an accepted agreement on its own terms, with nothing to withdraw", () => {
  agreement(
    offer({ state: "accepted", accepted_at: "2026-12-03T00:00:00Z" }),
    true,
    [
      offer({
        id: "old",
        state: "declined",
        ended_at: "2026-12-01T00:00:00Z",
        ended_note: "Too low.",
      }),
    ],
  );
  expect(screen.getByText("Accepted")).toBeVisible();
  expect(
    screen.getByText(/Accepted agreements keep their own terms\./),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Withdraw proposal" }),
  ).toBeNull();
  readTerms();
  expect(screen.getByText(terms.proceeds_basis)).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Earlier proposals (1)" }),
  );
  expect(screen.getByText(/Seller declined/)).toHaveTextContent(
    "Reason given: Too low.",
  );
});

it("shows an earlier crypto agreement in its own currency and network", () => {
  const old = { ...terms, currency: "usdtbsc", network: "bsc" };
  delete old.commission;
  agreement(offer({ state: "accepted", terms: old }));
  expect(fact("Seller receives")).toHaveTextContent("216.000000 USDTBSC");
  expect(screen.queryByText("USD base price")).toBeNull();
});

it("lets only the owner withdraw, with a reason, from a larger screen", () => {
  agreement(offer(), false);
  expect(
    screen.queryByRole("button", { name: "Withdraw proposal" }),
  ).toBeNull();
});

it("withdraws a proposal at the version on screen, after a reason", async () => {
  const withdrawn = agreement(offer());
  const open = screen.getByRole("button", { name: "Withdraw proposal" });
  expect(open.closest("[data-edit-entry]")).not.toBeNull();
  fireEvent.click(open);
  const dialog = screen.getByRole("alertdialog", {
    name: "Withdraw this proposal?",
  });
  // Focus starts on "Keep proposal", so both sentences are read with the title.
  expect(dialog).toHaveAccessibleDescription(
    "The seller can no longer accept it. You can send a new one. The seller sees your reason.",
  );
  const confirm = () => {
    const button = dialog.querySelector('[data-variant="destructive"]');
    if (!button) throw new Error("Missing confirm");
    fireEvent.click(button);
  };
  const note = screen.getByLabelText("Decision note");
  fireEvent.change(note, { target: { value: "Too short" } });
  confirm();
  await waitFor(() => {
    expect(note).toHaveAttribute("aria-invalid", "true");
  });
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(note, { target: { value: "The price was wrong." } });
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("Conflict"), {
      code: "resale_conflict",
      status: 409,
    }),
  );
  confirm();
  expect(
    await screen.findByText(/This agreement or submission changed/),
  ).toBeVisible();
  expect(note).toHaveValue("The price was wrong.");
  vi.mocked(post).mockResolvedValueOnce(offer({ state: "withdrawn" }));
  confirm();
  await waitFor(() => {
    expect(withdrawn).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenLastCalledWith(
    "/admin/seller-offers/offer/withdraw",
    { version: 3, note: "The price was wrong.", accept: false },
    expect.anything(),
  );
});

function propose() {
  const sent = vi.fn();
  const resources = undefined;
  render(
    <MemoryRouter>
      <ProposeAgreement id="submission" version={2} sent={sent} />
    </MemoryRouter>,
  );
  return { sent, resources };
}
const send = () => {
  fireEvent.click(
    screen.getByRole("button", { name: "Propose exact seller terms" }),
  );
};
const approve = async () => {
  const button = await screen.findByRole("button", {
    name: "Use approved consignment terms",
  });
  await waitFor(() => {
    expect(button).toBeEnabled();
  });
  fireEvent.click(button);
};
const price = (value: string) => {
  fireEvent.change(screen.getByLabelText("USD base price"), {
    target: { value },
  });
};

it("points at the first missing field and sends nothing", async () => {
  propose();
  // A closed part opens for the texts it is missing.
  fireEvent.click(screen.getByRole("button", { name: "Agreement wording" }));
  send();
  await waitFor(() => {
    expect(screen.getByLabelText("USD base price")).toHaveFocus();
  });
  expect(screen.getByLabelText("Seller proceeds basis")).toBeVisible();
  expect(screen.getByLabelText("Seller proceeds basis")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(post).not.toHaveBeenCalled();
});

it("switches approved arrangements, and asks for a tick once the wording is custom", async () => {
  propose();
  await approve();
  const basis = () => screen.getByLabelText("Seller proceeds basis");
  const arrangement = screen.getByLabelText("Seller payment arrangement");
  const reviewed = () =>
    screen.queryByRole("checkbox", { name: /I reviewed the custom wording/ });
  expect(basis()).toHaveValue(
    fixtureDefaults.seller_consignment.proceeds_basis,
  );
  fireEvent.change(arrangement, { target: { value: "buy_first" } });
  expect(basis()).toHaveValue(fixtureDefaults.seller_buy_first.proceeds_basis);
  expect(reviewed()).toBeNull();
  price("100");
  fireEvent.change(basis(), {
    target: { value: "Custom conditions the seller must read" },
  });
  send();
  await waitFor(() => {
    expect(reviewed()).toHaveAttribute("aria-invalid", "true");
  });
  expect(screen.getByText("Tick this box to continue.")).toBeVisible();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(reviewed() ?? basis());
  // Another arrangement keeps the text, and it must be read again for it.
  fireEvent.change(arrangement, { target: { value: "consignment" } });
  expect(basis()).toHaveValue("Custom conditions the seller must read");
  expect(reviewed()).not.toBeChecked();
  expect(screen.getByLabelText("USD base price")).toHaveValue("100");
  await approve();
  expect(reviewed()).toBeNull();
});

it.each(["fr", "ar"] as const)(
  "sends the exact amounts in %s, never a number written for reading",
  async (locale) => {
    const resources = await loadResources(locale, ["resale", "ui", "catalog"]);
    const t = createTranslator(locale, resources, "resale");
    vi.mocked(post).mockResolvedValue(offer());
    const sent = vi.fn();
    render(
      <I18nProvider locale={locale} resources={resources}>
        <MemoryRouter>
          <ProposeAgreement id="submission" version={2} sent={sent} />
        </MemoryRouter>
      </I18nProvider>,
    );
    const use = screen.getByRole("button", {
      name: t("offers.useApprovedConsignmentTerms"),
    });
    await waitFor(() => {
      expect(use).toBeEnabled();
    });
    fireEvent.click(use);
    fireEvent.change(screen.getByLabelText(t("agreement.usdBasePrice")), {
      target: { value: "100" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: t("offers.proposeExactSellerTerms") }),
    );
    await waitFor(() => {
      expect(sent).toHaveBeenCalledOnce();
    });
    expect(vi.mocked(post).mock.calls[0]?.[1]).toMatchObject({
      submission_version: 2,
      terms: {
        currency: "usd",
        network: "wallet",
        amount: "90.000000",
        commission: {
          base_minor: "10000",
          fee_minor: "1000",
          net_minor: "9000",
          rate_source: "PLAYORA USD wallet",
        },
      },
    });
  },
);

it("keeps the entries and focuses the message when the server refuses without a field", async () => {
  const { sent } = propose();
  await approve();
  price("100");
  vi.mocked(post).mockImplementation(() =>
    Promise.reject(
      Object.assign(new APIError("Review the details."), {
        code: "resale_invalid",
        status: 422,
      }),
    ),
  );
  for (let i = 1; i <= 2; i++) {
    send();
    await waitFor(() => {
      expect(post).toHaveBeenCalledTimes(i);
    });
    await waitFor(() => {
      expect(screen.getByRole("alert").parentElement).toHaveFocus();
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The seller offer was not sent",
    );
    expect(screen.getByLabelText("USD base price")).toHaveValue("100");
  }
  // The same request key: a retry can never make a second proposal.
  expect(vi.mocked(post).mock.calls[0]?.[1]).toEqual(
    vi.mocked(post).mock.calls[1]?.[1],
  );
  expect(sent).not.toHaveBeenCalled();
});
