import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { APIError, post } from "../identity/api";
import Composer from "./composer";
import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../media/attachment", () => ({
  UploadImage: ({
    change,
  }: {
    change: (id: string, pending: boolean) => void;
  }) => (
    <button
      type="button"
      onClick={() => {
        change("approved-image", false);
      }}
    >
      Use approved fixture image
    </button>
  ),
}));
const done = vi.fn(),
  fail = vi.fn();
beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.mocked(post).mockResolvedValue({ id: "accepted" });
});
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
function choose(audience: "Reply" | "Internal note") {
  const button = within(
    screen.getByRole("group", { name: "Message audience" }),
  ).getByRole("button", { name: audience });
  fireEvent.click(button);
  expect(button).toHaveAttribute("aria-pressed", "true");
}
function view(admin = true) {
  return render(
    <Composer
      base="/admin/conversations/thread"
      admin={admin}
      proofAllowed={false}
      unavailable={false}
      done={done}
      fail={fail}
    />,
  );
}
it("keeps reply and internal-note drafts separate and sends only the selected audience", async () => {
  view();
  fireEvent.change(screen.getByLabelText("Message", { exact: true }), {
    target: { value: "Customer reply draft" },
  });
  choose("Internal note");
  expect(screen.getByLabelText("Internal note", { exact: true })).toHaveValue(
    "",
  );
  fireEvent.change(screen.getByLabelText("Internal note", { exact: true }), {
    target: { value: "Private staff draft" },
  });
  choose("Reply");
  expect(screen.getByLabelText("Message", { exact: true })).toHaveValue(
    "Customer reply draft",
  );
  expect(
    screen.queryByDisplayValue("Private staff draft"),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));
  await screen.findByText("Message sent.");
  expect(post).toHaveBeenCalledWith(
    "/admin/conversations/thread/messages",
    expect.objectContaining({
      body: "Customer reply draft",
      visibility: "public",
    }),
    expect.anything(),
  );
  choose("Internal note");
  expect(screen.getByLabelText("Internal note", { exact: true })).toHaveValue(
    "Private staff draft",
  );
});
it("locks an ambiguous send and retries exactly the same payload without duplicate submission", async () => {
  vi.mocked(post).mockRejectedValueOnce(new TypeError("transport lost"));
  view();
  fireEvent.change(screen.getByLabelText("Message", { exact: true }), {
    target: { value: "One message only" },
  });
  const form = screen.getByRole("form", { name: "Compose reply" });
  fireEvent.submit(form);
  fireEvent.submit(form);
  await screen.findByRole("button", { name: "Retry same message" });
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Retry same message" }),
    ).toHaveFocus(),
  );
  expect(
    screen.getByRole("button", { name: "Retry same message" }),
  ).toHaveAccessibleDescription(
    /couldn’t confirm your message was sent.*won’t be sent twice/,
  );
  expect(post).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText("Message", { exact: true })).toHaveValue(
    "One message only",
  );
  expect(screen.getByLabelText("Message", { exact: true })).toBeDisabled();
  for (const button of within(
    screen.getByRole("group", { name: "Message audience" }),
  ).getAllByRole("button"))
    expect(button).toBeDisabled();
  expect(done).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Retry same message" }));
  await screen.findByText("Message sent.");
  expect(post).toHaveBeenCalledTimes(2);
  expect(vi.mocked(post).mock.calls[1]).toEqual(vi.mocked(post).mock.calls[0]);
  expect(done).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText("Message", { exact: true })).toHaveValue("");
});
it("lets a definite validation rejection be corrected but reports access revocation to the boundary", async () => {
  const invalid = new APIError("Review your message");
  invalid.status = 422;
  vi.mocked(post).mockRejectedValueOnce(invalid);
  view(false);
  const input = screen.getByLabelText("Message", { exact: true });
  fireEvent.change(input, { target: { value: "Rejected draft" } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await screen.findByText("Review your message");
  expect(input).toBeEnabled();
  fireEvent.change(input, { target: { value: "Corrected draft" } });
  const refusal = new APIError("Access ended");
  refusal.status = 403;
  vi.mocked(post).mockRejectedValueOnce(refusal);
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await waitFor(() => {
    expect(fail).toHaveBeenCalledWith(refusal);
  });
  expect(done).not.toHaveBeenCalled();
});
it("requires an explicit Enter preference and respects IME confirmation and Shift+Enter", async () => {
  view(false);
  const input = screen.getByLabelText("Message", { exact: true });
  fireEvent.change(input, { target: { value: "日本語 draft" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Press Enter to send" }),
  );
  fireEvent.compositionStart(input);
  fireEvent.keyDown(input, { key: "Enter" });
  fireEvent.compositionEnd(input);
  fireEvent.keyDown(input, { key: "Enter", isComposing: true });
  fireEvent.keyDown(input, { key: "Enter", keyCode: 229 });
  fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
  expect(post).not.toHaveBeenCalled();
  fireEvent.keyDown(input, { key: "Enter" });
  await screen.findByText("Message sent.");
  expect(post).toHaveBeenCalledTimes(1);
});
it("uses explicit Send on touch keyboards and clears drafts on thread unmount", async () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const first = view(false);
  fireEvent.change(screen.getByLabelText("Message", { exact: true }), {
    target: { value: "Touch draft" },
  });
  fireEvent.keyDown(screen.getByLabelText("Message", { exact: true }), {
    key: "Enter",
  });
  expect(post).not.toHaveBeenCalled();
  first.unmount();
  view(false);
  expect(screen.getByLabelText("Message", { exact: true })).toHaveValue("");
  fireEvent.change(screen.getByLabelText("Message", { exact: true }), {
    target: { value: "New recipient" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await screen.findByText("Message sent.");
});
it("labels Send for customers, Send message for staff and makes notes secondary", () => {
  const customer = view(false);
  expect(screen.getByRole("button", { name: "Send" })).toHaveAttribute(
    "data-variant",
    "primary",
  );
  customer.unmount();
  view();
  expect(screen.getByRole("button", { name: "Send message" })).toHaveAttribute(
    "data-variant",
    "primary",
  );
  choose("Internal note");
  expect(
    screen.getByRole("button", { name: "Save internal note" }),
  ).toHaveAttribute("data-variant", "secondary");
});
it("opens and closes the attachment panel from the attach button", () => {
  view(false);
  const attach = screen.getByRole("button", { name: "Attach image" });
  const panel = document.getElementById(
    attach.getAttribute("aria-controls") ?? "",
  );
  expect(panel).not.toBeNull();
  expect(attach).toHaveAttribute("aria-expanded", "false");
  expect(panel).not.toBeVisible();
  fireEvent.click(attach);
  expect(attach).toHaveAttribute("aria-expanded", "true");
  expect(panel).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Close attachments" }));
  expect(attach).toHaveAttribute("aria-expanded", "false");
  expect(panel).not.toBeVisible();
  expect(attach).toHaveFocus();
  fireEvent.click(attach);
  fireEvent.keyDown(
    screen.getByRole("button", { name: "Use approved fixture image" }),
    { key: "Escape" },
  );
  expect(panel).not.toBeVisible();
  expect(attach).toHaveFocus();
});

it("names the shared recipients in order chats and hides them for private staff notes", () => {
  const props = {
    base: "/admin/conversations/shared",
    admin: true,
    audience: "Customer, assigned booster and PLAYORA staff",
    proofAllowed: true,
    unavailable: false,
    done,
    fail,
  };
  const standalone = render(<Composer {...props} />);
  expect(screen.queryByText(/^To: /)).not.toBeInTheDocument();
  standalone.unmount();
  render(<Composer {...props} showAudience />);
  expect(
    screen.getByText("To: Customer, assigned booster and PLAYORA staff"),
  ).toBeVisible();
  choose("Internal note");
  expect(screen.queryByText(/^To: /)).not.toBeInTheDocument();
  expect(
    screen.getByText("Private note · visible to administrators only."),
  ).toBeVisible();
  expect(
    screen.getByRole("form", { name: "Compose internal note" }),
  ).toBeVisible();
  expect(
    screen.getByLabelText("Internal note", { exact: true }),
  ).toHaveAttribute("placeholder", "Write a private staff note…");
});
it("shows message and proof errors beside their controls and never sends an incomplete proof", async () => {
  render(
    <Composer
      base="/admin/conversations/thread"
      admin
      proofAllowed
      unavailable={false}
      done={done}
      fail={fail}
    />,
  );
  const input = screen.getByLabelText("Message", { exact: true });
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));
  await waitFor(() => expect(input).toHaveFocus());
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input).toHaveAccessibleDescription(
    expect.stringContaining("Write a message of up to 4,000 characters."),
  );
  fireEvent.change(input, { target: { value: "Proof description retained" } });
  fireEvent.change(screen.getByLabelText("Message type"), {
    target: { value: "proof" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Publish proof" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Attach image" })).toHaveFocus(),
  );
  expect(
    screen.getByRole("button", { name: "Attach image" }),
  ).toHaveAccessibleDescription(
    "Attach an approved image before publishing proof.",
  );
  expect(input).toHaveValue("Proof description retained");
  expect(post).not.toHaveBeenCalled();
});

it("keeps new shop proof internal while preserving public fulfillment proof", async () => {
  const first = render(
    <Composer
      base="/admin/conversations/shop"
      admin
      proofAllowed
      proofVisibility="internal"
      unavailable={false}
      done={done}
      fail={fail}
    />,
  );
  expect(screen.queryByLabelText("Message type")).not.toBeInTheDocument();
  choose("Internal note");
  fireEvent.change(screen.getByLabelText("Message type"), {
    target: { value: "proof" },
  });
  fireEvent.change(screen.getByLabelText("Internal note", { exact: true }), {
    target: { value: "Staff-only fulfillment evidence" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Use approved fixture image" }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Save staff proof (internal)" }),
  );
  await screen.findByText("Staff proof saved internally.");
  expect(post).toHaveBeenCalledWith(
    "/admin/conversations/shop/messages",
    expect.objectContaining({
      purpose: "proof",
      visibility: "internal",
      attachments: ["approved-image"],
    }),
    expect.anything(),
  );
  choose("Reply");
  expect(screen.queryByLabelText("Message type")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Send message" })).toBeVisible();
  first.unmount();
  render(
    <Composer
      base="/booster/conversations/work"
      admin={false}
      proofAllowed
      unavailable={false}
      done={done}
      fail={fail}
    />,
  );
  expect(
    screen.getByRole("option", { name: "Published proof" }),
  ).toBeInTheDocument();
});

it("updates the confirmation language after sending and keeps the original message", async () => {
  const resources = await loadResources("ja", ["support"]);
  const t = createTranslator("ja", resources, "support");
  const composer = (locale: "en" | "ja") => (
    <I18nProvider locale={locale} resources={resources}>
      <Composer
        base="/conversations/thread"
        admin={false}
        proofAllowed={false}
        unavailable={false}
        done={done}
        fail={fail}
      />
    </I18nProvider>
  );
  const view = render(composer("en"));
  fireEvent.change(screen.getByLabelText("Message", { exact: true }), {
    target: { value: "Help with order 12 — 質問" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await screen.findByText("Message sent.");
  view.rerender(composer("ja"));
  expect(screen.getByText(t("copy.messageSent"))).toBeVisible();
  expect(post).toHaveBeenCalledOnce();
  expect(vi.mocked(post).mock.calls[0]?.[1]).toMatchObject({
    body: "Help with order 12 — 質問",
  });
});
