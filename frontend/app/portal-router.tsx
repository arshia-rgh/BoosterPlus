import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  forwardRef,
  type AnchorHTMLAttributes,
  type ReactNode,
} from "react";
import {
  Link as RouterLink,
  NavLink as RouterNavLink,
  Navigate as RouterNavigate,
  useLocation as useRouterLocation,
  useNavigate as useRouterNavigate,
  useNavigation as useRouterNavigation,
  useInRouterContext,
  useHref,
  createSearchParams,
  useSearchParams as useRouterSearchParams,
  UNSAFE_DataRouterContext,
  UNSAFE_NavigationContext,
  useBlocker as useRouterBlocker,
  type SetURLSearchParams,
  type URLSearchParamsInit,
  type BlockerFunction,
  type LinkProps,
  type NavLinkProps,
  type NavigateProps,
  type NavigateFunction,
  type NavigateOptions,
  type To,
} from "react-router";
import {
  canonicalPath,
  externalDestination,
  portalDestination,
  type PortalRouting,
} from "./portal/routing";
import { explicitLocale, localizeDestination, pathLocale } from "./i18n/locale";

export * from "react-router";

/**
 * Replacing filters or a pagination cursor must preserve an explicit language.
 * An update builds on the router's latest params, not the last rendered ones:
 * the router renders a navigation inside a transition (and after its loaders),
 * so a second change made before the first has rendered would otherwise drop
 * the first (#634, #666). `defaultInit` applies only to the rendered params;
 * no caller passes one.
 * shortcut: reads React Router internals (UNSAFE_ contexts, `router.state`,
 * its stripBasename rule), checked against react-router 8.5.3; recheck with
 * portal-router-search.test.tsx on every react-router upgrade.
 */
export function useSearchParams(
  defaultInit?: URLSearchParamsInit,
): ReturnType<typeof useRouterSearchParams> {
  const [params, setParams] = useRouterSearchParams(defaultInit);
  const router = useContext(UNSAFE_DataRouterContext)?.router;
  const { basename } = useContext(UNSAFE_NavigationContext);
  const { pathname } = useRouterLocation();
  const update = useCallback<SetURLSearchParams>(
    (next, options) => {
      setParams((rendered) => {
        // A pending navigation first, then the committed one; only a
        // location on this page counts.
        const latest = [
          router?.state.navigation.location,
          router?.state.location,
        ].find(
          (location) =>
            location && stripBasename(location.pathname, basename) === pathname,
        );
        const previous = latest ? new URLSearchParams(latest.search) : rendered;
        const language = previous.get("lang");
        const result = createSearchParams(
          typeof next === "function" ? next(previous) : next,
        );
        if (language && !result.has("lang")) result.set("lang", language);
        return result;
      }, options);
    },
    [setParams, router, basename, pathname],
  );
  return [params, update];
}

/** React Router's own rule for a location under the basename. */
function stripBasename(path: string, basename: string) {
  if (basename === "/") return path;
  if (!path.toLowerCase().startsWith(basename.toLowerCase())) return null;
  const start = basename.endsWith("/") ? basename.length - 1 : basename.length;
  const next = path.charAt(start);
  if (next && next !== "/") return null;
  return path.slice(start) || "/";
}

