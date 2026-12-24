import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import List, { meta as listMeta } from "./submissions";
import Create, { meta as createMeta } from "./submission-new";
import Detail, { meta as detailMeta } from "./submission";
import Queue, { meta as queueMeta } from "./submissions-admin";
import Review, { meta as reviewMeta } from "./submission-admin";
vi.mock("../identity/identity", () => ({
  default: ({
    capability,
    children,
  }: {
    capability: string;
    children: ReactNode;
  }) => <section aria-label={capability}>{children}</section>,
}));
vi.mock("../submissions/admin-list", () => ({
  default: () => <p>Review queue</p>,
}));
vi.mock("../submissions/list", () => ({
  default: () => <p>Seller history</p>,
}));
vi.mock("../submissions/pages", () => ({
  NewSubmission: () => <p>New private draft</p>,
}));
vi.mock("../submissions/seller-record", () => ({
  SaleHead: () => null,
  SellerRecord: "seller",
}));
vi.mock("../submissions/admin-record", () => ({
  AdminSubmissionRecord: "staff",
  SubmissionActions: "actions",
}));
vi.mock("../submissions/workspace", () => ({
  default: ({ record, admin }: { record: string; admin?: boolean }) => (
    <p>{admin && record === "staff" ? "Review decisions" : record}</p>
  ),
}));
// First here: React asks for a picture once in each document.
it("asks for the first game's picture in the page head, only on the game step", () => {
  const asked = () => document.querySelector('link[rel="preload"][as="image"]');
  const open = (path: string) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Create />
      </MemoryRouter>,
    ).unmount();
  };
  open("/sell/new?slug=dota-2");
  expect(asked()).toBeNull();
  open("/sell/new");
  expect(asked()?.getAttribute("href")).toMatch(/mlbb-banner-960.*\.avif/);
});

it("protects all five seller and review routes with their intended capability", () => {
  for (const meta of [listMeta, createMeta, detailMeta, queueMeta, reviewMeta])
    expect(meta()[0]?.title).toContain("PLAYORA");
  render(
    <MemoryRouter>
      <List />
      <Create />
      <Detail />
      <Queue />
      <Review />
    </MemoryRouter>,
  );
  expect(screen.getAllByRole("region", { name: "account" })).toHaveLength(3);
  expect(screen.getAllByRole("region", { name: "admin" })).toHaveLength(2);
  expect(screen.getByText("New private draft")).toBeVisible();
  expect(screen.getByText("Review decisions")).toBeVisible();
  // The seller's route never gets the staff record.
  expect(screen.getByText("seller")).toBeVisible();
});
