import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { fixtureDefaults } from "../../tests/fixtures/seller-offer/data";
import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";
import { useResource } from "../orders/resource";
import { APIError, post } from "../identity/api";
import SellerOffers from "./offers";
import type { SellerTerms } from "./model";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());
const publishedRoutes = {
  data: {
    published: {
      id: "published",
      data: {
        routes: [
          {
            code: "usdtbsc",
            network: "bsc",
            label: "USDT · BNB Smart Chain (BEP-20)",
          },
          { code: "usdttrc20", network: "trx", label: "USDT · TRON (TRC-20)" },
        ],
      },
    },
  },
  loading: false,
  error: null,
  reload: vi.fn(),
};
it("keeps seller conflicts in the seller agreement and requires fresh review after refresh", async () => {
  const terms: SellerTerms = {
    model: "consignment",
    currency: "usd",
    network: "wallet",
    amount: "44.990000",
    proceeds_basis: "Accepted exact net amount",
    fees: "The accepted seller fee schedule",
    transfer_requirements: "Protected account ownership transfer",
    dispute_terms: "Protected account dispute terms",
    withdrawal_terms: "Request withdrawal through support",
    payout_delay_hours: 0,
    payout_deadline_hours: 48,
  };
  let version = 1;
  const reload = vi.fn();
  let offers = {
    offers: [
      {
        id: "offer",
        version,
        state: "offered",
        expires_at: new Date(Date.now() + 86400000).toISOString(),
        control_verified_at: null,
        terms,
      },
    ],
  };
  const sessionData = { user: { role: "customer", portal: "customer" } };
  const payouts = { transfers: [] };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.endsWith("/offers")
      ? offers
      : path === "/auth/session"
        ? sessionData
        : payouts,
    loading: false,
    error: null,
    reload,
  }));
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("Buyer listing and reservation guidance"), {
      code: "resale_conflict",
      status: 409,
    }),
  );
  const component = () => (
    <MemoryRouter>
      <SellerOffers
        id="submission"
        version={2}
        state="approved_pending_terms"
        admin={false}
        changed={vi.fn()}
      />
    </MemoryRouter>
  );
  const view = render(component());
  const note = screen.getByLabelText("Decision note");
  const submit = screen.getByRole("button", { name: "Accept offer" });
  const consent = screen.getByLabelText(
    "I confirm these exact terms and this decision (version 1)",
  );
  // The terms being accepted sit in the consent box, never in a disclosure.
  expect(screen.queryByText("Read full offer terms")).toBeNull();
  const box = screen.getByRole("region", { name: "Offer terms" });
  expect(box).toHaveTextContent("Accepted exact net amount");
  expect(box.closest(".disclosure")).toBeNull();
  fireEvent.click(submit);
  await waitFor(() => expect(note).toHaveFocus());
  expect(note).toHaveAttribute("aria-invalid", "true");
  expect(consent).toHaveAttribute("aria-invalid", "true");
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(note, {
    target: { value: "I reviewed the exact seller agreement." },
  });
  fireEvent.click(submit);
  await waitFor(() => expect(consent).toHaveFocus());
  fireEvent.click(consent);
  fireEvent.click(screen.getByRole("button", { name: "Accept offer" }));
  await screen.findByText(/This seller agreement or submission changed/);
  expect(note).toHaveValue("I reviewed the exact seller agreement.");
  expect(submit).toBeDisabled();
  expect(consent).not.toBeChecked();
  expect(
    screen.queryByText(/Buyer listing and reservation guidance/),
  ).not.toBeInTheDocument();
  const priorRefreshes = reload.mock.calls.length;
  fireEvent.click(
    screen.getByRole("button", { name: "Refresh seller agreements" }),
  );
  expect(reload).toHaveBeenCalledTimes(priorRefreshes + 1);
  version++;
  offers = { offers: offers.offers.map((offer) => ({ ...offer, version })) };
  view.rerender(component());
  expect(
    screen.getByLabelText(
      "I confirm these exact terms and this decision (version 2)",
    ),
  ).not.toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Accept offer" }));
  expect(screen.getByLabelText("Decision note")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(post).toHaveBeenCalledOnce();
});
it.each(["buy_first", "consignment"])(
  "prevents accepting expired %s terms and distinguishes the payout trigger",
  (model) => {
    // Match the real hook: a resolved response retains its identity until refresh.
    const responses = new Map<string, ReturnType<typeof useResource>>();
    vi.mocked(useResource).mockImplementation((path) => {
      if (path === "/admin/finance/policy") return publishedRoutes;
      const cached = responses.get(path);
      if (cached) return cached;
      const response = {
        data: path.endsWith("/offers")
          ? {
              offers: [
                {
                  id: "offer",
                  version: 2,
                  state: "offered",
                  expires_at: "2020-01-01T00:00:00Z",
                  control_verified_at: null,
                  terms: {
                    model,
                    amount: "10.00000001",
                    currency: "usdttrc20",
                    network: "trx",
                    proceeds_basis: "Exact net amount",
                    fees: "No additional deductions",
                    transfer_requirements: "Protected ownership checklist",
                    dispute_terms: "Published dispute terms",
                    withdrawal_terms: "Agreed withdrawal terms",
                    payout_delay_hours: 24,
                    payout_deadline_hours: 48,
                  },
                },
              ],
            }
          : path === "/auth/session"
            ? { user: { role: "customer" } }
            : { transfers: [] },
        error: null,
        loading: false,
        reload: vi.fn(),
      };
      responses.set(path, response);
      return response;
    });
    render(
      <MemoryRouter>
        <SellerOffers
          id="submission"
          version={2}
          state="approved_pending_terms"
          admin={false}
          changed={vi.fn()}
        />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("Decision note"), {
      target: { value: "I reviewed these exact seller terms." },
    });
    fireEvent.click(
      screen.getByLabelText(
        "I confirm these exact terms and this decision (version 2)",
      ),
    );
    expect(screen.getByRole("button", { name: "Accept offer" })).toBeDisabled();
    expect(screen.getByText(/This offer has expired/)).toBeVisible();
    expect(
      screen.getByText(
        model === "buy_first"
          ? /once we have received the account details securely/
          : /Once the buyer has acknowledged delivery, the inspection period has ended/,
      ),
    ).toBeVisible();
  },
);

