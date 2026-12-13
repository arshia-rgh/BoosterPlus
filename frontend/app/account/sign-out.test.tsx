import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { AvatarMenu } from "./header-account";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  command: vi.fn(() => Promise.reject(new Error("offline"))),
}));

it("clears a failed sign-out when the avatar menu opens again", async () => {
  render(
    <MemoryRouter>
      <AvatarMenu booster={false} name="Sam" workspace={false} />
    </MemoryRouter>,
  );
  fireEvent.click(
    screen.getByRole("menuitem", { name: "Sign out", hidden: true }),
  );
  expect(
    await screen.findByRole("alert", { hidden: true }),
  ).toBeInTheDocument();
  const menu = screen.getByRole("menu", { hidden: true });
  act(() => {
    menu.dispatchEvent(
      Object.assign(new Event("toggle"), { newState: "open" }),
    );
  });
  expect(screen.queryByRole("alert", { hidden: true })).toBeNull();
});
