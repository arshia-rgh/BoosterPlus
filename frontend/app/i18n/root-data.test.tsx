import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadRequestI18n } from "./request.server";

// The held data is module state: each test starts with a fresh module.
let rootData: typeof import("./root-data");
beforeEach(async () => {
  vi.resetModules();
  rootData = await import("./root-data");
});
afterEach(() => {
  window.history.replaceState(null, "", "/");
});
const server = () => vi.fn(() => Promise.reject(new Error("asked the server")));
const args = (url: string, serverLoader: () => Promise<never>) => ({
  request: new Request(url),
  serverLoader,
});

it("asks the server while nothing is held", async () => {
  const serverLoader = vi.fn(() => Promise.resolve({ fromServer: true }));
  await expect(
    rootData.rootClientLoader()({
      request: new Request("https://playora.test/games"),
      serverLoader: serverLoader as never,
    }),
  ).resolves.toEqual({ fromServer: true });
  expect(serverLoader).toHaveBeenCalledOnce();
});

it("adds only the missing catalogs on a path change and keeps the rest of the root data", async () => {
  const home = {
    ...(await loadRequestI18n(new Request("https://playora.test/fr"))),
    navigation: ["kept"],
  };
  expect(home.resources.fr).not.toHaveProperty("shop");
  renderHook(() => {
    rootData.useHeldRootData(home);
  });
  const serverLoader = server();
  const next = await rootData.rootClientLoader<typeof home>()(
    args("https://playora.test/fr/games/mlbb", serverLoader),
  );
  expect(serverLoader).not.toHaveBeenCalled();
  expect(next.navigation).toBe(home.navigation);
  expect(next.locale).toBe("fr");
  // The same catalogs the server would have sent for that page, and the home ones.
  const games = await loadRequestI18n(
    new Request("https://playora.test/fr/games/mlbb"),
  );
  for (const [got, sent] of [
    [next.resources.en, games.resources.en],
    [next.resources.fr, games.resources.fr],
  ]) {
    expect(Object.keys(got ?? {})).toEqual(
      expect.arrayContaining(Object.keys(sent ?? {})),
    );
    expect(got).toHaveProperty("home");
    expect(got?.shop).toEqual(sent?.shop);
  }
  // Held again, a page of the same family changes nothing.
  renderHook(() => {
    rootData.useHeldRootData(next);
  });
  await expect(
    rootData.rootClientLoader<typeof home>()(
      args("https://playora.test/fr/games", serverLoader),
    ),
  ).resolves.toBe(next);
});

it("asks the server when the path names another language", async () => {
  const home = await loadRequestI18n(new Request("https://playora.test/fr"));
  renderHook(() => {
    rootData.useHeldRootData(home);
  });
  const serverLoader = server();
  await expect(
    rootData.rootClientLoader<typeof home>()(
      args("https://playora.test/ru/games", serverLoader),
    ),
  ).rejects.toThrow("asked the server");
});

it("asks the server when a staff page's lang query changes, and not when only the path does", async () => {
  window.history.replaceState(null, "", "/orders?lang=fr");
  const orders = await loadRequestI18n(
    new Request("https://admin.playora.test/orders?lang=fr"),
    "admin",
  );
  renderHook(() => {
    rootData.useHeldRootData(orders);
  });
  const serverLoader = server();
  const load = rootData.rootClientLoader<typeof orders>("admin");
  await expect(
    load(args("https://admin.playora.test/orders?lang=ar", serverLoader)),
  ).rejects.toThrow("asked the server");
  const reports = await load(
    args("https://admin.playora.test/reports?lang=fr", serverLoader),
  );
  expect(reports.resources.fr).toHaveProperty("reports");
  expect(reports.resources.fr).toHaveProperty("orders");
  expect(serverLoader).toHaveBeenCalledOnce();
});
