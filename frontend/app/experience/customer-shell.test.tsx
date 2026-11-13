import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { sessionSchema } from "../identity/api";
import CustomerShell from "./customer-shell";

vi.mock("../account/activity", () => ({
  default: () => null,
  WorkspaceHeaderActions: () => null,
}));

it("puts the page before the workspace navigation in the DOM (keyboard order matches the phone layout)", () => {
  const session = sessionSchema.parse({
    user: {
      id: "customer",
      portal: "customer",
      email: "customer@example.invalid",
      display_name: "Customer",
      staff_alias: "",
      role: "customer",
      suspended: false,
      mfa_enabled: false,
      notify_updates: true,
    },
    portal: "customer",
    csrf_token: "a".repeat(64),
    google_enabled: false,
    google_linked: false,
    mfa_required: false,
    capabilities: ["account"],
    terms_version: "test",
    terms_url: "/terms",
  });
  const { container } = render(
    <MemoryRouter initialEntries={["/account"]}>
      <CustomerShell
        session={session}
        title="Overview"
        navigation={<aside className="workspace-rail">Navigation</aside>}
      >
        <main id="main">Page</main>
      </CustomerShell>
    </MemoryRouter>,
  );
  const shell = container.querySelector(".account-layout");
  const children = [...(shell?.children ?? [])].map((node) => node.tagName);
  expect(children.slice(0, 2)).toEqual(["MAIN", "ASIDE"]);
});
