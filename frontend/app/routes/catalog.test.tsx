import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { loadCatalog, loadGame, loadOffering } from "../catalog/loaders.server";
import { loader as gamesLoader, meta as gamesMeta } from "./games";
import { loadRequestI18n } from "../i18n/request.server";
import Game, { loader as gameLoader, meta as gameMeta } from "./game";
import Service, {
  loader as serviceLoader,
  meta as serviceMeta,
} from "./service";
import Package, {
  loader as packageLoader,
  meta as packageMeta,
} from "./package";
import { loader as legacyLoader, meta as legacyMeta } from "./legacy-service";
import { loader as shellLoader } from "./game-shell";
import {
  loadDiscoverySeed,
  loadFigureSeeds,
} from "../catalog/discovery-loader.server";
import {
  loader as boostingLoader,
  meta as boostingMeta,
} from "./game-boosting";
import Admin, { meta as adminMeta } from "./catalog-admin";
import CouponAdmin, { meta as couponMeta } from "./coupon-admin";
vi.mock("../catalog/loaders.server", () => ({
  loadCatalog: vi.fn(),
  loadGame: vi.fn(),
  loadOffering: vi.fn(),
}));
vi.mock("../catalog/discovery-loader.server", () => ({
  loadDiscoverySeed: vi.fn(() => Promise.resolve(null)),
  loadFigureSeeds: vi.fn(() => Promise.resolve({})),
}));
vi.mock("../catalog/public", () => ({
  ServicePage: () => <h1>Service page</h1>,
  PackagePage: () => <h1>Package page</h1>,
}));
vi.mock("../catalog/game-pages", () => ({
  GameCatalog: () => null,
  GamePage: () => <h1>Game page</h1>,
  BoostingPage: () => <h1>Boosting page</h1>,
}));
vi.mock("../catalog/coupons", () => ({ default: () => <p>Coupon child</p> }));
vi.mock("../catalog/admin", () => ({ default: () => <p>Catalog child</p> }));
vi.mock("../identity/identity", () => ({
  default: ({
    capability,
    children,
  }: {
    capability: string;
    children: ReactNode;
  }) => <section aria-label={capability}>{children}</section>,
}));
const oneService = {
  slug: "test",
  configuration: { services: [{ key: "rank" }], packages: [] },
};

it("renders the games description in the page's path language", async () => {
  const loaderData = await loadRequestI18n(
    new Request("https://playora.test/fr/games", {
      headers: { "accept-language": "ja" },
    }),
  );
  const matches = [
    { id: "root", pathname: "/", params: {}, meta: [], loaderData },
  ];
  expect(gamesMeta({ matches })).toContainEqual({
    name: "description",
    content:
      "Parcourez les jeux PLAYORA, les boosts sur mesure et les forfaits de rang prédéfinis.",
  });
});
const twoServices = {
  slug: "test",
  configuration: {
    services: [{ key: "rank" }, { key: "coach" }],
    packages: [],
  },
};
/** The Location of a 301 a loader throws, or null when it renders. */
async function moved(run: () => Promise<unknown>) {
  try {
    await run();
    return null;
  } catch (thrown) {
    if (!(thrown instanceof Response)) throw thrown;
    return thrown.status === 301
      ? thrown.headers.get("Location")
      : `status ${String(thrown.status)}`;
  }
}

