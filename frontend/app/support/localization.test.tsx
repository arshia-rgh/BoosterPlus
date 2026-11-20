import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import Composer from "./composer";
import {
  composerAudience,
  kindLabel,
  senderLabel,
  type Message,
} from "./chat-state";
import { answerIssues } from "./forms/model";
import { fixedNotice } from "./notifications";

const cases: [Locale, string, string, string][] = [
  ["en", "Send message", "Customer", "Order updated"],
  ["ar", "إرسال رسالة", "العميل", "تم تحديث الطلب"],
  ["fr", "Envoyer le message", "Client", "Commande mise à jour"],
  ["id", "Kirim pesan", "Pelanggan", "Pesanan diperbarui"],
  ["ja", "メッセージを送信", "顧客", "注文が更新されました"],
  ["zh-Hans", "发送消息", "客户", "订单已更新"],
  ["ru", "Отправить сообщение", "Клиент", "Заказ обновлён"],
];

it.each(cases)(
  "localizes composer, fixed notices, roles and form validation in %s while preserving authored content",
  async (locale, send, customer, notice) => {
    const resources = await loadResources(locale, ["support"]);
    const t = createTranslator(locale, resources, "support");
    render(
      <I18nProvider locale={locale} resources={resources}>
        <Composer
          base="/conversations/thread"
          admin={false}
          proofAllowed={false}
          unavailable={false}
          done={vi.fn()}
          fail={vi.fn()}
        />
      </I18nProvider>,
    );
    expect(screen.getByRole("button", { name: send })).toBeVisible();
    const draft = "My name is Sam שלום — please keep this text.";
    fireEvent.change(screen.getByRole("textbox"), { target: { value: draft } });
    expect(screen.getByRole("textbox")).toHaveValue(draft);
    const message = {
      mine: false,
      sender_label: "Sam שלום",
      sender_kind: "customer",
    } as Message;
    expect(senderLabel(message, t)).toEqual({
      name: "Sam שלום",
      role: customer,
    });
    expect(fixedNotice("Order updated", t)).toBe(notice);
    expect(fixedNotice("Authored future label שלום", t)).toBe(
      "Authored future label שלום",
    );
    const issues = answerIssues(
      [
        {
          key: "answer",
          label: "Authored label",
          required: true,
          secure: false,
          kind: "select",
          options: ["Authored choice"],
        },
      ],
      { answer: "other" },
      t,
    );
    expect(issues).toEqual([
      {
        path: "answers.answer",
        message: t("copy.chooseOneOfTheListedOptions"),
      },
    ]);
    expect(
      answerIssues(
        [
          {
            key: "answer",
            label: "Authored label",
            required: true,
            secure: false,
            kind: "select",
            options: ["Authored choice"],
          },
        ],
        { answer: "Authored choice" },
        t,
      ),
    ).toEqual([]);
    const audience = composerAudience(
      { kind: "fulfillment", booster_shared: true },
      [{ ...message, sender_kind: "booster", sender_label: "Alex שלום" }],
      "customer",
      t,
    );
    expect(audience).toContain("Alex שלום");
    expect(audience).not.toMatch(/support:|\{\{/);
    if (locale !== "en") {
      expect(kindLabel("fulfillment", t)).not.toBe("Shared order chat");
      expect(issues[0]?.message).not.toBe("Choose one of the listed options.");
    }
  },
);

it("keeps unsent text when the same composer changes language", async () => {
  const en = await loadResources("en", ["support"]);
  const ar = await loadResources("ar", ["support"]);
  const composer = (
    <Composer
      base="/conversations/thread"
      admin={false}
      proofAllowed={false}
      unavailable={false}
      done={vi.fn()}
      fail={vi.fn()}
    />
  );
  const view = render(
    <I18nProvider locale="en" resources={en}>
      {composer}
    </I18nProvider>,
  );
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "Unsent private text שלום" },
  });
  view.rerender(
    <I18nProvider locale="ar" resources={ar}>
      {composer}
    </I18nProvider>,
  );
  expect(screen.getByRole("button", { name: "إرسال رسالة" })).toBeVisible();
  expect(screen.getByRole("textbox")).toHaveValue("Unsent private text שלום");
});
