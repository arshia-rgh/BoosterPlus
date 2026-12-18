import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Link, MemoryRouter, useLocation } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { post, APIError } from "../identity/api";
import NewSupport, { OrderSupport } from "./new";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
afterEach(() => {
  vi.resetAllMocks();
});
function Location() {
  return <output aria-label="Location">{useLocation().pathname}</output>;
}
function start() {
  return render(
    <MemoryRouter>
      <NewSupport />
      <Location />
    </MemoryRouter>,
  );
}
it("locks an uncertain creation and retries the exact request without editing or double submit", async () => {
  vi.mocked(post)
    .mockRejectedValueOnce(new Error("Connection interrupted"))
    .mockResolvedValue({ id: "same-thread" });
  start();
  fireEvent.change(screen.getByLabelText("Conversation subject"), {
    target: { value: "A private question" },
  });
  const button = screen.getByRole("button", { name: "Start conversation" });
  fireEvent.click(button);
  fireEvent.click(button);
  await screen.findByRole("button", { name: "Retry same conversation" });
  expect(post).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText("Conversation subject")).toBeDisabled();
  fireEvent.click(
    screen.getByRole("button", { name: "Retry same conversation" }),
  );
  await screen.findByText("/support/same-thread");
  expect(post).toHaveBeenCalledTimes(2);
  expect(vi.mocked(post).mock.calls[0]).toEqual(vi.mocked(post).mock.calls[1]);
});
it("creates the conversation, then posts the first message with its own request key, then opens it", async () => {
  vi.mocked(post).mockResolvedValueOnce({ id: "new-thread" });
  vi.mocked(post).mockResolvedValueOnce({ id: "first-message" });
  start();
  fireEvent.change(screen.getByLabelText("Conversation subject"), {
    target: { value: "Rank boost question" },
  });
  fireEvent.change(screen.getByLabelText("Message"), {
    target: { value: "Can you start tonight?" },
  });
  expect(screen.getByText("Never send passwords in messages.")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Start conversation" }));
  await screen.findByText("/support/new-thread");
  const [create, message] = vi.mocked(post).mock.calls;
  expect(create?.[0]).toBe("/conversations");
  expect(create?.[1]).toMatchObject({
    kind: "presales",
    subject: "Rank boost question",
  });
  expect(message?.[0]).toBe("/conversations/new-thread/messages");
  expect(message?.[1]).toMatchObject({
    purpose: "message",
    visibility: "public",
    body: "Can you start tonight?",
    attachments: [],
  });
  const keys = [create, message].map(
    (call) => (call?.[1] as { request_key: string }).request_key,
  );
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBeTruthy();
  expect(keys[0]).not.toBe(keys[1]);
});
it("retries only an unconfirmed first message and never creates the conversation again", async () => {
  vi.mocked(post)
    .mockResolvedValueOnce({ id: "open-thread" })
    .mockRejectedValueOnce(new TypeError("transport lost"))
    .mockResolvedValueOnce({ id: "first-message" });
  start();
  fireEvent.change(screen.getByLabelText("Conversation subject"), {
    target: { value: "Account question" },
  });
  fireEvent.change(screen.getByLabelText("Message"), {
    target: { value: "Is it still available?" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Start conversation" }));
  await screen.findByRole("button", { name: "Retry sending" });
  expect(
    screen.getByText(
      /Your conversation is open, but we couldn’t confirm your message was sent/,
    ),
  ).toBeVisible();
  expect(screen.getByLabelText("Conversation subject")).toBeDisabled();
  expect(screen.getByLabelText("Message")).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Open conversation" }),
  ).toBeVisible();
  expect(screen.getByLabelText("Location")).toHaveTextContent(/^\/$/);
  fireEvent.click(screen.getByRole("button", { name: "Retry sending" }));
  await screen.findByText("/support/open-thread");
  const calls = vi.mocked(post).mock.calls;
  expect(calls).toHaveLength(3);
  expect(calls.filter(([path]) => path === "/conversations")).toHaveLength(1);
  expect(calls[2]).toEqual(calls[1]);
});
it("keeps invalid subjects from submitting and permits correction after a definite rejection", async () => {
  const error = new APIError("Check your subject");
  error.status = 422;
  vi.mocked(post).mockRejectedValue(error);
  render(
    <MemoryRouter>
      <NewSupport />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Start conversation" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Conversation subject")).toHaveFocus(),
  );
  expect(screen.getByLabelText("Conversation subject")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Conversation subject"), {
    target: { value: "x".repeat(161) },
  });
  fireEvent.click(screen.getByRole("button", { name: "Start conversation" }));
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Conversation subject"), {
    target: { value: "Valid subject" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Start conversation" }));
  await screen.findByText("Check your subject");
  expect(screen.getByLabelText("Conversation subject")).toBeEnabled();
});

it("retries the original order-support subject after switching languages and uses a new request for another order", async () => {
  const resources = await loadResources("fr", ["support"]);
  vi.mocked(post).mockRejectedValue(new Error("Connection interrupted"));
  const button = (locale: "en" | "fr", id = "first-order") => (
    <MemoryRouter>
      <I18nProvider locale={locale} resources={resources}>
        <OrderSupport id={id} name="MLBB" />
      </I18nProvider>
    </MemoryRouter>
  );
  const view = render(button("en"));
  view.rerender(button("fr"));
  fireEvent.click(screen.getByRole("button"));
  await screen.findByRole("alert");
  const first = vi.mocked(post).mock.calls[0];
  expect(first?.[1]).toMatchObject({
    subject: "Assistance pour la commande MLBB",
  });
  view.rerender(button("en"));
  fireEvent.click(screen.getByRole("button"));
  await screen.findByRole("alert");
  expect(vi.mocked(post).mock.calls[1]).toEqual(first);
  view.rerender(button("en", "second-order"));
  fireEvent.click(screen.getByRole("button"));
  await screen.findByRole("alert");
  const second = vi.mocked(post).mock.calls[2]?.[1];
  expect(second).toMatchObject({
    order_id: "second-order",
    subject: "MLBB order support",
  });
  expect(second).not.toMatchObject({
    request_key: (first?.[1] as { request_key: string }).request_key,
  });
});

it("opens the returned conversation in the language selected while its request was pending", async () => {
  let resolve!: (value: { id: string }) => void;
  vi.mocked(post).mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const resources = await loadResources("fr", ["support"]);
  function SupportPage() {
    const location = useLocation();
    return (
      <I18nProvider
        locale={location.search === "?lang=fr" ? "fr" : "en"}
        resources={resources}
      >
        <OrderSupport id="order" name="MLBB" />
        <Link to="?lang=en">English</Link>
        <output aria-label="Location">
          {location.pathname + location.search}
        </output>
      </I18nProvider>
    );
  }
  render(
    <MemoryRouter initialEntries={["/orders/order?lang=fr"]}>
      <SupportPage />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button"));
  fireEvent.click(screen.getByRole("link", { name: "English" }));
  await screen.findByText("/orders/order?lang=en");
  resolve({ id: "private-thread" });
  await screen.findByText("/support/private-thread?lang=en");
  expect(post).toHaveBeenCalledTimes(1);
  expect(vi.mocked(post).mock.calls[0]?.[1]).toMatchObject({
    subject: "Assistance pour la commande MLBB",
  });
});

// Engineer review r2 (card #568): once the conversation exists, the button
// only sends the message, so it never reads "Start conversation" again.
it("says Retry sending after a definite first-message failure", async () => {
  const rejected = new APIError("Message rejected");
  rejected.status = 422;
  vi.mocked(post)
    .mockResolvedValueOnce({ id: "open-thread" })
    .mockRejectedValueOnce(rejected);
  start();
  fireEvent.change(screen.getByLabelText("Conversation subject"), {
    target: { value: "Account question" },
  });
  fireEvent.change(screen.getByLabelText("Message"), {
    target: { value: "Is it still available?" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Start conversation" }));
  expect(
    await screen.findByRole("button", { name: "Retry sending" }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Start conversation" }),
  ).toBeNull();
});

// Engineer review r3 (card #568): the message endpoint's "body" issues land
// on this dialog's Message field.
it("puts a rejected first message's issue on the Message field", async () => {
  const rejected = new APIError("Check the message");
  rejected.status = 422;
  rejected.issues = [{ path: "body", message: "Message is too long." }];
  vi.mocked(post)
    .mockResolvedValueOnce({ id: "open-thread" })
    .mockRejectedValueOnce(rejected);
  start();
  fireEvent.change(screen.getByLabelText("Conversation subject"), {
    target: { value: "Account question" },
  });
  fireEvent.change(screen.getByLabelText("Message"), {
    target: { value: "Is it still available?" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Start conversation" }));
  await waitFor(() => {
    expect(screen.getByLabelText("Message")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });
});
