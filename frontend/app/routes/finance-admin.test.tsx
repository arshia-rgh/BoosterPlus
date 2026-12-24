import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import Page, { meta } from "./finance-admin";
vi.mock("../identity/identity", () => ({
  default: ({
    capability,
    children,
  }: {
    capability: string;
    children: ReactNode;
  }) => <section aria-label={capability}>{children}</section>,
}));
vi.mock("../payments/finance", () => ({
  default: () => <p>Payment reconciliation</p>,
  FinanceLead: () => null,
}));
it("requires administrator authority for payment finance", () => {
  expect(meta()[0]?.title).toContain("PLAYORA");
  render(<Page />);
  expect(screen.getByRole("region", { name: "admin" })).toHaveTextContent(
    "Payment reconciliation",
  );
});

it("redirects the older ?view= form to the view's sub-route (03 §3.1)", async () => {
  const { loader } = await import("./finance-admin");
  const location = (url: string) => {
    try {
      loader({ request: new Request(url) });
      return null;
    } catch (error) {
      expect(error).toBeInstanceOf(Response);
      return (error as Response).headers.get("Location");
    }
  };
  expect(
    location(
      "https://admin.example/finance?view=withdrawals&portal=booster&state=pending",
    ),
  ).toBe("/finance/withdrawals?portal=booster&state=pending");
  expect(location("https://x.example/admin/finance?view=policy")).toBe(
    "/admin/finance/policy",
  );
  expect(location("https://x.example/admin/finance?view=unknown&a=1")).toBe(
    "/admin/finance?a=1",
  );
  expect(
    location("https://x.example/admin/finance/deposits?view=deposits"),
  ).toBe("/admin/finance/deposits");
  expect(location("https://x.example/admin/finance/bogus")).toBe(
    "/admin/finance",
  );
  expect(
    location("https://x.example/admin/finance/payouts?payoutAfter=a"),
  ).toBeNull();
  expect(location("https://x.example/admin/finance")).toBeNull();
});

it("never redirects a view's single-fetch data request (round 14, S1)", async () => {
  const { loader } = await import("./finance-admin");
  const location = (url: string) => {
    try {
      loader({ request: new Request(url) });
      return null;
    } catch (error) {
      expect(error).toBeInstanceOf(Response);
      return (error as Response).headers.get("Location");
    }
  };
  const routes = "_routes=..%2Fapp%2Froutes%2Ffinance-admin";
  for (const view of ["cases", "deposits", "withdrawals", "payouts", "policy"])
    expect(
      location(`https://x.example/admin/finance/${view}.data?${routes}`),
    ).toBeNull();
  expect(location(`https://x.example/admin/finance.data?${routes}`)).toBeNull();
  // The older form still redirects, to the page address without `_routes`.
  expect(
    location(`https://x.example/admin/finance.data?view=deposits&${routes}`),
  ).toBe("/admin/finance/deposits");
  expect(
    location(`https://x.example/admin/finance/bogus.data?${routes}&a=1`),
  ).toBe("/admin/finance?a=1");
});

it("does not redirect when no request is available", async () => {
  const { loader } = await import("./finance-admin");
  expect(loader()).toBeNull();
});
