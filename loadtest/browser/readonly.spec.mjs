import { test, expect } from "@playwright/test";
import { configuration, readonlyClient } from "./context.mjs";
test("bounded anonymous deployment smoke", async () => {
  const config = await configuration();
  const get = readonlyClient(config);
  for (const path of ["/", "/games", "/accounts", "/contact", "/how-it-works", "/terms"]) {
    const response = await get(path);
    expect(response.status).toBe(200);
    expect(response.body).toContain("<html");
  }
  const status = await get("/api/v1/status");
  expect(status.status).toBe(200);
  expect(JSON.parse(status.body).service).toBe("booster-plus");
  const games = await get("/api/v1/catalog/games");
  expect(games.status).toBe(200);
  expect(() => JSON.parse(games.body)).not.toThrow();
  for (const portal of ["admin", "booster"]) {
    const login = await get("/login", portal);
    expect(login.status).toBe(200);
    expect(login.body).toContain("<html");
  }
});
