import { randomUUID, createHash } from "node:crypto";
import { pause, request, stub } from "./client.mjs";
import { publishFazerTopup } from "./fazercards.mjs";
import { makePNG } from "./gen-images.mjs";
import { seedPublicVideo } from "./video-fixtures.mjs";
import { createLifecycleFixture } from "./lifecycle-fixtures.mjs";
import { createExtendedFixture } from "./extended-fixtures.mjs";
import { createFaultFixture } from "./fault-fixtures.mjs";
import {
  gameConfiguration,
  shopDefinition,
  paymentPolicy,
  sellerTerms,
  accountProduct,
  articleDefinition,
  fixtureText,
} from "./definitions.mjs";

const key = () => randomUUID();
const expiry = (hours) => new Date(Date.now() + hours * 3600000).toISOString();
export async function poll(operation, predicate, label, timeout = 120000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const value = await operation();
    if (predicate(value)) return value;
    await pause(1000);
  }
  throw new Error(`fixture deadline exceeded: ${label}`);
}
export class Fixtures {
  constructor(cfg, owner, catalog, plan) {
    this.cfg = cfg;
    this.owner = owner;
    this.catalog = catalog;
    this.plan = plan;
  }
  async foundations() {
    if (process.env.LT_ALLOW_ISOLATED_PUBLICATION !== "1")
      throw new Error("fixture publication needs explicit LT_ALLOW_ISOLATED_PUBLICATION=1");
    const admin = this.owner;
    await admin.recent();
    this.catalog.browser_data = { policy_kind: "terms" };
    const legal = await admin.call("GET", "/api/v1/admin/site/legal");
    await admin.call("POST", "/api/v1/admin/site/legal", {
      version: legal.version,
      label: this.cfg.marker,
      publish: true,
      data: { text: fixtureText, sections: [{ kind: "terms", title: "Synthetic isolated terms", text: fixtureText }] },
    });
    await admin.google("login");
    await admin.mfa();
    const retention = await admin.call("GET", "/api/v1/admin/site/retention");
    const retained = await admin.call("POST", "/api/v1/admin/site/retention", {
      version: retention.version,
      label: this.cfg.marker,
      publish: true,
      data: {
        enabled: true,
        financial_days: 30,
        dispute_days: 30,
        audit_days: 30,
        support_days: 30,
        grace_days: 7,
        policy_text: fixtureText,
        backup_policy: fixtureText,
        preserve_evidence: true,
      },
    });
    this.catalog.privacy_policy = { id: retained.release_id };
    const walletSettings = await admin.call("GET", "/api/v1/admin/finance/wallet-settings");
    await admin.call("POST", "/api/v1/admin/finance/wallet-settings", {
      ...walletSettings,
      min_withdraw_minor: "100",
    });
    let policy = await admin.call("GET", "/api/v1/admin/finance/policy");
    if (!policy.configured || !policy.enabled) throw new Error("isolated checkout/stub configuration is not enabled");
    policy = await admin.call("POST", "/api/v1/admin/finance/policy", {
      version: policy.version,
      action: "publish",
      data: paymentPolicy(),
    });
    this.catalog.payment_policy = policy.published;
    const configuration = gameConfiguration();
    const gameArtwork = await this.artwork("game");
    configuration.asset = gameArtwork.path;
    this.catalog.artwork.push(gameArtwork);
    let game = await admin.call("POST", "/api/v1/admin/catalog/games", {
      slug: `loadtest-${this.cfg.runId}`,
      configuration,
    });
    game = await admin.call("POST", `/api/v1/admin/catalog/games/${game.id}/publish`, {
      revision: game.revision,
      configuration,
    });
    const item = {
      id: game.id,
      slug: game.slug,
      release_id: game.current_release,
      published: true,
      services: [{ key: "boost" }],
      packages: [{ key: "pack", variant: "basic", amount: "1234" }],
      estimates: [{ service: "boost", answers: { mode: "solo", note: "Synthetic request" } }],
      configuration,
    };
    if (!item.release_id) throw new Error("synthetic catalog did not publish");
    this.catalog.games.push(item);
    this.catalog.products.push(
      await this.product(
        item,
        Math.max(10000, (this.plan.pools.shop_reservable ?? 0) + (this.plan.pools.shop_recipient_pending ?? 0) + 100),
      ),
    );
    this.catalog.shop_products = this.catalog.products;
    const video = await seedPublicVideo(this.cfg, admin);
    const definition = articleDefinition(this.cfg.runId);
    definition.blocks.push({
      kind: "video",
      url: video.path,
      alt: "Synthetic H.264 test clip",
      source: "PLAYORA synthetic fixture",
      text: "Playback fixture",
    });
    let article = await admin.call("POST", "/api/v1/admin/news", {
      game_id: item.id,
      definition,
    });
    article = await admin.call("POST", `/api/v1/admin/news/${article.id}/publish`, {
      version: article.version,
      revision_id: article.revision_id,
    });
    if (!article.definition?.blocks?.some((block) => block.kind === "video" && block.url === video.path))
      throw new Error("Published article lacks its video");
    this.catalog.public_video = video;
    this.catalog.news.push({
      id: article.id,
      slug: article.definition?.slug ?? `loadtest-news-${this.cfg.runId}`,
      game: item.slug,
    });
    this.cover = await this.artwork("account");
    this.catalog.artwork.push(this.cover);
    this.catalog.listings.push(await this.listing(item));
    this.catalog.supplier_price = await this.supplierProduct(false);
    this.catalog.fazer_product = await publishFazerTopup(this, poll);
    return item;
  }
  async artwork(purpose) {
    const bytes = makePNG(128, 128),
      id = key(),
      portal = this.owner;
    const out = await request(
      this.cfg,
      portal.origin + `/api/v1/admin/artwork/${id}/bytes?purpose=${purpose}&focus_x=50&focus_y=50`,
      {
        method: "PUT",
        body: bytes,
        localAddress: portal.identity.client_ip,
        headers: {
          "content-type": "image/png",
          cookie: [...portal.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
          origin: portal.origin,
          "x-csrf-token": portal.csrf,
        },
      },
    );
    if (
      out.value?.id !== id ||
      out.value.purpose !== purpose ||
      !out.value.variants?.wide ||
      out.value.asset !== `/api/v1/artwork/${id}/wide`
    )
      throw new Error("real scanner artwork fixture failed");
    return { id, purpose, path: out.value.asset, variant: "wide" };
  }
  async product(game, total = 5) {
    const p = this.owner;
    await p.recent();
    let value = await p.call("POST", "/api/v1/admin/shop/products", { game_id: game.id, definition: shopDefinition() });
    value = await p.call("POST", `/api/v1/admin/shop/products/${value.id}/publish`, { version: value.version });
    const stock = value.stocks?.find((v) => v.variant_key === "fixture");
    if (!stock) throw new Error("published stock fixture missing");
    value = await p.call("POST", `/api/v1/admin/shop/products/${value.id}/stock`, {
      version: value.version,
      stock_version: stock.version,
      variant_key: "fixture",
      total,
      reason: "Explicit synthetic stock for isolated test",
    });
    return {
      id: value.id,
      game: game.slug,
      game_id: game.id,
      release_id: value.current_release,
      version: value.version,
      variant: "fixture",
      amount: "1234",
      stock: total,
      definition: shopDefinition(),
    };
  }
  async listing(game) {
    const p = this.owner;
    await p.recent();
    let v = await p.call("POST", "/api/v1/admin/account-listings", {
      request_key: key(),
      game_id: game.id,
      title: "Synthetic account inventory",
    });
    const product = accountProduct(this.cover.id);
    v = await p.call("POST", `/api/v1/admin/account-listings/${v.id}/save`, {
      version: v.version,
      product,
      public_reviewed: true,
    });
    v = await p.call("POST", `/api/v1/admin/account-listings/${v.id}/publish`, {
      version: v.version,
      product,
      public_reviewed: true,
    });
    return { id: v.id, game: game.slug, release_id: v.release_id, version: v.version, amount: "1234", product };
  }
  async supplierProduct(override = false, method = "id") {
    if (!["id", "code"].includes(method)) throw new Error("Unsupported synthetic supplier method");
    const p = this.owner;
    await p.recent();
    const connections = await p.call("GET", "/api/v1/admin/shop/suppliers");
    let connection = connections.items.find((v) => v.configured && v.id === "nexus-production");
    if (!connection) throw new Error("production-shaped isolated Nexus alias configuration required");
    this.catalog.supplier_connection = connection.id;
    const productID = `lt-game:items:${key()}`;
    await stub(this.cfg, "nexus", "/__control/products", { id: productID, kind: method, price: "2" });
    const imported = await p.call("POST", `/api/v1/admin/shop/suppliers/${connection.id}/imports`, {
      request_id: key(),
    });
    await poll(
      () => p.call("GET", `/api/v1/admin/shop/supplier-imports/${imported.id}`),
      (v) => v.state === "complete",
      "supplier catalog import",
    );
    const library = await p.call(
      "GET",
      `/api/v1/admin/shop/suppliers/${connection.id}/library?q=${encodeURIComponent(productID)}`,
    );
    connection = library.connection;
    const source = library.items.find((v) => v.id === productID),
      offer = source?.offers[0];
    if (!offer) throw new Error("isolated supplier offer missing");
    const price = await p.call("POST", `/api/v1/admin/shop/suppliers/${connection.id}/prices`, {
      product_id: productID,
      offer_id: offer.id,
      settings: {
        import_id: imported.id,
        version: offer.pricing.version,
        markup_bps: 1500,
        override_minor: override ? "500" : "",
        game_id: this.catalog.games[0].id,
        region: "Global",
        delivery_method: method,
      },
    });
    let draft = await p.call("POST", "/api/v1/admin/shop/supplier-listings", {
      connection: connection.id,
      import_id: imported.id,
      product_id: productID,
      offer_id: offer.id,
      price_version: price.version,
      connection_version: connection.version,
      shop_version: 0,
    });
    const definition = {
      ...draft.draft,
      description: fixtureText,
      asset: shopDefinition().asset,
      asset_alt: "Synthetic supplier fixture",
      asset_source: "Repository fixture artwork",
      reviewed: true,
      policy: {
        ...draft.draft.policy,
        evidence_required: true,
        delivery_terms: fixtureText,
        cancellation_terms: fixtureText,
        refund_terms: fixtureText,
        fees: fixtureText,
      },
    };
    draft = await p.call("POST", `/api/v1/admin/shop/products/${draft.id}/draft`, {
      version: draft.version,
      definition,
    });
    draft = await p.call("POST", `/api/v1/admin/shop/products/${draft.id}/publish`, { version: draft.version });
    const all = await p.call("GET", "/api/v1/admin/shop/suppliers");
    connection = all.items.find((v) => v.id === connection.id);
    if (!connection.purchases_enabled)
      await p.call("POST", `/api/v1/admin/shop/suppliers/${connection.id}/purchasing`, {
        version: connection.version,
        enabled: true,
      });
    return {
      id: draft.id,
      game: this.catalog.games[0].slug,
      connection: connection.id,
      supplier_product_id: productID,
      supplier_offer_id: offer.id,
      import_id: imported.id,
      release_id: draft.current_release,
      variant: "supplier",
      amount: override ? "500" : "230",
      cost: "2",
      recipient: method === "code" ? {} : { player_id: "synthetic-player" },
    };
  }
  async conversation(customer, form = false) {
    const v = await customer.call("POST", "/api/v1/conversations", {
      request_key: key(),
      kind: "presales",
      order_id: "",
      subject: "Synthetic isolated support",
      slug: this.catalog.games[0].slug,
    });
    const id = v.id ?? v.conversation?.id;
    if (!id) throw new Error("conversation identity missing");
    const out = { id, conversation_id: id, customer: customer.identity.email, answers: { region: "Synthetic region" } };
    if (form) {
      await this.owner.recent();
      const f = await this.owner.call("POST", `/api/v1/admin/conversations/${id}/forms`, {
        request_key: key(),
        mode: "request",
        purpose: "information",
        recipient: "customer",
        title: "Synthetic region",
        description: fixtureText,
        fields: [{ key: "region", label: "Synthetic region", kind: "text", required: true, secure: false }],
        expires_at: expiry(72),
      });
      out.form_id = f.id ?? f.form?.id;
      out.version = f.version ?? f.form?.version;
      if (!out.form_id) throw new Error("chat form identity missing");
    }
    return out;
  }
  async submission(customer, target) {
    const game = this.catalog.games[0];
    let v = await customer.call("POST", "/api/v1/submissions", {
      request_key: key(),
      slug: game.slug,
      release_id: game.release_id,
      title: "Private synthetic account",
    });
    const id = v.submission.id;
    v = await customer.call("POST", `/api/v1/submissions/${id}/edit`, {
      version: v.submission.version,
      title: "Private synthetic account",
      answers: { region: "Synthetic region" },
      ownership_notes: fixtureText,
      ownership_declared: true,
    });
    if (target !== "submissions_draft")
      v = await customer.call("POST", `/api/v1/submissions/${id}/submit`, { version: v.submission.version, note: "" });
    let offer, listingRecord;
    if (["submissions_offered", "submissions_published", "payouts_payable"].includes(target)) {
      await this.owner.recent();
      v = await this.owner.call("POST", `/api/v1/admin/submissions/${id}/approve_review`, {
        version: v.submission.version,
        note: fixtureText,
      });
      const terms = sellerTerms();
      if (target === "payouts_payable") terms.model = "buy_first";
      offer = await this.owner.call("POST", `/api/v1/admin/submissions/${id}/offers`, {
        request_key: key(),
        submission_version: v.submission.version,
        terms,
        expires_at: expiry(72),
      });
    }
    if (target === "payouts_payable") {
      await customer.recent();
      offer = await customer.call("POST", `/api/v1/seller-offers/${offer.id}/accept`, {
        version: offer.version,
        accept: true,
        note: fixtureText,
      });
      await customer.call("POST", `/api/v1/seller-offers/${offer.id}/secret`, {
        version: 0,
        request_key: key(),
        value: Buffer.from("Synthetic isolated account access only").toString("base64"),
        expires_at: expiry(72),
      });
      const pay = await poll(
        () => customer.call("GET", `/api/v1/submissions/${id}/payouts`),
        (v) => v.transfers?.length === 1,
        "seller obligation worker",
      );
      const transfer = pay.transfers[0];
      return {
        id: transfer.id,
        payout_id: transfer.id,
        submission_id: id,
        customer: customer.identity.email,
        version: transfer.version,
        amount: transfer.amount,
        currency: transfer.currency,
        network: transfer.network,
      };
    }
    if (target === "submissions_published") {
      await customer.recent();
      offer = await customer.call("POST", `/api/v1/seller-offers/${offer.id}/accept`, {
        version: offer.version,
        accept: true,
        note: fixtureText,
      });
      await customer.call("POST", `/api/v1/seller-offers/${offer.id}/secret`, {
        version: 0,
        request_key: key(),
        value: Buffer.from("Synthetic isolated consignment access").toString("base64"),
        expires_at: expiry(72),
      });
      const media = await this.media(customer, v.conversation_id);
      let listing = await this.owner.call("POST", `/api/v1/admin/seller-offers/${offer.id}/listing`, {});
      const product = accountProduct(media.id);
      listing = await this.owner.call("POST", `/api/v1/admin/account-listings/${listing.id}/save`, {
        version: listing.version,
        product,
        public_reviewed: true,
      });
      listingRecord = await this.owner.call("POST", `/api/v1/admin/account-listings/${listing.id}/publish`, {
        version: listing.version,
        product,
        public_reviewed: true,
      });
    }
    return {
      id,
      customer: customer.identity.email,
      conversation_id: v.conversation_id,
      version: v.submission.version,
      offer_id: offer?.id,
      offer_version: offer?.version,
      listing_id: listingRecord?.id,
      terms_version: this.cfg.marker,
      answers: { region: "Synthetic region" },
    };
  }
  async media(customer, conversation) {
    const bytes = makePNG(128, 128);
    const m = await customer.call("POST", "/api/v1/media", {
      request_key: key(),
      conversation_id: conversation,
      visibility: "public",
      checksum: createHash("sha256").update(bytes).digest("hex"),
      size: bytes.length,
      content_type: "image/png",
    });
    await request(this.cfg, customer.origin + `/api/v1/media/${m.id}/bytes`, {
      method: "PUT",
      body: bytes,
      localAddress: customer.identity.client_ip,
      expect: [204],
      headers: {
        "content-type": "application/octet-stream",
        cookie: [...customer.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
        origin: customer.origin,
        "x-csrf-token": customer.csrf,
      },
    });
    await customer.call("POST", `/api/v1/media/${m.id}/finalize`);
    await poll(
      () => customer.call("GET", `/api/v1/media/${m.id}`),
      (v) => v.state === "ready",
      "real media scan",
    );
    await customer.call("POST", `/api/v1/conversations/${conversation}/messages`, {
      request_key: key(),
      body: fixtureText,
      visibility: "public",
      attachments: [m.id],
    });
    return m;
  }
  orderInput(kind = "package", mode = "solo") {
    const game = this.catalog.games[0];
    return {
      request_key: key(),
      release_id: game.release_id,
      slug: game.slug,
      service: "boost",
      kind,
      package: kind === "package" ? "pack" : "",
      variant: kind === "package" ? "basic" : "",
      answers: { mode, note: "Synthetic request" },
      coupon_code: "",
      accept_terms: true,
      terms_version: this.cfg.marker,
      expected_amount: kind === "package" ? "1234" : "",
      expected_coupon_version: 0,
    };
  }
  async fundWallet(customer, amountMinor) {
    const wallet = await customer.call("GET", "/api/v1/wallet");
    if (!wallet.funding_available || !wallet.funding_policy?.id) throw new Error("Isolated wallet funding unavailable");
    const topup = await customer.call("POST", "/api/v1/wallet/topups", {
      request_key: key(),
      policy_id: wallet.funding_policy.id,
      settings_version: wallet.settings.version,
      amount_minor: String(Math.max(Number(amountMinor), Number(wallet.settings.min_topup_minor))),
    });
    await poll(
      () => customer.call("GET", `/api/v1/wallet?topup=${topup.id}`),
      (v) => v.topups.some((t) => t.id === topup.id && t.state === "awaiting_payment" && t.checkout_url),
      "wallet invoice",
    );
    const invoices = await stub(this.cfg, "nowpayments", `/__control/invoices?attempt_id=${topup.id}`);
    if (invoices.invoices?.length !== 1) throw new Error("fixture top-up did not create exactly one invoice");
    const invoice = invoices.invoices[0];
    const notice = await stub(this.cfg, "nowpayments", `/__control/invoices/${invoice.id}/pay`, {
      deliver: "push",
      status: "finished",
      duplicates: 1,
    });
    await poll(
      () => customer.call("GET", `/api/v1/wallet?topup=${topup.id}`),
      (v) => v.topups.some((t) => t.id === topup.id && t.state === "settled"),
      "wallet top-up settlement",
    );
    return { topup_id: topup.id, invoice_id: invoice.id, payment_id: notice.payment_id };
  }
  async checkout(customer, detail, paid) {
    // Unpaid pools are deliberately untouched: their measured iteration creates a fresh top-up.
    if (!paid) return { detail };
    const path = `/api/v1/orders/${detail.order.id}/wallet-funding?contract_id=${detail.contract.id}`;
    let funding = await customer.call("GET", path);
    const invoice = await this.fundWallet(customer, funding.total_minor);
    funding = await customer.call("GET", path);
    if (!funding.sufficient) throw new Error("Synthetic wallet funding is insufficient");
    const attempt = await customer.call("POST", `/api/v1/orders/${detail.order.id}/checkout`, {
      contract_id: detail.contract.id,
      policy_id: funding.policy_id,
      accept_policy: true,
      wallet: true,
      funding_token: funding.funding_token,
    });
    detail = await customer.call("GET", `/api/v1/orders/${detail.order.id}`);
    if (attempt.state !== "settled" || detail.contract?.payment_state !== "settled")
      throw new Error("Wallet checkout did not settle the exact order");
    return { detail, attempt_id: attempt.id, ...invoice };
  }
  async order(customer, booster, target, sharedWindow) {
    const input = this.orderInput(
      ["awaiting_quote", "quoted"].includes(target) ? "custom" : "package",
      target === "bookable" ? "duo" : "solo",
    );
    let detail = await customer.call("POST", "/api/v1/orders", input);
    const id = detail.order.id;
    let invoice;
    if (target === "quoted") {
      await this.owner.recent();
      const quoteInput = {
        version: detail.order.version,
        amount_minor: "2000",
        currency: "USD",
        scope: fixtureText,
        reason: fixtureText,
        lines: [],
        delivery_min_hours: 1,
        delivery_max_hours: 24,
        expires_at: expiry(72),
      };
      const preview = await this.owner.call("POST", `/api/v1/admin/orders/${id}/quote/preview`, quoteInput);
      if (!preview.preview_hash) throw new Error("Synthetic quote preview binding missing");
      detail = await this.owner.call("POST", `/api/v1/admin/orders/${id}/quote`, {
        ...quoteInput,
        preview_hash: preview.preview_hash,
      });
    }
    if (!["awaiting_quote", "quoted", "unpaid_package"].includes(target)) {
      invoice = await this.checkout(customer, detail, target !== "checkout_ready");
      detail = invoice.detail;
    }
    const out = {
      id,
      customer: customer.identity.email,
      version: detail.order.version,
      contract_id: detail.contract?.id,
      quote_id: detail.quote?.id,
      quote_version: detail.quote?.data?.revision,
      request_key: input.request_key,
      attempt_id: invoice?.attempt_id,
      invoice_id: invoice?.invoice_id,
      payment_id: invoice?.payment_id,
      fulfillment_id: id,
      booster: booster?.identity.email,
      booster_id: booster?.identity.user_id,
    };
    if (["assigned", "in_progress", "bookable", "completed", "case_eligible", "open_case"].includes(target)) {
      await this.owner.recent();
      let work = await this.owner.call("POST", `/api/v1/admin/fulfillment/${id}/assign`, {
        version: 0,
        order_version: detail.order.version,
        assigned_id: booster.identity.user_id,
        reason: fixtureText,
        pay_net_minor: "500",
        pay_terms: fixtureText,
        pay_request_key: key(),
      });
      out.earnings_id = work.earnings_id;
      const earning = await booster.call("GET", `/api/v1/booster/earnings/${work.earnings_id}`);
      await booster.recent();
      await booster.call("POST", `/api/v1/booster/earnings/${earning.id}/accept`, {
        version: earning.version,
        agreement_id: earning.agreement.id,
        reason: fixtureText,
      });
      {
        work = await customer.call("POST", `/api/v1/fulfillment/${id}/handoff`, {
          version: work.version,
          order_version: work.order_version,
          answers: { player: "synthetic-player" },
        });
        if (target !== "bookable") {
          await customer.call("POST", `/api/v1/fulfillment/${id}/secret`, {
            version: 0,
            work_version: work.version,
            request_key: key(),
            expires_at: expiry(48),
            value: Buffer.from("Synthetic credentials not associated with any game").toString("base64"),
          });
          work = await booster.call("GET", `/api/v1/booster/fulfillment/${id}`);
          const update = () => ({
            version: work.version,
            order_version: work.order_version,
            note: fixtureText,
            progress: 0,
            estimated_start: null,
            estimated_finish: null,
          });
          if (target !== "assigned")
            work = await booster.call("POST", `/api/v1/booster/fulfillment/${id}/start`, update());
          if (target === "completed") {
            work = await booster.call("POST", `/api/v1/booster/fulfillment/${id}/submit_completion`, update());
            work = await this.owner.call("POST", `/api/v1/admin/fulfillment/${id}/approve_completion`, update());
          }
        }
        if (target === "bookable") {
          if (sharedWindow) {
            out.window_id = sharedWindow.window_id;
            out.window_version = sharedWindow.window_version;
            out.starts_at = sharedWindow.starts_at;
            out.ends_at = sharedWindow.ends_at;
          } else {
            const calendar = await booster.call("GET", "/api/v1/booster/calendar");
            await booster.call("POST", "/api/v1/booster/calendar", {
              version: calendar.profile.version,
              timezone: "UTC",
              enabled: true,
              game_tags: [this.catalog.games[0].slug],
              region_tags: [],
            });
            const local = (hours) => ({ local: expiry(hours).slice(0, 16), zone: "UTC", occurrence: "" });
            const window = await booster.call("POST", "/api/v1/booster/calendar/windows", {
              request_key: key(),
              start: local(48),
              end: local(50),
            });
            out.window_id = window.id;
            out.window_version = window.version;
            out.starts_at = window.starts_at;
            out.ends_at = window.ends_at;
          }
        }
      }
      out.version = work.version;
      out.order_version = work.order_version;
    }
    if (target === "open_case") {
      const c = await customer.call("POST", `/api/v1/orders/${id}/cases`, {
        request_key: key(),
        kind: "cancellation",
        note: fixtureText,
        message_id: "",
      });
      out.case_id = c.id ?? c.case?.id;
      if (!out.case_id) throw new Error("service case identity missing");
    }
    if (target === "completed") {
      const review = await customer.call("GET", `/api/v1/orders/${id}/review`);
      if (!review.eligible || !review.policy?.release_id)
        throw new Error("completed order review fixture is not eligible");
      out.policy_release_id = review.policy.release_id;
    }
    if (target === "case_eligible")
      out.case_input = { request_key: key(), kind: "cancellation", note: fixtureText, message_id: "" };
    if (target === "bookable")
      out.booking_input = {
        work_version: out.version,
        request_key: key(),
        availability_id: out.window_id,
        start: { local: out.starts_at.slice(0, 16), zone: "UTC", occurrence: "" },
        end: { local: out.ends_at.slice(0, 16), zone: "UTC", occurrence: "" },
        previous_id: "",
        previous_version: 0,
        note: fixtureText,
      };
    return out;
  }
  async browserFixtures(buyer, seller, booster) {
    const reviewOrder = await this.order(buyer, booster, "completed");
    let review = await buyer.call("POST", `/api/v1/orders/${reviewOrder.id}/review`, {
      request_key: key(),
      version: 0,
      policy_release_id: reviewOrder.policy_release_id,
      rating: 5,
      body: "Synthetic isolated feedback only.",
      answers: {},
      accept_policy: true,
    });
    await this.owner.recent();
    review = await this.owner.call("POST", `/api/v1/admin/reviews/${review.review.id}/publish`, {
      version: review.review.version,
      policy_checked: true,
      reason_code: "",
      note: fixtureText,
      response: "",
    });
    const earning = await this.owner.call("GET", `/api/v1/admin/finance/booster-earnings/${reviewOrder.earnings_id}`);
    if (!earning.release_eligible) throw new Error("Browser booster earning is not eligible for release");
    await this.owner.call("POST", `/api/v1/admin/finance/booster-earnings/${earning.id}/release`, {
      version: earning.version,
      agreement_id: earning.agreement.id,
      refunds_digest: earning.refunds_digest,
      reason: fixtureText,
    });
    const grant = await this.owner.call("POST", `/api/v1/admin/finance/wallets/${buyer.identity.user_id}/grants`, {
      request_key: key(),
      amount_minor: "100",
      categories: ["accounts"],
      reason: fixtureText,
      customer_message: fixtureText,
    });
    const work = await this.order(buyer, booster, "in_progress");
    const shared = await this.owner.call("POST", `/api/v1/admin/fulfillment/${work.id}/conversation`, {
      version: work.version,
    });
    const conversation = await this.conversation(buyer);
    const submission = await this.submission(seller, "submissions_published");
    const preview = await seller.call("POST", `/api/v1/submissions/${submission.id}/discount/preview`, { percent: 5 });
    const sellerDiscount = await seller.call("POST", `/api/v1/submissions/${submission.id}/discount`, {
      request_key: key(),
      percent: 5,
      preview_hash: preview.preview_hash,
      consent: true,
    });
    const discount = await this.owner.call("POST", "/api/v1/admin/discounts", {
      request_key: key(),
      definition: {
        name: "Synthetic browser discount",
        percent: 5,
        scope: "category",
        category: "shop",
        games: [this.catalog.games[0].id],
        starts_at: expiry(48),
      },
      activate: false,
    });
    Object.assign(this.catalog.browser_data, {
      review_id: review.review.id,
      review_customer: buyer.identity.email,
      discount_id: discount.id,
      seller_discount_id: sellerDiscount.id,
      submission_id: submission.id,
      submission_customer: seller.identity.email,
      customer_user_id: buyer.identity.user_id,
      booster_earning_id: earning.id,
      order_id: work.id,
      order_customer: buyer.identity.email,
      conversation_id: conversation.id,
      conversation_customer: buyer.identity.email,
      booster_order_id: work.id,
      booster_email: booster.identity.email,
      booster_conversation_id: shared.id,
      news_id: this.catalog.news[0].id,
      news_slug: this.catalog.news[0].slug,
      listing_id: this.catalog.listings[0].id,
      shop_product_id: this.catalog.products[0].id,
    });
    this.catalog.conversations.push(conversation);
    const form = await this.conversation(buyer, true),
      media = await this.media(buyer, form.id);
    const refund = await this.pool("refund_recipient_pending", buyer, booster);
    const payout = await this.submission(seller, "payouts_payable");
    const consignment = await poll(
      () => seller.call("GET", `/api/v1/submissions/${submission.id}/payouts`),
      (v) => v.transfers.length === 1,
      "consignment obligation",
    );
    const account = await this.pool("account_delivery", buyer, null);
    const shop = await this.pool("shop_recipient_pending", buyer, null);
    await this.checkout(buyer, await buyer.call("GET", `/api/v1/orders/${shop.id}`), true);
    const coupon = await this.owner.call("POST", "/api/v1/admin/catalog/coupons", {
      version: 0,
      definition: {
        code: `LT_${this.cfg.runId.toUpperCase()}`,
        name: "Synthetic observation coupon",
        enabled: false,
        kind: "percentage",
        value: "5",
        currency: "USD",
        starts_at: expiry(48),
        ends_at: expiry(72),
        minimum_subtotal: "0",
        maximum_discount: "",
        global_limit: 1,
        customer_limit: 1,
        games: [this.catalog.games[0].slug],
        services: ["boost"],
        packages: [],
        categories: ["boosting"],
      },
    });
    const supplier = this.catalog.supplier_price,
      supplierPath = `/api/v1/games/${supplier.game}/shop/${supplier.id}`;
    const supplierQuote = await buyer.call("POST", supplierPath + "/quote", {
      release_id: supplier.release_id,
      quantity: "1",
    });
    const supplierReserved = await buyer.call("POST", supplierPath + "/supplier-reserve", {
      request_key: key(),
      quote_id: supplierQuote.id,
      expected_amount: supplierQuote.amount_minor,
      terms_version: this.cfg.marker,
      accept_terms: true,
      recipient: supplier.recipient,
    });
    await this.checkout(buyer, await buyer.call("GET", `/api/v1/orders/${supplierReserved.order_id}`), true);
    await poll(
      () => this.owner.call("GET", `/api/v1/admin/orders/${supplierReserved.order_id}/shop/supplier`),
      (value) => value.state === "completed",
      "browser supplier delivery",
    );
    const fundingOrder = await this.order(buyer, null, "unpaid_package");
    const customerLedger = await buyer.call("GET", "/api/v1/wallet/activity");
    const boosterLedger = await booster.call("GET", "/api/v1/booster/wallet/activity");
    if (!customerLedger.entries?.length || !boosterLedger.entries?.length)
      throw new Error("Browser ledger fixtures missing");
    this.catalog.observation_data = {
      funding_order_id: fundingOrder.id,
      funding_contract_id: fundingOrder.contract_id,
      customer_wallet_entry: customerLedger.entries[0].id,
      booster_wallet_entry: boosterLedger.entries[0].id,
      grant_id: grant.grant.id,
      booster_earning_id: earning.id,
      supplier_order_id: supplierReserved.order_id,
      supplier_customer: buyer.identity.email,
      customer_user_id: buyer.identity.user_id,
      order_request_key: work.request_key,
      supplier_import_id: this.catalog.supplier_price.import_id,
      case_id: refund.case_id,
      case_customer: buyer.identity.email,
      payment_id: work.payment_id,
      account_order_id: account.id,
      account_customer: buyer.identity.email,
      coupon_id: coupon.id,
      fulfillment_id: work.id,
      fulfillment_customer: buyer.identity.email,
      fulfillment_booster: booster.identity.email,
      booster_user_id: booster.identity.user_id,
      seller_offer_id: submission.offer_id,
      seller_email: seller.identity.email,
      media_id: media.id,
      media_customer: buyer.identity.email,
      admin_media_id: media.id,
      form_id: form.form_id,
      form_conversation_id: form.id,
      form_customer: buyer.identity.email,
      refund_id: refund.refund_id,
      refund_customer: buyer.identity.email,
      seller_settlement_id: consignment.transfers[0].id,
      payout_id: payout.payout_id,
      payout_customer: seller.identity.email,
      shop_order_id: shop.id,
      shop_customer: buyer.identity.email,
      listing_id: this.catalog.listings[0].id,
      listing_release_id: this.catalog.listings[0].release_id,
      listing_slot: 0,
    };
  }
  async pool(name, customer, booster, createIdentity) {
    if (name === "lifecycle_faults") return createFaultFixture(this, name, customer);
    if (name === "report_orders" || name === "staff_cancel_orders")
      return this.order(customer, booster, "unpaid_package");
    if (name === "staff_reject_orders") return this.order(customer, booster, "awaiting_quote");
    if (name === "supplier_imports") return { import_input: { request_id: key() } };
    if (name === "supplier_reservable")
      return { ...this.catalog.supplier_price, customer: customer.identity.email, quantity: "1" };
    if (name === "fazercards_reservable")
      return { ...this.catalog.fazer_product, customer: customer.identity.email, quantity: "1" };
    if (name === "supplier_reconciliation" || name === "race_supplier") {
      const isFazer = name === "supplier_reconciliation";
      const product = isFazer ? this.catalog.fazer_product : this.catalog.supplier_price;
      const base = `/api/v1/games/${product.game}/shop/${product.id}`;
      const quote = await customer.call("POST", base + "/quote", { release_id: product.release_id, quantity: "1" });
      const reserved = await customer.call("POST", base + "/supplier-reserve", {
        request_key: key(),
        quote_id: quote.id,
        expected_amount: quote.amount_minor,
        terms_version: this.cfg.marker,
        accept_terms: true,
        recipient: product.recipient,
      });
      const detail = await customer.call("GET", `/api/v1/orders/${reserved.order_id}`);
      const service = isFazer ? "fazercards" : "nexus",
        path = `/api/v1/admin/orders/${reserved.order_id}/shop/supplier`;
      // Preparation is serial. Restore global fixture faults before measuring another order.
      await stub(
        this.cfg,
        service,
        "/__control/config",
        isFazer ? { order_status: "pending" } : { order_failure: "funding" },
      );
      try {
        await this.checkout(customer, detail, true);
        const result = await poll(
          () => this.owner.call("GET", path),
          (row) =>
            row.attempts.length === 1 &&
            (isFazer
              ? row.state === "pending" && Boolean(row.attempts[0].provider_id)
              : row.resolution.can_claim_manual),
          "single supplier attempt",
        );
        return {
          id: reserved.order_id,
          customer: customer.identity.email,
          attempt_id: result.attempts[0].id,
          provider_id: result.attempts[0].provider_id,
        };
      } finally {
        await stub(
          this.cfg,
          service,
          "/__control/config",
          isFazer ? { order_status: "completed" } : { order_failure: "" },
        );
      }
    }
    if (["reconcile_ready", "finance_ready", "payment_edges", "checkout_ready"].includes(name)) {
      const value = await this.order(customer, booster, "unpaid_package");
      return { ...value, partial_amount: "1.00", checkout_prepared: false };
    }
    if (name === "uncertain_checkout") return this.order(customer, booster, "unpaid_package");
    if (name === "price_sync_measured") return { ...(await this.supplierProduct(false)), changed_price: "3" };
    if (name === "rate_limit") return { email: `loadtest-rate-${key()}@fixtures.invalid` };
    if (name === "news_drafts") {
      const definition = articleDefinition(key());
      const row = await this.owner.call("POST", "/api/v1/admin/news", {
        game_id: this.catalog.games[0].id,
        definition,
      });
      return {
        ...row,
        definition,
        game: this.catalog.games[0].slug,
        slug: definition.slug,
        customer: customer.identity.email,
      };
    }
    if (name === "conversations_open") {
      const conversation = await this.conversation(customer);
      const order = await this.order(customer, null, "unpaid_package");
      return { ...conversation, linked_order_id: order.id };
    }
    if (name === "site_content_drafts" || name === "lifecycle_content_admin")
      return {
        kind: "notifications",
        label: `loadtest-${key()}`,
        data: {
          activity_subject: "Synthetic activity",
          availability_subject: "Synthetic availability",
          activity_intro: fixtureText,
          availability_intro: fixtureText,
          footer: "Synthetic fixture only",
        },
      };
    if (name === "staff_customers") return { user_id: customer.identity.user_id, customer: customer.identity.email };
    if (name === "race_order_input") return { customer: customer.identity.email, body: this.orderInput("custom") };
    if (name === "race_checkout") return this.order(customer, booster, "unpaid_package");
    if (name === "payouts_payable") return this.submission(customer, name);
    if (name === "refund_recipient_pending") {
      const record = await this.order(customer, booster, "open_case");
      const history = await customer.call("GET", `/api/v1/orders/${record.id}/payments`);
      const receipt = history.receipts.find((v) => v.state === "confirmed");
      if (!receipt) throw new Error("verified fixture receipt missing");
      const refund = await this.owner.call("POST", `/api/v1/admin/cases/${record.case_id}/refunds`, {
        request_key: key(),
        receipt_id: receipt.id,
        amount: "1",
        terms: fixtureText,
      });
      return { ...record, refund_id: refund.id, version: refund.version };
    }
    if (name === "price_sync_alerts") {
      const product = await this.supplierProduct(true);
      await stub(this.cfg, "nexus", "/__control/prices/shift", { product_id: product.supplier_product_id, price: "3" });
      await this.owner.call("POST", "/api/v1/admin/shop/price-sync", {});
      const overview = await poll(
        () => this.owner.call("GET", `/api/v1/admin/shop/products/${product.id}`),
        (v) => v.price_review?.attention === "open",
        "fixed-price alert",
      );
      const row = overview.price_review;
      return { ...product, version: row.version };
    }
    if (name === "account_delivery") {
      const listing = await this.listing(this.catalog.games[0]);
      const detail = await customer.call("POST", `/api/v1/accounts/${listing.id}/reserve`, {
        request_key: key(),
        release_id: listing.release_id,
        expected_amount: listing.amount,
        currency: "USD",
        terms_version: this.cfg.marker,
        accept_terms: true,
      });
      await this.checkout(customer, detail, true);
      await this.owner.recent(true);
      const secret = await this.owner.call("POST", `/api/v1/admin/account-orders/${detail.order.id}/secret`, {
        version: 0,
        request_key: key(),
        value: Buffer.from("Synthetic isolated account delivery").toString("base64"),
        expires_at: expiry(48),
      });
      let delivery = await this.owner.call("GET", `/api/v1/admin/account-orders/${detail.order.id}/delivery`);
      delivery = await this.owner.call("POST", `/api/v1/admin/account-orders/${detail.order.id}/delivery/deliver`, {
        version: delivery.version,
        secret_version: secret.version,
        instructions: fixtureText,
        accept: true,
      });
      return {
        id: detail.order.id,
        account_order_id: detail.order.id,
        customer: customer.identity.email,
        listing_id: listing.id,
        version: delivery.version,
        accept_input: {
          version: delivery.version,
          secret_version: secret.version,
          instructions: fixtureText,
          accept: true,
        },
      };
    }
    if (name === "shop_recipient_pending") {
      const product = this.catalog.products[0];
      const reserved = await customer.call("POST", `/api/v1/games/${product.game}/shop/${product.id}/reserve`, {
        request_key: key(),
        release_id: product.release_id,
        variant: product.variant,
        quantity: 1,
        expected_amount: product.amount,
        currency: "USD",
        recipient: { player_id: "synthetic-player" },
        accept_terms: true,
        terms_version: this.cfg.marker,
      });
      return { id: reserved.order_id, product_id: product.id, customer: customer.identity.email };
    }
    if (name === "privacy_customers") return { customer: customer.identity.email, id: customer.identity.user_id };
    if (name === "privacy_requested") {
      await customer.recent();
      return {
        ...(await customer.call("POST", "/api/v1/privacy/requests", {
          policy_id: this.catalog.privacy_policy.id,
          accept: true,
        })),
        customer: customer.identity.email,
      };
    }
    if (name === "shop_reservable")
      return {
        ...this.catalog.products[0],
        customer: customer.identity.email,
        recipient: { player_id: "synthetic-player" },
      };
    if (name === "account_reservable")
      return { ...(await this.listing(this.catalog.games[0])), customer: customer.identity.email };
    if (name === "catalog_drafts") {
      const configuration = gameConfiguration();
      const v = await this.owner.call("POST", "/api/v1/admin/catalog/games", {
        slug: `loadtest-draft-${key()}`,
        configuration,
      });
      return { ...v, definition: configuration };
    }
    if (name === "shop_drafts") {
      const definition = shopDefinition();
      return {
        ...(await this.owner.call("POST", "/api/v1/admin/shop/products", {
          game_id: this.catalog.games[0].id,
          definition,
        })),
        definition,
      };
    }
    if (name.startsWith("submissions_")) return this.submission(customer, name);
    if (name === "chat_forms_open") return this.conversation(customer, true);
    if (name === "race_listings") {
      const listing = await this.listing(this.catalog.games[0]);
      return {
        ...listing,
        customer: customer.identity.email,
        body: {
          release_id: listing.release_id,
          expected_amount: listing.amount,
          currency: "USD",
          terms_version: this.cfg.marker,
          accept_terms: true,
        },
      };
    }
    if (name === "race_products") {
      const product = await this.product(this.catalog.games[0], 5);
      return {
        ...product,
        customer: customer.identity.email,
        body: {
          release_id: product.release_id,
          variant: product.variant,
          quantity: 1,
          expected_amount: product.amount,
          currency: "USD",
          recipient: { player_id: "synthetic-player" },
          accept_terms: true,
          terms_version: this.cfg.marker,
        },
      };
    }
    if (name === "race_drafts") {
      const configuration = gameConfiguration();
      const d = await this.owner.call("POST", "/api/v1/admin/catalog/games", {
        slug: `loadtest-race-${key()}`,
        configuration,
      });
      return { id: d.id, version: d.revision, revision: d.revision, configuration, definition: configuration };
    }
    if (
      [
        "awaiting_quote",
        "quoted",
        "unpaid_package",
        "checkout_ready",
        "paid_unassigned",
        "assigned",
        "in_progress",
        "bookable",
        "completed",
        "case_eligible",
        "open_case",
      ].includes(name)
    )
      return this.order(customer, booster, name);
    if (name === "lifecycle_supplier_admin") return { connection: this.catalog.supplier_connection };
    if (name.startsWith("lifecycle_")) return createLifecycleFixture(this, name, customer, booster, createIdentity);
    if (name.startsWith("extended_")) return createExtendedFixture(this, name, customer, createIdentity);
    throw new Error(`fixture recipe absent for required pool ${name}; profile cannot qualify`);
  }
}
