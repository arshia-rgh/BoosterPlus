import { writeFile } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { z } from "zod";
import { fixture, signIn, enroll } from "./identity-fixtures";
import { qualifyChat } from "./chat-ux-fixtures";
import { qualifyIncomingUnread } from "./unread-fixtures";
import { messagesSchema } from "../../app/support/model";
async function accessible(page: Page) {
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}
test("private pre-sales replies recover across reconnects and keep staff notes private", async ({
  page,
  browser,
  request,
}, info) => {
  test.setTimeout(120000);
  await signIn(
    page,
    request,
    fixture(info.project.name, "supportadmin"),
    "/admin/login",
  );
  await enroll(page);
  const context = await browser.newContext({
      baseURL: "http://127.0.0.1:4173",
      viewport: info.project.use.viewport ?? null,
    }),
    buyer = await context.newPage(),
    subject = "Pre-sales " + info.project.name;
  try {
    await signIn(buyer, request, fixture(info.project.name, "supportbuyer"));
    await expect(
      buyer.getByRole("heading", { name: "Your account", level: 1 }),
    ).toBeVisible();
    await buyer.goto("/support");
    // Card #568: "New conversation" opens the start dialog.
    await buyer
      .getByRole("button", { name: "New conversation", exact: true })
      .click();
    const start = buyer.getByRole("dialog", { name: "Start a conversation" });
    await start.getByLabel("Conversation subject").fill(subject);
    await start
      .getByRole("button", { name: "Start conversation", exact: true })
      .click();
    await expect(buyer).toHaveURL(/\/support\/[a-f0-9-]+$/);
    const id = buyer.url().split("/").at(-1);
    if (!id) throw new Error("No thread");
    // A healthy connection shows nothing; only trouble is announced.
    await expect(buyer.getByLabel("Message", { exact: true })).toBeVisible();
    await expect(
      buyer.getByText("Connection lost. Your draft is safe.", { exact: true }),
    ).toHaveCount(0);
    await buyer
      .getByLabel("Message", { exact: true })
      .fill("Can you help me choose a service?");
    const png = await buyer.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 8;
      canvas.height = 8;
      return canvas.toDataURL("image/png").split(",")[1] ?? "";
    });
    await buyer
      .getByRole("button", { name: "Attach image", exact: true })
      .click();
    await buyer.getByLabel("Choose image").setInputFiles({
      name: "proof.png",
      mimeType: "image/png",
      buffer: Buffer.from(png, "base64"),
    });
    await expect(
      buyer.getByRole("button", { name: "Send", exact: true }),
    ).toBeDisabled();
    await buyer.route("**/api/v1/media/*/bytes", (route) => route.abort(), {
      times: 1,
    });
    await buyer
      .getByRole("button", { name: "Upload image", exact: true })
      .click();
    await expect(buyer.getByText(/The image didn’t upload/)).toBeVisible();
    await buyer
      .getByRole("button", { name: "Upload image", exact: true })
      .click();
    await expect(
      buyer.getByText("Image checked and ready to send."),
    ).toBeVisible({ timeout: 30000 });
    await buyer.getByRole("button", { name: "Send", exact: true }).click();
    await expect(buyer.locator(".message-list")).toContainText(
      "Can you help me choose a service?",
    );
    await accessible(buyer);
    await page.goto("/admin/support");
    await page
      .getByLabel("Search subject or full reference", { exact: true })
      .fill(subject);
    // Card #568 (board AdmMessages): the search applies on Enter and each
    // select as soon as it changes.
    await page
      .getByLabel("Search subject or full reference", { exact: true })
      .press("Enter");
    await expect(page).toHaveURL(/search=Pre-sales/);
    await page.getByLabel("Conversation type").selectOption("presales");
    await expect(page).toHaveURL(/kind=presales/);
    await page.getByLabel("Read status").selectOption("true");
    await expect(page).toHaveURL(/unread=true/);
    await expect(page.locator(".msgs-staff tbody tr")).toHaveCount(1);
    const inboxRow = page.locator(".msgs-staff tbody tr");
    await expect(inboxRow).toHaveAttribute("data-unread", "");
    // A pre-sales thread links no record: the subject is the row's one link,
    // underlined like every in-table link on the board.
    await expect(inboxRow.getByRole("link")).toHaveCount(1);
    await expect(inboxRow.getByRole("link")).toHaveCSS(
      "text-decoration-line",
      "underline",
    );
    expect((await inboxRow.boundingBox())?.height).toBeGreaterThanOrEqual(40);
    await accessible(page);
    await page.screenshot({
      path: `.cache/di07-inbox-${info.project.name}.png`,
      fullPage: true,
    });
    await page.getByRole("link", { name: new RegExp(subject) }).click();
    // The way back is the breadcrumb's "Messages" (R-092; was "← Inbox"),
    // keeping the inbox search.
    await expect(
      page
        .getByRole("navigation", { name: "Breadcrumb" })
        .getByRole("link", { name: "Messages", exact: true })
        .filter({ visible: true }),
    ).toHaveAttribute("href", /search=Pre-sales/);
    // Only synthetic browser fixtures are retained for the independent design review.
    const fixtureData: Record<string, unknown> = {};
    for (const [client, prefix] of [
      [page, "/admin"],
      [buyer, ""],
    ] as const) {
      const portal = prefix ? "admin" : "customer";
      for (const path of [
        `/auth/portals/${portal}/session`,
        `${prefix}/conversations`,
        `${prefix}/conversations/${id}`,
        `${prefix}/conversations/${id}/messages`,
        "/site/published",
      ]) {
        const response = await client.request.get("/api/v1" + path);
        if (response.ok())
          fixtureData["/api/v1" + path] = (await response.json()) as unknown;
      }
    }
    await writeFile(
      `.cache/di07-support-fixture-${info.project.name}.json`,
      JSON.stringify(fixtureData),
    );
    const audience = page.getByRole("group", { name: "Message audience" });
    await audience.getByRole("button", { name: "Internal note" }).click();
    await page
      .getByLabel("Internal note", { exact: true })
      .fill("Private staff-only evaluation");
    await page
      .getByRole("button", { name: "Attach image", exact: true })
      .click();
    await page
      .getByLabel("Choose image")
      .setInputFiles("tests/fixtures/proof.png");
    await page
      .getByRole("button", { name: "Upload image", exact: true })
      .click();
    await expect(
      page.getByText("Image checked and ready to send."),
    ).toBeVisible({ timeout: 30000 });
    await page
      .getByRole("button", { name: "Save internal note", exact: true })
      .click();
    await expect(page.locator(".internal-note")).toContainText(
      "Private staff-only evaluation",
    );
    const publicMessages = messagesSchema.parse(
      await (
        await buyer.request.get(`/api/v1/conversations/${id}/messages`)
      ).json(),
    );
    expect(publicMessages.messages).toHaveLength(1);
    expect(publicMessages.latest).toBe(1);
    const fileID = publicMessages.messages[0]?.attachments?.[0];
    expect(fileID).toBeTruthy();
    await buyer
      .getByRole("button", { name: "Get image download", exact: true })
      .click();
    const downloadURL = await buyer
      .getByRole("link", { name: "Download image", exact: true })
      .getAttribute("href");
    if (!downloadURL) throw new Error("Private download grant missing");
    const downloaded = await buyer.request.get(downloadURL);
    expect(downloaded.status()).toBe(200);
    expect(downloaded.headers()["content-type"]).toBe("image/png");
    expect(downloaded.headers()["content-disposition"]).toContain(
      "attachment;",
    );
    expect(downloaded.headers()["cache-control"]).toBe("no-store");
    await page
      .locator(".internal-note")
      .getByRole("button", { name: "Get image download" })
      .click();
    const internalURL = await page
      .locator(".internal-note")
      .getByRole("link", { name: "Download image" })
      .getAttribute("href");
    if (!internalURL) throw new Error("Internal download missing");
    const internalID = internalURL.split("/").at(-2);
    expect(
      (await buyer.request.get("/api/v1/media/" + String(internalID))).status(),
    ).toBe(404);
    expect(
      publicMessages.messages.every(
        (message) =>
          message.sender_id === undefined && message.visibility === "public",
      ),
    ).toBe(true);
    await audience.getByRole("button", { name: "Reply" }).click();
    await page
      .getByLabel("Message", { exact: true })
      .fill("We can review your preferred game and rank.");
    await page
      .getByRole("button", { name: "Send message", exact: true })
      .click();
    await expect(buyer.locator(".message-list")).toContainText(
      "We can review your preferred game and rank.",
    );
    await expect(
      buyer.getByText("Private staff-only evaluation", { exact: true }),
    ).toHaveCount(0);
    await accessible(page);
    await context.setOffline(true);
    await page
      .getByLabel("Message", { exact: true })
      .fill("This message arrived while you were offline.");
    await page
      .getByRole("button", { name: "Send message", exact: true })
      .click();
    await expect(page.locator(".message-list")).toContainText(
      "This message arrived while you were offline.",
    );
    await context.setOffline(false);
    await expect(buyer.locator(".message-list")).toContainText(
      "This message arrived while you were offline.",
      { timeout: 20000 },
    );
    await expect(buyer.locator(".message-list li")).toHaveCount(3);
    // Card #568 (board AdmConversation): the controls are always shown.
    await expect(
      page.getByRole("complementary", { name: "Details & actions" }),
    ).toBeVisible();
    await page.getByLabel("Set conversation status").selectOption("resolved");
    await page
      .getByRole("button", { name: "Save conversation status", exact: true })
      .click();
    await expect(buyer.locator(".conv-card-head")).toContainText("Closed");
    await buyer
      .getByLabel("Message", { exact: true })
      .fill("One follow-up question");
    await buyer.getByRole("button", { name: "Send", exact: true }).click();
    await expect(page.locator(".conv-card-head")).toContainText(
      "Needs staff reply",
    );
    await page.screenshot({
      path: `.cache/admin-chat-${info.project.name}.png`,
      fullPage: true,
    });
    await accessible(page);
    // Card #568: the rail shows at every width (stacked under 1024).
    await expect(
      buyer.getByRole("navigation", { name: "Recent conversations" }),
    ).toBeVisible();
    await buyer.evaluate(() => {
      window.scrollTo(0, 0);
    });
    await buyer.screenshot({
      path: `.cache/support-${info.project.name}.png`,
      fullPage: true,
    });
    await accessible(buyer);
    await buyer.goto("/notifications");
    // R-016 (BT-02): one row pattern. The whole row is the link; its name
    // ends with the screen-reader "Unread" while unread (card #568).
    const replies = buyer.getByRole("link", { name: /^New support reply\b/ });
    const unreadReplies = buyer.getByRole("link", {
      name: /^New support reply\b.*\bUnread$/,
    });
    await expect(unreadReplies).toHaveCount(2);
    await accessible(buyer);
    await buyer.screenshot({
      path: `.cache/activity-${info.project.name}.png`,
      fullPage: true,
    });
    // R-016: one "Mark all read" replaces the per-row "Mark read" buttons.
    await expect(
      buyer.getByRole("button", { name: "Mark read", exact: true }),
    ).toHaveCount(0);
    await buyer
      .getByRole("button", { name: "Mark all read", exact: true })
      .click();
    await expect(unreadReplies).toHaveCount(0);
    await expect(replies).toHaveCount(2);
    await expect(
      buyer.getByRole("button", { name: "Mark all read", exact: true }),
    ).toHaveCount(0);
    let activityMessageID = "";
    await expect
      .poll(async () => {
        const response = await request.get(
          "http://127.0.0.1:8025/api/v1/search",
          {
            params: {
              query: "to:" + fixture(info.project.name, "supportbuyer"),
            },
          },
        );
        const data = z
          .object({
            messages: z.array(
              z.object({ ID: z.string(), Subject: z.string() }),
            ),
          })
          .parse(await response.json());
        const messages = data.messages.filter(
          (message) =>
            message.Subject === "You have a support update | PLAYORA",
        );
        activityMessageID = messages[0]?.ID ?? "";
        return messages.length;
      })
      .toBeGreaterThan(0);
    const delivered = await request.get(
      "http://127.0.0.1:8025/api/v1/message/" + activityMessageID,
    );
    expect(delivered.ok()).toBe(true);
    const activityMail = z
      .object({ Subject: z.string(), Text: z.string(), HTML: z.string() })
      .parse(await delivered.json());
    expect(activityMail.Subject).toBe("You have a support update | PLAYORA");
    for (const body of [activityMail.Text, activityMail.HTML]) {
      expect(body).toContain(`/support/${id}`);
      expect(body).not.toContain("Private staff-only evaluation");
      expect(body).not.toContain("Can you help me choose a service?");
      expect(body).not.toContain("We can review your preferred game and rank.");
    }
    expect(activityMail.HTML).toContain("Open conversation");
    const strangerContext = await browser.newContext({
      baseURL: "http://127.0.0.1:4173",
    });
    try {
      const other = await strangerContext.newPage();
      await signIn(other, request, fixture(info.project.name, "supportother"));
      await expect(
        other.getByRole("heading", { name: "Your account", level: 1 }),
      ).toBeVisible();
      expect(
        (
          await other.request.get(`/api/v1/conversations/${id}/messages`)
        ).status(),
      ).toBe(404);
      expect(
        (
          await other.request.get(`/api/v1/conversations/${id}/stream`)
        ).status(),
      ).toBe(404);
      expect(
        (await other.request.get("/api/v1/media/" + String(fileID))).status(),
      ).toBe(404);
      expect((await other.request.get(downloadURL)).status()).toBe(403);
      expect(
        (await other.request.get(`/api/v1/admin/conversations/${id}`)).status(),
      ).toBe(401);
    } finally {
      await strangerContext.close();
    }
    await qualifyChat(buyer, page, info.project.name);
    await qualifyIncomingUnread(buyer, page);
  } finally {
    await context.close();
  }
});
