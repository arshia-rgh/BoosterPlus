import "../../tests/dialog";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import RankLadder, { goalChoice, ladderCheck, starRange } from "./rank-ladder";
import { rankFamilyGroups } from "./rank-emblem";
import { MedallionContext } from "./medallion-slot";
import type { Option } from "./model";

const options: Option[] = [
  { key: "w3", label: "Warrior III", units: 3 },
  { key: "w2", label: "Warrior II", units: 3 },
  { key: "e5", label: "Epic V", units: 5 },
  { key: "e4", label: "Epic IV", units: 5 },
  { key: "m", label: "Mythic", units: 25, unit_start: 0 },
  { key: "h", label: "Mythical Honor", units: 25, unit_start: 25 },
];
const end = (key?: string, stars?: number) => ({ key, stars });

describe("ladderCheck", () => {
  it("waits for a current rank, then a goal, then the current stars", () => {
    expect(ladderCheck(options, end(), end(), true)).toEqual({
      state: "empty",
      message: "Pick your current rank",
    });
    expect(ladderCheck(options, end("e5"), end(), true)).toMatchObject({
      state: "incomplete",
      message: "Now pick your goal rank",
      needsStars: true,
    });
    expect(ladderCheck(options, end("e5"), end("m", 0), true)).toMatchObject({
      state: "incomplete",
      message: "Add your current stars",
    });
    expect(ladderCheck(options, end("e5", 2), end("m", 0), true).state).toBe(
      "valid",
    );
    // Without a required stars field the climb is complete at once.
    expect(ladderCheck(options, end("e5"), end("m", 0), false).state).toBe(
      "valid",
    );
  });
  it("keeps a lower or equal goal as invalid, with the next rank as the fix", () => {
    const lower = ladderCheck(options, end("h", 30), end("m", 3), true);
    expect(lower).toMatchObject({
      state: "invalid",
      message: "Your goal must be above \u2068Mythical Honor\u2069",
    });
    expect(lower.fix).toBeUndefined();
    const equal = ladderCheck(options, end("e5"), end("e5", 0), true);
    expect(equal).toMatchObject({
      state: "invalid",
      message: "Your goal must be above \u2068Epic V\u2069",
    });
    expect(equal.fix?.key).toBe("e4");
    // Same rank: the stars decide, and the message names them.
    expect(
      ladderCheck(options, end("m", 20), end("m", 10), true),
    ).toMatchObject({
      state: "invalid",
      message: "Your goal must be above \u2068Mythic\u2069, 20 stars",
    });
    expect(ladderCheck(options, end("m", 20), end("m", 21), true).state).toBe(
      "valid",
    );
  });
});

describe("goalChoice and starRange", () => {
  const groups = rankFamilyGroups(options);
  it("never offers the current rank itself unless it has stars to climb (R-052)", () => {
    const epic = groups.find((group) => group.name === "Epic");
    const mythic = groups.find((group) => group.name === "Mythic");
    const warrior = groups.find((group) => group.name === "Warrior");
    if (!epic || !mythic || !warrior) throw new Error("Missing groups");
    expect(goalChoice(epic, 2)?.option.key).toBe("e4");
    expect(goalChoice(mythic, 4)?.option.key).toBe("m");
    expect(goalChoice(warrior, 2)).toBeUndefined();
    expect(goalChoice(warrior, -1)?.option.key).toBe("w3");
  });
  it("reads the catalog's star range", () => {
    expect(starRange(options[0])).toEqual({ low: 0, high: 3 });
    expect(starRange(options[5])).toEqual({ low: 25, high: 49 });
    expect(starRange({ key: "x", label: "X", units: 0 })).toBeUndefined();
  });
});

