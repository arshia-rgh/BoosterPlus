import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import NotFound, { loader } from "./not-found";
import { PortalRoutingProvider } from "../portal-router";

it.each(["customer", "admin", "booster"] as const)(
  "keeps the %s destination on its host for an unknown clean URL",
  (portal) => {
    expect(loader()).toMatchObject({ data: null, init: { status: 404 } });
    render(
      <MemoryRouter initialEntries={["/unknown"]}>
        <PortalRoutingProvider
          routing={{
            portal,
            origins: {
              customer: "https://playora.example",
              admin: "https://admin.playora.example",
              booster: "https://pro.playora.example",
            },
          }}
        >
          <NotFound />
        </PortalRoutingProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "We can’t find that page",
    );
    // Storefront 404s lead home (04 §11); staff portals return to their
    // workspace on their own host.
    expect(
      screen.getByRole("link", {
        name:
          portal === "admin"
            ? "Return to Administration"
            : portal === "booster"
              ? "Return to Booster workspace"
              : "Go to homepage",
      }),
    ).toHaveAttribute("href", "/");
  },
);
