import { StrictMode } from "react";
import { render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PortalModel } from "./types";

const state = {
  tier: "full" as "full" | "light" | "static",
  minimal: false,
  paused: false,
};
const handles: {
  unregister: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
}[] = [];
const registerStage = vi.fn(() => {
  const handle = { update: vi.fn(), skip: vi.fn(), unregister: vi.fn() };
  handles.push(handle);
  return handle;
});

vi.mock("./gate", () => ({
  useSceneState: () => state,
  setPaused: vi.fn(),
}));
vi.mock("./host", () => ({ registerStage }));

const { Stage } = await import("./stage");

const model: PortalModel = {
  type: "portal",
  plates: { art: null, depth: null, views: {} },
  view: null,
  entrance: false,
  empty: false,
};

describe("Stage lifecycle (threejs-experience-spec §4.3, §14.4)", () => {
  beforeEach(() => {
    registerStage.mockClear();
    handles.length = 0;
    state.tier = "full";
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders only the aria-hidden poster and requests no host in the Static tier", async () => {
    state.tier = "static";
    const { container } = render(
      <Stage
        kind="ascent"
        model={model}
        poster={<img alt="" src="/p.jpg" />}
      />,
    );
    expect(
      container.querySelector(".stage-poster")?.getAttribute("aria-hidden"),
    ).toBe("true");
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(registerStage).not.toHaveBeenCalled();
    expect(container.querySelector("button")).toBeNull();
  });

  it("leaves exactly one live registration after a Strict Mode double mount, and none after unmount", async () => {
    const { unmount } = render(
      <StrictMode>
        <Stage kind="ascent" model={model} poster={<span />} />
      </StrictMode>,
    );
    await waitFor(() => {
      expect(registerStage).toHaveBeenCalled();
    });
    const live = () =>
      handles.filter((handle) => handle.unregister.mock.calls.length === 0)
        .length;
    expect(live()).toBe(1);
    unmount();
    expect(live()).toBe(0);
  });

  it("passes model changes through update() without re-registering", async () => {
    const { rerender } = render(
      <Stage kind="ascent" model={model} poster={<span />} />,
    );
    await waitFor(() => {
      expect(registerStage).toHaveBeenCalledTimes(1);
    });
    rerender(
      <Stage
        kind="ascent"
        model={{ ...model, view: "shop" }}
        poster={<span />}
      />,
    );
    expect(registerStage).toHaveBeenCalledTimes(1);
    expect(handles[0]?.update).toHaveBeenCalledWith({ ...model, view: "shop" });
  });

  it("keeps the poster when the projection could not be built", async () => {
    render(<Stage kind="ascent" model={null} poster={<span />} />);
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(registerStage).not.toHaveBeenCalled();
  });
});
