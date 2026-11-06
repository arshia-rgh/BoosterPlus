import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import AdminPage, { meta as adminMeta } from "./notifications-admin";
import BoosterPage, { meta as boosterMeta } from "./notifications-booster";

vi.mock("../identity/identity", () => ({
  default: ({
    capability,
    children,
  }: {
    capability: string;
    children: ReactNode;
  }) => (
    <section aria-label={`Requires ${capability}`} title="guard">
      {children}
    </section>
  ),
}));
vi.mock("../support/notifications", () => ({
  default: () => <p>Activity list</p>,
}));

it.each([
  ["admin", AdminPage, adminMeta],
  ["booster", BoosterPage, boosterMeta],
])(
  "keeps the %s activity page behind its own sign-in",
  (capability, Page, meta) => {
    render(<Page />);
    const guard = screen.getByRole("region", {
      name: `Requires ${capability}`,
    });
    expect(guard).toHaveTextContent("Activity list");
    expect(meta()).toEqual([{ title: "Activity — PLAYORA" }]);
  },
);
