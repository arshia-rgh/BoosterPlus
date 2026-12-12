import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { readdirSync, readFileSync } from "node:fs";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { setMotionSetting } from "../ui/reduced-motion";
import { emptyField, type Field, type Service } from "../catalog/model";
import type { Game } from "../catalog/game-state";
import type { HeroClimb } from "./hero-climb";
import { stageFor } from "./stage";
import type { ToolView } from "./tool-view";
import ValorantTool, { Greyed } from "./tools/tool-valorant";

// Card #463: a fixture catalog (staff supply in real life). Tiers of three
// numbered divisions with 100 RR each, Radiant without RR, and a region.
const tiers = ["Iron", "Bronze", "Silver", "Gold", "Platinum", "Diamond"];
const ranks = {
  key: "ranks",
  label: "Ranks",
  kind: "rank",
  options: [
    ...tiers.flatMap((tier) =>
      [1, 2, 3].map((n) => ({ key: `${tier}${String(n)}`, units: 100 })),
    ),
    { key: "Radiant", units: 0 },
  ].map((option) => ({
    ...option,
    label: option.key.replace(/(\d)$/, " $1"),
  })),
};
const regions = {
  key: "regions",
  label: "Regions",
  kind: "select",
  options: ["Europe", "Latin America"].map((label) => ({
    key: label,
    label,
    units: 0,
  })),
};
const field = (key: string, type: string, extra: Partial<Field> = {}) =>
  ({
    ...emptyField(key),
    label: key,
    type,
    stage: "estimate",
    ...extra,
  }) as Field;
const service = (key: string, name: string) =>
  ({
    key,
    name,
    description: "",
    evaluator: "pricing-v1",
    fields: [
      field("from_rank", "rank", { reference: "ranks" }),
      field("from_units", "integer", { unit: "RR", min: "0", max: "100" }),
      field("to_rank", "rank", { reference: "ranks" }),
      field("to_units", "integer", { unit: "RR", min: "0", max: "100" }),
      field("Region", "select", { reference: "regions" }),
    ],
    rules: [
      {
        key: "climb",
        kind: "progression",
        message: "",
        from: "from_rank",
        to: "to_rank",
        from_units: "from_units",
        to_units: "to_units",
      },
    ],
  }) as Service;
const view = (count = 1): ToolView => ({
  slug: "valorant",
  services: [
    service("rank_boost", "Rank boost"),
    service("duo_boost", "Duo rank boost"),
  ].slice(0, count),
  config: { references: [ranks, regions] as never },
});
const game = { slug: "valorant", name: "VALORANT" } as Game;
const props = { game, stage: stageFor("valorant"), climb: null };

function Arrived() {
  const location = useLocation();
  const state = location.state as { climbChoice?: unknown };
  return (
    <output data-path={location.pathname}>
      {JSON.stringify(state.climbChoice)}
    </output>
  );
}
function show(element: React.ReactElement) {
  const router = createMemoryRouter(
    [
      { path: "/", element },
      { path: "/games/valorant/boosting/:service", element: <Arrived /> },
    ],
    { initialEntries: ["/"] },
  );
  return render(<RouterProvider router={router} />);
}
const select = (name: string) =>
  screen.getByRole<HTMLSelectElement>("combobox", { name });
const range = () => screen.getByRole<HTMLInputElement>("slider");
const number = () => screen.getByRole<HTMLInputElement>("spinbutton");

