import { BrandIdentity } from "./brand/identity";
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
} from "react-router";
import type { ReactNode } from "react";
import type { LoaderFunctionArgs } from "react-router";
import "./styles.css";
import { AmbientBackdrop, SiteFooter, SiteHeader } from "./ui/site-chrome";
import "./ui/design-system.css";
import "./ui/champagne.css";
import { PortalRoutingProvider } from "./portal-router";
import { routingContext } from "./portal/routing.server";
import { configuredMediaOrigin } from "./media/origin.server";
import { MediaOriginContext } from "./media/origin";

export function loader({ request }: LoaderFunctionArgs) {
  return {
    publicOrigin: configuredPublicOrigin(),
    nonce: request.headers.get("x-csp-nonce") ?? undefined,
    routing: routingContext(request),
    mediaOrigin: configuredMediaOrigin(),
  };
}
export function shouldRevalidate() {
  return false;
}

export function Layout({ children }: { children: ReactNode }) {
  const data = useRouteLoaderData<typeof loader>("root");
  const home = useRouteLoaderData<{ shareOrigin: string | null }>(
    "routes/home",
  );
  const workspace = useMatches().some(
    (match) => match.id === "routes/workspace",
  );
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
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
        <BrandIdentity origin={home?.shareOrigin ?? null} nonce={data?.nonce} />
        {data?.mediaOrigin && (
          <meta name="playora-media-origin" content={data.mediaOrigin} />
        )}
        <Meta />
        {workspace && <meta name="robots" content="noindex,nofollow" />}
        <Links />
      </head>
      <body className="storefront-app" data-portal={data?.routing?.portal}>
        <PortalRoutingProvider routing={data?.routing ?? null}>
          <MediaOriginContext.Provider value={data?.mediaOrigin ?? null}>
            <a className="skip-link" href="#main">
              Skip to content
            </a>
            <AmbientBackdrop panel={workspace} />
            <SiteHeader />
            {children}
            <SiteFooter />
            <ActionVerificationDialog />
            {!workspace && data?.routing?.portal !== "booster" && (
              <CustomerActivity />
            )}
            <ScrollRestoration nonce={data?.nonce} />
            <Scripts nonce={data?.nonce} />
          </MediaOriginContext.Provider>
        </PortalRoutingProvider>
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
