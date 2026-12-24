/** Portal names are routing context; the server decides membership and authority. */
export type Portal = "customer" | "booster" | "admin";
export function portalFromPath(path: string): Portal {
  if (/^\/admin(?:\/|$)/.test(path)) return "admin";
  if (/^\/booster(?:\/|$)/.test(path)) return "booster";
  return "customer";
}
export function portalHome(portal: Portal): string {
  return portal === "customer" ? "/account" : `/${portal}`;
}
export function portalLogin(portal: Portal): string {
  return portal === "customer" ? "/login" : `/${portal}/login`;
}
export function portalSecurity(portal: Portal): string {
  return portal === "customer"
    ? "/account/security"
    : `/${portal}/account/security`;
}
export function authPath(portal: Portal, action: string): string {
  return `/auth/portals/${portal}/${action}`;
}

// Exact bounded navigation shape, never an arbitrary origin, raw credential or
// third-party path. Query values carry only public selection/local section state.
// Customer order sections are paths (03 §3.1), from the same list as the
// older `?section=` form below.
const id = "[a-zA-Z0-9_-]{1,128}";
const customerRoutes = new RegExp(
  `^/(?:account(?:/(?:wallet|settings|security|preferences|sessions|recovery))?|accounts(?:/${id})?|orders(?:/${id}(?:/(?:messages|progress|delivery|payment|help))?)?|games(?:/${id}(?:/(?:services|packages)/${id}|/reviews|/(?:boost|boosting|accounts|shop|news)(?:/${id})?)?)?|support(?:/${id})?|sell(?:/${id})?|privacy|favorites|availability|notifications|reviews(?:/${id})?)$`,
);
const adminRoutes = new RegExp(
  `^/admin(?:/(?:account(?:/(?:settings|security|preferences|sessions|recovery))?|customers(?:/${id})?|team/(?:boosters|staff)|media|alerts|content|privacy|accounts(?:/${id})?|finance(?:/(?:wallets|booster-earnings)/${id})?|reports|jobs|reviews(?:/${id})?|catalog(?:/${id})?|shop(?:/${id})?|news(?:/${id})?|coupons|discounts(?:/new|/requests/${id}|/${id})?|submissions(?:/${id})?|orders(?:/${id})?|support(?:/${id})?|calendar|notifications))?$`,
);
const boosterRoutes = new RegExp(
  `^/booster(?:/(?:account(?:/(?:settings|security|preferences|sessions|recovery))?|orders(?:/${id})?|earnings(?:/${id})?|wallet|support/${id}|calendar|notifications))?$`,
);
export function portalReturn(
  value: string | null,
  portal: Portal,
): string | null {
  if (
    !value ||
    value.length > 2048 ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\u0000-\u0020]/.test(value)
  )
    return null;
  // Reject encoded path aliases/traversal, instead of accepting URL normalization.
  const path = value.split(/[?#]/, 1)[0] ?? "";
  if (/%|(?:^|\/)\.{1,2}(?:\/|$)/.test(path)) return null;
  try {
    const url = new URL(value, "https://playora.invalid");
    if (url.origin !== "https://playora.invalid" || url.pathname !== path)
      return null;
    const routes =
      portal === "admin"
        ? adminRoutes
        : portal === "booster"
          ? boosterRoutes
          : customerRoutes;
    if (
      !(portal === "customer" && (path === "/" || path === "/terms")) &&
      !routes.test(path)
    )
      return null;
    const params = new URLSearchParams();
    const section = url.searchParams.get("section");
    if (
      /\/orders\/[^/]+$/.test(path) &&
      section &&
      (portal === "admin"
        ? /^(overview|request|quote|fulfillment|messages|payment|history)$/
        : portal === "booster"
          ? /^(overview|progress|messages|sessions|access)$/
          : /^(overview|messages|progress|delivery|payment|help)$/
      ).test(section)
    )
      params.set("section", section);
    if (
      section &&
      /^(overview|details|messages|agreement|handover|payout|activity)$/.test(
        section,
      ) &&
      ((portal === "customer" && /^\/sell\/[^/]+$/.test(path)) ||
        (portal === "admin" && /^\/admin\/submissions\/[^/]+$/.test(path)))
    )
      params.set("section", section);
    // Exactly one channel, written literally as a known value: a duplicated
    // or percent-encoded channel is dropped, never decoded into a match.
    const channel =
      url.searchParams.getAll("channel").length === 1
        ? /(?:^|&)channel=(support|coordination)(?:&|$)/.exec(
            url.search.slice(1),
          )?.[1]
        : undefined;
    if (
      (((portal === "customer" || portal === "admin") &&
        /^\/(?:admin\/)?orders\/[^/]+$/.test(path) &&
        params.get("section") === "messages") ||
        // 03 §3.1: a customer's Messages section is its own path.
        (portal === "customer" && /^\/orders\/[^/]+\/messages$/.test(path))) &&
      channel
    )
      params.set("channel", channel);
    // Card #572: a first review names its order.
    const order = url.searchParams.get("order");
    if (
      portal === "customer" &&
      path === "/reviews/new" &&
      order &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
        order,
      )
    )
      params.set("order", order);
    const variant = url.searchParams.get("variant");
    if (
      /^\/games\/[^/]+\/(packages|shop)\/[^/]+$/.test(path) &&
      variant &&
      /^[a-zA-Z0-9_-]{1,64}$/.test(variant)
    )
      params.set("variant", variant);
    const quantity = url.searchParams.get("quantity");
    if (
      portal === "customer" &&
      /^\/games\/[^/]+\/shop\/[^/]+$/.test(path) &&
      quantity &&
      /^(?:[1-9][0-9]?|100)$/.test(quantity)
    )
      params.set("quantity", quantity);

    if (
      portal === "customer" &&
      /^\/games\/[^/]+\/(boosting|services|packages|shop)\/[^/]+$/.test(path)
    ) {
      const coupon = url.searchParams.get("coupon");
      if (
        !/\/shop\/[^/]+$/.test(path) &&
        coupon &&
        /^[a-zA-Z0-9_-]{1,40}$/.test(coupon)
      )
        params.set("coupon", coupon);
      if (
        /\/(boosting|services)\//.test(path) &&
        url.searchParams.get("step") === "review"
      )
        params.set("step", "review");
      const request = url.searchParams.get("request");
      if (
        request &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
          request,
        )
      )
        params.set("request", request);
    }
    if (
      portal === "admin" &&
      path === "/admin" &&
      url.searchParams.get("view") === "audit"
    )
      params.set("view", "audit");
    if (portal === "admin" && path === "/admin/catalog") {
      const game = url.searchParams.get("game");
      if (
        game &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
          game,
        )
      ) {
        params.set("game", game);
        if (
          section &&
          /^catalog-(basics|intake|services|pricing|packages|faq|discovery|offers|publish)$/.test(
            section,
          )
        )
          params.set("section", section);
      }
    }
    if (portal === "admin" && path === "/admin/content") {
      const kind = url.searchParams.get("kind");
      if (kind && /^(home|notifications|legal|retention)$/.test(kind))
        params.set("kind", kind);
      if (section && /^(editor|preview|history)$/.test(section))
        params.set("section", section);
    }
    if (
      portal === "admin" &&
      (path === "/admin/finance" ||
        /^\/admin\/finance\/wallets\/[^/]+$/.test(path))
    ) {
      const view = url.searchParams.get("view");
      if (
        view &&
        /^(payments|cases|payouts|policy|reconcile|withdrawals|wallet-settings|deposits|wallet-activity|booster-earnings)$/.test(
          view,
        )
      )
        params.set("view", view);
      for (const key of [
        "user_id",
        "order_id",
        "withdrawal",
        "topup",
        "entry",
        "grant",
      ]) {
        const value = url.searchParams.get(key);
        if (value && /^[0-9a-f-]{36}$/i.test(value)) params.set(key, value);
      }
      const personPortal = url.searchParams.get("portal");
      if (personPortal === "customer" || personPortal === "booster")
        params.set("portal", personPortal);
    }
    if (
      portal === "admin" &&
      /^\/admin\/shop\/[^/]+$/.test(path) &&
      section &&
      /^(basics|variants|recipient|terms|stock|promotion|publication|history)$/.test(
        section,
      )
    )
      params.set("section", section);
    if (
      portal === "admin" &&
      /^\/admin\/news\/[^/]+$/.test(path) &&
      section &&
      /^(editor|preview|publication|history)$/.test(section)
    )
      params.set("section", section);
    if (
      portal === "admin" &&
      /^\/admin\/accounts\/[^/]+$/.test(path) &&
      section &&
      /^(details|images|terms|publication)$/.test(section)
    )
      params.set("section", section);
    if (
      portal === "customer" &&
      (/^\/accounts\/[^/]+$/.test(path) ||
        /^\/games\/[^/]+\/accounts\/[^/]+$/.test(path))
    ) {
      if (url.searchParams.get("step") === "review")
        params.set("step", "review");
      const reference = url.searchParams.get("request");
      if (
        reference &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
          reference,
        )
      )
        params.set("request", reference);
    }
    if (
      (portal === "customer" && path === "/account/wallet") ||
      (portal === "booster" && path === "/booster/wallet")
    ) {
      const action = url.searchParams.get("action");
      if (
        (portal === "customer" && action === "topup") ||
        action === "withdraw"
      )
        params.set("action", action);
      for (const key of ["topup", "order", "withdrawal", "entry", "grant"]) {
        const id = url.searchParams.get(key);
        if (
          id &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            id,
          )
        )
          params.set(key, id);
      }
    }
    if (portal === "customer" && path === "/support") {
      const listing = url.searchParams.get("listing");
      if (
        listing &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
          listing,
        )
      )
        params.set("listing", listing);
      const request = url.searchParams.get("account_request");
      if (request && /^[a-z][a-z0-9-]{0,79}$/.test(request))
        params.set("account_request", request);
    }
    if (portal === "customer" && path === "/sell/new") {
      const slug = url.searchParams.get("slug");
      if (slug && /^[a-z][a-z0-9-]{0,79}$/.test(slug)) {
        params.set("slug", slug);
        // MEDIA202: a reload or sign-in resumes the same draft and step.
        const draft = url.searchParams.get("draft");
        if (
          draft &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
            draft,
          )
        ) {
          params.set("draft", draft);
          const step = url.searchParams.get("step");
          if (step && /^(account|media|review)$/.test(step))
            params.set("step", step);
        }
      }
    }
    const query = params.toString();
    return path + (query ? `?${query}` : "");
  } catch {
    return null;
  }
}

