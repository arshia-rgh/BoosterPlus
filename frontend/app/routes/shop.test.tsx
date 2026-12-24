import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import List, { meta as listMeta } from "./shop-admin";
import Editor, { meta as editorMeta } from "./shop-product-admin";
import Suppliers, { meta as suppliersMeta } from "./suppliers-admin";
vi.mock("../identity/identity", () => ({
  default: ({
    children,
    capability,
    action,
  }: {
    children: ReactNode;
    capability: string;
    action?: ReactNode;
  }) => (
    <section aria-label={capability}>
      {action}
      {children}
    </section>
  ),
}));
vi.mock("../shop/list", () => ({
  ShopProducts: () => <p>Private shop catalog</p>,
  ShopProductsLead: () => null,
  NewProductLink: () => <a href="/admin/shop?new=1">New product draft</a>,
}));
vi.mock("../shop/editor", () => ({
  ShopProductEditor: () => <p>Product authoring workspace</p>,
}));
vi.mock("../suppliers/library", () => ({
  SupplierLibrary: () => <p>Private supplier library</p>,
  SuppliersLead: () => null,
}));
it("protects shop authoring routes with separate administrator identity", () => {
  expect(listMeta()[0]?.title).toContain("PLAYORA");
  expect(editorMeta()[0]?.title).toContain("PLAYORA");
  expect(suppliersMeta()[0]?.title).toContain("PLAYORA");
  render(
    <>
      <List />
      <Editor />
      <Suppliers />
    </>,
  );
  expect(screen.getAllByRole("region", { name: "admin" })).toHaveLength(3);
  expect(screen.getByText("Private shop catalog")).toBeVisible();
  // The create action sits in the page header (04 §14.1).
  expect(screen.getByRole("link", { name: "New product draft" })).toBeVisible();
  expect(screen.getByText("Product authoring workspace")).toBeVisible();
  expect(screen.getByText("Private supplier library")).toBeVisible();
});
