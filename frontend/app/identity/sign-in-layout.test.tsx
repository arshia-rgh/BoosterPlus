import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { SignInLayout } from "./sign-in-layout";

it.each([
  ["customer", "PLAYORA"],
  ["admin", "PLAYORA Admin"],
  ["booster", "PLAYORA Pro"],
] as const)(
  "opens the %s panel with the portal mark and name (§6.9)",
  (portal, name) => {
    const { container } = render(
      <SignInLayout enabled portal={portal}>
        <h1>Sign in</h1>
      </SignInLayout>,
    );
    const panel = container.querySelector(".sign-in-panel");
    expect(panel).toHaveAttribute("data-register", "ledger");
    const mark = panel?.firstElementChild;
    expect(mark).toHaveClass("sign-in-mark");
    expect(mark).toHaveTextContent(name);
    expect(mark?.querySelector("img")).toHaveAttribute("alt", "");
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  },
);

it("keeps the gate art in one aperture and never downloads it below 1024", () => {
  const { container } = render(
    <SignInLayout enabled portal="customer">
      <p>Form</p>
    </SignInLayout>,
  );
  const gate = container.querySelector(".sign-in-gate");
  expect(gate).toHaveClass("aperture");
  expect(gate?.querySelector("img")).toHaveAttribute(
    "src",
    "/artwork/sign-in-gate-carved-1672.jpg",
  );
  const source = gate?.querySelector("source");
  expect(source).toHaveAttribute("media", "(max-width: 1023px)");
  expect(source?.getAttribute("srcset")).toMatch(/^data:image\/gif;base64,/);
});

it("renders only its children when the layout is off", () => {
  const { container } = render(
    <SignInLayout enabled={false} portal="admin">
      <p>Account</p>
    </SignInLayout>,
  );
  expect(container.querySelector(".sign-in-layout")).toBeNull();
  expect(container).toHaveTextContent("Account");
});
