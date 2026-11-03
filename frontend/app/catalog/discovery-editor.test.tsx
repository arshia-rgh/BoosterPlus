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
  expect(
    screen.getByText("No featured offers configured."),
  ).toBeInTheDocument();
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
  const services = screen
    .getByText("Service descriptions and availability")
    .closest("details");
  if (!services) throw new Error("Expected service editor disclosure.");
  fireEvent.click(services.querySelector("summary") ?? services);
  fireEvent.change(description, {
    target: { value: "Retain this service draft." },
  });
  fireEvent.click(services.querySelector("summary") ?? services);
  fireEvent.click(services.querySelector("summary") ?? services);
  expect(description).toHaveValue("Retain this service draft.");
  const statistics = screen
    .getByText(/Source-based reporting in this draft/)
    .closest("details");
  if (!statistics) throw new Error("Expected statistics editor disclosure.");
  expect(statistics.open).toBe(false);
  fireEvent.click(statistics.querySelector("summary") ?? statistics);
  fireEvent.click(
    screen.getByLabelText(
      "Allow source-based public statistics after publication",
    ),
  );
  fireEvent.change(screen.getByLabelText("Minimum eligible records"), {
    target: { value: "55" },
  });
  fireEvent.click(statistics.querySelector("summary") ?? statistics);
  expect(statistics.querySelector("summary")).toHaveTextContent(
    "in this draft enabled",
  );
  fireEvent.click(statistics.querySelector("summary") ?? statistics);
  expect(screen.getByLabelText("Minimum eligible records")).toHaveValue("55");
});
