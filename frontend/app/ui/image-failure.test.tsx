import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GameThumbnail } from "../catalog/game-thumbnail";
import { ServiceRows } from "../catalog/service-rows";
import ShopArtwork from "../shop/artwork";

// R-030 (impeccable round 6): a picture that failed before hydration (no
// onError yet) is found at mount, and its fallback shows instead of the
// browser's broken-image glyph.
const descriptors = ["complete", "currentSrc", "naturalWidth"].map(
  (name) =>
    [
      name,
      Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, name),
    ] as const,
);
beforeEach(() => {
  Object.defineProperty(HTMLImageElement.prototype, "complete", {
    configurable: true,
    get: () => true,
  });
  Object.defineProperty(HTMLImageElement.prototype, "currentSrc", {
    configurable: true,
    get(this: HTMLImageElement) {
      return this.src;
    },
  });
  Object.defineProperty(HTMLImageElement.prototype, "naturalWidth", {
    configurable: true,
    get: () => 0,
  });
});
afterEach(() => {
  for (const [name, descriptor] of descriptors) {
    if (descriptor)
      Object.defineProperty(HTMLImageElement.prototype, name, descriptor);
    else Reflect.deleteProperty(HTMLImageElement.prototype, name);
  }
  vi.restoreAllMocks();
});

it("hides a game thumbnail that already failed: the name stands alone (asset 3)", () => {
  const { container } = render(<GameThumbnail slug="mobile-legends" />);
  expect(container).toBeEmptyDOMElement();
});

it("drops a row picture that already failed: the row is text-only (asset 7)", () => {
  const { container } = render(
    <MemoryRouter>
      <ServiceRows
        rows={[
          {
            service: "accounts",
            label: "Accounts",
            line: "Browse reviewed accounts.",
            href: "/accounts",
            picture: {
              src: "/artwork/service-cards/accounts-card-800.webp",
              avif: "/artwork/service-cards/accounts-card-800.avif 800w",
              webp: "/artwork/service-cards/accounts-card-800.webp 800w",
            },
          },
        ]}
      />
    </MemoryRouter>,
  );
  expect(container.querySelector(".service-row-picture")).toBeNull();
  expect(container.querySelector(".service-row")).toHaveTextContent("Accounts");
});

it("replaces an item picture that already failed with its typed tile (asset 2)", () => {
  const { container } = render(
    <ShopArtwork
      placement="card"
      source=""
      alt=""
      amountTile="Weekly Diamond Pass · Global"
    />,
  );
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector(".shop-amount-tile")).toHaveAttribute(
    "data-name",
    "Weekly Diamond Pass",
  );
});