/** A language change leaves the same record and its unsaved form mounted. */
export function useBlocker(shouldBlock: boolean | BlockerFunction) {
  return useRouterBlocker(
    useCallback<BlockerFunction>(
      (transition) => {
        if (
          !(typeof shouldBlock === "function"
            ? shouldBlock(transition)
            : shouldBlock)
        )
          return false;
        const { currentLocation: current, nextLocation: next } = transition;
        if (
          current.pathname !== next.pathname ||
          current.hash !== next.hash ||
          current.state !== next.state
        )
          return true;
        const before = new URLSearchParams(current.search),
          after = new URLSearchParams(next.search);
        if (before.get("lang") === after.get("lang")) return true;
        before.delete("lang");
        after.delete("lang");
        return before.toString() !== after.toString();
      },
      [shouldBlock],
    ),
  );
}
const RoutingContext = createContext<PortalRouting | null>(null);
export function PortalRoutingProvider({
  routing,
  children,
}: {
  routing: PortalRouting | null;
  children: ReactNode;
}) {
  return <RoutingContext value={routing}>{children}</RoutingContext>;
}
export function usePortalDestination() {
  const routing = useContext(RoutingContext);
  const location = useRouterLocation();
  const locale = explicitLocale(new URLSearchParams(location.search));
  // Storefront: the router's basename (`/ru`) names the language; links to
  // another host carry it as that host's `lang` query.
  const prefix = useHref("/");
  const pageLocale = locale ?? pathLocale(prefix);
  return useCallback(
    (to: To) =>
      portalDestination(localizeDestination(to, locale), routing, pageLocale),
    [routing, locale, pageLocale],
  );
}
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(
  function PortalLink({ to, ...props }, ref) {
    const destination = usePortalDestination()(to);
    return (
      <RouterLink
        {...props}
        ref={ref}
        to={destination}
        {...(externalDestination(destination) ? { reloadDocument: true } : {})}
      />
    );
  },
);
export const NavLink = forwardRef<HTMLAnchorElement, NavLinkProps>(
  function PortalNavLink({ to, ...props }, ref) {
    const destination = usePortalDestination()(to);
    return (
      <RouterNavLink
        {...props}
        ref={ref}
        to={destination}
        {...(externalDestination(destination) ? { reloadDocument: true } : {})}
      />
    );
  },
);
/** Ordinary anchors keep download/new-tab semantics, with the same explicit host mapping. */
const RouterAnchor = forwardRef<
  HTMLAnchorElement,
  AnchorHTMLAttributes<HTMLAnchorElement>
>(function RouterAnchor({ href, children, ...props }, ref) {
  const destination = usePortalDestination()(href ?? "");
  const base = useHref("/");
  // A plain anchor bypasses the router, so it takes the language prefix here.
  const localized =
    base !== "/" &&
    typeof destination === "string" &&
    destination.startsWith("/") &&
    !destination.startsWith("//") &&
    !/^\/api(?:[/?#]|$)/.test(destination)
      ? base + (destination === "/" ? "" : destination)
      : destination;
  return (
    <a
      {...props}
      ref={ref}
      href={typeof localized === "string" ? localized : undefined}
    >
      {children}
    </a>
  );
});
/** Isolated editors/previews may render ordinary links without a router. */
export const Anchor = forwardRef<
  HTMLAnchorElement,
  AnchorHTMLAttributes<HTMLAnchorElement>
>(function PortalAnchor({ href, children, ...props }, ref) {
  const inRouter = useInRouterContext();
  const routing = useContext(RoutingContext);
  if (inRouter)
    return (
      <RouterAnchor {...props} href={href} ref={ref}>
        {children}
      </RouterAnchor>
    );
  const destination = portalDestination(href ?? "", routing);
  return (
    <a
      {...props}
      ref={ref}
      href={typeof destination === "string" ? destination : undefined}
    >
      {children}
    </a>
  );
});
export function useLocation() {
  const location = useRouterLocation();
  const routing = useContext(RoutingContext);
  return { ...location, pathname: canonicalPath(location.pathname, routing) };
}
/** Its path has no language prefix, like `useLocation`, so they compare. */
export function useNavigation() {
  const navigation = useRouterNavigation();
  const routing = useContext(RoutingContext);
  const { basename } = useContext(UNSAFE_NavigationContext);
  return navigation.location
    ? {
        ...navigation,
        location: {
          ...navigation.location,
          pathname: canonicalPath(
            stripBasename(navigation.location.pathname, basename) ??
              navigation.location.pathname,
            routing,
          ),
        },
      }
    : navigation;
}
export function useNavigate(): NavigateFunction {
  const navigate = useRouterNavigate();
  const destination = usePortalDestination();
  const currentDestination = useRef(destination);
  // A pending action may finish after the user has selected another language.
  useLayoutEffect(() => {
    currentDestination.current = destination;
  }, [destination]);
  return useCallback(
    (to: To | number, options?: NavigateOptions) => {
      if (typeof to === "number") return navigate(to);
      const target = currentDestination.current(to);
      if (externalDestination(target)) {
        if (options?.replace) window.location.replace(target);
        else window.location.assign(target);
        return;
      }
      return navigate(target, options);
    },
    [navigate],
  );
}
export function Navigate({ to, ...props }: NavigateProps) {
  const destination = usePortalDestination()(to);
  const external = externalDestination(destination);
  useEffect(() => {
    if (!external) return;
    if (props.replace) window.location.replace(destination);
    else window.location.assign(destination);
  }, [destination, external, props.replace]);
  return external ? null : <RouterNavigate {...props} to={destination} />;
}
