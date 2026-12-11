import { act, fireEvent, render, screen, within } from "@testing-library/react";
import {
  createMemoryRouter,
  RouterProvider,
  useLoaderData,
} from "react-router";
import { beforeAll, expect, it, vi } from "vitest";
import { defaultHome } from "../site/content";
import {
  configurationSchema,
  type Listing,
  type Release,
} from "../catalog/model";
import prepared from "../../tests/fixtures/mlbb-catalog/configuration.json";
import { heroClimbFor, type HeroClimb } from "./hero-climb";
import { HomePage, type HomeData } from "./page";
import { preloadTool } from "./slot";

// The shared greyed frame loads only when this gate opens.
const gate = vi.hoisted(() => {
  const gate = { open: () => undefined as unknown, promise: Promise.resolve() };
  gate.promise = new Promise<void>((resolve) => {
    gate.open = resolve;
  });
  return gate;
});
vi.mock("./greyed-frame", async () => {
  await gate.promise;
  return { default: () => <fieldset data-greyed disabled /> };
});
vi.mock("../catalog/use-catalog-figures", () => ({
  useCatalogFigures: () => ({}),
}));
vi.mock("../catalog/live-figures", async (original) => ({
  ...(await original<typeof import("../catalog/live-figures")>()),
  useLiveFigures: () => null,
}));
vi.mock("../orders/resource", () => {
  const result = (data: unknown) => ({
    data,
    error: null,
    loading: false,
    reload: () => undefined,
  });
  const reviews = result({ items: [] });
  const offers = result(null);
  return {
    useResource: (path: string) =>
      path.includes("/discovery") ? offers : reviews,
  };
});

beforeAll(async () => {
  await preloadTool("mobile-legends");
});

const game = (slug: string, name: string, boost: "active" | "paused") =>
  ({
    id: slug,
    slug,
    name,
    description: "",
    asset: "",
    asset_alt: "",
    paused: false,
    published: true,
    archived: false,
    revision: 1,
    intake_enabled: true,
    capabilities: (["boost", "accounts", "shop", "news"] as const).map(
      (service) => ({
        service,
        state: service === "boost" ? boost : ("active" as const),
        description: "",
        reason: "",
      }),
    ),
  }) satisfies Listing["games"][number];

it("keeps the old stage until the new stage's greyed tool has loaded, never a stage without it (card #456)", async () => {
  const catalog = {
    next: "",
    games: [
      game("mobile-legends", "Mobile Legends", "active"),
      game("test-game", "Test Game", "paused"),
    ],
  };
  const climb = heroClimbFor({
    id: "release-1",
    slug: "mobile-legends",
    configuration: configurationSchema.parse(prepared.configuration),
  } as Release) as HeroClimb;
  function FromLoader() {
    return <HomePage loaderData={useLoaderData<HomeData>()} />;
  }
  const router = createMemoryRouter(
    [
      {
        id: "home",
        path: "/",
        loader: (): HomeData => ({
          ...defaultHome,
          catalog,
          homeGame: {
            slug: "test-game",
            services: ["shop", "accounts", "news"],
          },
        }),
        element: <FromLoader />,
      },
    ],
    {
      hydrationData: {
        loaderData: { home: { ...defaultHome, catalog, heroClimb: climb } },
      },
    },
  );
  render(<RouterProvider router={router} />);
  const keys = screen.getByRole("navigation", { name: "Games on PLAYORA" });
  await act(async () => {
    fireEvent.click(within(keys).getByRole("link", { name: /Test Game/ }));
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Mobile Legends",
  );
  expect(document.querySelector("[data-greyed]")).toBeNull();

  await act(async () => {
    gate.open();
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Test Game",
  );
  expect(document.querySelector("[data-greyed]")).not.toBeNull();
});