export function activePortal(): Portal {
  if (typeof window === "undefined") return "customer";
  // SSR emits this value from the host selected by the trusted frontend server.
  // It is routing context only; the backend independently binds all authority.
  const portal = document.body.dataset.portal;
  return portal === "admin" || portal === "booster" || portal === "customer"
    ? portal
    : portalFromPath(window.location.pathname);
}
export const sessionEvent = "boosterplus:session-changed";
export type VerificationReason = "recent_auth_required" | "mfa_required";
export function notifySession(
  portal: Portal,
  verification?: VerificationReason,
) {
  if (typeof window !== "undefined")
    window.dispatchEvent(
      new CustomEvent(sessionEvent, { detail: { portal, verification } }),
    );
}
/** A different person is signed in now: everything reads the session again. */
export function notifyPersonChanged(portal: Portal) {
  window.dispatchEvent(
    new CustomEvent(sessionEvent, { detail: { portal, person: true } }),
  );
}
export const personChanged = (event: Event) =>
  event instanceof CustomEvent &&
  typeof event.detail === "object" &&
  event.detail !== null &&
  "person" in event.detail;
/** The page and its private data are gone; a dialog outside it goes too (#907). */
export const pageClearedEvent = "playora:page-cleared";
/** The server answers again after the connection was lost (#907). */
export const reconnectedEvent = "playora:reconnected";
/** The server answered a session check, whoever asked (#907). */
export const sessionAnsweredEvent = "playora:session-answered";
/**
 * The page asks who is signed in: a part's own read got no answer, or an action
 * replaced the session (#907).
 */
