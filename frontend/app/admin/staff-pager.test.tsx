import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import { StaffRefresh } from "../ui/list-rows";
import { StaffPager } from "./staff-page";

const arrow = (element: HTMLElement) => {
  const icon = element.querySelector("svg.icon[data-directional]");
  return [
    icon?.querySelector("use")?.getAttribute("href")?.split("#")[1],
    icon?.previousSibling ? "after" : "before",
  ];
};

it("points Previous and Next with arrows that turn in Arabic (#930)", () => {
  render(
    <MemoryRouter initialEntries={["/admin/shop"]}>
      <StaffPager label="Product pages" count={50} next="n" nextLabel="Next" />
    </MemoryRouter>,
  );
  const previous = screen.getByRole("button", { name: "Previous" });
  expect(previous).toBeDisabled();
  expect(arrow(previous)).toEqual(["arrow-left", "before"]);
  expect(arrow(screen.getByRole("link", { name: "Next" }))).toEqual([
    "arrow-right",
    "after",
  ]);
});

it("draws Refresh with the site's two arrows (#930)", () => {
  render(<StaffRefresh loading={false} reload={() => undefined} />);
  expect(
    screen
      .getByRole("button", { name: "Refresh" })
      .querySelector("use")
      ?.getAttribute("href"),
  ).toMatch(/#refresh$/);
});
