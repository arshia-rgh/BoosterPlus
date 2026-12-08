import { reactRouter } from "@react-router/dev/vite";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { defineConfig, loadEnv, type Plugin } from "vite";

/**
 * Serves the 3D experience's scene files (preview-public/: the generated
 * scene pictures, their layers and the posters rendered from them) on the
 * storefront dev server.
 * Builds get them through scripts/copy-preview-assets.mjs.
 */
function previewAssets(): Plugin {
  const root = resolve("preview-public");
  const types: Record<string, string> = {
    ".avif": "image/avif",
    ".webp": "image/webp",
    ".jpg": "image/jpeg",
    ".json": "application/json",
  };
  return {
    name: "playora-preview-assets",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = (request.url ?? "").split("?")[0] ?? "";
        if (
          !path.startsWith("/artwork/scenes/preview/") &&
          !path.startsWith("/artwork/scenes/posters/") &&
          path !== "/artwork/scenes/posters.json"
        ) {
          next();
          return;
        }
        const file = resolve(root, `.${decodeURIComponent(path)}`);
        const type = types[extname(file)];
        if (!file.startsWith(root + sep) || !type) {
          next();
          return;
        }
        readFile(file).then(
          (body) => {
            response.setHeader("Content-Type", type);
            response.end(body);
          },
          () => {
            next();
          },
        );
      });
    },
  };
}
/**
 * The MLBB depth map is approved for the local implementation and preview
 * only (owner decision D-3D-1, 13 November 2026) and the released scenes do
 * not use it, so builds must not emit it as a public asset: its import
 * resolves to an empty URL, which `allowed()` treats as unavailable. The dev
 * server keeps it for the preserved experiments. check-home-budget.mjs fails
 * a build that still contains it.
 */
function previewOnlyDepthMap(): Plugin {
  const stub = "\0playora-preview-only-depth-map";
  return {
    name: "playora-preview-only-depth-map",
    apply: "build",
    enforce: "pre",
    resolveId(source) {
      return /(^|\/)mlbb-depth-768\.jpg$/.test(source) ? stub : null;
    },
    load(id) {
      return id === stub ? 'export default "";' : null;
    },
  };
}

/**
 * Staff-only translation catalogs (#344). The customer route families never
 * load them (i18n/route-namespaces.ts), and the suppliers catalog names the
 * supplier, so the storefront build replaces them with an empty catalog and
 * publishes none of their text. check-customer-bundle.mjs fails a storefront
 * build that still contains them.
 */
const staffNamespaces = [
  "admin",
  "catalogAdmin",
  "operations",
  "reports",
  "suppliers",
];
function storefrontWithoutStaffCatalogs(): Plugin {
  const stub = "\0playora-staff-catalog";
  const staff = new RegExp(
    `/i18n/locales/[^/]+/(?:${staffNamespaces.join("|")})\\.json$`,
  );
  return {
    name: "playora-storefront-without-staff-catalogs",
    apply: "build",
    enforce: "pre",
    async resolveId(source, importer) {
      if (!/\.json$/.test(source)) return null;
      const resolved = await this.resolve(source, importer, { skipSelf: true });
      return resolved && staff.test(resolved.id) ? stub : null;
    },
    load(id) {
      return id === stub ? "export default {};" : null;
    },
  };
}

// OA-2 (H-BT10b-3): the shader-chunk prune runs in every storefront build,
// since the endpoint coins ship there; admin and booster stay unpruned and
// three-free. Loaded only for the storefront, so a staff build never reads
// the script (A's, untyped: scripts/ is in no tsconfig project).
const prune =
  process.env.FRONTEND_APP !== "admin" && process.env.FRONTEND_APP !== "booster"
    ? [
        (
          (await import(
            pathToFileURL(resolve("scripts/three-shader-prune.mjs")).href
          )) as { default: () => Plugin }
        ).default(),
      ]
    : [];
// #14: the storefront dev server routes language prefixes like server.mjs.
// Loaded only for the storefront, like the prune above.
const languagePrefixes =
  process.env.FRONTEND_APP !== "admin" && process.env.FRONTEND_APP !== "booster"
    ? (
        (await import(
          pathToFileURL(resolve("scripts/dev-language-prefixes.mjs")).href
        )) as { default: () => Plugin }
      ).default
    : null;

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const api =
    process.env.API_ORIGIN ?? env.API_ORIGIN ?? "http://127.0.0.1:8080";
  const key = process.env.PROXY_SHARED_KEY ?? env.PROXY_SHARED_KEY ?? "";
  const admin = process.env.FRONTEND_APP === "admin";
  const booster = process.env.FRONTEND_APP === "booster";
  return {
    base: admin ? "/admin/" : booster ? "/booster/" : "/",
    publicDir: booster ? false : "public",
    cacheDir: admin
      ? "node_modules/.vite-admin"
      : booster
        ? "node_modules/.vite-booster"
        : "node_modules/.vite-storefront",
    plugins: [
      previewOnlyDepthMap(),
      reactRouter(),
      ...(admin || booster
        ? []
        : [
            previewAssets(),
            ...(languagePrefixes ? [languagePrefixes()] : []),
            storefrontWithoutStaffCatalogs(),
          ]),
      ...prune,
    ],
    build: {
      // The storefront server reads it to modulepreload the selected
      // homepage tool (home/tool-assets.server.ts); dotfiles are not served.
      manifest: !admin && !booster,
      rolldownOptions: {
        output: {
          // Translation catalogs load by name in the browser
          // (i18n/root-data.ts). The prefix keeps `home-*.js` and the like
          // naming one route chunk each, as the budget checks expect.
          chunkFileNames: (chunk) =>
            chunk.facadeModuleId?.includes("/i18n/locales/")
              ? "assets/locale-[name]-[hash].js"
              : "assets/[name]-[hash].js",
        },
      },
    },
    server: {
      host: "127.0.0.1",
      port: admin ? 5174 : booster ? 5175 : 5173,
      strictPort: true,
      proxy: {
        ...(!admin && process.env.DEV_ADMIN_ORIGIN
          ? { "/admin": { target: process.env.DEV_ADMIN_ORIGIN, ws: true } }
          : {}),
        "/api": {
          target: api,
          configure(proxy) {
            proxy.on("proxyReq", (outgoing, incoming) => {
              outgoing.removeHeader("forwarded");
              outgoing.removeHeader("x-forwarded-for");
              outgoing.setHeader("X-Booster-Proxy-Key", key);
              outgoing.setHeader(
                "X-Booster-Client-IP",
                incoming.socket.remoteAddress ?? "unknown",
              );
            });
          },
        },
      },
    },
  };
});
