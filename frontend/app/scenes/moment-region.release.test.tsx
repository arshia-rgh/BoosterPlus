import { act, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";

// A normal (non-preview) build: the Static tier, and no scene posters,
// because the posters ship only with the 3D experience (preview builds).
vi.mock("./gate", () => ({
  useSceneState: () => ({ tier: "static", minimal: false, paused: false }),
  setPaused: () => undefined,
}));
vi.mock("./stage", () => ({
  Stage: () => <div data-testid="moment-stage" />,
}));

const { MomentRegion } = await import("./moment-region");

it("a normal build renders no moment region and no preview poster", async () => {
  const view = render(
    <section>
      <p className="text">Paid.</p>
      <MomentRegion
        orderId="order-release"
        kind="payment"
        decision={{ kind: "payment", recordTime: "2026-11-13T11:00:00Z" }}
        scene={{
          variant: "mlbb",
          object: "token",
          target: "legend",
          plate: "/plate.avif",
          atlas: "/atlas.webp",
        }}
        focusTarget={() => document.querySelector(".text")}
      />
    </section>,
  );
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(view.queryByTestId("moment-stage")).toBeNull();
  expect(view.container.querySelector("source, img")).toBeNull();
});
