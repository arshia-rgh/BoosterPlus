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
it("locks an uncertain creation and retries the exact request without editing or double submit", async () => {
  vi.mocked(post)
    .mockRejectedValueOnce(new Error("Connection interrupted"))
    .mockResolvedValue({ id: "same-thread" });
  render(
    <MemoryRouter>
      <NewSupport />
    </MemoryRouter>,
  );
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
  await screen.findByRole("button", { name: "Retry same conversation" });
  expect(post).toHaveBeenCalledTimes(2);
  expect(vi.mocked(post).mock.calls[0]).toEqual(vi.mocked(post).mock.calls[1]);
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