it("groups ranks by tier, keeps RR in one value and hands the climb over", async () => {
  const { container } = show(<ValorantTool {...props} view={view()} />);
  const current = select("Current rank");
  expect(
    [...current.querySelectorAll("optgroup")].map((group) => group.label),
  ).toEqual(tiers);
  // A tier without divisions is a plain option.
  expect(current.querySelector(":scope > option[value='Radiant']")).not.toBe(
    null,
  );
  // No rank yet: the RR pair is disabled and empty.
  expect(range()).toBeDisabled();
  expect(number()).toHaveValue(null);
  fireEvent.change(current, { target: { value: "Gold2" } });
  expect(range()).toBeEnabled();
  // Empty, the slider says so, and only a slider key sets its minimum.
  expect(range()).toHaveAttribute("aria-valuetext", "Not set");
  fireEvent.keyUp(range(), { key: "Tab" });
  fireEvent.keyUp(range(), { key: "Shift", shiftKey: true });
  fireEvent.keyUp(range(), { key: "Escape" });
  fireEvent.keyUp(range(), { key: "Home", ctrlKey: true });
  expect(number()).toHaveValue(null);
  fireEvent.keyUp(range(), { key: "Home" });
  expect(number()).toHaveValue(0);
  // A press at the start sets the minimum too.
  fireEvent.change(number(), { target: { value: "" } });
  expect(number()).toHaveValue(null);
  fireEvent.pointerUp(range(), { button: 2 });
  fireEvent.pointerUp(range(), { ctrlKey: true });
  expect(number()).toHaveValue(null);
  fireEvent.pointerUp(range());
  expect(number()).toHaveValue(0);
  expect(range()).not.toHaveAttribute("aria-valuetext");
  fireEvent.change(range(), { target: { value: "64" } });
  expect(number()).toHaveValue(64);
  fireEvent.change(number(), { target: { value: "250" } });
  expect(range()).toHaveValue("100");
  expect(number()).toHaveValue(100);
  fireEvent.change(number(), { target: { value: "47" } });
  expect(range()).toHaveValue("47");
  const fill = container.querySelector<HTMLElement>(".home-val-fill");
  // No goal yet: the readout draws no fill.
  expect(fill?.style.transform).toBe("scaleX(0)");
  // Radiant has no RR range: the pair empties and disables again.
  fireEvent.change(current, { target: { value: "Radiant" } });
  expect(range()).toBeDisabled();
  expect(number()).toHaveValue(null);
  fireEvent.change(current, { target: { value: "Gold2" } });
  fireEvent.change(number(), { target: { value: "47" } });
  const scale = () =>
    Number(/scaleX\((.+)\)/.exec(fill?.style.transform ?? "")?.[1]);
  // A climb that cannot be built draws no fill.
  fireEvent.change(select("Goal rank"), { target: { value: "Gold1" } });
  expect(scale()).toBe(0);
  // Five divisions to Diamond 1: 47 RR is a fifth of the first one.
  fireEvent.change(select("Goal rank"), { target: { value: "Diamond1" } });
  expect(scale()).toBeCloseTo(0.47 / 5);
  fireEvent.change(select("Region"), { target: { value: "Europe" } });
  // The readout echoes the pair; it is decorative.
  const readout = container.querySelector(".home-val-readout");
  expect(readout).toHaveAttribute("aria-hidden", "true");
  // Riot's tier badges (#463); each caption keeps the division.
  expect(readout?.textContent).toBe("Gold 2Diamond 1");
  expect(
    [...(readout?.querySelectorAll("img") ?? [])].map((image) =>
      image.getAttribute("data-cell"),
    ),
  ).toEqual(["3", "5"]);
  fireEvent.click(screen.getByRole("link", { name: "Build this boost" }));
  const arrived = await screen.findByRole("status");
  expect(arrived).toHaveAttribute(
    "data-path",
    "/games/valorant/boosting/custom",
  );
  expect(JSON.parse(arrived.textContent)).toEqual({
    service: "rank_boost",
    answers: {
      from_rank: "Gold2",
      from_units: "47",
      to_rank: "Diamond1",
      Region: "Europe",
    },
    example: false,
  });
});

