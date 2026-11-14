// The token layer must load first: it declares the cascade layer order.
import "./ui/tokens.css";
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
import { ScenePreferenceControl } from "./scenes/preference";
import { AscentStageContext } from "./catalog/ascent-slot";
import { MomentRegionsContext } from "./orders/moment-slot";

export async function loader({ request }: LoaderFunctionArgs) {
  const routing = routingContext(request);
  return {
    publicOrigin: configuredPublicOrigin(),
    nonce: request.headers.get("x-csp-nonce") ?? undefined,
    routing,
    mediaOrigin: configuredMediaOrigin(),
    // Storefront header and footer destinations (DESIGN §7.2); optional.
    navigation: routing?.portal === "booster" ? null : await loadNavigation(),
  };
}
export function shouldRevalidate() {
  return false;
}

/**
 * Storefront-only scene slots (threejs-experience-spec §15.5): shared
 * components load the scene wiring through these, so the admin and booster
 * builds never contain it and the root carries only two import() thunks.
 */
const loadAscentStage = () => import("./catalog/ascent-stage");
const loadMoments = () => import("./orders/moment-wiring");

export function Layout({ children }: { children: ReactNode }) {
  const data = useRouteLoaderData<typeof loader>("root");
  const home = useRouteLoaderData<{ shareOrigin: string | null }>(
    "routes/home",
  );
  const workspace = useMatches().some(
    (match) => match.id === "routes/workspace",
  );
  return (
    <html lang="en" data-motion="reduce">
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
            <AscentStageContext.Provider value={loadAscentStage}>
              <MomentRegionsContext.Provider value={loadMoments}>
                <a className="skip-link" href="#main">
                  Skip to content
                </a>
                <MotionRoot />
                <RouteFocus />
                <SiteHeader games={data?.navigation} />
                {children}
                <SiteFooter
                  games={data?.navigation}
                  scenes={<ScenePreferenceControl />}
                />
                <ActionVerificationDialog />
                <ToastRegion />
                {!workspace && data?.routing?.portal !== "booster" && (
                  <CustomerActivity />
                )}
                <ScrollRestoration nonce={data?.nonce} />
                <Scripts nonce={data?.nonce} />
              </MomentRegionsContext.Provider>
            </AscentStageContext.Provider>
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
