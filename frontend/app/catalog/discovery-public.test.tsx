import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import GameCards from "./game-cards";
import { GameDiscovery } from "./game-discovery";
import { capabilitiesFor, selectedService } from "./public-discovery";
import { emptyConfiguration, type Release, type Listing } from "./model";
import { AccountProduct } from "../resale/account-product";
const state = vi.hoisted(
  (): {
    data: unknown;
    error: unknown;
    loading: boolean;
    reload: ReturnType<typeof vi.fn>;
  } => ({
    data: null,
    loading: false,
    error: null,
    reload: vi.fn(),
  }),
);
vi.mock("../orders/resource", () => ({ useResource: () => state }));
vi.mock("../ui/motion", () => ({ useMotionPreference: () => "reduced" }));
afterEach(() => {
  state.data = null;
  state.error = null;
  state.loading = false;
  vi.useRealTimers();
});
const release: Release = {
  id: "release",
  game_id: "game",
  slug: "example",
  version: 1,
  paused: false,
  created_at: "2026-09-25T00:00:00Z",
  configuration: emptyConfiguration("Example"),
};
it("keeps off services hidden and paused games non-interactive without losing identity", () => {
  const game: Listing["games"][number] = {
    id: "g",
    slug: "game",
    name: "Example",
    description: "",
    asset: "",
    asset_alt: "",
    paused: true,
    published: true,
    archived: false,
    revision: 1,
    capabilities: [
      { service: "boost", state: "active", description: "", reason: "" },
      { service: "shop", state: "off", description: "", reason: "" },
    ],
  };
  const { rerender } = render(
    <MemoryRouter>
      <GameCards games={[game]} />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  // Card #370: a paused game stays in the main list as a row, not a link.
  expect(screen.getByRole("heading", { name: "Example" })).toBeVisible();
  // The group heading and the row's state pill both say so.
  expect(screen.getByRole("heading", { name: "Paused" })).toBeVisible();
  expect(screen.getByText("Paused", { selector: ".game-pill" })).toBeVisible();
  expect(screen.queryByText("Shop")).not.toBeInTheDocument();
  rerender(
    <MemoryRouter>
      <GameCards games={[{ ...game, paused: false }]} intent="?path=custom" />
    </MemoryRouter>,
  );
  // Live: a Boosting chip and Open, which keeps the intent.
  expect(screen.getByRole("link", { name: "Open Example" })).toHaveAttribute(
    "href",
    "/games/game?path=custom",
  );
  expect(screen.getByRole("heading", { name: "Example" })).toBeVisible();
  expect(screen.queryByText("Shop")).not.toBeInTheDocument();
});
it("applies service capabilities and bounded legacy intent", () => {
  expect(
    capabilitiesFor({ ...release, paused: true }).find(
      (item) => item.service === "accounts",
    )?.state,
  ).toBe("paused");
  expect(
    capabilitiesFor(release).find((item) => item.service === "news")?.state,
  ).toBe("off");
  expect(
    selectedService("/games/example/accounts/listing", new URLSearchParams()),
  ).toBe("accounts");
  expect(
    selectedService("/games/example", new URLSearchParams("path=custom")),
  ).toBe("boost");
  expect(
    selectedService(
      "/games/example",
      new URLSearchParams("service=constructor"),
    ),
  ).toBeNull();
});
it("filters featured offers by selected service, expiry and exact release", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-09-26T12:00:00Z"));
  state.data = {
    release_id: release.id,
    game_id: release.game_id,
    capabilities: [],
    metrics: [],
    promotions: [
      {
        key: "deal",
        title: "Scoped offer",
        description: "Reviewed terms",
        service: "boost",
        target: "package",
        package: "pack",
        variant: "basic",
        release_id: release.id,
        currency: "USD",
        amount_minor: "1000",
        original_minor: "2000",
        starts_at: "2026-09-26T11:00:00Z",
        ends_at: "2026-09-26T12:00:30Z",
        priority: 1,
        indicative: true,
        coupon_code: "SAVE",
      },
    ],
  };
  const { rerender } = render(
    <MemoryRouter>
      <GameDiscovery release={release} selected={null} />
    </MemoryRouter>,
  );
  // R-035: the whole card is one link through its title.
  expect(screen.getByRole("link", { name: "Scoped offer" })).toHaveAttribute(
    "href",
    "/games/example/packages/pack?variant=basic&coupon=SAVE",
  );
  rerender(
    <MemoryRouter>
      <GameDiscovery release={release} selected="accounts" />
    </MemoryRouter>,
  );
  expect(screen.queryByText("Scoped offer")).not.toBeInTheDocument();
  rerender(
    <MemoryRouter>
      <GameDiscovery
        release={{ ...release, id: "new-release" }}
        selected={null}
      />
    </MemoryRouter>,
  );
  expect(screen.queryByText("Scoped offer")).not.toBeInTheDocument();
  rerender(
    <MemoryRouter>
      <GameDiscovery release={release} selected="boost" />
    </MemoryRouter>,
  );
  act(() => {
    vi.advanceTimersByTime(31_000);
  });
  expect(screen.queryByText("Scoped offer")).not.toBeInTheDocument();
});
it("does not render another game's account or its purchase controls inside a game", () => {
  state.data = { slug: "another-game", product: { title: "Foreign account" } };
  render(
    <MemoryRouter>
      <AccountProduct gameSlug="example" />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("heading", { name: "This option is unavailable" }),
  ).toBeVisible();
  expect(screen.queryByText("Foreign account")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /Reserve/ }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Back to game services" }),
  ).toHaveAttribute("href", "/games/example");
});