it("keeps the payout trigger, duration and comparison status of each recorded offer when the seller changes language", async () => {
  const records = [
    [
      "consignment",
      "declined",
      null,
      48,
      "48 часов",
      "payoutTargetConsignment",
    ],
    ["buy_first", "superseded", null, 1, "1 час", "payoutTargetAccountDetails"],
    [
      "buy_first",
      "accepted",
      "2026-01-01T08:00:00Z",
      2,
      "2 часа",
      "payoutTargetHandover",
    ],
  ] as const;
  const terms = fixtureDefaults.seller_consignment;
  const offers = {
    offers: records.map(([model, state, verifiedAt, hours]) => ({
      id: state,
      version: 2,
      state,
      expires_at: "2026-01-01T12:00:00Z",
      control_verified_at: verifiedAt,
      terms: {
        ...terms,
        model,
        amount: "10.00000001",
        payout_deadline_hours: hours,
      },
    })),
  };
  const session = { user: { role: "customer" } };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.endsWith("/offers") ? offers : session,
    loading: false,
    error: null,
    reload: vi.fn(),
  }));
  const resources = await loadResources("ru", [
    "resale",
    "ui",
    "seller-buyer-terms",
  ]);
  const t = createTranslator("ru", resources, "resale");
  const component = (locale: "en" | "ru") => (
    <I18nProvider locale={locale} resources={resources}>
      <MemoryRouter>
        <SellerOffers
          id="submission"
          version={2}
          state="approved"
          view="agreement"
          admin={false}
          changed={vi.fn()}
        />
      </MemoryRouter>
    </I18nProvider>
  );
  const view = render(component("en"));
  fireEvent.click(screen.getByRole("button", { name: "Previous offers" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Compare offer amounts and timing" }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Read the accepted terms" }),
  );
  // AB2: the amount and the network name are separate elements.
  expect(screen.getAllByText("10.00000001 USDTBSC")[0]).toBeVisible();
  view.rerender(component("ru"));
  const table = within(screen.getByRole("table"));
  for (const [, state, , , duration, key] of records) {
    const payout = screen.getByText(t(`offers.${key}`, { duration }));
    expect(payout).toBeVisible();
    expect(payout).toHaveTextContent(duration);
    expect(payout).not.toHaveTextContent(/payout|handover|acknowledg|hours?/i);
    expect(
      table.getByRole("cell", { name: t(`statusLabels.${state}`) }),
    ).toBeVisible();
  }
  const accepted = screen
    .getByText(t("offers.agreementAcceptedFollowOverviewForTheCurrent"))
    .closest("article");
  if (!accepted) throw new Error("Missing accepted offer");
  expect(within(accepted).getByText(t("statusLabels.accepted"))).toBeVisible();
  expect(within(accepted).getByText(terms.proceeds_basis)).toBeVisible();
  expect(within(accepted).getAllByText("10,00000001 USDTBSC")[0]).toBeVisible();
  expect(
    table.getAllByRole("cell", { name: "10,00000001 USDTBSC" }),
  ).toHaveLength(records.length);
  expect(offers.offers[0]?.terms.amount).toBe("10.00000001");
  expect(post).not.toHaveBeenCalled();
});

