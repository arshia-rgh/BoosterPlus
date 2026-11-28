import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { SignInLayout } from "./sign-in-layout";

it.each(["customer", "admin", "booster"] as const)(
  "opens the %s card with the wordmark and no art (R-010)",
  (portal) => {
    const { container } = render(
      <SignInLayout enabled portal={portal}>
        <h1>Sign in</h1>
      </SignInLayout>,
    );
    const panel = container.querySelector(".sign-in-panel");
    expect(panel).toHaveAttribute("data-register", "ledger");
    const mark = panel?.firstElementChild;
    expect(mark).toHaveClass("sign-in-mark");
    expect(mark).toHaveTextContent("PLAYORA");
    expect(mark?.querySelector("img")).toHaveAttribute("alt", "");
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    // No art on any portal: no aperture, picture or gate image.
    expect(
      container.querySelector(".aperture, picture, .sign-in-gate"),
    ).toBeNull();
    expect(container.querySelectorAll("img")).toHaveLength(1);
  },
);

it("renders only its children when the layout is off", () => {
  const { container } = render(
    <SignInLayout enabled={false} portal="admin">
      <p>Account</p>
    </SignInLayout>,
  );
  expect(container.querySelector(".sign-in-layout")).toBeNull();
  expect(container).toHaveTextContent("Account");
});
