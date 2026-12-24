// The token layer must load first: it declares the cascade layer order.
import "../app/ui/tokens.css";
import { ActionVerificationDialog } from "../app/identity/action-verification-dialog";
import ErrorPage from "../app/ui/error-page";
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
  type LoaderFunctionArgs,
  PortalRoutingProvider,
} from "../app/portal-router";
import type { ReactNode } from "react";
import { IdentityFrame } from "../app/identity/frame";
import AdminShell from "../app/admin/shell";
import { StaffSlotsContext } from "../app/portal/staff-slots";
import { staffSlots } from "../app/admin/staff-slots";
import AccountRouteFocus from "../app/account/route-focus";
import "../app/ui/base.css";
import "../app/ui/controls.css";
import "../app/styles.css";
import { ToastRegion } from "../app/ui/primitives/toast";
import { NavigationProgress } from "../app/ui/navigation-progress";
import { FoundationHead, MotionRoot } from "../app/ui/foundation";
import "../app/admin/admin.css";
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
    ...(await loadRequestI18n(request, "admin")),
    nonce: request.headers.get("x-csp-nonce") ?? undefined,
    routing: routingContext(request),
  };
}
export const shouldRevalidate = shouldRevalidateLocale;
// Path changes add catalogs in the browser; see i18n/root-data.ts.
export const clientLoader =
  rootClientLoader<Awaited<ReturnType<typeof loader>>>("admin");
export function Layout({ children }: { children: ReactNode }) {
  const data = useRouteLoaderData<typeof loader>("root");
  useHeldRootData(data);
  const locale = data?.locale ?? "en";
  const t = createTranslator(locale, data?.resources);
  return (
    <html lang={locale} dir={localeDirection(locale)} data-motion="reduce">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <FoundationHead locale={locale} />
        <meta name="robots" content="noindex, nofollow" />
        <link
          rel="icon"
          type="image/svg+xml"
          href="/brand/playora-symbol.svg"
        />
        <Meta />
        <Links />
      </head>
      <body className="admin-app" data-portal={data?.routing?.portal}>
        <I18nProvider locale={locale} resources={data?.resources ?? {}}>
          <PortalRoutingProvider routing={data?.routing ?? null}>
            <a className="skip-link" href="#main">
              {t("skipToContent")}
            </a>
            <MotionRoot />
            {children}
            <ActionVerificationDialog />
            <ToastRegion />
            <NavigationProgress />
            <ScrollRestoration nonce={data?.nonce} />
            <Scripts nonce={data?.nonce} />
          </PortalRoutingProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
export default function App() {
  return (
    <IdentityFrame value={AdminShell}>
      <StaffSlotsContext value={staffSlots}>
        <AccountRouteFocus />
        <Outlet />
      </StaffSlotsContext>
    </IdentityFrame>
  );
}
export function ErrorBoundary({ error }: { error: unknown }) {
  return (
    <>
      <AccountRouteFocus />
      <ErrorPage error={error} admin />
    </>
  );
}
