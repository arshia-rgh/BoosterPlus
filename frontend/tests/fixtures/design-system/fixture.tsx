// Test-only component sheet for card #555: every shared component of the
// PLAYORA design system 2.1 in its states, to compare with the design-system
// artifact. No production route, network calls or real account data.
// Production roots load the token layer first: it declares the layer order.
import "../../../app/ui/tokens.css";
import "../../../app/ui/world-tokens.css";
import { useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
import "../../../app/styles.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/workspace.css";
import "../../../app/ui/site-chrome.css";
import "../../../app/ui/forms.css";
import "../../../app/i18n/locale-scripts.css";
import "./fixture.css";
import { I18nProvider } from "../../../app/i18n/provider";
import arCommon from "../../../app/i18n/locales/ar/common.json";
import arUi from "../../../app/i18n/locales/ar/ui.json";
import arOrders from "../../../app/i18n/locales/ar/orders.json";
import { Button, StatusBadge } from "../../../app/ui/primitives";
import { Icon, type IconName } from "../../../app/ui/icon";
import iconNames from "../../../app/ui/icon-names.json";
import { Tabs } from "../../../app/ui/primitives/tabs";
import { SegmentedControl } from "../../../app/ui/primitives/segmented-control";
import { Switch } from "../../../app/ui/primitives/switch";
import { Dialog } from "../../../app/ui/primitives/dialog";
import { ToastRegion, toast } from "../../../app/ui/primitives/toast";
import "../../../app/ui/primitives/badge.css";
import { ListPill } from "../../../app/ui/list-rows";
import { Note } from "../../../app/ui/note";
import { PanelState, RegionError } from "../../../app/ui/feedback";
import { Loading } from "../../../app/ui/loading";
import { DataTable } from "../../../app/ui/data-table";
import { StepList } from "../../../app/orders/purchase-steps";
import { PageHeader } from "../../../app/ui/page-header";
import {
  Card,
  Chip,
  CountBadge,
  DotStatus,
  GameTag,
} from "../../../app/ui/primitives/surfaces";
import "../../../app/ui/workspace-header.css";

const arabic = new URLSearchParams(location.search).get("lang") === "ar";
if (arabic) {
  document.documentElement.lang = "ar";
  document.documentElement.dir = "rtl";
}
/** English sample copy, with Arabic for the layout check (test-only). */
const say = (en: string, ar: string) => (arabic ? ar : en);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="sheet-section" aria-label={title}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

const swatches = [
  "canvas",
  "surface-sunken",
  "surface-1",
  "surface-2",
  "surface-3",
  "line",
  "line-strong",
  "line-control",
  "text",
  "text-muted",
  "text-subtle",
  "action",
  "money",
  "success",
  "warning",
  "danger",
  "info",
  "game-mlbb",
  "game-dota",
  "game-lol",
  "game-valorant",
  "game-wildrift",
  "game-wow",
  "rank-1",
  "rank-2",
  "rank-3",
  "rank-4",
  "rank-5",
  "rank-6",
];

type Order = {
  ref: string;
  service: string;
  tone: "working" | "done";
  total: string;
};
const orders: Order[] = [
  {
    ref: "PO-7F3A21C9",
    service: say("Rank boost", "رفع الرتبة"),
    tone: "working",
    total: "USD 24.90",
  },
  {
    ref: "PO-0B44E1D2",
    service: say("Diamonds top-up", "شحن الماس"),
    tone: "done",
    total: "USD 9.99",
  },
  {
    ref: "PO-91C0A6F4",
    service: say("Account purchase", "شراء حساب"),
    tone: "done",
    total: "USD 120.00",
  },
];

function Sheet() {
  const [mode, setMode] = useState<"now" | "goal">("now");
  const [filter, setFilter] = useState("all");
  const [motion, setMotion] = useState(true);
  const [scenes, setScenes] = useState(false);
  const [dialog, setDialog] = useState(false);
  const keep = useRef<HTMLButtonElement>(null);
  return (
    <main id="main" className="wrap sheet workspace-experience">
      <PageHeader title={say("Component sheet", "ورقة المكوّنات")}>
        <div className="sheet-lang">
          <a className="btn" data-variant="secondary" href="?">
            English
          </a>
          <a className="btn" data-variant="secondary" href="?lang=ar">
            العربية
          </a>
        </div>
      </PageHeader>

      <Section title="Colour">
        <div className="sheet-swatches">
          {swatches.map((name) => (
            <div key={name} className="sheet-swatch">
              <span style={{ background: `var(--${name})` }} />
              {name}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type">
        <div className="sheet-type sheet-section">
          <p
            style={{
              fontSize: "var(--fs-display)",
              fontWeight: 560,
              fontStretch: "118%",
              letterSpacing: "-0.045em",
              lineHeight: 1.02,
            }}
          >
            Display
          </p>
          <h1>{say("Heading one", "العنوان الأول")}</h1>
          <h2>{say("Heading two", "العنوان الثاني")}</h2>
          <h3>{say("Heading three", "العنوان الثالث")}</h3>
          <p style={{ fontSize: "var(--fs-lead)", color: "var(--text-muted)" }}>
            {say(
              "Lead paragraph for news and policies.",
              "فقرة تمهيدية للأخبار والسياسات.",
            )}
          </p>
          <p>
            {say("Body text, 16 px, never smaller.", "نص أساسي بحجم 16 بكسل.")}
          </p>
          <p>
            <small>
              {say("Small help text and metadata.", "نص مساعد صغير.")}
            </small>
          </p>
          <p>
            <span className="money">USD 24.90</span> ·{" "}
            <span className="mono">PO-7F3A21C9</span>
          </p>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="sheet-row">
          <Button className="" data-size="lg">
            {say("Continue to payment", "المتابعة إلى الدفع")}
          </Button>
          <Button>{say("Build this climb", "ابنِ هذا الصعود")}</Button>
          <Button variant="secondary">
            {say("View details", "عرض التفاصيل")}
          </Button>
          <Button variant="text">{say("Cancel", "إلغاء")}</Button>
          <Button variant="destructive">{say("Remove", "إزالة")}</Button>
        </div>
        <div className="sheet-row">
          <Button disabled>{say("Disabled", "معطّل")}</Button>
          <Button busy>{say("Pay", "ادفع")}</Button>
          <Button variant="text" disabled>
            {say("Ghost disabled", "معطّل")}
          </Button>
          <Button data-size="sm" variant="secondary">
            {say("Small", "صغير")}
          </Button>
          <button type="button" className="button">
            {say("Legacy primary", "زر قديم")}
          </button>
          <button type="button" className="button secondary">
            {say("Legacy secondary", "زر ثانوي قديم")}
          </button>
        </div>
      </Section>

      <Section title="Fields">
        <div className="sheet-grid">
          <div className="ui-field">
            <label htmlFor="f-email">
              {say("Email address", "البريد الإلكتروني")}
            </label>
            <input id="f-email" type="email" placeholder="you@example.com" />
            <p className="ui-field-help">
              {say("We send a six-digit code.", "نرسل رمزًا من ستة أرقام.")}
            </p>
          </div>
          <div className="ui-field">
            <label htmlFor="f-id">{say("Game ID", "معرّف اللعبة")}</label>
            <input
              id="f-id"
              className="mono"
              aria-invalid="true"
              aria-describedby="f-id-e"
            />
            <p className="field-error" id="f-id-e">
              <Icon name="warning-circle" size="sm" />
              {say(
                "Enter the ID shown on your game profile.",
                "أدخل المعرّف الظاهر في ملفك.",
              )}
            </p>
          </div>
          <div className="ui-field">
            <label htmlFor="f-server">{say("Server", "الخادم")}</label>
            <select id="f-server">
              <option>{say("Choose your server", "اختر خادمك")}</option>
            </select>
          </div>
          <div className="ui-field">
            <label htmlFor="f-notes">
              {say("Notes for your booster", "ملاحظات للمعزّز")}
            </label>
            <textarea
              id="f-notes"
              placeholder={say(
                "Heroes you want played",
                "الأبطال الذين تريدهم",
              )}
            />
          </div>
        </div>
      </Section>

      <Section title="Choice">
        <div className="sheet-grid">
          <div>
            <label className="catalog-check">
              <input type="checkbox" defaultChecked />{" "}
              {say("Email me order updates", "راسلني بتحديثات الطلب")}
            </label>
            <label className="catalog-check">
              <input type="checkbox" />{" "}
              {say("Save this game", "احفظ هذه اللعبة")}
            </label>
            <label className="catalog-check">
              <input
                type="checkbox"
                aria-invalid="true"
                aria-describedby="agree-e"
              />{" "}
              {say("I agree to the payment terms.", "أوافق على شروط الدفع.")}
            </label>
            <p className="field-error" id="agree-e">
              <Icon name="warning-circle" size="sm" />
              {say("Tick this box to continue.", "حدّد هذا المربع للمتابعة.")}
            </p>
            <label className="catalog-check">
              <input type="radio" name="r" defaultChecked />{" "}
              {say("Wallet", "المحفظة")}
            </label>
            <label className="catalog-check">
              <input type="radio" name="r" /> {say("Credit", "الرصيد")}
            </label>
          </div>
          <div>
            <div
              className="sheet-row"
              style={{ justifyContent: "space-between", paddingBlock: 8 }}
            >
              <span>{say("Reduce motion", "تقليل الحركة")}</span>
              <Switch
                checked={motion}
                onChange={setMotion}
                label={say("Reduce motion", "تقليل الحركة")}
              />
            </div>
            <div
              className="sheet-row"
              style={{ justifyContent: "space-between", paddingBlock: 8 }}
            >
              <span>{say("Animated scenes", "المشاهد المتحركة")}</span>
              <Switch
                checked={scenes}
                onChange={setScenes}
                label={say("Animated scenes", "المشاهد المتحركة")}
              />
            </div>
          </div>
        </div>
      </Section>

      <Section title="Tabs and segmented controls">
        <Tabs
          label={say("Order sections", "أقسام الطلب")}
          defaultTab="pay"
          items={[
            {
              id: "overview",
              label: say("Overview", "نظرة عامة"),
              content: <p>{say("Overview panel", "لوحة النظرة العامة")}</p>,
            },
            {
              id: "messages",
              label: say("Messages", "الرسائل"),
              content: <p>Messages</p>,
            },
            {
              id: "progress",
              label: say("Progress & sessions", "التقدّم والجلسات"),
              content: <p>Progress</p>,
            },
            {
              id: "account",
              label: say("Account delivery", "تسليم الحساب"),
              content: <p>Account</p>,
            },
            {
              id: "help",
              label: say("Help and support", "المساعدة"),
              content: <p>Help</p>,
            },
            {
              id: "pay",
              label: say("Payment", "الدفع"),
              content: <p>{say("Payment panel", "لوحة الدفع")}</p>,
            },
          ]}
        />
        <div className="sheet-row">
          <SegmentedControl
            label={say("Choosing", "الاختيار")}
            value={mode}
            onChange={setMode}
            options={[
              { value: "now", label: say("Now", "الآن") },
              { value: "goal", label: say("Goal", "الهدف") },
            ]}
          />
          <SegmentedControl
            label={say("Order status", "حالة الطلب")}
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: say("All statuses", "كل الحالات") },
              { value: "due", label: say("Payment due", "الدفع مستحق") },
              { value: "progress", label: say("In progress", "قيد التنفيذ") },
              { value: "done", label: say("Delivered", "تم التسليم") },
              {
                value: "closed",
                label: say("Cancelled or refunded", "ملغى أو مسترد"),
              },
            ]}
          />
        </div>
      </Section>

      <Section title="Status">
        <div className="sheet-row">
          <ListPill tone="working">
            {say("In progress", "قيد التنفيذ")}
          </ListPill>
          <ListPill tone="action">{say("Needs you", "بانتظارك")}</ListPill>
          <ListPill tone="problem">
            {say("Payment failed", "فشل الدفع")}
          </ListPill>
          <ListPill tone="done">{say("Delivered", "تم التسليم")}</ListPill>
          <ListPill tone="closed">{say("Completed", "مكتمل")}</ListPill>
          <StatusBadge tone="neutral">{say("Paused", "متوقف")}</StatusBadge>
          <span className="badge">{say("Fixed package", "باقة ثابتة")}</span>
          <span className="ui-price-off badge" data-kind="discount">
            −20%
          </span>
        </div>
      </Section>

      <Section title="Cards, rows and marks">
        <div className="sheet-grid">
          <Card>
            <h3>{say("Price details", "تفاصيل السعر")}</h3>
            <div className="ui-panel">
              {say("A panel inside a card.", "لوحة داخل بطاقة.")}
            </div>
          </Card>
          <Card raised tight>
            <h3>{say("Pay from your wallet", "ادفع من محفظتك")}</h3>
            <span className="money">USD 24.90</span>
          </Card>
        </div>
        <section
          className="ui-card ui-list-card"
          aria-label={say("Orders", "الطلبات")}
        >
          {orders.map((row) => (
            <a key={row.ref} className="ui-list-row" href={`#${row.ref}`}>
              <span>
                {row.service}
                <br />
                <small>
                  Mobile Legends · <span className="mono">{row.ref}</span>
                </small>
              </span>
              <ListPill tone={row.tone}>
                {row.tone === "done"
                  ? say("Delivered", "تم التسليم")
                  : say("In progress", "قيد التنفيذ")}
              </ListPill>
              <span className="money">{row.total}</span>
            </a>
          ))}
        </section>
        <div className="sheet-row">
          <DotStatus tone="ok">{say("Delivered", "تم التسليم")}</DotStatus>
          <DotStatus tone="warn">
            {say("Waiting for booster", "بانتظار المعزّز")}
          </DotStatus>
          <DotStatus tone="info">
            {say("Booster online", "المعزّز متصل")}
          </DotStatus>
          <DotStatus>{say("Closed", "مغلق")}</DotStatus>
          <CountBadge count="2" label={say("2 unread", "2 غير مقروءة")} />
          <GameTag game="mobile-legends">Mobile Legends</GameTag>
          <GameTag game="valorant">VALORANT</GameTag>
          <a className="ui-link" href="#terms">
            {say("Payment terms", "شروط الدفع")}
          </a>
        </div>
        <div className="sheet-row">
          <Chip pressed>Mythic</Chip>
          <Chip pressed={false}>Legend</Chip>
          <Chip pressed={false}>Epic</Chip>
        </div>
      </Section>

      <Section title="Notes">
        <Note
          tone="warning"
          title={say("Your sign-in stays private", "تبقى بيانات دخولك خاصة")}
        >
          {say(
            "Send your game sign-in only through the protected form in your order chat.",
            "أرسل بيانات دخول اللعبة عبر النموذج المحمي فقط.",
          )}
        </Note>
        <Note tone="info">
          {say(
            "Payments are paused. Your order is saved.",
            "المدفوعات متوقفة. طلبك محفوظ.",
          )}
        </Note>
        <Note
          tone="danger"
          action={
            <Button variant="secondary" data-size="sm">
              {say("Try again", "حاول مجددًا")}
            </Button>
          }
        >
          {say("We couldn’t load your orders.", "تعذّر تحميل طلباتك.")}
        </Note>
        <Note>{say("A neutral note.", "ملاحظة محايدة.")}</Note>
      </Section>

      <Section title="Steps">
        <StepList
          labels={["Choose", "Details", "Review", "Pay"]}
          current="Review"
          name={say("Checkout steps", "خطوات الشراء")}
          back={{
            Choose: { onClick: () => undefined },
            Details: { onClick: () => undefined },
          }}
        />
        <StepList
          labels={["Choose", "Details", "Review", "Pay"]}
          current="Choose"
          name={say("Checkout steps", "خطوات الشراء")}
        />
      </Section>

      <Section title="Data table">
        <DataTable<Order>
          id="sheet-orders"
          label={say("Orders", "الطلبات")}
          columns={[
            {
              key: "ref",
              header: say("Order", "الطلب"),
              cell: (row) => <span className="data-table-mono">{row.ref}</span>,
            },
            {
              key: "service",
              header: say("Service", "الخدمة"),
              cell: (row) => row.service,
            },
            {
              key: "status",
              header: say("Status", "الحالة"),
              cell: (row) => (
                <ListPill tone={row.tone}>
                  {row.tone === "done"
                    ? say("Delivered", "تم التسليم")
                    : say("In progress", "قيد التنفيذ")}
                </ListPill>
              ),
            },
            {
              key: "total",
              header: say("Total", "الإجمالي"),
              numeric: true,
              cell: (row) => (
                <span className="data-table-money">{row.total}</span>
              ),
            },
          ]}
          rows={orders}
          rowKey={(row) => row.ref}
          rowName={(row) => row.ref}
          rowLink={(row) => ({
            to: `#${row.ref}`,
            label: <span className="data-table-mono">{row.ref}</span>,
          })}
          empty={{ title: "No orders", description: "Nothing yet." }}
        />
      </Section>

      <Section title="States">
        <div className="sheet-grid">
          <PanelState
            kind="empty"
            title={say("No orders yet", "لا طلبات بعد")}
            description={say(
              "Your boosts, purchases and accounts will appear here.",
              "ستظهر هنا طلباتك ومشترياتك.",
            )}
          >
            <Button>{say("Explore games", "استكشف الألعاب")}</Button>
          </PanelState>
          <PanelState
            kind="loading"
            title={say("Loading your orders", "جارٍ تحميل طلباتك")}
            description={say("One moment.", "لحظة.")}
          />
        </div>
        <PanelState
          kind="error"
          title={say("Not loaded", "لم يُحمّل")}
          description={say(
            "We couldn’t load your wallet.",
            "تعذّر تحميل محفظتك.",
          )}
        />
        <RegionError
          error={new Error("x")}
          message={say("We couldn’t load your orders.", "تعذّر تحميل طلباتك.")}
          retry={() => undefined}
        />
        <Loading compact label={say("Checking sign-in", "جارٍ التحقق")} />
        <div className="sheet-row">
          <span
            className="skeleton"
            style={{ inlineSize: 240, blockSize: 16 }}
          />
          <span
            className="skeleton"
            style={{ inlineSize: 160, blockSize: 16 }}
          />
        </div>
      </Section>

      <Section title="Dialog and toast">
        <div className="sheet-row">
          <Button
            variant="secondary"
            onClick={() => {
              setDialog(true);
            }}
          >
            {say("Open dialog", "افتح الحوار")}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              toast(say("Saved. Your changes are live.", "تم الحفظ."));
            }}
          >
            {say("Show toast", "اعرض الإشعار")}
          </Button>
        </div>
        {dialog && (
          <Dialog
            initialFocus={keep}
            returnFocus
            onCancel={() => {
              setDialog(false);
            }}
            title={say("Remove this game?", "إزالة هذه اللعبة؟")}
            size="md"
            closeLabel={say("Close", "إغلاق")}
          >
            <p>
              {say(
                "You can add it again at any time.",
                "يمكنك إضافتها مجددًا في أي وقت.",
              )}
            </p>
            <div className="sheet-row">
              <button
                ref={keep}
                type="button"
                className="btn"
                data-variant="secondary"
                onClick={() => {
                  setDialog(false);
                }}
              >
                {say("Keep it", "احتفظ بها")}
              </button>
              <Button
                variant="destructive"
                onClick={() => {
                  setDialog(false);
                }}
              >
                {say("Remove", "إزالة")}
              </Button>
            </div>
          </Dialog>
        )}
        <ToastRegion />
      </Section>

      <Section title="Icons">
        <div className="sheet-icons">
          {(iconNames as IconName[]).map((name) => (
            <span key={name}>
              <Icon name={name} size="lg" /> {name}
            </span>
          ))}
        </div>
      </Section>
    </main>
  );
}

const router = createBrowserRouter([{ path: "*", Component: Sheet }]);
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(
  arabic ? (
    <I18nProvider
      locale="ar"
      resources={{ ar: { common: arCommon, ui: arUi, orders: arOrders } }}
    >
      <RouterProvider router={router} />
    </I18nProvider>
  ) : (
    <RouterProvider router={router} />
  ),
);