it("routes catalog requests through authoritative loaders", async () => {
  vi.mocked(loadGame).mockResolvedValue(oneService as never);
  vi.mocked(loadCatalog).mockResolvedValue({
    games: [{ slug: "test" }],
    next: "",
  } as never);
  const request = new Request("http://localhost/games");
  await gamesLoader({ request });
  await gameLoader({ request, params: { slug: "test" } });
  await serviceLoader({ params: { slug: "test", service: "custom" } });
  await packageLoader({ request, params: { slug: "test", pack: "fixed" } });
  expect(loadCatalog).toHaveBeenCalledWith(request);
  expect(loadGame).toHaveBeenCalledWith("test", request, undefined);
  expect(loadOffering).toHaveBeenCalledWith(
    "test",
    "fixed",
    "package",
    request,
    undefined,
  );
  for (const meta of [
    gamesMeta,
    gameMeta,
    serviceMeta,
    packageMeta,
    adminMeta,
    couponMeta,
  ])
    expect(meta().find((entry) => "title" in entry)?.title).toContain(
      "PLAYORA",
    );
  render(
    <>
      <Game />
      <Service />
      <Package />
      <Admin />
      <CouponAdmin />
    </>,
  );
  expect(screen.getByRole("heading", { name: "Game page" })).toBeVisible();
  expect(screen.getAllByRole("region", { name: "admin" })[0]).toHaveTextContent(
    "Catalog child",
  );
});

it("moves the old boosting addresses to /boosting with a 301 (D8)", async () => {
  vi.mocked(loadGame).mockResolvedValue(oneService as never);
  const at = (path: string) => new Request("http://localhost" + path);
  expect(
    await moved(() =>
      gameLoader({
        params: { slug: "test" },
        request: at("/games/test?service=boost"),
      }),
    ),
  ).toBe("/games/test/boosting");
  expect(
    await moved(() =>
      gameLoader({
        params: { slug: "test" },
        request: at("/games/test?path=custom&lang=fr-CA"),
      }),
    ),
  ).toBe("/games/test/boosting/custom?lang=fr");
  expect(
    await moved(() =>
      gameLoader({ params: { slug: "test" }, request: at("/games/test") }),
    ),
  ).toBeNull();
  // A lone service has one address; its key form moves to /custom.
  expect(
    await moved(() =>
      serviceLoader({
        params: { slug: "test", service: "rank" },
        request: at("/games/test/boosting/rank?step=review&utm=x"),
      }),
    ),
  ).toBe("/games/test/boosting/custom?step=review");
  expect(
    await moved(() =>
      serviceLoader({
        params: { slug: "test", service: "custom" },
        request: at("/games/test/boosting/custom"),
      }),
    ),
  ).toBeNull();
  // A client navigation's data request is the same page, not a move (a
  // redirect here looped and Boosting → Custom never arrived).
  expect(
    await moved(() =>
      serviceLoader({
        params: { slug: "test", service: "custom" },
        request: at(
          "/games/test/boosting/custom.data?_routes=routes%2Fservice",
        ),
      }),
    ),
  ).toBeNull();
  expect(
    await moved(() =>
      serviceLoader({
        params: { slug: "test", service: "missing" },
        request: at("/games/test/boosting/missing"),
      }),
    ),
  ).toBe("status 404");
  expect(
    await moved(() =>
      legacyLoader({
        params: { slug: "test", service: "rank" },
        request: at(
          "/games/test/services/rank?coupon=SAVE&step=review&lang=ar",
        ),
      }),
    ),
  ).toBe("/games/test/boosting/custom?step=review&coupon=SAVE&lang=ar");
  // The guessed address that used to 404 now reaches the list.
  expect(
    await moved(() =>
      legacyLoader({
        params: { slug: "test", service: "boosting" },
        request: at("/games/test/services/boosting?lang=unsupported"),
      }),
    ),
  ).toBe("/games/test/boosting?lang=en");
});

it("keeps one address per service when a game has several", async () => {
  vi.mocked(loadGame).mockResolvedValue(twoServices as never);
  const at = (path: string) => new Request("http://localhost" + path);
  expect(
    await moved(() =>
      serviceLoader({
        params: { slug: "test", service: "coach" },
        request: at("/games/test/boosting/coach"),
      }),
    ),
  ).toBeNull();
  expect(
    await moved(() =>
      serviceLoader({
        params: { slug: "test", service: "custom" },
        request: at("/games/test/boosting/custom"),
      }),
    ),
  ).toBe("status 404");
  expect(
    await moved(() =>
      legacyLoader({
        params: { slug: "test", service: "coach" },
        request: at("/games/test/services/coach"),
      }),
    ),
  ).toBe("/games/test/boosting/coach");
  expect(
    boostingMeta({
      loaderData: {
        ...twoServices,
        public_origin: "https://playoragames.test",
        configuration: { ...twoServices.configuration, name: "Test" },
      } as never,
    }),
  ).toContainEqual({
    tagName: "link",
    rel: "canonical",
    href: "https://playoragames.test/games/test/boosting",
  });
});

