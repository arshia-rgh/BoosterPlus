import { expect, it } from "vitest";
import { routeLine, serviceLabel, serviceTitle } from "./work-presentation";

it("turns a service key into words and leaves a name as written", () => {
  expect(serviceLabel("rank_boost")).toBe("Rank boost");
  expect(serviceLabel("duo-queue")).toBe("Duo queue");
  expect(serviceLabel("Ranked wins")).toBe("Ranked wins");
  expect(serviceLabel("MMR")).toBe("MMR");
  expect(serviceLabel("")).toBe("Boost");
});

it("prefers the backend's service name and draws the route from rank_route only (H3)", () => {
  expect(
    serviceTitle({ service: "rank_boost", service_name: "Custom rank boost" }),
  ).toBe("Custom rank boost");
  expect(serviceTitle({ service: "rank_boost" })).toBe("Rank boost");
  expect(serviceTitle({ service: "rank_boost", service_name: " " })).toBe(
    "Rank boost",
  );
  expect(
    routeLine({
      from: {
        rank: "option_17",
        label: "Epic III",
        units: "3",
        units_display: "3 stars",
      },
      to: { rank: "option_25", label: "Mythic" },
    }),
  ).toBe("Epic III 3 stars → Mythic");
  expect(routeLine(undefined)).toBe("");
});

it("joins a package name's separators so no phone line starts with one (Y5)", () => {
  expect(
    serviceTitle({
      service: "package_1",
      service_name: "Mythic to Honor · 25-star climb · account play",
    }),
  ).toBe("Mythic to Honor\u00a0· 25-star climb\u00a0· account play");
});