it("names why an incomplete or lower climb cannot be built", async () => {
  show(<ValorantTool {...props} view={view()} />);
  const build = screen.getByRole("link", { name: "Build this boost" });
  // Nothing chosen yet: it reads as the action, not as unavailable.
  expect(build).not.toHaveAttribute("aria-disabled");
  fireEvent.click(build);
  const message = await screen.findByText("Pick your current rank");
  expect(message).toHaveAttribute("aria-live", "polite");
  // After the button, so the reason never moves it from under the pointer.
  expect(
    build.compareDocumentPosition(message) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  await waitFor(() => {
    expect(message).toHaveFocus();
  });
  fireEvent.change(select("Current rank"), { target: { value: "Gold2" } });
  fireEvent.change(select("Goal rank"), { target: { value: "Iron1" } });
  expect(
    screen.getByText("Your goal must be above \u2068Gold 2\u2069"),
  ).toBeVisible();
  expect(build).toHaveAttribute("aria-disabled", "true");
  build.focus();
  fireEvent.click(build);
  await waitFor(() => {
    expect(message).toHaveFocus();
  });
  expect(screen.queryByRole("status")).toBe(null);
});

it("offers each published boost service as a radio card", () => {
  show(<ValorantTool {...props} view={view(2)} />);
  const modes = screen.getByRole("group", { name: "Boost type" });
  const radios = within(modes).getAllByRole("radio");
  expect(radios.map((radio) => radio.closest("label")?.textContent)).toEqual([
    "Rank boost",
    "Duo rank boost",
  ]);
  expect(radios[0]).toBeChecked();
  fireEvent.change(select("Current rank"), { target: { value: "Gold2" } });
  fireEvent.click(screen.getByRole("link", { name: "Build this boost" }));
  expect(screen.getByText("Now pick your goal rank")).toBeInTheDocument();
  fireEvent.click(radios[1] as HTMLElement);
  expect(radios[1]).toBeChecked();
  // A new service starts empty, with no reason from the last one.
  expect(select("Current rank")).toHaveValue("");
  expect(screen.queryByText(/Pick your current rank/)).toBeNull();
  expect(
    screen.getByRole("link", { name: "Build this boost" }),
  ).toHaveAttribute("href", "/games/valorant/boosting/duo_boost");
});

// The priced climb alone cannot tell a single-service game, so it links by
// key; #461 sends the view, which gives /custom when there is one service.
it("links the priced climb to its service's configurator", () => {
  const only = view().services[0] as Service;
  const climb = {
    slug: "valorant",
    service: only,
    config: view().config,
  } as unknown as HeroClimb;
  show(<ValorantTool {...props} climb={climb} view={null} />);
  expect(
    screen.getByRole("link", { name: "Build this boost" }),
  ).toHaveAttribute("href", "/games/valorant/boosting/rank_boost");
});

it("offers no climb when the goal rank is asked later", () => {
  const boost = service("rank_boost", "Rank boost");
  const later = {
    ...boost,
    fields: boost.fields.map((item) =>
      item.key === "to_rank" ? { ...item, stage: "order" as const } : item,
    ),
  };
  show(
    <ValorantTool
      {...props}
      view={{ ...view(), services: [later] as never }}
    />,
  );
  expect(screen.queryByRole("combobox", { name: "Current rank" })).toBe(null);
  expect(
    screen.getByRole("link", { name: "Build this boost" }),
  ).toHaveAttribute("href", "/games/valorant/boosting");
});

it("asks RR only when the catalog asks it at the estimate stage", async () => {
  const boost = service("rank_boost", "Rank boost");
  const later = {
    ...boost,
    fields: boost.fields.map((item) =>
      item.key === "from_units" ? { ...item, stage: "order" as const } : item,
    ),
  };
  show(
    <ValorantTool
      {...props}
      view={{ ...view(), services: [later] as never }}
    />,
  );
  expect(screen.queryAllByLabelText("Current RR")).toHaveLength(0);
  fireEvent.change(select("Current rank"), { target: { value: "Gold2" } });
  fireEvent.change(select("Goal rank"), { target: { value: "Gold3" } });
  fireEvent.click(screen.getByRole("link", { name: "Build this boost" }));
  const arrived = await screen.findByRole("status");
  const arrivedChoice = JSON.parse(arrived.textContent) as { answers: unknown };
  expect(arrivedChoice.answers).toEqual({
    from_rank: "Gold2",
    to_rank: "Gold3",
  });
});

it("falls back to the boosting page without a published climb", () => {
  show(<ValorantTool {...props} view={{ ...view(), services: [] }} />);
  expect(
    screen.getByRole("link", { name: "Build this boost" }),
  ).toHaveAttribute("href", "/games/valorant/boosting");
});

it("greys the published tool: names, nothing chosen, no thumb, and the readout apart", () => {
  const { container } = show(
    <Greyed
      {...props}
      view={view(2)}
      describedBy="state"
      primary={{ label: "Browse accounts", to: "/games/valorant/accounts" }}
    />,
  );
  const fieldset = container.querySelector("fieldset.tool-fieldset");
  expect(fieldset).toBeDisabled();
  expect(fieldset).toHaveAttribute("aria-describedby", "state");
  // The readout: its own greyed region, decorative, before the fieldset.
  const readout = container.querySelector(".home-val-readout");
  expect(readout).toHaveClass("tool-greyed");
  expect(readout).toHaveAttribute("aria-hidden", "true");
  expect(fieldset?.contains(readout ?? null)).toBe(false);
  expect(readout?.compareDocumentPosition(fieldset as Node) ?? 0).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  // The ladder's two ends, with their emblems; nothing chosen (#548).
  expect(readout?.textContent).toBe("Iron 1Radiant");
  expect(readout?.querySelectorAll("img")).toHaveLength(2);
  expect(select("Current rank")).toHaveValue("");
  expect(select("Current rank").querySelectorAll("option")).toHaveLength(20);
  // Greyed, the empty choice is a dash, never an instruction.
  expect(select("Current rank").options[0]?.text).toBe("—");
  expect(range()).toBeDisabled();
  expect(number()).toHaveValue(null);
  for (const radio of screen.getAllByRole("radio"))
    expect(radio).not.toBeChecked();
  // Another service is open: its link replaces the actions, after the
  // fieldset, and no disabled button is drawn.
  expect(screen.queryByRole("button")).toBe(null);
  const link = screen.getByRole("link", { name: "Browse accounts" });
  expect(fieldset?.contains(link)).toBe(false);
});

it("greys an unpublished tool as labels and one dash per list", () => {
  show(<Greyed {...props} view={null} describedBy="state" primary={null} />);
  for (const name of ["Current rank", "Goal rank"]) {
    const list = select(name);
    expect(list).toBeDisabled();
    expect([...list.options].map((option) => option.text)).toEqual(["—"]);
  }
  for (const input of screen.getAllByLabelText("Current RR"))
    expect(input).toBeDisabled();
  expect(screen.queryByRole("radio")).toBe(null);
  expect(
    screen.getByRole("button", { name: "Build this boost" }),
  ).toBeDisabled();
});

it("greys a tool with no rank climb published as the empty frame", () => {
  const placements = {
    ...service("placements", "Placement matches"),
    rules: [],
  } as Service;
  show(
    <Greyed
      {...props}
      view={{ ...view(), services: [placements] }}
      describedBy="state"
      primary={null}
    />,
  );
  expect([...select("Current rank").options].map((item) => item.text)).toEqual([
    "—",
  ]);
  expect(screen.queryByRole("combobox", { name: "Region" })).toBe(null);
});

it("shows only its own fields for a service without a rank climb", () => {
  const placements = {
    ...service("placements", "Placement matches"),
    rules: [],
  } as Service;
  show(
    <ValorantTool
      {...props}
      view={{ ...view(), services: [...view().services, placements] }}
    />,
  );
  fireEvent.click(screen.getByRole("radio", { name: "Placement matches" }));
  expect(screen.queryByRole("combobox", { name: "Current rank" })).toBe(null);
  expect(screen.queryByRole("slider")).toBe(null);
  expect(select("Region")).toBeEnabled();
  const build = screen.getByRole("link", { name: "Build this boost" });
  expect(build).not.toHaveAttribute("aria-disabled");
  expect(build).toHaveAttribute("href", "/games/valorant/boosting/placements");
});

it("passes a multi-select field's choices to the configurator", async () => {
  const roles = {
    key: "roles",
    label: "Roles",
    kind: "select",
    options: ["Duelist", "Sentinel"].map((label) => ({
      key: label,
      label,
      units: 0,
    })),
  };
  const boost = service("rank_boost", "Rank boost");
  const withRoles = {
    ...boost,
    fields: [
      ...boost.fields,
      field("Roles", "multiselect", { reference: "roles" }),
    ],
  };
  show(
    <ValorantTool
      {...props}
      view={{
        ...view(),
        services: [withRoles],
        config: { references: [ranks, regions, roles] as never },
      }}
    />,
  );
  fireEvent.click(screen.getByRole("checkbox", { name: "Sentinel" }));
  expect(screen.getByRole("checkbox", { name: "Sentinel" })).toBeChecked();
  fireEvent.change(select("Current rank"), { target: { value: "Gold2" } });
  fireEvent.change(select("Goal rank"), { target: { value: "Gold3" } });
  fireEvent.click(screen.getByRole("link", { name: "Build this boost" }));
  const arrived = await screen.findByRole("status");
  const arrivedChoice = JSON.parse(arrived.textContent) as { answers: unknown };
  expect(arrivedChoice.answers).toEqual({
    from_rank: "Gold2",
    to_rank: "Gold3",
    Roles: ["Sentinel"],
  });
});

// React hoists a tool sheet's link above tokens.css, so every tool sheet
// declares the whole layer order first (coordinator rule, cards #461-#465).
it("starts every homepage tool sheet with the shared layer order", () => {
  const tokens = readFileSync("app/ui/tokens.css", "utf8");
  const order = /@layer [\w, -]+;/.exec(tokens)?.[0];
  expect(order).toBeTruthy();
  const sheets = readdirSync("app/home/tools").filter((name) =>
    name.endsWith(".css"),
  );
  expect(sheets).toContain("tool-valorant.css");
  for (const name of sheets) {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- names listed from the repository's own tools folder
    const css = readFileSync(`app/home/tools/${name}`, "utf8").replace(
      /\/\*[\s\S]*?\*\//g,
      "",
    );
    expect(css.trimStart().startsWith(order ?? "-"), name).toBe(true);
  }
});

// #463 item 9.3, "Hold the angle": a chosen badge steps in, a valid climb
// marks the band, a mouse pans it; reduced motion and a greyed tool are still.
afterEach(() => {
  setMotionSetting("device");
  vi.unstubAllGlobals();
});
function withBand(element: React.ReactElement) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })),
  );
  const shown = show(
    <div className="home-tool">
      {element}
      <div className="home-aperture" />
    </div>,
  );
  const band = shown.container.querySelector<HTMLElement>(".home-aperture");
  if (!band) throw new Error("no band");
  return { ...shown, band };
}
const climb = () => {
  fireEvent.change(select("Current rank"), { target: { value: "Gold2" } });
  fireEvent.change(number(), { target: { value: "50" } });
  fireEvent.change(select("Goal rank"), { target: { value: "Diamond1" } });
};

