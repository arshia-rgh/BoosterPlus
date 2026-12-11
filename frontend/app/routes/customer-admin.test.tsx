import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import Page from "./customer-admin";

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
    <>
      <h1>
        {title} {capability}
      </h1>
      {children}
    </>
  ),
}));
vi.mock("../admin/customer-profile", () => ({
  default: () => <p>Customer profile child</p>,
}));

it("mounts the customer profile behind the admin identity (#527)", () => {
  render(<Page />);
  expect(
    screen.getByRole("heading", { name: "Customer profile admin" }),
  ).toBeInTheDocument();
  expect(screen.getByText("Customer profile child")).toBeInTheDocument();
});
