import { useI18n } from "../i18n/provider";
import { useState } from "react";
import { Action, Check, Text } from "../catalog/controls";
import type { Policy } from "./model";
import {
  knownRoute,
  manualPayoutNetwork,
  maximumRoutes,
  paymentRoutes,
  routeGroups,
  routeGroupLabel,
  routeMatches,
} from "./routes";

export default function PolicyRoutes({
  routes,
  change,
}: {
  routes: Policy["routes"];
  change: (routes: Policy["routes"]) => void;
}) {
  const { t } = useI18n("payments");
  const [search, setSearch] = useState("");
  const [selectedOnly, setSelectedOnly] = useState(false);
  const selected = (choice: Policy["routes"][number]) =>
    routes.some(
      (route) => route.code === choice.code && route.network === choice.network,
    );
  const collision = (choice: Policy["routes"][number]) =>
    routes.some(
      (route) => route.code === choice.code && route.network !== choice.network,
    );
  const visible = paymentRoutes.filter(
    (route) =>
      manualPayoutNetwork(route.network) &&
      routeMatches(route, search) &&
      (!selectedOnly || selected(route)),
  );
  const legacy = routes.filter(
    (route) =>
      !knownRoute(route.code, route.network) ||
      !manualPayoutNetwork(route.network),
  );
  return (
    <fieldset className="payment-route-editor">
      <legend>
        {t("policyRoutes.sellerPayoutAssetsAndNetworks", {
          defaultValue: "Seller payout assets and networks",
        })}
      </legend>
      <p>
        {t("policyRoutes.chooseTheNetworksStaffCanUseFor", {
          defaultValue:
            "Choose the networks staff can use for manual seller payouts. These choices do not limit customer checkout coins. Existing agreements keep their original asset and network.",
        })}
      </p>
      <Text
        name="routes"
        label={t("policyRoutes.findACoinOrNetwork", {
          defaultValue: "Find a coin or network",
        })}
        value={search}
        change={setSearch}
      />
      <div className="payment-route-toolbar">
        <Check
          label={t("policyRoutes.selectedOnly", {
            defaultValue: "Selected only",
          })}
          value={selectedOnly}
          change={setSelectedOnly}
        />
        <p role="status">
          {t("policyRoutes.selectedShown", {
            defaultValue:
              "{{length, number}} selected · {{length1, number}} shown",
            length: routes.length,
            length1: visible.length,
          })}
        </p>
      </div>
      <div
        className="payment-route-scroll"
        role="region"
        aria-label={t("policyRoutes.sellerPayoutAssetsAndNetworksList", {
          defaultValue: "Seller payout assets and networks list",
        })}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- The named bounded list needs keyboard scrolling independently of checkbox selection.
        tabIndex={0}
      >
        {routeGroups.map((group) => {
          const options = visible.filter((route) => route.group === group);
          return options.length ? (
            <section
              key={group}
              className="payment-route-group"
              aria-label={routeGroupLabel(group, t)}
            >
              <h3>{routeGroupLabel(group, t)}</h3>
              <div className="payment-choice-list">
                {options.map((route) => (
                  <label
                    className="payment-choice"
                    key={route.code}
                    data-selected={selected(route)}
                    data-disabled={collision(route)}
                  >
                    <input
                      type="checkbox"
                      checked={selected(route)}
                      disabled={
                        collision(route) ||
                        (!selected(route) && routes.length >= maximumRoutes)
                      }
                      onChange={(event) => {
                        if (
                          collision(route) ||
                          (!selected(route) && routes.length >= maximumRoutes)
                        )
                          return;
                        change(
                          event.target.checked
                            ? [
                                ...routes,
                                {
                                  code: route.code,
                                  label: route.label,
                                  network: route.network,
                                },
                              ]
                            : routes.filter(
                                (value) =>
                                  value.code !== route.code ||
                                  value.network !== route.network,
                              ),
                        );
                      }}
                      aria-label={route.label}
                      aria-describedby={
                        collision(route)
                          ? `review-route-${route.code}`
                          : undefined
                      }
                    />
                    <span>
                      <strong>{route.symbol}</strong>
                      <span className="payment-choice-network">
                        {route.network_label}
                      </span>
                      <small>
                        {t("policyRoutes.assetCode", {
                          defaultValue: "Asset code: {{code}}",
                          code: route.code,
                        })}
                      </small>
                      {collision(route) && (
                        <small id={`review-route-${route.code}`}>
                          {t("policyRoutes.reviewTheSavedOptionBelow", {
                            defaultValue: "Review the saved option below.",
                          })}
                        </small>
                      )}
                    </span>
                  </label>
                ))}
              </div>
            </section>
          ) : null;
        })}
        {!visible.length && (
          <p>
            {t("policyRoutes.noMatchingCoinOrNetwork", {
              defaultValue: "No matching coin or network.",
            })}
          </p>
        )}
      </div>
      {search && (
        <Action
          variant="secondary"
          onClick={() => {
            setSearch("");
          }}
        >
          {t("policyRoutes.clearSearch", { defaultValue: "Clear search" })}
        </Action>
      )}
      {!!legacy.length && (
        <section
          aria-label={t("policyRoutes.savedOptionsNeedingReview", {
            defaultValue: "Saved options needing review",
          })}
        >
          <h3>
            {t("policyRoutes.savedOptionsNeedingReview", {
              defaultValue: "Saved options needing review",
            })}
          </h3>
          <p>
            {t("policyRoutes.reviewTheseSavedOptionsRemoveOneAnd", {
              defaultValue:
                "Review these saved options. Remove one and choose its replacement from the list if needed.",
            })}
          </p>
          {legacy.map((route) => (
            <div key={route.code} className="payment-route-legacy">
              <p>
                {route.label} · {route.network} · {route.code}
              </p>
              <Action
                variant="secondary"
                onClick={() => {
                  change(
                    routes.filter(
                      (value) =>
                        value.code !== route.code ||
                        value.network !== route.network,
                    ),
                  );
                }}
              >
                {t("policyRoutes.remove", {
                  defaultValue: "Remove {{label}}",
                  label: route.label,
                })}
              </Action>
            </div>
          ))}
        </section>
      )}
    </fieldset>
  );
}
