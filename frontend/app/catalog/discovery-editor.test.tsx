import arCatalog from "../i18n/locales/ar/catalogAdmin.json";
import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import DiscoveryEditor from "./discovery-editor";
import { emptyConfiguration, type Configuration } from "./model";
import { discoverySchema } from "./discovery-model";
// Target pickers read published items; these tests only edit the draft.
vi.mock("../orders/resource", () => ({
  useResource: () => ({
    data: null,
    error: null,
    loading: true,
    reload: () => undefined,
  }),
}));
function Editor() {
  const [config, setConfig] = useState<Configuration>(
    emptyConfiguration("Example"),
  );
  return (
    <>
      <DiscoveryEditor
        config={config}
        slug="example"
        change={(discovery) => {
          setConfig({ ...config, discovery });
        }}
      />
      <output aria-label="Saved discovery">
        {JSON.stringify(config.discovery)}
      </output>
    </>
  );
}
it("supports explicit editorial activation and records reviewed policies without fabricating counts", () => {
  render(<Editor />);
  expect(
    within(screen.getByLabelText("News availability")).queryByRole("option", {
      name: "Available",
    }),
  ).toBeInTheDocument();
  expect(
    within(screen.getByLabelText("Shop availability")).getByRole("option", {
      name: "Available",
    }),
  ).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Accounts availability"), {
    target: { value: "paused" },
  });
  fireEvent.change(screen.getByLabelText("Accounts unavailable reason"), {
    target: { value: "Reviewing inventory." },
  });
  fireEvent.click(
    screen.getByLabelText(
      "Allow source-based public statistics after publication",
    ),
  );
  fireEvent.change(screen.getByLabelText("Minimum eligible records"), {
    target: { value: "50" },
  });
  const read = () =>
    discoverySchema.parse(
      JSON.parse(
        screen.getByLabelText("Saved discovery").textContent,
      ) as unknown,
    );
  expect(
    read().capabilities.find((p) => p.service === "accounts")?.reason,
  ).toBe("Reviewing inventory.");
  expect(read().metrics?.minimum_sample).toBe(50);
  fireEvent.click(
    screen.getByLabelText(
      "Allow source-based public statistics after publication",
    ),
  );
  expect(read().metrics).toBeUndefined();
  fireEvent.click(
    screen.getByLabelText(
      "Allow source-based public statistics after publication",
    ),
  );
  expect(read().metrics?.minimum_sample).toBe(50);
});
it("keeps an offer private by default and preserves other edits when choosing a package", () => {
  render(<Editor />);
  fireEvent.click(screen.getByRole("button", { name: "Add featured offer" }));
  expect(
    screen.getByLabelText("Include this offer when the catalog is published"),
  ).not.toBeChecked();
  const created = discoverySchema.parse(
    JSON.parse(screen.getByLabelText("Saved discovery").textContent) as unknown,
  );
  expect(created.promotions?.[0]?.key).toMatch(/^[a-z][a-z0-9_]{0,47}$/);
  fireEvent.change(screen.getByLabelText("Offer title"), {
    target: { value: "Reviewed seasonal offer" },
  });
  fireEvent.change(screen.getByLabelText("Coupon code"), {
    target: { value: "SAVE50" },
  });
  fireEvent.change(screen.getByLabelText("Reviewed coupon version"), {
    target: { value: "3" },
  });
  fireEvent.change(screen.getByLabelText("Package"), { target: { value: "" } });
  expect(screen.getByLabelText("Offer title")).toHaveValue(
    "Reviewed seasonal offer",
  );
  fireEvent.click(screen.getByRole("button", { name: "Remove offer 1" }));
  // The empty block carries its way forward (DESIGN §6.6).
  const empty = screen
    .getByRole("heading", { name: "No featured offers configured." })
    .closest(".staff-empty");
  expect(empty).not.toBeNull();
  expect(
    within(empty as HTMLElement).getByRole("button", {
      name: "Add featured offer",
    }),
  ).toBeInTheDocument();
  expect(
    screen.getAllByRole("button", { name: "Add featured offer" }),
  ).toHaveLength(1);
});
it("records an optional purchase limit for packages and shop items only", () => {
  render(<Editor />);
  fireEvent.click(screen.getByRole("button", { name: "Add featured offer" }));
  const read = () =>
    discoverySchema.parse(
      JSON.parse(
        screen.getByLabelText("Saved discovery").textContent,
      ) as unknown,
    ).promotions?.[0];
  const field = () => screen.getByLabelText("Purchase limit (optional)");
  expect(field()).toHaveValue("");
  expect(read()?.count_limit).toBeUndefined();
  fireEvent.change(field(), { target: { value: "10" } });
  expect(read()?.count_limit).toBe(10);
  expect(Date.parse(read()?.starts_at ?? "")).toBeGreaterThan(0);
  const end = screen.getByLabelText("Ends at (UTC)");
  fireEvent.change(end, { target: { value: "2027-12-01T12:00:00Z" } });
  expect(read()?.ends_at).toBe("2027-12-01T12:00:00Z");
  fireEvent.change(end, { target: { value: "" } });
  expect(read()?.ends_at).toBeUndefined();
  expect(read()?.count_limit).toBe(10);
  for (const bad of ["0", "10001", "2.5", "ten"]) {
    fireEvent.change(field(), { target: { value: bad } });
    expect(
      screen.getByText(
        "Enter a whole number from 1 to 10,000, or leave it empty.",
      ),
    ).toBeVisible();
    // Kept as an out-of-range value so the server rejects it on this field.
    expect(read()?.count_limit).toBe(0);
  }
  fireEvent.change(field(), { target: { value: "" } });
  expect(read()?.count_limit).toBeUndefined();
  fireEvent.change(field(), { target: { value: "5" } });
  for (const [target, shown] of [
    ["shop", true],
    ["account", false],
    ["news", false],
  ] as const) {
    fireEvent.change(screen.getByLabelText("Offer type"), {
      target: { value: target },
    });
    // Changing the target clears the previous limit.
    expect(read()?.count_limit).toBeUndefined();
    expect(screen.queryByLabelText("Purchase limit (optional)") !== null).toBe(
      shown,
    );
  }
});

