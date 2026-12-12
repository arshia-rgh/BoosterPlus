// R-088 (round 10, H1): below 768 the admin is for reading. At 390 × 844 this
// visits every admin route and fails on any visible control whose name
// starts with an editing verb, and on any input in a `?new=1` create panel.
//
// Routes come from admin-app/routes.ts, so a new admin page is covered
// without editing this file:
// - a `:id` route is opened with the first record linked from its list;
// - every section of each record is visited (direct ?section= links);
// - the finance views come from the finance page's own navigation;
// - the staff calendar is also checked with a person chosen.
//
// Not edit controls, and so allowed:
// - the signed-in person's own /admin/account/* pages (profile, sessions,
//   recovery codes, preferences with the Reduce motion setting), which stay
//   usable on a phone in every app;
// - notification titles ("New custom boost request …"), which are messages;
// - search and filter fields, lookups, and conversation composers.
//
// The origin must serve the review fixture (its /api/v1/__review/signin).
// Round 11 (J2) added the decision verbs: Approve, Reject, Resolve, Request,
// Prepare, Accept, Decline, Suspend and Grant, and a decision form's own
// fields: any visible textarea, checkbox or radio outside filters, search
// and conversation composers fails as well.
//
// Round 14 (S2) added the verbs Issue, Preview, Cancel, Mark and Resume
// ("Save progress" is a Save), counts every visible editable field (text,
// number, select) on a record page as a decision form's field, and opens
// every order linked from the orders list, not just the first, so each kind
// and state is seen. Still allowed: "Mark all read" (the person's own
// notifications) and a link into a record's Messages (a conversation).
//
// Round 15 (V1) opens what a record hides behind a toggle: on each record it
// clicks every visible closed disclosure and `aria-expanded="false"` button,
// then scans again, including newly revealed nested toggles. It adds the
// verbs Change, Propose, Send, Withdraw and Pay. Conversation triage stays
// usable on a phone: only the staff triage controls and composer are exempt.
//
// Usage: node scripts/check-admin-phone-lock.mjs http://127.0.0.1:5302
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const origin = process.argv[2] ?? "http://127.0.0.1:5302";
const pendingDiscountRequest =
  "/admin/discounts/requests/5eed215b-ce04-40cf-86dc-40c3c08df38f";
// Editing verbs, and (round 11, J2) the decision verbs.
const verb =
  /^(Add|Create|New|Save|Edit|Delete|Remove|Hide|Move|Publish|Upload|Approve|Reject|Resolve|Request|Prepare|Accept|Decline|Suspend|Grant|Issue|Preview|Cancel|Mark|Resume|Change|Propose|Send|Withdraw|Pay)\b/i;
