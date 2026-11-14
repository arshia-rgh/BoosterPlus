import { useEffect, type ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { StageStatus } from "./types";

const models: unknown[] = [];
vi.mock("./gate", () => ({
  useSceneState: () => ({ tier: "light", minimal: false, paused: false }),
}));
vi.mock("./stage", () => ({
  Stage: ({
    model,
    onStatus,
    children,
  }: {
    model: unknown;
    onStatus: (status: StageStatus) => void;
    children: ReactNode;
  }) => {
    models.push(model);
    useEffect(() => {
      onStatus({ live: true, ready: true, ambient: false, moment: null });
    }, [onStatus]);
    return <div data-testid="item-stage">{children}</div>;
  },
}));

const { ItemStage } = await import("./item-stage");
const turn = () => (models.at(-1) as { turn: number }).turn;

describe("item inspect controls (§9.3)", () => {
  it("disables at ±30°, keeps focus in the group, and resets only when turned", () => {
    render(<ItemStage crystals={3} />);
    const left = screen.getByRole("button", { name: "Turn left" });
    const right = screen.getByRole("button", { name: "Turn right" });
    const reset = screen.getByRole("button", { name: "Reset view" });
    expect(reset).toBeDisabled();
    right.focus();
    fireEvent.click(right);
    expect(turn()).toBe(1);
    expect(reset).toBeEnabled();
    fireEvent.click(right);
    expect(turn()).toBe(2);
    expect(right).toBeDisabled();
    // The disabled button handed focus to the other turn button.
    expect(document.activeElement).toBe(left);
    // Arrow keys inside the group do the same, clamped.
    fireEvent.keyDown(left, { key: "ArrowLeft" });
    fireEvent.keyDown(left, { key: "ArrowLeft" });
    fireEvent.keyDown(left, { key: "ArrowLeft" });
    fireEvent.keyDown(left, { key: "ArrowLeft" });
    expect(turn()).toBe(-2);
    expect(left).toBeDisabled();
    expect(document.activeElement).toBe(right);
    reset.focus();
    fireEvent.click(reset);
    expect(turn()).toBe(0);
    expect(reset).toBeDisabled();
    expect(document.activeElement).toBe(right);
  });
});
