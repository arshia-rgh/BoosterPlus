import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import BoosterEarning, { meta as earningMeta } from "./booster-earning";
import BoosterEarnings, { meta as earningsMeta } from "./booster-earnings";
import BoosterWallet, { meta as walletMeta } from "./booster-wallet";
import EarningsAdmin from "./earnings-admin";
import PersonWalletAdmin from "./person-wallet-admin";
import TeamAdmin from "./team-admin";

vi.mock("../identity/identity", () => ({
  default: ({
    title,
    capability,
    children,
  }: {
    title: string;
    capability: string;
    children: ReactNode;
  }) => (
    <section aria-label={capability}>
      <h1>{title}</h1>
      {children}
    </section>
  ),
}));
vi.mock("../earnings/page", () => ({
  EarningsDetail: () => <p>Own pay agreement</p>,
  EarningsList: () => <p>Own earnings list</p>,
}));
// #570: staff see their own agreement view, apart from the booster's.
vi.mock("../earnings/staff-agreement", () => ({
  StaffAgreement: () => <p>Staff pay agreement</p>,
}));
vi.mock("../wallet/booster", () => ({
  default: () => <p>Own earnings wallet</p>,
}));
vi.mock("../earnings/pro-agreement", () => ({
  ProAgreement: () => <p>Own pay agreement</p>,
}));
vi.mock("../earnings/pro-earnings", () => ({
  ProEarnings: () => <p>Own earnings list</p>,
}));
vi.mock("../wallet/person", () => ({
  default: () => <p>Selected person wallet</p>,
}));
vi.mock("../admin/directory", () => ({
  default: ({ audience }: { audience: string }) => (
    <p>Directory audience: {audience}</p>
  ),
  DirectoryLead: () => null,
}));

it.each([
  [BoosterEarning, earningMeta, "Pay agreement", "Own pay agreement"],
  [BoosterEarnings, earningsMeta, "Your earnings", "Own earnings list"],
  [BoosterWallet, walletMeta, "Your earnings wallet", "Own earnings wallet"],
] as const)(
  "protects booster finance route %# and exposes its page metadata",
  (Page, meta, title, child) => {
    render(<Page />);
    expect(screen.getByRole("region", { name: "booster" })).toHaveTextContent(
      child,
    );
    expect(screen.getByRole("heading", { name: title })).toBeVisible();
    expect(meta()).toEqual([{ title: `${title} — PLAYORA` }]);
  },
);

it.each([
  [EarningsAdmin, "Booster pay agreement", "Staff pay agreement"],
  [PersonWalletAdmin, "Wallet detail", "Selected person wallet"],
] as const)(
  "protects staff finance route %# and selects its staff view",
  (Page, title, child) => {
    render(<Page />);
    expect(screen.getByRole("region", { name: "admin" })).toHaveTextContent(
      child,
    );
    expect(screen.getByRole("heading", { name: title })).toBeVisible();
  },
);

it.each([
  ["/admin/team/boosters", "Boosters", "booster"],
  ["/admin/team/staff", "Staff", "admin"],
] as const)(
  "protects %s and restricts the directory to its intended audience",
  (path, title, audience) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <TeamAdmin />
      </MemoryRouter>,
    );
    expect(screen.getByRole("region", { name: "admin" })).toHaveTextContent(
      `Directory audience: ${audience}`,
    );
    expect(screen.getByRole("heading", { name: title })).toBeVisible();
  },
);
