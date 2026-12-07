import { statSync } from "node:fs";
import { resolve, sep } from "node:path";
import express from "express";
import { createRequestHandler } from "@react-router/express";
import { customerRouter, pathLocales } from "../customer-routing.mjs";

/**
 * Storefront language prefixes on the dev server (#14), routed by the same
 * `serveCustomer` as server.mjs: English falls through to React Router's dev
 * handler, and each prefix gets the dev build with its own basename.
 */
export default function languagePrefixes() {
  return {
    name: "playora-language-prefixes",
    apply: "serve",
    configureServer(server) {
      const handlers = { customer: (_request, _response, next) => next() };
      for (const prefix of pathLocales)
        handlers[`customer/${prefix}`] = createRequestHandler({
          mode: "development",
          build: async () => ({
            ...(await server.environments.ssr.runner.import(
              "virtual:react-router/server-build",
            )),
            basename: `/${prefix}`,
            // The dev critical-CSS route matches paths without the prefix.
            unstable_getCriticalCss: ({ pathname }) => ({
              rel: "stylesheet",
              href: `/@react-router/critical.css?pathname=${encodeURIComponent(pathname.slice(prefix.length + 1) || "/")}`,
            }),
          }),
        });
      const app = express()
        .disable("x-powered-by")
        .use(customerRouter(handlers));
      const publicDir = server.config.publicDir;
      // server.mjs serves public files, the API and staff paths before the
      // storefront's language routing.
      const before = (url) => {
        if (/^\/(?:admin|api)(?:[/.?]|$)/.test(url)) return true;
        try {
          const file = resolve(
            publicDir,
            `.${decodeURIComponent(url.split("?")[0])}`,
          );
          return file.startsWith(publicDir + sep) && statSync(file).isFile();
        } catch {
          return false;
        }
      };
      server.middlewares.use((request, response, next) => {
        if (before(request.url)) return next();
        // Express re-prototypes both objects; Vite's later middleware gets
        // the plain Node ones back.
        const requestPrototype = Object.getPrototypeOf(request);
        const responsePrototype = Object.getPrototypeOf(response);
        app(request, response, (error) => {
          Object.setPrototypeOf(request, requestPrototype);
          Object.setPrototypeOf(response, responsePrototype);
          next(error);
        });
      });
    },
  };
}