export const askSessionEvent = "playora:ask-session";
/** The answer to an action that may have ended the session is lost (#920). */
export const endingLostEvent = "playora:ending-lost";
export function notifyEndingLost(portal: Portal, path: string) {
  window.dispatchEvent(
    new CustomEvent(endingLostEvent, { detail: { portal, path } }),
  );
}
/** This browser's own session has ended (not merely changed): drop secrets
 * on screen or in memory now, before the next session read answers. Every
 * listener for a changed session hears it too. */
export const signedOutEvent = "boosterplus:signed-out";
export function notifySignedOut(portal: Portal) {
  window.dispatchEvent(new CustomEvent(signedOutEvent, { detail: { portal } }));
  notifySession(portal);
}
export function sessionVerificationReason(
  event: Event,
): VerificationReason | undefined {
  if (!(event instanceof CustomEvent)) return;
  const detail: unknown = event.detail;
  if (
    typeof detail !== "object" ||
    detail === null ||
    !("verification" in detail)
  )
    return;
  return detail.verification === "recent_auth_required" ||
    detail.verification === "mfa_required"
    ? detail.verification
    : undefined;
}
export function sessionEventMatches(event: Event, portal: Portal): boolean {
  if (!(event instanceof CustomEvent)) return false;
  const detail: unknown = event.detail;
  return (
    typeof detail === "object" &&
    detail !== null &&
    "portal" in detail &&
    detail.portal === portal
  );
}
// Only shared endpoints accept a selectable audience. Fixed business routes and
// auth aliases retain their declared audience; the server rejects mismatches.
export function portalHeaders(
  path: string,
  portal: Portal,
): Record<string, string> {
  const route = path.split("?", 1)[0] ?? "";
  if (
    /^\/(?:auth|admin|booster)(?:\/|$)/.test(route) ||
    /^\/portal\/(?:admin|booster)$/.test(route) ||
    ["/me", "/me/profile", "/me/sessions", "/me/google/unlink"].includes(
      route,
    ) ||
    /^\/(?:me\/notifications|media|conversations)(?:\/|$)/.test(route)
  )
    return { "X-Playora-Portal": portal };
  return {};
}
export function portalAPIPath(path: string, portal: Portal): string {
  return path.startsWith("/auth/") && !path.startsWith("/auth/portals/")
    ? authPath(portal, path.slice(6))
    : path;
}
export function streamURL(base: string, after: number, portal: Portal): string {
  const params = new URLSearchParams({ after: String(after) });
  if (!base.startsWith("/admin/")) params.set("portal", portal);
  return "/api/v1" + base + "/stream?" + params.toString();
}
