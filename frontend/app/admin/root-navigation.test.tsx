import { fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router";
import { expect, it } from "vitest";
import AdminApp, { ErrorBoundary } from "../../admin-app/root";
import { useStaffSlots } from "../portal/staff-slots";
import { staffSlots } from "./staff-slots";

function Preview() {
  return (
    <MemoryRouter initialEntries={["/account/security"]}>
      <Routes>
        <Route element={<AdminApp />}>
          <Route
            path="/account/security"
            element={
              <main>
                <h1 tabIndex={-1}>Admin security</h1>
                <Link to="/account/sessions">Sessions</Link>
              </main>
            }
          />
          <Route
            path="/account/sessions"
            element={
              <main>
                <h1 tabIndex={-1}>Admin sessions</h1>
                <Link to="?section=history">Session history</Link>
                <Link to="/missing">Unavailable record</Link>
              </main>
            }
          />
          <Route
            path="/missing"
            element={
              <ErrorBoundary
                error={{
                  status: 404,
                  statusText: "Not found",
                  internal: false,
                  data: null,
                }}
              />
            }
          />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

it("announces a new admin destination without changing initial document focus", () => {
  render(<Preview />);
  expect(
    screen.getByRole("heading", { name: "Admin security" }),
  ).not.toHaveFocus();
  fireEvent.click(screen.getByRole("link", { name: "Sessions" }));
  expect(screen.getByRole("heading", { name: "Admin sessions" })).toHaveFocus();
});

it("leaves local section focus intact and focuses an unavailable destination", () => {
  render(<Preview />);
  fireEvent.click(screen.getByRole("link", { name: "Sessions" }));
  const section = screen.getByRole("link", { name: "Session history" });
  section.focus();
  fireEvent.click(section);
  expect(section).toHaveFocus();
  fireEvent.click(screen.getByRole("link", { name: "Unavailable record" }));
  expect(
    screen.getByRole("heading", { name: "We can’t find that page" }),
  ).toHaveFocus();
});

// #344: shared screens show their staff parts only inside this provider.
it("gives admin pages every staff part of the shared screens", () => {
  function Probe() {
    const slots = useStaffSlots();
    return (
      <output>
        {Object.keys(staffSlots)
          .filter(
            (key) =>
              slots[key as keyof typeof slots] ===
              staffSlots[key as keyof typeof staffSlots],
          )
          .join(",")}
      </output>
    );
  }
  render(
    <MemoryRouter>
      <Routes>
        <Route element={<AdminApp />}>
          <Route index element={<Probe />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  expect(Object.values(staffSlots).every(Boolean)).toBe(true);
  expect(screen.getByRole("status")).toHaveTextContent(
    Object.keys(staffSlots).join(","),
  );
});