it.each(["owner", "administrator"])(
  "lets %s propose and explains invalid seller offer fields",
  async (role) => {
    const responses = new Map<string, ReturnType<typeof useResource>>();
    vi.mocked(useResource).mockImplementation((path) => {
      if (path === "/admin/finance/policy") return publishedRoutes;
      const old = responses.get(path);
      if (old) return old;
      const result = {
        data: path.endsWith("/offers")
          ? { offers: [] }
          : path === "/auth/session"
            ? { user: { role, portal: "admin" } }
            : { transfers: [] },
        error: null,
        loading: false,
        reload: vi.fn(),
      };
      responses.set(path, result);
      return result;
    });
    render(
      <MemoryRouter>
        <SellerOffers
          id="submission"
          version={2}
          state="approved_pending_terms"
          admin
          changed={vi.fn()}
          view="agreement"
        />
      </MemoryRouter>,
    );
    const propose = screen.getByRole("button", {
      name: "Propose exact seller terms",
    });
    expect(propose.closest("[data-edit-entry]")).not.toBeNull();
    expect(
      screen.getByText("No current offer.").closest("[data-phone-only]"),
    ).not.toBeNull();
    fireEvent.click(propose);
    await waitFor(() =>
      expect(
        screen.getByLabelText("Agreed account base price (USD)"),
      ).toHaveFocus(),
    );
    expect(
      screen.queryByLabelText("Payout asset and network"),
    ).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  },
);

it("switches approved arrangements but requires review of custom wording and retains the reviewed wallet amount", async () => {
  const standard: SellerTerms = {
    model: "consignment",
    currency: "usdtbsc",
    network: "bsc",
    amount: "",
    proceeds_basis: "Consignment proceeds after buyer delivery",
    fees: "PLAYORA covers outgoing costs",
    transfer_requirements: "Protected ownership handover required",
    dispute_terms: "Review evidence before deciding a dispute",
    withdrawal_terms: "Request unsold consignment withdrawal",
    payout_delay_hours: 0,
    payout_deadline_hours: 48,
  };
  const defaults = {
    seller_consignment: standard,
    seller_buy_first: {
      ...standard,
      model: "buy_first",
      proceeds_basis: "Buy-first proceeds before resale",
      withdrawal_terms: "Coordinate purchased account reversal",
    },
  };
  const responses = new Map<string, ReturnType<typeof useResource>>();
  vi.mocked(useResource).mockImplementation((path) => {
    if (path === "/admin/finance/policy") return publishedRoutes;
    const previous = responses.get(path);
    if (previous) return previous;
    const value = {
      data: path.endsWith("/offers")
        ? { offers: [] }
        : path === "/auth/session"
          ? { user: { role: "owner", portal: "admin" } }
          : path.endsWith("account-agreement-defaults")
            ? defaults
            : { transfers: [] },
      error: null,
      loading: false,
      reload: vi.fn(),
    };
    responses.set(path, value);
    return value;
  });
  const resources = await loadResources("fr", ["resale", "ui"]);
  const t = createTranslator("fr", resources, "resale");
  const component = (locale: "en" | "fr") => (
    <I18nProvider locale={locale} resources={resources}>
      <MemoryRouter>
        <SellerOffers
          id="submission"
          version={2}
          state="approved_pending_terms"
          admin
          changed={vi.fn()}
          view="agreement"
        />
      </MemoryRouter>
    </I18nProvider>
  );
  const view = render(component("en"));
  fireEvent.click(
    screen.getByRole("button", { name: "Use approved consignment terms" }),
  );
  fireEvent.change(screen.getByLabelText("Seller payment arrangement"), {
    target: { value: "buy_first" },
  });
  expect(screen.getByLabelText("Seller proceeds basis")).toHaveValue(
    "Buy-first proceeds before resale",
  );
  fireEvent.change(screen.getByLabelText("Seller proceeds basis"), {
    target: { value: "Custom conditions must be reviewed" },
  });
  fireEvent.change(screen.getByLabelText("Seller payment arrangement"), {
    target: { value: "consignment" },
  });
  const review = screen.getByLabelText(
    "I reviewed the custom wording for the selected payment arrangement",
  );
  fireEvent.change(screen.getByLabelText("Agreed account base price (USD)"), {
    target: { value: "100" },
  });
  expect(review).not.toBeChecked();
  fireEvent.click(review);
  expect(review).toBeChecked();
  expect(review).toBeInTheDocument();
  expect(
    screen.queryByLabelText("Crypto units per USD"),
  ).not.toBeInTheDocument();
  expect(screen.getByLabelText("Agreed account base price (USD)")).toHaveValue(
    "100",
  );
  view.rerender(component("fr"));
  const arrangement = screen.getByLabelText(
    t("offers.sellerPaymentArrangement"),
  );
  expect(arrangement).toHaveValue("consignment");
  expect(
    screen.getByRole("checkbox", {
      name: t("offers.iReviewedTheCustomWordingForThe"),
    }),
  ).toBeChecked();
  expect(screen.getByDisplayValue("100")).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", {
      name: "Utiliser les conditions de dépôt-vente approuvées",
    }),
  );
  expect(
    screen.queryByRole("checkbox", {
      name: t("offers.iReviewedTheCustomWordingForThe"),
    }),
  ).not.toBeInTheDocument();
  fireEvent.change(arrangement, { target: { value: "buy_first" } });
  expect(
    screen.getByRole("button", {
      name: "Utiliser les conditions de rachat approuvées",
    }),
  ).toBeVisible();
  expect(
    screen.getByDisplayValue("Buy-first proceeds before resale"),
  ).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});
