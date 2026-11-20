import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import type { Session } from "../identity/api";
import AccountNavigation from "./navigation";
import { OrderSteps } from "../experience/order-progress";
import { senderLabel, type Message } from "../support/chat-state";

const cases: [Locale, string, string, string][] = [
  ["en", "Orders", "Ordered", "You"],
  ["ar", "الطلبات", "تم الطلب", "أنت"],
  ["fr", "Commandes", "Commandé", "Vous"],
  ["id", "Pesanan", "Dipesan", "Anda"],
  ["ja", "注文", "注文済み", "あなた"],
  ["zh-Hans", "订单", "已下单", "您"],
  ["ru", "Заказы", "Заказано", "Вы"],
];
const session = {
  portal: "customer",
  user: { id: "customer", portal: "customer", display_name: "Sam שלום" },
  mfa_required: false,
  capabilities: ["account"],
} as Session;

it.each(cases)(
  "renders account navigation, order progress and chat role copy in %s without translating names",
  async (locale, orders, ordered, you) => {
    const resources = await loadResources(locale, [
      "account",
      "experience",
      "support",
    ]);
    render(
      <MemoryRouter initialEntries={["/orders/record"]}>
        <I18nProvider locale={locale} resources={resources}>
          <AccountNavigation session={session} action={null} />
          <OrderSteps current={1} />
        </I18nProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: orders })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByText(ordered)).toBeInTheDocument();
    expect(screen.getByText("Sam שלום")).toBeInTheDocument();
    const t = createTranslator(locale, resources, "support");
    const sent = {
      mine: true,
      sender_label: "Sam שלום",
      sender_role: "customer",
    } as Message;
    expect(senderLabel(sent, t).name).toBe(you);
    expect(senderLabel({ ...sent, mine: false }, t).name).toBe("Sam שלום");
  },
);