it("answers 404 when boosting is off and noindex while it is paused", async () => {
  const withBoost = (state: string, paused = false) => ({
    ...oneService,
    paused,
    configuration: {
      ...oneService.configuration,
      name: "Test",
      discovery: {
        capabilities: [
          { service: "boost", state, description: "", reason: "" },
        ],
      },
    },
  });
  vi.mocked(loadGame).mockResolvedValue(withBoost("off") as never);
  expect(await moved(() => boostingLoader({ params: { slug: "test" } }))).toBe(
    "status 404",
  );
  expect(
    await moved(() =>
      serviceLoader({ params: { slug: "test", service: "custom" } }),
    ),
  ).toBe("status 404");
  const robots = (state: string, paused = false) =>
    boostingMeta({
      loaderData: { ...withBoost(state, paused), public_origin: null } as never,
    }).find((entry) => "name" in entry && entry.name === "robots");
  expect(robots("active")).toBeUndefined();
  expect(robots("paused")).toEqual({
    name: "robots",
    content: "noindex,follow",
  });
  // A paused game pauses every service it offers.
  expect(robots("active", true)).toEqual({
    name: "robots",
    content: "noindex,follow",
  });
});

it("keeps campaign tags across a boosting redirect", async () => {
  vi.mocked(loadGame).mockResolvedValue(oneService as never);
  expect(
    await moved(() =>
      legacyLoader({
        params: { slug: "test", service: "rank" },
        request: new Request(
          "http://localhost/games/test/services/rank?utm_source=mail&utm_campaign=s1&fbclid=x",
        ),
      }),
    ),
  ).toBe("/games/test/boosting/custom?utm_source=mail&utm_campaign=s1");
});

it("covers the remaining boosting addresses and the list page", async () => {
  const at = (path: string) => new Request("http://localhost" + path);
  vi.mocked(loadGame).mockResolvedValue(twoServices as never);
  // With several services, the old custom path goes to the list.
  expect(
    await moved(() =>
      gameLoader({
        params: { slug: "test" },
        request: at("/games/test?path=custom"),
      }),
    ),
  ).toBe("/games/test/boosting");
  expect(
    await moved(() =>
      legacyLoader({ params: { slug: "test", service: "boost" } }),
    ),
  ).toBe("/games/test/boosting");
  // An unknown service, or the bare custom form, is not a legacy address.
  for (const service of ["missing", "custom"])
    expect(
      await moved(() => legacyLoader({ params: { slug: "test", service } })),
    ).toBe("status 404");
  vi.mocked(loadGame).mockResolvedValue(oneService as never);
  expect(
    await moved(() =>
      legacyLoader({ params: { slug: "test", service: "rank" } }),
    ),
  ).toBe("/games/test/boosting/custom");
  await expect(
    boostingLoader({ params: { slug: "test" } }),
  ).resolves.toHaveProperty("public_origin");
  expect(boostingMeta()).toEqual([
    { title: "Boosting — PLAYORA" },
    { name: "robots", content: "noindex" },
  ]);
});

