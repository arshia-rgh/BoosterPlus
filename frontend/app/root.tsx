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
import { lazy, type ReactNode } from "react";
import "./ui/base.css";
import "./ui/controls.css";
import "./styles.css";
import { SiteFooter, SiteHeader, type HomeGame } from "./ui/site-chrome";
import { RouteFocus } from "./ui/route-focus";
import { WayBackRecord } from "./identity/way-back";
import { ToastRegion } from "./ui/primitives/toast";
import { NavigationProgress } from "./ui/navigation-progress";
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
import { rootClientLoader, useHeldRootData } from "./i18n/root-data";
import { MedallionContext } from "./catalog/medallion-slot";
// OA-2 (H-BT10b-3): the endpoint coins ship in the storefront. The loader
// holds only dynamic import()s and decides on the Full tier, so neither the
// gate nor three is in the initial graph. Staff roots have no provider.
import { loadMedallion } from "./catalog/medallion-loader";
import { SignInSceneContext, type SignInScene } from "./identity/sign-in-scene";
import { installChunkReload } from "./site/chunk-reload";

// One silent reload when an on-demand chunk is gone after a release (#442).
if (typeof window !== "undefined") installChunkReload();

// The customer sign-in art, in its own chunk (sign-in-scene.ts).
const SignInArt = lazy(() => import("./identity/sign-in-art"));
const signInScene: SignInScene = {
  art: (props) => <SignInArt {...props} />,
  // "Animated scenes: Off" (the footer and settings) stills the art too; the
  // OS setting and the account's Reduce motion are handled in CSS.
  still: () => {
    try {
      return window.localStorage.getItem("playora.scenes") === "off";
    } catch {
      return false;
    }
  },
};

export async function loader({ request }: LoaderFunctionArgs) {
  const routing = routingContext(request);
  return {
    ...(await loadRequestI18n(request, routing?.portal ?? "customer")),
    publicOrigin: configuredPublicOrigin(),
    nonce: request.headers.get("x-csp-nonce") ?? undefined,
    routing,
    mediaOrigin: configuredMediaOrigin(),
    // Storefront header and footer destinations (DESIGN §7.2); optional.
    navigation:
      routing?.portal === "booster" ? null : await loadNavigation(request),
    // A customer session cookie is present (never read or validated here):
    // the header holds the signed-in chips' place until the session answers,
    // so it doesn't grow when they arrive (R-007 on public pages).
    // `playora_review` is the review fixture's session cookie; the hint only
    // reserves header space, so presence alone is safe to trust.
    sessionHint:
      /(?:^|;\s*)(?:(?:__Host-)?bp-customer-session|playora_review)=[^;\s]/.test(
        request.headers.get("cookie") ?? "",
      ),
  };
}
export const shouldRevalidate = shouldRevalidateLocale;
// Path changes add catalogs in the browser; see i18n/root-data.ts.
export const clientLoader =
  rootClientLoader<Awaited<ReturnType<typeof loader>>>();

export function Layout({ children }: { children: ReactNode }) {
  const data = useRouteLoaderData<typeof loader>("root");
  useHeldRootData(data);
  const locale = data?.locale ?? "en";
  const t = createTranslator(locale, data?.resources);
  const home = useRouteLoaderData<{
    shareOrigin: string | null;
    homeGame?: HomeGame | null;
  }>("routes/home");
  const matches = useMatches();
  const workspace = matches.some((match) => match.id === "routes/workspace");
  // DESIGN §7.1, §7.4: sign-in pages draw no header or footer; workspace
  // pages no footer; booster pages carry their own staff shell.
  const entry = matches.some((match) =>
    ["routes/login", "booster-login"].includes(match.id),
  );
  const booster = data?.routing?.portal === "booster";
  return (
    <html
      lang={locale}
      dir={localeDirection(locale)}
      data-motion="reduce"
      data-session-hint={data?.sessionHint ? "checking" : undefined}
    >
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <FoundationHead locale={locale} />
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
        {/* Asset 9: home-screen icons, exported from the existing symbol. */}
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/brand/apple-touch-icon-180.png"
        />
        <link rel="manifest" href="/site.webmanifest" />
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
        <I18nProvider
          locale={locale}
          resources={data?.resources ?? {}}
          pathMode={data?.pathMode ?? false}
        >
          <PortalRoutingProvider routing={data?.routing ?? null}>
            <MediaOriginContext.Provider value={data?.mediaOrigin ?? null}>
              <MedallionContext.Provider value={loadMedallion}>
                <SignInSceneContext value={signInScene}>
                  <a className="skip-link" href="#main">
                    {t("skipToContent")}
                  </a>
                  <MotionRoot scenesOff={signInScene.still} />
                  <RouteFocus />
                  <WayBackRecord open={!workspace} />
                  {!entry && !booster && (
                    <SiteHeader
                      games={data?.navigation}
                      homeGame={home ? (home.homeGame ?? null) : undefined}
                    />
                  )}
                  {children}
                  {/* BT-10a (H-BT10a-1): no scene preference; the motion
                      setting lives on the preferences pages. */}
                  {!workspace && <SiteFooter games={data?.navigation} />}
                  <ActionVerificationDialog />
                  <ToastRegion />
                  <NavigationProgress />
                  {!workspace && !booster && !entry && <CustomerActivity />}
                  <ScrollRestoration nonce={data?.nonce} />
                  <Scripts nonce={data?.nonce} />
                </SignInSceneContext>
              </MedallionContext.Provider>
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
