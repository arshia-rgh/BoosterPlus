import { expect, it, vi } from "vitest";

it("hints a signed-in header only from the presence of a customer session cookie", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(null, { status: 503 }),
  );
  const { loader } = await import("../root");
  const hint = async (cookie?: string) =>
    (
      await loader({
        request: new Request("https://playora.example/games", {
          headers: cookie ? { cookie } : {},
        }),
        params: {},
        context: {} as never,
      } as never)
    ).sessionHint;
  expect(await hint()).toBe(false);
  expect(await hint("theme=dark")).toBe(false);
  expect(await hint("__Host-bp-customer-session=abc")).toBe(true);
  expect(await hint("a=1; bp-customer-session=abc")).toBe(true);
  expect(await hint("playora_review=maya")).toBe(true);
  // A staff session never hints a customer header; an empty value is none.
  expect(await hint("__Host-bp-admin-session=abc")).toBe(false);
  expect(await hint("bp-customer-session=")).toBe(false);
  vi.restoreAllMocks();
});
