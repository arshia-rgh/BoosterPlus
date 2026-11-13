import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sceneProgress, useRankScene } from "./motion";

let reduced = false;
const mediaChanges = new Set<() => void>();
beforeEach(() => {
  reduced = false;
  mediaChanges.clear();
  localStorage.clear();
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: reduced,
      addEventListener: (_: string, callback: () => void) => {
        mediaChanges.add(callback);
      },
      removeEventListener: (_: string, callback: () => void) => {
        mediaChanges.delete(callback);
      },
    })),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
describe("accessible homepage motion", () => {
  it("clamps overscroll and handles an unscrollable scene", () => {
    expect(sceneProgress(100, 1500, 500)).toBe(0);
    expect(sceneProgress(-500, 1500, 500)).toBe(0.5);
    expect(sceneProgress(-2000, 1500, 500)).toBe(1);
    expect(sceneProgress(0, 500, 500)).toBe(0);
  });
  it("cancels paused animations and removes scroll observers on unmount", () => {
    const cancel = vi.fn();
    const animate = vi.fn(() => ({ pause: vi.fn(), cancel, currentTime: 0 }));
    Object.defineProperty(Element.prototype, "animate", {
      configurable: true,
      value: animate,
    });
    const remove = vi.spyOn(window, "removeEventListener");
    function Scene() {
      const ref = useRankScene(true);
      return (
        <section ref={ref}>
          <div className="rank-start" />
          <div className="rank-finish" />
          <div className="profile-stage" />
          <div className="rank-orbit" />
          <div className="journey-fill" />
        </section>
      );
    }
    const { container, unmount } = render(<Scene />);
    expect(container.querySelector("section")).toHaveAttribute(
      "data-enhanced",
      "true",
    );
    expect(animate).toHaveBeenCalledTimes(5);
    unmount();
    expect(cancel).toHaveBeenCalledTimes(5);
    expect(remove).toHaveBeenCalledWith("scroll", expect.any(Function));
    Reflect.deleteProperty(Element.prototype, "animate");
  });
});