it("steps a chosen badge in and moves the band only with a mouse", async () => {
  const { container, band, unmount } = withBand(
    <ValorantTool {...props} view={view()} />,
  );
  const badges = container.querySelectorAll(".home-val-badge");
  expect([...badges].some((badge) => badge.hasAttribute("data-step"))).toBe(
    false,
  );
  climb();
  expect(badges[0]).toHaveAttribute("data-step");
  expect(badges[1]).toHaveAttribute("data-step");
  await waitFor(() => {
    expect(band).toHaveAttribute("data-climb");
  });
  fireEvent.pointerMove(band, { clientX: 5, pointerType: "touch" });
  await new Promise((done) => setTimeout(done, 50));
  expect(band.style.getPropertyValue("--val-x")).toBe("");
  fireEvent.pointerMove(band, { clientX: 5, pointerType: "mouse" });
  await waitFor(() => {
    expect(band.style.getPropertyValue("--val-x")).not.toBe("");
  });
  // A rank change keeps the pan; only Close in follows the climb.
  fireEvent.change(select("Goal rank"), { target: { value: "Gold1" } });
  expect(band.style.getPropertyValue("--val-x")).not.toBe("");
  await waitFor(() => {
    expect(band).not.toHaveAttribute("data-climb");
  });
  fireEvent.pointerLeave(band);
  expect(band.style.getPropertyValue("--val-x")).toBe("");
  unmount();
  expect(band).not.toHaveAttribute("data-climb");
});

it("keeps the band still under Reduce motion and in a greyed tool", async () => {
  setMotionSetting("reduce");
  const { band } = withBand(<ValorantTool {...props} view={view()} />);
  climb();
  fireEvent.pointerMove(band, { clientX: 5, pointerType: "mouse" });
  await new Promise((done) => setTimeout(done, 50));
  expect(band).not.toHaveAttribute("data-climb");
  expect(band.style.getPropertyValue("--val-x")).toBe("");
});

it("never moves the band of a greyed tool", async () => {
  const { band } = withBand(
    <Greyed {...props} view={view(2)} describedBy="state" primary={null} />,
  );
  fireEvent.pointerMove(band, { clientX: 5, pointerType: "mouse" });
  await new Promise((done) => setTimeout(done, 50));
  expect(band).not.toHaveAttribute("data-climb");
  expect(band.style.getPropertyValue("--val-x")).toBe("");
});