describe("phone rank sheet (PR-6, D16)", () => {
  it("opens from the From row, closes on Escape and returns focus", () => {
    const change = vi.fn();
    render(
      <RankLadder
        slug="mobile-legends"
        options={options}
        current={end("e5", 2)}
        goal={end()}
        check={ladderCheck(options, end("e5", 2), end(), true)}
        change={change}
        messageId="message"
      />,
    );
    const from = screen.getByRole("button", { name: /From/ });
    from.focus();
    fireEvent.click(from);
    const sheet = screen.getByRole("dialog", { name: "Your current rank" });
    const cells = within(sheet).getAllByRole("radio");
    expect(cells).toHaveLength(4);
    expect(within(sheet).getByRole("radio", { name: "Epic" })).toBeChecked();
    fireEvent.keyDown(sheet, { key: "Escape" });
    fireEvent(sheet, new Event("cancel"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(change).not.toHaveBeenCalled();
  });
  it("picks a goal family and dims those below the current rank", () => {
    const change = vi.fn();
    const ladder = (goalKey?: string) => (
      <RankLadder
        slug="mobile-legends"
        options={options}
        current={end("e5", 2)}
        goal={end(goalKey)}
        check={ladderCheck(options, end("e5", 2), end(goalKey), true)}
        change={change}
        messageId="message"
      />
    );
    const view = render(ladder());
    const to = screen.getByRole("button", { name: /To/ });
    to.focus();
    fireEvent.click(to);
    const sheet = screen.getByRole("dialog", { name: "Your goal rank" });
    expect(
      within(sheet).getByRole("radio", { name: "Warrior" }),
    ).toBeDisabled();
    fireEvent.click(within(sheet).getByRole("radio", { name: "Mythic" }));
    expect(change).toHaveBeenCalledWith("goal", "m");
    view.rerender(ladder("m"));
    expect(to).toHaveFocus();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(sheet).toHaveTextContent("Your goal rank");
    expect(sheet).toHaveAttribute("inert");
    expect(sheet.querySelector("input:checked")).toHaveAccessibleName("Mythic");
    expect(sheet.querySelector("[data-checked]")).toHaveTextContent("Mythic");
    const from = screen.getByRole("button", { name: /From/ });
    from.focus();
    fireEvent.click(from);
    // The native close event for the previous opening can arrive later.
    fireEvent(sheet, new Event("close"));
    expect(screen.getByRole("dialog", { name: "Your current rank" })).toBe(
      sheet,
    );
    expect(within(sheet).getByRole("radio", { name: "Epic" })).toHaveFocus();
  });
});

describe("endpoint coins opt-in (OA-2, H-BT10b-3)", () => {
  const ladder = (medallions: boolean) => (
    <RankLadder
      slug="mobile-legends"
      options={options}
      current={end("e5", 2)}
      goal={end("m", 0)}
      check={ladderCheck(options, end("e5", 2), end("m", 0), false)}
      messageId="message"
      medallions={medallions}
    />
  );
  it("gives each read-only row an endpoint box whose direct child is the emblem", () => {
    const { container } = render(ladder(false));
    const boxes = container.querySelectorAll(
      "[data-read-only] .rank-ladder-row-emblem",
    );
    expect(boxes).toHaveLength(2);
    for (const box of boxes)
      expect(box.firstElementChild).toHaveClass("rank-goal-emblem");
  });
  it("asks for the coins only when the ladder opts in", async () => {
    const load = vi.fn(() => new Promise<never>(() => {}));
    const off = render(
      <MedallionContext.Provider value={load}>
        {ladder(false)}
      </MedallionContext.Provider>,
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(load).not.toHaveBeenCalled();
    off.unmount();
    render(
      <MedallionContext.Provider value={load}>
        {ladder(true)}
      </MedallionContext.Provider>,
    );
    await vi.waitFor(() => {
      expect(load).toHaveBeenCalled();
    });
  });
});

describe("disabled ladder (D10)", () => {
  const props = (change: () => void) => ({
    slug: "mobile-legends",
    options,
    current: end("e5", 2),
    goal: end("m", 0),
    check: ladderCheck(options, end("e5", 2), end("m", 0), true),
    change,
    messageId: "message",
  });
  /** No control in the ladder changes the climb, and no stop is a tab stop. */
  function expectLocked(container: HTMLElement, change: () => void) {
    const stops = within(container).getAllByRole("option", { hidden: true });
    expect(stops).toHaveLength(4);
    for (const stop of stops) {
      expect(stop).toHaveAttribute("aria-disabled", "true");
      expect(stop).toHaveAttribute("tabindex", "-1");
      fireEvent.click(stop);
      fireEvent.keyDown(stop, { key: "Enter" });
      fireEvent.keyDown(stop, { key: " " });
    }
    for (const radio of within(container).getAllByRole("radio", {
      name: /^(Now|Goal)$/,
    }))
      expect(radio).toBeDisabled();
    for (const row of within(container).getAllByRole("button", {
      name: /^(From|To)/,
    }))
      expect(row).toBeDisabled();
    expect(container.querySelector(".rank-ladder")).toHaveAttribute(
      "data-disabled",
    );
    expect(change).not.toHaveBeenCalled();
  }
  it("locks every stop with the disabled prop", () => {
    const change = vi.fn();
    const { container } = render(<RankLadder {...props(change)} disabled />);
    expectLocked(container, change);
  });
  it("locks inside a disabled fieldset and unlocks with it", async () => {
    const change = vi.fn();
    const view = (off: boolean) => (
      <form>
        <fieldset disabled={off}>
          <RankLadder {...props(change)} />
        </fieldset>
      </form>
    );
    const { container, rerender } = render(view(true));
    await vi.waitFor(() => {
      expect(container.querySelector(".rank-ladder")).toHaveAttribute(
        "data-disabled",
      );
    });
    expectLocked(container, change);
    rerender(view(false));
    await vi.waitFor(() => {
      expect(container.querySelector(".rank-ladder")).not.toHaveAttribute(
        "data-disabled",
      );
    });
    const stops = within(container).getAllByRole("option", { hidden: true });
    expect(stops.filter((stop) => stop.tabIndex === 0)).toHaveLength(1);
    // Epic is already current; Mythic changes it.
    fireEvent.click(stops[2] as HTMLElement);
    expect(change).toHaveBeenCalledWith("current", "m");
  });
});
