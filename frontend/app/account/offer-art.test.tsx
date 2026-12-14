import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { get } from "../identity/api";
import { useReleases } from "./offer-art";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
afterEach(() => {
  vi.clearAllMocks();
});
it("reads each game once, maps a failed game to null and keeps its answer for a smaller list", async () => {
  vi.mocked(get).mockImplementation((path: string) =>
    path.endsWith("/broken")
      ? Promise.reject(new Error("down"))
      : Promise.resolve({ slug: path.split("/").pop() }),
  );
  const { result, rerender } = renderHook(
    ({ slugs }: { slugs: string[] }) => useReleases(slugs),
    { initialProps: { slugs: ["game", "broken", "game"] } },
  );
  expect(result.current).toBeUndefined();
  await waitFor(() => {
    expect(result.current).toBeDefined();
  });
  expect(get).toHaveBeenCalledTimes(2);
  expect(result.current?.get("game")).toEqual({ slug: "game" });
  expect(result.current?.get("broken")).toBeNull();
  // An item removed: no skeleton flash while the smaller list re-reads.
  const before = result.current;
  rerender({ slugs: ["game"] });
  expect(result.current).toBe(before);
  // A new game is not covered: pending until it answers.
  rerender({ slugs: ["game", "other"] });
  expect(result.current).toBeUndefined();
  await waitFor(() => {
    expect(result.current?.get("other")).toEqual({ slug: "other" });
  });
  rerender({ slugs: [] });
  expect(result.current?.size).toBe(0);
});
