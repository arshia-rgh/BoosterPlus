// The token layer must load first: it declares the cascade layer order.
import "../app/ui/tokens.css";
import { ActionVerificationDialog } from "../app/identity/action-verification-dialog";
import CustomerActivity from "../app/account/activity";
import ErrorPage from "../app/ui/error-page";
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
  useMatches,
  type LoaderFunctionArgs,
  PortalRoutingProvider,
} from "../app/portal-router";
import type { ReactNode } from "react";
import "../app/ui/base.css";
import "../app/ui/controls.css";
import "../app/styles.css";
import { RouteFocus } from "../app/ui/route-focus";
import { ToastRegion } from "../app/ui/primitives/toast";
import { NavigationProgress } from "../app/ui/navigation-progress";
import { FoundationHead, MotionRoot } from "../app/ui/foundation";
import "../app/ui/design-system.css";
import "../app/ui/champagne.css";
import { routingContext } from "../app/portal/routing.server";
import { I18nProvider } from "../app/i18n/provider";
import { createTranslator } from "../app/i18n/runtime";
import { localeDirection, shouldRevalidateLocale } from "../app/i18n/locale";
import { loadRequestI18n } from "../app/i18n/request.server";
import { rootClientLoader, useHeldRootData } from "../app/i18n/root-data";
import { installChunkReload } from "../app/site/chunk-reload";

// One silent reload when an on-demand chunk is gone after a release (#442).
if (typeof window !== "undefined") installChunkReload();

export async function loader({ request }: LoaderFunctionArgs) {
  return {
    ...(await loadRequestI18n(request, "booster")),
    nonce: request.headers.get("x-csp-nonce") ?? undefined,
    routing: routingContext(request),
  };
}
export const shouldRevalidate = shouldRevalidateLocale;
// Path changes add catalogs in the browser; see i18n/root-data.ts.
export const clientLoader =
  rootClientLoader<Awaited<ReturnType<typeof loader>>>("booster");

export function Layout({ children }: { children: ReactNode }) {
  const data = useRouteLoaderData<typeof loader>("root");
  useHeldRootData(data);
  const locale = data?.locale ?? "en";
  const t = createTranslator(locale, data?.resources);
  const workspace = useMatches().some(
    (match) => match.id === "routes/workspace",
  );
  return (
    <html lang={locale} dir={localeDirection(locale)} data-motion="reduce">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <FoundationHead locale={locale} />
        <link
          rel="icon"
          type="image/svg+xml"
          href="/brand/playora-symbol.svg"
        />
        <Meta />
        {workspace && <meta name="robots" content="noindex,nofollow" />}
        <Links />
      </head>
      <body className="storefront-app" data-portal={data?.routing?.portal}>
        <I18nProvider locale={locale} resources={data?.resources ?? {}}>
          <PortalRoutingProvider routing={data?.routing ?? null}>
            <a className="skip-link" href="#main">
              {t("skipToContent")}
            </a>
            <MotionRoot />
            <RouteFocus />
            {children}
            <ActionVerificationDialog />
            <ToastRegion />
            <NavigationProgress />
            {!workspace && data?.routing?.portal !== "booster" && (
              <CustomerActivity />
            )}
            <ScrollRestoration nonce={data?.nonce} />
            <Scripts nonce={data?.nonce} />
          </PortalRoutingProvider>
        </I18nProvider>
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: { error: unknown }) {
  return <ErrorPage error={error} />;
}
