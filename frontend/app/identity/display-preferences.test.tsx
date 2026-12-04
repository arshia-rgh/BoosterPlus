import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it } from "vitest";
import { setMotionSetting } from "../ui/reduced-motion";
import { DisplayPreferences } from "./display-preferences";

afterEach(() => {
  setMotionSetting("device");
  window.localStorage.clear();
});

it("offers the motion setting on the preferences page (H-BT10a-1)", () => {
  // The language selector reads the current route.
  render(
    <MemoryRouter>
      <DisplayPreferences />
    </MemoryRouter>,
  );
  const group = screen.getByRole("group", { name: "Motion" });
  const device = screen.getByRole("radio", { name: "Follow device" });
  const reduce = screen.getByRole("radio", { name: "Reduce motion" });
  expect(group).toContainElement(device);
  expect(device).toBeChecked();
  fireEvent.click(reduce);
  expect(reduce).toBeChecked();
  expect(device).not.toBeChecked();
  fireEvent.click(device);
  expect(device).toBeChecked();
});