it("reads featured offers and figures once, where each page shows them (round 7)", async () => {
  vi.mocked(loadGame).mockResolvedValue(oneService as never);
  const live = {
    published: true,
    capabilities: [{ service: "boost", state: "active" }],
  };
  vi.mocked(loadCatalog).mockResolvedValue({
    games: [
      { slug: "test", ...live },
      { slug: "other", ...live },
      { slug: "paused", ...live, paused: true },
      { slug: "later", published: true },
    ],
    next: "",
  } as never);
  vi.mocked(loadDiscoverySeed).mockClear();
  // /games reads each live game's figures.
  await gamesLoader({ request: new Request("http://localhost/games") });
  expect(loadFigureSeeds).toHaveBeenLastCalledWith(expect.any(Request), [
    "other",
    "test",
  ]);
  const at = (path: string) => new Request(`http://localhost${path}`);
  // The hub reads its own offers; the layout skips it.
  await gameLoader({ params: { slug: "test" }, request: at("/games/test") });
  await shellLoader({ params: { slug: "test" }, request: at("/games/test") });
  expect(loadDiscoverySeed).toHaveBeenCalledTimes(1);
  // A list page's offers come from the layout only.
  await gameLoader({
    params: { slug: "test" },
    request: at("/games/test/shop"),
  });
  await shellLoader({
    params: { slug: "test" },
    request: at("/games/test/shop"),
  });
  expect(loadDiscoverySeed).toHaveBeenCalledTimes(2);
  // A detail page shows no featured row, so nothing is read.
  await shellLoader({
    params: { slug: "test" },
    request: at("/games/test/shop/item"),
  });
  await shellLoader({ params: { slug: "test" } });
  expect(loadDiscoverySeed).toHaveBeenCalledTimes(2);
});

// D12: the legacy service 404 names the document and is not indexed.
it("gives the legacy service 404 a document title", () => {
  expect(legacyMeta()).toEqual([
    { title: "Option unavailable — PLAYORA" },
    { name: "robots", content: "noindex" },
  ]);
});

// Card 13: under a `/ar` basename `request.url` keeps the prefix, and React
// Router adds it again to a redirect. Every loader must answer a prefixed
// request exactly as it answers the English one.
it.each(["ar", "fr", "id", "ja", "zh-hans", "ru"])(
  "answers /%s requests with the English redirects and seeds",
  async (prefix) => {
    const cases: [
      (args: {
        params: Record<string, string>;
        request: Request;
      }) => Promise<unknown>,
      Record<string, string>,
      string,
    ][] = [
      [serviceLoader, { service: "custom" }, "/games/test/boosting/custom"],
      [serviceLoader, { service: "custom" }, "/games/test/boosting/custom/"],
      [
        serviceLoader,
        { service: "custom" },
        "/games/test/boosting/custom.data?_routes=routes%2Fservice",
      ],
      [
        serviceLoader,
        { service: "custom" },
        "/games/test/boosting/custom/_.data",
      ],
      [serviceLoader, { service: "rank" }, "/games/test/boosting/rank?step=2"],
      [legacyLoader, { service: "rank" }, "/games/test/services/rank?coupon=A"],
      [gameLoader, {}, "/games/test?path=custom"],
      [gameLoader, {}, "/games/test?service=boost"],
    ];
    vi.mocked(loadGame).mockResolvedValue(oneService as never);
    for (const [load, params, path] of cases) {
      const answer = (at: string) =>
        moved(() =>
          load({
            params: { slug: "test", ...params },
            request: new Request(`http://localhost${at}`),
          }),
        );
      expect(await answer(`/${prefix}${path}`), path).toBe(await answer(path));
    }
    expect(
      await moved(() =>
        serviceLoader({
          params: { slug: "test", service: "custom" },
          request: new Request(
            `http://localhost/${prefix}/games/test/boosting/custom`,
          ),
        }),
      ),
    ).toBeNull();
    // The hub reads its own offers in every language; a detail page none.
    vi.mocked(loadDiscoverySeed).mockClear();
    const at = (path: string) =>
      new Request(`http://localhost/${prefix}${path}`);
    await gameLoader({ params: { slug: "test" }, request: at("/games/test") });
    await shellLoader({ params: { slug: "test" }, request: at("/games/test") });
    await shellLoader({
      params: { slug: "test" },
      request: at("/games/test/shop/item"),
    });
    expect(loadDiscoverySeed).toHaveBeenCalledTimes(1);
  },
);
