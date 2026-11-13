import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import {
  DirectoryFilters,
  directorySearch,
  mediaReturn,
} from "./directory-filters";
it("commits complete filters only on submit and strips undeclared return destinations", async () => {
  const apply = vi.fn();
  render(
    <MemoryRouter>
      <DirectoryFilters query="" apply={apply} states={["ready"]} />
    </MemoryRouter>,
  );
  const field = screen.getByLabelText("Customer ID");
  fireEvent.change(field, { target: { value: "partial" } });
  expect(apply).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  // An incomplete ID is named beside the field and focused (§8.1).
  expect(apply).not.toHaveBeenCalled();
  expect(field).toHaveAttribute("aria-invalid", "true");
  expect(
    screen.getByText(
      "Enter a complete account ID, or leave it blank for all accounts.",
    ),
  ).toBeInTheDocument();
  await waitFor(() => {
    expect(field).toHaveFocus();
  });
  fireEvent.change(field, {
    target: { value: "00000000-0000-4000-8000-000000000001" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  expect(apply).toHaveBeenCalledWith(
    "00000000-0000-4000-8000-000000000001",
    "",
  );
  expect(
    directorySearch("customer=partial&state=bad&after=../../&token=secret"),
  ).toBe("");
  expect(
    mediaReturn({
      mediaSearch: "state=ready&after=cursor&url=https://evil.test",
    }),
  ).toBe("/admin/media?state=ready&after=cursor");
  expect(mediaReturn({ returnTo: "https://evil.test" })).toBeNull();
});