it("keeps draft service states visible while grouped fields and statistics retain unsent values", () => {
  function Grouped() {
    const [config, setConfig] = useState<Configuration>({
      ...emptyConfiguration("Example"),
      discovery: {
        capabilities: [
          {
            service: "boost",
            state: "active",
            description: "Boosting introduction",
            reason: "",
          },
          { service: "accounts", state: "active", description: "", reason: "" },
          {
            service: "shop",
            state: "paused",
            description: "Shop introduction",
            reason: "Reviewing availability.",
          },
          { service: "news", state: "active", description: "", reason: "" },
        ],
        promotions: [],
      },
    });
    return (
      <DiscoveryEditor
        grouped
        hideOffers
        config={config}
        slug="example"
        change={(discovery) => {
          setConfig({ ...config, discovery });
        }}
      />
    );
  }
  render(<Grouped />);
  expect(screen.getByLabelText("Draft service availability")).toHaveTextContent(
    /Shop\s*Temporarily unavailable/,
  );
  const description = screen.getByLabelText("Shop description");
  expect(description).not.toBeVisible();
  const services = screen.getByRole("button", {
    name: /Service descriptions and availability/,
  });
  fireEvent.click(services);
  fireEvent.change(description, {
    target: { value: "Retain this service draft." },
  });
  fireEvent.click(services);
  fireEvent.click(services);
  expect(description).toHaveValue("Retain this service draft.");
  const statistics = screen.getByRole("button", {
    name: /Source-based reporting in this draft/,
  });
  expect(statistics).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(statistics);
  fireEvent.click(
    screen.getByLabelText(
      "Allow source-based public statistics after publication",
    ),
  );
  fireEvent.change(screen.getByLabelText("Minimum eligible records"), {
    target: { value: "55" },
  });
  fireEvent.click(statistics);
  expect(statistics).toHaveTextContent("in this draft enabled");
  fireEvent.click(statistics);
  expect(screen.getByLabelText("Minimum eligible records")).toHaveValue("55");
});
it("moves focus to each new offer's title, including the first from the empty block", () => {
  render(<Editor />);
  const first = screen.getByRole("button", { name: "Add featured offer" });
  first.focus();
  fireEvent.click(first);
  expect(screen.getByLabelText("Offer title")).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Add featured offer" }));
  const titles = screen.getAllByLabelText("Offer title");
  expect(titles).toHaveLength(2);
  expect(titles[1]).toHaveFocus();
});
it("keeps the Arabic start-time example in left-to-right order", () => {
  // Without isolation the RTL line shows "01T12:00:00Z-10-2026".
  expect(arCatalog.promotionEditor.example20261001T120000Z).toContain(
    "\u20682026-10-01T12:00:00Z\u2069",
  );
});
it("isolates a staff-typed offer title in its legend, for Arabic", () => {
  render(<Editor />);
  fireEvent.click(screen.getByRole("button", { name: "Add featured offer" }));
  fireEvent.change(screen.getByLabelText("Offer title"), {
    target: { value: "25 OFF season" },
  });
  expect(
    screen.getByText((_, element) =>
      element?.tagName === "LEGEND"
        ? element.textContent === "Offer 1 · \u206825 OFF season\u2069"
        : false,
    ),
  ).toBeInTheDocument();
});
