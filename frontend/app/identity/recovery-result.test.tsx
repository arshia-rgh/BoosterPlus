import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RecoveryResult } from "./recovery-result";

const codes = ["SYNTHETIC-ONE", "SYNTHETIC-TWO"];
beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    },
  });
});
afterEach(() => vi.restoreAllMocks());

it("shows mono codes with Copy, Download .txt and a required acknowledgement before Done (DESIGN §6.9)", () => {
  const acknowledge = vi.fn();
  render(<RecoveryResult codes={codes} acknowledge={acknowledge} />);
  const dialog = screen.getByRole("dialog", {
    name: "Save your recovery codes",
  });
  for (const code of codes)
    expect(within(dialog).getByText(code).tagName).toBe("CODE");
  expect(
    within(dialog).getByRole("button", { name: "Copy codes" }),
  ).toBeVisible();
  const saved = within(dialog).getByRole("checkbox", {
    name: "I saved my recovery codes",
  });
  expect(saved).not.toBeChecked();
  fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));
  expect(acknowledge).not.toHaveBeenCalled();
  expect(saved).toHaveFocus();
  expect(saved).toHaveAccessibleDescription(/Tick the box/);
  fireEvent.click(saved);
  expect(saved).not.toHaveAttribute("aria-invalid");
  fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));
  expect(acknowledge).toHaveBeenCalledOnce();
});

it("downloads the codes as a text file only on an explicit click", async () => {
  const blobs: Blob[] = [];
  const create = vi.fn((blob: Blob) => {
    blobs.push(blob);
    return "blob:synthetic";
  });
  const original = {
    create: URL.createObjectURL.bind(URL),
    revoke: URL.revokeObjectURL.bind(URL),
  };
  URL.createObjectURL = create;
  URL.revokeObjectURL = vi.fn();
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe("playora-recovery-codes.txt");
      expect(this.href).toBe("blob:synthetic");
    });
  render(<RecoveryResult codes={codes} acknowledge={vi.fn()} />);
  expect(create).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Download .txt" }));
  expect(click).toHaveBeenCalledOnce();
  expect(blobs).toHaveLength(1);
  expect(await blobs[0]?.text()).toBe("SYNTHETIC-ONE\nSYNTHETIC-TWO\n");
  URL.createObjectURL = original.create;
  URL.revokeObjectURL = original.revoke;
});

it("shows the codes in the page, not a dialog, for the Recovery codes tab", () => {
  const acknowledge = vi.fn();
  render(<RecoveryResult inline codes={codes} acknowledge={acknowledge} />);
  expect(screen.queryByRole("dialog")).toBeNull();
  const panel = screen.getByRole("region", { name: "Recovery codes ready" });
  expect(within(panel).getByText("SYNTHETIC-ONE").tagName).toBe("CODE");
  expect(
    within(panel).getByText("Save these somewhere safe. They are shown once."),
  ).toBeVisible();
  fireEvent.click(within(panel).getByRole("button", { name: "Done" }));
  expect(acknowledge).not.toHaveBeenCalled();
  fireEvent.click(
    within(panel).getByRole("checkbox", { name: "I saved my recovery codes" }),
  );
  fireEvent.click(within(panel).getByRole("button", { name: "Done" }));
  expect(acknowledge).toHaveBeenCalledOnce();
});