const routesSource = readFileSync(
  new URL("../admin-app/routes.ts", import.meta.url),
  "utf8",
);
const patterns = [...routesSource.matchAll(/route\(\s*"admin\?([^"]*)"/g)]
  .map((match) => `/admin${match[1]}`)
  .filter((path) => !/\/(login|account\/)/.test(path));

const browser = await chromium.launch();
const page = await (
  await browser.newContext({ viewport: { width: 390, height: 844 } })
).newPage();
await page.goto(`${origin}/api/v1/__review/signin?as=owner`);

async function links(path) {
  await page.goto(origin + path, { waitUntil: "networkidle" });
  return page.evaluate(() =>
    [...document.querySelectorAll("main a[href]")].map((a) =>
      a.getAttribute("href"),
    ),
  );
}

const routes = new Set();
for (const pattern of patterns) {
  if (pattern === "/admin") routes.add("/admin/");
  else if (pattern === "/admin/finance/:view?") {
    routes.add("/admin/finance");
    for (const href of await links("/admin/finance"))
      if (/^\/admin\/finance\/[a-z-]+$/.test(href ?? "")) routes.add(href);
  } else if (pattern.includes(":")) {
    const list =
      pattern === "/admin/finance/wallets/:id"
        ? "/admin/team/boosters" // customer rows open their profile (#527)
        : pattern.slice(0, pattern.indexOf("/:"));
    const shape = new RegExp(
      `^${pattern.replace(/\/:id$/, "/(?!new$|orders$|suppliers$)[^/?#]+").replace(/\//g, "\\/")}(\\?|$)`,
    );
    const matching = (await links(list)).filter((href) =>
      shape.test(href ?? ""),
    );
    // Round 14 (S2): every order, so each kind and state is checked.
    for (const href of pattern === "/admin/orders/:id"
      ? matching
      : matching.slice(0, 1))
      routes.add((href ?? "").split("#")[0]);
    if (!matching.length)
      console.log(`no record to open for ${pattern} (from ${list})`);
  } else routes.add(pattern);
}
// The overview's audit view (recovery decisions, round 11 J2).
routes.add("/admin/?view=audit");
// Create panels opened straight from a link.
for (const path of ["/admin/shop", "/admin/accounts", "/admin/news"])
  routes.add(`${path}?new=1`);
// Every section of each record.
for (const path of [...routes])
  if (/^\/admin\/[a-z/-]+\/[0-9a-f-]{8,}/.test(path)) {
    await page.goto(origin + path, { waitUntil: "networkidle" });
    const sections = await page.evaluate(() =>
      [...document.querySelectorAll(".record-sections a[href]")].map((a) =>
        a.getAttribute("href"),
      ),
    );
    for (const section of sections) if (section) routes.add(section);
  }
routes.add("/admin/calendar#person");
// These fixture records exercise the four toggled editors even when the
// list's first record is in a different state.
for (const path of [
  pendingDiscountRequest,
  "/admin/orders/1b7f17f9-0de7-4000-8000-000000000014?section=payment",
  "/admin/orders/60860a64-0de7-4000-8000-000000000016?section=payment",
  "/admin/finance/booster-earnings/5eed1405-0f9b-4242-8f6f-3b93e26d34a3",
  "/admin/submissions/e6aeee9b-5b17-4000-8000-000000000004?section=agreement",
  "/admin/submissions/6008cc5b-5b17-4000-8000-000000000002?section=agreement",
])
  routes.add(path);

const failures = [];
for (const path of routes) {
  const response = await page.goto(origin + path, { waitUntil: "networkidle" });
  if (!response?.ok() || new URL(page.url()).pathname.endsWith("/login")) {
    throw new Error(
      `Could not load authenticated route ${path}: ${page.url()}`,
    );
  }
  if (path === pendingDiscountRequest) {
    await page.getByText("Waiting for review", { exact: true }).waitFor();
    await page.getByText("Published · not reserved", { exact: true }).waitFor();
  }
  if (path.endsWith("#person")) {
    const select = page.getByLabel("Staff calendar to manage");
    const values = await select.evaluate((element) =>
      [...element.options].map((option) => option.value).filter(Boolean),
    );
    if (values[0]) await select.selectOption(values[0]);
    await page.waitForLoadState("networkidle");
  }
  const record = /^\/admin\/[a-z/-]+\/[0-9a-f]{8}-/.test(path);
  const suppliers = path === "/admin/shop/suppliers";
  const scan = () =>
    page.evaluate(
      ({ source, create, record, suppliers }) => {
        const pattern = new RegExp(source, "i");
        const shown = (element) =>
          element.getClientRects().length > 0 &&
          getComputedStyle(element).visibility !== "hidden" &&
          !element.closest("[hidden], [inert], dialog:not([open])");
        const name = (element) =>
          (
            element.getAttribute("aria-label") ||
            element
              .querySelector("svg[aria-label]")
              ?.getAttribute("aria-label") ||
            element.textContent ||
            ""
          )
            .trim()
            .replace(/\s+/g, " ");
        const main = document.querySelector("main") ?? document.body;
        const controls = [
          ...main.querySelectorAll(
            "button, a[href], summary, [role=button], [role=menuitem], input[type=submit], input[type=button]",
          ),
        ]
          .filter(shown)
          // Notification titles are messages, not controls.
          .filter((element) => !element.closest(".activity-list"))
          // A record's section tabs are navigation ("Request & decisions").
          .filter((element) => !element.closest(".record-sections"))
          // A link into the record's conversation ("Add delivery evidence or
          // message the buyer"): conversations stay usable on a phone.
          .filter(
            (element) =>
              !/[?&]section=messages\b/.test(
                element.getAttribute("href") ?? "",
              ),
          )
          // A conversation composer's Send (round 15, V1).
          .filter(
            (element) =>
              !element.closest(".chat-composer, .chat-staff-controls"),
          )
          .map(name)
          .filter(
            (text) =>
              (pattern.test(text) && text !== "Mark all read") ||
              (suppliers &&
                /^(Manage automation|Refresh catalog now|Default markup|Pause new (live|Sandbox) purchases|Enable (live|Sandbox) purchases|Import private catalog|Retry same import request|Review .+|Refresh draft from supplier settings)\b/i.test(
                  text,
                )),
          );
        const inputs = create
          ? [
              ...main.querySelectorAll(
                "input:not([type=hidden]), textarea, select",
              ),
            ]
              .filter(shown)
              .filter(
                (element) =>
                  !element.closest(
                    ".list-filter-bar, .list-filters, .account-inventory-filters, form[role=search]",
                  ),
              )
              .map(
                (element) =>
                  element.getAttribute("aria-label") ||
                  element.labels?.[0]?.textContent?.trim() ||
                  element.name,
              )
          : [];
        // A decision form's fields (round 11, J2): a reason textarea, a
        // decision choice, an "I reviewed …" checkbox; and (round 14, S2) any
        // other editable field: a price, a currency, a booster.
        const fields = [
          ...main.querySelectorAll(
            record || suppliers
              ? "textarea, select, input:not([type=hidden], [type=search], [type=submit], [type=button])"
              : "textarea, input[type=checkbox], input[type=radio]",
          ),
        ]
          .filter(shown)
          .filter(
            (element) =>
              !(
                suppliers &&
                element.closest(".supplier-source, .supplier-filter-fields")
              ) &&
              !element.closest(
                ".list-filter-bar, .list-filters, .compact-list-filters, .account-inventory-filters, form[role=search], [role=search], .chat-composer, .chat-staff-controls",
              ),
          )
          .map(
            (element) =>
              `${element.tagName === "TEXTAREA" ? "textarea" : element.tagName === "SELECT" ? "select" : element.type} ${
                element.getAttribute("aria-label") ||
                element.labels?.[0]?.textContent?.trim().replace(/\s+/g, " ") ||
                element.name
              }`,
          );
        return { controls, inputs, fields };
      },
      {
        source: verb.source,
        create: path.includes("new=1"),
        // A record page (`/admin/orders/<id>…`): lists keep their filters.
        record,
        suppliers,
      },
    );
  const found = await scan();
  // Round 15 (V1): open every toggle a record offers, then scan again.
  if (record || suppliers) {
    const closed = page.locator(
      'main button:is(.disclosure-trigger, [aria-expanded="false"], :text-is("Open case"), .wallet-admin > .catalog-actions > :text-is("Change pay offer"), .shop-automation-game :text-is("Manage automation")):not([aria-expanded="true"], [aria-disabled="true"], :disabled, [data-phone-lock-visited]):visible',
    );
    while (await closed.count()) {
      // Opening chat details can cover another disclosure. Exercise each
      // native click handler once, even when its sibling overlays it.
      const label = await closed.first().evaluate((button) => {
        button.setAttribute("data-phone-lock-visited", "");
        button.click();
        return button.textContent?.trim();
      });
      await page.waitForLoadState("networkidle");
      const again = await scan();
      for (const key of ["controls", "inputs", "fields"])
        for (const item of again[key])
          if (!found[key].includes(item)) found[key].push(item);
      console.log(`  opened ${label?.trim()}`);
    }
  }
  // No row menu ("…") on a phone: its shortcuts are not offered, the row's
  // own link is. The menu's name may come from its icon (svg aria-label).
  const menus = await page
    .locator(
      'main button:is([aria-label^="Actions for"], :has(svg[aria-label^="Actions for"]))',
    )
    .evaluateAll(
      (elements) =>
        elements.filter((element) => element.getClientRects().length > 0)
          .length,
    );
  const problems = [
    ...found.controls,
    ...found.inputs,
    ...found.fields,
    ...(menus ? [`${String(menus)} row menus`] : []),
  ];
  console.log(`${problems.length ? "FAIL" : "ok  "} ${path}`);
  if (problems.length) failures.push(`${path}: ${problems.join(" | ")}`);
}
await browser.close();
console.log(`\n${String(routes.size)} admin routes at 390 × 844`);
if (failures.length) {
  console.error(`Admin phone lock: FAIL\n${failures.join("\n")}`);
  process.exit(1);
}
console.log("Admin phone lock: PASS");
