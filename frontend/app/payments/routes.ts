import type { Translator } from "../i18n/runtime";
import registry from "../../contracts/payment-routes.json" with { type: "json" };
import type { Policy } from "./model";

export const paymentRoutes = registry;
export const maximumRoutes = 40;
export const routeGroups = [
  "Popular coins",
  "USDT",
  "USDC",
  "Other stablecoins",
  "Other options",
];
export function knownRoute(code: string, network: string) {
  return paymentRoutes.find(
    (route) => route.code === code && route.network === network,
  );
}
export function routeGroup(route: Policy["routes"][number]) {
  return knownRoute(route.code, route.network)?.group ?? "Other options";
}
export function routeLabel(route: Policy["routes"][number]) {
  return (
    knownRoute(route.code, route.network)?.label ??
    `${route.label} · ${route.network}`
  );
}
export function routeMatches(route: Policy["routes"][number], search: string) {
  const known = knownRoute(route.code, route.network);
  return [
    route.label,
    route.code,
    route.network,
    known?.symbol ?? "",
    known?.network_label ?? "",
  ]
    .join(" ")
    .toLowerCase()
    .includes(search.trim().toLowerCase());
}
/** AB1/AB2: a network's readable name ("bsc" → "BNB Smart Chain (BEP20)"). */
export function networkLabel(network: string) {
  if (network === "wallet") return "PLAYORA wallet";
  return (
    paymentRoutes.find((route) => route.network === network)?.network_label ??
    network.toUpperCase()
  );
}
export function manualPayoutNetwork(network: string) {
  return ["bsc", "eth", "trx", "sol"].includes(network);
}

const groupKeys = new Map([
  ["Popular coins", "popular"],
  ["Other stablecoins", "stablecoins"],
  ["Other options", "other"],
]);
export function routeGroupLabel(group: string, t?: Translator) {
  const key = groupKeys.get(group);
  return key && t
    ? t(`payments:routeGroups.${key}`, { defaultValue: group })
    : group;
}
