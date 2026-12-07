/** Storefront language prefixes (lowercase); English is unprefixed. */
export const pathLocales = ["ar", "fr", "id", "ja", "zh-hans", "ru"];
function prefixFor(value) {
  const tag = String(value ?? "").toLowerCase();
  const base = tag.split(/[-_]/)[0];
  if (base === "zh")
    return /(?:^|[-_])(?:hant|tw|hk|mo)(?:[-_]|$)/.test(tag) ? null : "zh-hans";
  return pathLocales.includes(base) ? base : null;
}
function savedPrefix(cookie = "") {
  const match = /(?:^|;\s*)playora_locale="?([^";]+)/.exec(cookie);
  if (!match) return null;
  try {
    return prefixFor(decodeURIComponent(match[1]));
  } catch {
    return null;
  }
}
/**
 * Storefront language routing: `/ru/…` is Russian, unprefixed is English.
 * Old `?lang=` links, `/en/…` and other casings move permanently; a saved
 * choice sends an unprefixed page to its language (never a guessed one).
 * `handlers.customer` serves English; `handlers["customer/<prefix>"]` serves
 * each language with its basename. server.mjs and the storefront dev server
 * (vite.config.ts) share this, so development routes languages like production.
 */
export function customerRouter(handlers) {
  return function serveCustomer(req, res, next) {
    if (!handlers.customer) return next();
    // `/ru.data` is the language home page's route data: React Router appends
    // `.data` to the basename itself.
    const segment = /^\/([^/]+?)(?=\/|\.data$|$)/.exec(req.path)?.[1] ?? "";
    const lower = segment.toLowerCase();
    const read = ["GET", "HEAD"].includes(req.method);
    const prefixed =
      pathLocales.includes(lower) ||
      (lower === "en" && req.path[segment.length + 1] !== ".");
    const rest = prefixed ? req.path.slice(segment.length + 1) : req.path;
    const query = req.originalUrl.slice(
      req.originalUrl.indexOf("?") + 1 || req.originalUrl.length,
    );
    const fields = query ? query.split("&") : [];
    const lang = fields.find((field) => /^lang=/.test(field));
    if (
      read &&
      (lang !== undefined ||
        lower === "en" ||
        (prefixed && (segment !== lower || rest === "/")))
    ) {
      let target = lower === "en" ? "" : prefixed ? lower : null;
      if (target === null && lang !== undefined) {
        let value = "";
        try {
          value = decodeURIComponent(lang.slice(5));
        } catch {
          /* An unreadable language is English. */
        }
        target = prefixFor(value) ?? "";
      }
      const kept = fields.filter((field) => !/^lang=/.test(field));
      const path = target
        ? `/${target}${rest === "/" ? "" : rest}`
        : rest || "/";
      const location = path + (kept.length ? `?${kept.join("&")}` : "");
      // `/en/…` is how links choose English: it saves the choice (so a saved
      // language stops redirecting) and is never cached.
      if (lower === "en" && lang === undefined) {
        res.cookie("playora_locale", "en", {
          path: "/",
          maxAge: 31536000000,
          sameSite: "lax",
          secure: req.secure,
        });
        res.set("Cache-Control", "private, no-store");
        return res.redirect(302, location);
      }
      return res.redirect(301, location);
    }
    if (prefixed) return handlers[`customer/${lower}`](req, res, next);
    const saved = savedPrefix(req.headers.cookie);
    // Only arrivals from outside follow the saved language; within the site
    // (Back included) an English URL stays English.
    if (
      saved &&
      read &&
      req.headers["sec-fetch-site"] !== "same-origin" &&
      !/\.(?:data|xml|txt)$/.test(req.path) &&
      (req.headers.accept ?? "").includes("text/html")
    ) {
      res.set("Cache-Control", "private, no-store");
      return res.redirect(
        302,
        `/${saved}${req.path === "/" ? "" : req.path}${query ? `?${query}` : ""}`,
      );
    }
    return handlers.customer(req, res, next);
  };
}
