// The token layer must load first: it declares the cascade layer order.
import "./ui/tokens.css";
import { BrandIdentity } from "./brand/identity";
import { homeDescription } from "./brand/share";
import { configuredPublicOrigin } from "./brand/origin.server";
import { ActionVerificationDialog } from "./identity/action-verification-dialog";
import CustomerActivity from "./account/activity";
import ErrorPage from "./ui/error-page";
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
} from "./portal-router";
import type { ReactNode } from "react";
import "./ui/base.css";
import "./ui/controls.css";
import "./styles.css";
import { SiteFooter, SiteHeader } from "./ui/site-chrome";
import { RouteFocus } from "./ui/route-focus";
import { ToastRegion } from "./ui/primitives/toast";
import { FoundationHead, MotionRoot } from "./ui/foundation";
import { loadNavigation } from "./experience/navigation.server";
import "./ui/design-system.css";
import "./ui/champagne.css";
import { routingContext } from "./portal/routing.server";
import { configuredMediaOrigin } from "./media/origin.server";
import { MediaOriginContext } from "./media/origin";
import { I18nProvider } from "./i18n/provider";
import { createTranslator } from "./i18n/runtime";
import { localeDirection, shouldRevalidateLocale } from "./i18n/locale";
import { loadRequestI18n } from "./i18n/request.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const routing = routingContext(request);
  return {
    ...(await loadRequestI18n(request, routing?.portal ?? "customer")),
    publicOrigin: configuredPublicOrigin(),
    nonce: request.headers.get("x-csp-nonce") ?? undefined,
    routing,
    mediaOrigin: configuredMediaOrigin(),
    // Storefront header and footer destinations (DESIGN §7.2); optional.
    navigation: routing?.portal === "booster" ? null : await loadNavigation(),
  };
}
export const shouldRevalidate = shouldRevalidateLocale;

export function Layout({ children }: { children: ReactNode }) {
  const data = useRouteLoaderData<typeof loader>("root");
  const locale = data?.locale ?? "en";
  const t = createTranslator(locale, data?.resources);
  const home = useRouteLoaderData<{ shareOrigin: string | null }>(
    "routes/home",
  );
  const workspace = useMatches().some(
    (match) => match.id === "routes/workspace",
  );
  return (
    <html lang={locale} dir={localeDirection(locale)} data-motion="reduce">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <FoundationHead />
        <link
          rel="icon"
          type="image/png"
          sizes="96x96"
          href="/brand/playora-icon-96.png"
        />
        <link
          rel="icon"
          type="image/x-icon"
          sizes="16x16 32x32 48x48"
          href="/favicon.ico"
        />
        <BrandIdentity
          origin={home?.shareOrigin ?? null}
          nonce={data?.nonce}
          locale={locale}
          description={t("metadata:home.description", {
            defaultValue: homeDescription,
          })}
        />
        {data?.mediaOrigin && (
          <meta name="playora-media-origin" content={data.mediaOrigin} />
        )}
        <Meta />
        {workspace && <meta name="robots" content="noindex,nofollow" />}
        <Links />
      </head>
      <body className="storefront-app" data-portal={data?.routing?.portal}>
        <I18nProvider locale={locale} resources={data?.resources ?? {}}>
          <PortalRoutingProvider routing={data?.routing ?? null}>
            <MediaOriginContext.Provider value={data?.mediaOrigin ?? null}>
              <a className="skip-link" href="#main">
                {t("skipToContent")}
              </a>
              <MotionRoot />
              <RouteFocus />
              <SiteHeader games={data?.navigation} />
              {children}
              <SiteFooter games={data?.navigation} />
              <ActionVerificationDialog />
              <ToastRegion />
              {!workspace && data?.routing?.portal !== "booster" && (
                <CustomerActivity />
              )}
              <ScrollRestoration nonce={data?.nonce} />
              <Scripts nonce={data?.nonce} />
            </MediaOriginContext.Provider>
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
