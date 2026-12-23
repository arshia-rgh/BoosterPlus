import { localizedText } from "../i18n/message";
import { connectionLabel, deliveryMethodLabel } from "./model";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import { SupplierStatus } from "./status";
import { ProductNotices } from "../shop/product-notices";
import { useEffect, useRef, useState } from "react";
import { Action, ErrorNotice, Select, Text } from "../catalog/controls";
import { listingSchema } from "../catalog/model";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import { denied } from "../support/chat-state";
import { ActionFields, rejectInvalidFields } from "../ui/action-fields";
import { Feedback } from "../ui/feedback";
import { clearPriceIssues, SupplierErrorNotice } from "./feedback";
import { useRecordDraft } from "../ui/record-drafts";
import {
  centsText,
  decimalCents,
  issueLabel,
  markupBPS,
  previewPrice,
  pricingSchema,
  type Connection,
  type Offer,
  type Product,
} from "./model";
import { Button } from "../ui/primitives";

export function OfferEditor({
  connection,
  importID,
  product,
  offer,
  close,
  accessLost,
}: {
  connection: Connection;
  importID: string;
  product: Product;
  offer: Offer;
  close: (saved: boolean) => void;
  accessLost: () => void;
}) {
  const { t, locale, formatDecimal } = useI18n("suppliers");
  const original = offer.pricing;
  const initialMode = original.override_minor
    ? "fixed"
    : original.markup_bps === null
      ? "default"
      : "markup";
  const [mode, setMode] = useState(initialMode),
    [markup, setMarkup] = useState(
      centsText(String(original.effective_markup_bps)),
    ),
    [amount, setAmount] = useState(centsText(original.override_minor)),
    [game, setGame] = useState(original.game_id),
    [region, setRegion] = useState(original.region),
    [delivery, setDelivery] = useState(original.delivery_method),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    [discard, setDiscard] = useState(false);
  const [gameAfter, setGameAfter] = useState("");
  const games = useResource(
    `/admin/catalog/games?after=${encodeURIComponent(gameAfter)}`,
    listingSchema,
  );
  const [knownGames, setKnownGames] = useState<[string, string][]>([]);
  const gamePage = games.data;
  const [knownPage, setKnownPage] = useState<typeof gamePage>(null);
  if (gamePage && knownPage !== gamePage) {
    setKnownPage(gamePage);
    setKnownGames((previous) => [
      ...new Map([
        ...previous,
        ...gamePage.games
          .filter((item) => !item.archived)
          .map((item): [string, string] => [item.id, item.name]),
      ]).entries(),
    ]);
  }
  useEffect(() => {
    if (denied(games.error)) accessLost();
  }, [games.error, accessLost]);
  const changed =
    mode !== initialMode ||
    markup !== centsText(String(original.effective_markup_bps)) ||
    amount !== centsText(original.override_minor) ||
    game !== original.game_id ||
    region !== original.region ||
    delivery !== original.delivery_method;
  useRecordDraft(changed, busy);
  const heading = useRef<HTMLHeadingElement>(null),
    prompt = useRef<HTMLElement>(null),
    lock = useRef(false),
    alive = useRef(true);
  useEffect(() => {
    heading.current?.focus();
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (discard) prompt.current?.focus();
  }, [discard]);
  const bps = mode === "markup" ? markupBPS(markup) : connection.markup_bps;
  const fixed = mode === "fixed" ? decimalCents(amount) : null;
  const preview =
    mode === "fixed" && (fixed === null || fixed === "0")
      ? null
      : previewPrice(original.cost_usd, original.preview_quantity, bps, fixed);
  async function save() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      rejectInvalidFields([
        ...(mode === "markup" && bps === null
          ? [
              {
                path: "markup",
                message: localizedText(
                  "suppliers:editor.enter01000WithAtMostTwoDecimal",
                  {
                    defaultValue:
                      "Enter 0–1,000%, with at most two decimal places.",
                  },
                ),
              },
            ]
          : []),
        ...(mode === "fixed" && (fixed === null || fixed === "0")
          ? [
              {
                path: "amount",
                message: localizedText(
                  "suppliers:editor.enterAPositiveUSDPriceWithAt",
                  {
                    defaultValue:
                      "Enter a positive USD price with at most two decimal places.",
                  },
                ),
              },
            ]
          : []),
        ...(region.length > 80 || /[\r\n\u0000]/.test(region)
          ? [
              {
                path: "region",
                message: localizedText(
                  "suppliers:editor.useAShortRegionLabelUpTo",
                  {
                    defaultValue:
                      "Use a short region label, up to 80 characters.",
                  },
                ),
              },
            ]
          : []),
      ]);
      await post(
        `/admin/shop/suppliers/${connection.id}/prices`,
        {
          product_id: product.id,
          offer_id: offer.id,
          settings: {
            import_id: importID,
            version: original.version,
            markup_bps: mode === "markup" ? bps : null,
            override_minor: mode === "fixed" ? fixed : "",
            game_id: game,
            region: region.trim(),
            delivery_method: delivery,
          },
        },
        pricingSchema,
      );
      if (alive.current) close(true);
    } catch (cause) {
      if (alive.current) {
        if (denied(cause)) accessLost();
        else setError(cause);
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  return (
    <section className="supplier-offer-editor">
      <p className="eyebrow">
        {connectionLabel(connection.id, t)}
        {t("editor.privateOfferSuffix", { defaultValue: " · Private offer" })}
      </p>
      <h2 ref={heading} tabIndex={-1}>
        {product.name}
      </h2>
      <ProductNotices notices={product.notices} />
      <p>
        {offer.name} · {deliveryMethodLabel(offer.suggested_delivery, t)}
      </p>
      {discard && (
        <section
          role="alert"
          tabIndex={-1}
          ref={prompt}
          className="supplier-notice"
        >
          <h3>
            {t("editor.discardTheseOfferChanges", {
              defaultValue: "Discard these offer changes?",
            })}
          </h3>
          <p>
            {t("editor.yourSavedSettingsWillStayUnchangedReturn", {
              defaultValue:
                "Your saved settings will stay unchanged. Return to the latest saved catalog for {{value}} .",
              value: connectionLabel(connection.id, t),
            })}
          </p>
          <div className="supplier-actions">
            <Action
              onClick={() => {
                setDiscard(false);
              }}
            >
              {t("editor.keepEditing", { defaultValue: "Keep editing" })}
            </Action>
            <Action
              variant="destructive"
              onClick={() => {
                close(false);
              }}
            >
              {t("editor.discardChanges", { defaultValue: "Discard changes" })}
            </Action>
          </div>
        </section>
      )}
      <ActionFields error={error} busy={busy}>
        <SupplierErrorNotice error={error} />
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <fieldset disabled={busy}>
            <legend>
              {t("editor.customerPrice", { defaultValue: "Customer price" })}
            </legend>
            <div className="supplier-price-facts">
              <div>
                <span>
                  {t("editor.supplierUnitCost", {
                    defaultValue: "Supplier unit cost",
                  })}
                </span>
                <strong>
                  {original.cost_usd
                    ? t("editor.uSD", {
                        defaultValue: "USD {{costUsd}}",
                        costUsd: formatDecimal(original.cost_usd),
                      })
                    : t("editor.unavailable", { defaultValue: "Unavailable" })}
                </strong>
              </div>
              <div>
                <span>
                  {t("editor.previewQuantity", {
                    defaultValue: "Preview quantity",
                  })}
                </span>
                <strong>
                  {formatDecimal(original.preview_quantity) ||
                    t("editor.needsReview", { defaultValue: "Needs review" })}
                </strong>
              </div>
              <div className="supplier-price-result">
                <span>
                  {t("editor.customerTotalPreview", {
                    defaultValue: "Customer total · preview",
                  })}
                </span>
                <strong>
                  {preview === null
                    ? t("editor.checkThePrice", {
                        defaultValue: "Check the price",
                      })
                    : t("editor.uSD2", {
                        defaultValue: "USD {{preview}}",
                        preview: formatDecimal(preview),
                      })}
                </strong>
              </div>
            </div>
            <Select
              name="mode"
              label={t("editor.priceRule", { defaultValue: "Price rule" })}
              value={mode}
              change={(value) => {
                setMode(value);
                setError(clearPriceIssues);
              }}
              options={[
                [
                  "default",
                  t("editor.useDefaultMarkup", {
                    defaultValue: "Use default markup ({{value}}%)",
                    value: centsText(String(connection.markup_bps)),
                  }),
                ],
                [
                  "markup",
                  t("editor.setOfferMarkup", {
                    defaultValue: "Set offer markup",
                  }),
                ],
                [
                  "fixed",
                  t("editor.setFixedSellingPrice", {
                    defaultValue: "Set fixed selling price",
                  }),
                ],
              ]}
            />
            {mode === "markup" && (
              <Text
                name="markup"
                label={t("editor.offerMarkup", {
                  defaultValue: "Offer markup (%)",
                })}
                value={markup}
                change={setMarkup}
                inputMode="decimal"
                help={t("editor.addedToSupplierCostThisIsNot", {
                  defaultValue:
                    "Added to supplier cost; this is not profit margin.",
                })}
              />
            )}
            {mode === "fixed" && (
              <Text
                name="amount"
                label={t("editor.fixedUnitSellingPriceUSD", {
                  defaultValue: "Fixed unit selling price (USD)",
                })}
                value={amount}
                change={setAmount}
                inputMode="decimal"
                help={t("editor.replacesTheMarkupRuleCatalogRefreshesKeep", {
                  defaultValue:
                    "Replaces the markup rule. Catalog refreshes keep this override.",
                })}
              />
            )}
            <p className="quiet">
              {t("editor.pricesUseThisCatalogSnapshotQuantitiesAre", {
                defaultValue:
                  "Prices use this catalog snapshot. Quantities are multiplied before rounding the final total. Saving changes neither published products nor accepted orders.",
              })}
            </p>
          </fieldset>
          <fieldset disabled={busy}>
            <legend>
              {t("editor.storefrontMapping", {
                defaultValue: "Storefront mapping",
              })}
            </legend>
            <Select
              name="game"
              label={t("editor.pLAYORAGame", { defaultValue: "PLAYORA game" })}
              value={game}
              change={setGame}
              options={[
                [
                  "",
                  t("editor.notMappedYet", { defaultValue: "Not mapped yet" }),
                ],
                ...(game && !knownGames.some(([id]) => id === game)
                  ? [
                      [
                        game,
                        t("editor.currentlyAssignedGame", {
                          defaultValue: "Currently assigned game",
                        }),
                      ] as [string, string],
                    ]
                  : []),
                ...knownGames,
              ]}
            />
            {!!games.error && <ErrorNotice error={games.error} />}
            {!!games.error && (
              <Action disabled={games.loading} onClick={games.reload}>
                {t("editor.retryGames", { defaultValue: "Retry games" })}
              </Action>
            )}
            {!!games.data?.next && (
              <Action
                disabled={games.loading}
                onClick={() => {
                  setGameAfter(games.data?.next ?? "");
                }}
              >
                {t("editor.loadMoreGames", { defaultValue: "Load more games" })}
              </Action>
            )}
            <Text
              name="region"
              label={t("editor.reviewedAccountRegion", {
                defaultValue: "Reviewed account region",
              })}
              value={region}
              change={setRegion}
              maxLength={80}
              help={t("editor.forExampleGlobalOrTürkiyeOnlyWhen", {
                defaultValue:
                  "For example Global or Türkiye, only when supported by this exact offer.",
              })}
            />
            <Select
              name="delivery"
              label={t("editor.reviewedDeliveryMethod", {
                defaultValue: "Reviewed delivery method",
              })}
              value={delivery}
              change={setDelivery}
              options={[
                [
                  "",
                  t("editor.notReviewedYet", {
                    defaultValue: "Not reviewed yet",
                  }),
                ],
                [
                  "id",
                  t("editor.playerIDAutomaticDelivery", {
                    defaultValue: "Player ID · automatic delivery",
                  }),
                ],
                [
                  "account",
                  t("editor.accountSignIn2472Hours", {
                    defaultValue: "Account sign-in · 24–72 hours",
                  }),
                ],
                [
                  "code",
                  t("editor.digitalCode", { defaultValue: "Digital code" }),
                ],
              ]}
            />
            <p className="quiet">
              {t("editor.thisLabelDoesNotChangeSupplierEligibility", {
                defaultValue:
                  "This label does not change supplier eligibility or promise instant completion. Unfinished mappings can be saved privately.",
              })}
            </p>
          </fieldset>
          <Disclosure
            summary={t("editor.supplierRequirementsAndReviewNotes", {
              defaultValue: "Supplier requirements and review notes",
            })}
          >
            {!offer.available && (
              <p>
                {t("editor.currentlyUnavailableFromTheSupplier", {
                  defaultValue: "Currently unavailable from the supplier.",
                })}
              </p>
            )}
            <ul>
              {[...new Set([...product.review_issues, ...original.issues])].map(
                (issue) => (
                  <li key={issue}>{issueLabel(issue, t)}</li>
                ),
              )}
            </ul>
            <dl>
              <dt>{t("editor.quantity", { defaultValue: "Quantity" })}</dt>
              <dd>
                {offer.quantity.kind === "one"
                  ? t("editor.onePerOrder", { defaultValue: "One per order" })
                  : offer.quantity.max === "0"
                    ? t("editor.quantityWithoutMaximum", {
                        defaultValue:
                          "Minimum {{min}}, in steps of {{step}}. The supplier hasn’t specified a maximum.",
                        min: formatDecimal(offer.quantity.min),
                        step: formatDecimal(offer.quantity.step),
                      })
                    : t("editor.quantityWithMaximum", {
                        defaultValue:
                          "Minimum {{min}}, maximum {{max}}, in steps of {{step}}.",
                        min: formatDecimal(offer.quantity.min),
                        max: formatDecimal(offer.quantity.max),
                        step: formatDecimal(offer.quantity.step),
                      })}
              </dd>
              <dt>
                {t("editor.regionInformation", {
                  defaultValue: "Region information",
                })}
              </dt>
              <dd>
                {product.region.global
                  ? t("editor.globalAccordingToSupplier", {
                      defaultValue: "Global according to supplier",
                    })
                  : product.region.regions?.join(", ") ||
                    t("editor.requiresSupplierReview", {
                      defaultValue: "Requires supplier review",
                    })}
              </dd>
              <dt>
                {t("editor.countryPolicy", { defaultValue: "Country policy" })}
              </dt>
              <dd>
                {product.region.policy_kind ||
                  t("editor.notProvided", { defaultValue: "Not provided" })}
                {product.region.policy_countries?.length
                  ? `: ${product.region.policy_countries.join(", ")}`
                  : ""}
              </dd>
              <dt>
                {t("editor.excludedCountries", {
                  defaultValue: "Excluded countries",
                })}
              </dt>
              <dd>
                {product.region.excluded_countries?.join(", ") ||
                  t("editor.noneListed", { defaultValue: "None listed" })}
              </dd>
            </dl>
            <SupplierStatus product={product} />
            <h3>
              {t("editor.requiredDeliveryInformation", {
                defaultValue: "Required delivery information",
              })}
            </h3>
            {offer.fields.length ? (
              <ul>
                {offer.fields.map((field) => (
                  <li key={field.id}>
                    {field.label} ·{" "}
                    {field.required
                      ? t("editor.required", { defaultValue: "Required" })
                      : t("editor.optional", { defaultValue: "Optional" })}
                    {field.secret
                      ? t("editor.protectedInput", {
                          defaultValue: " · Protected input",
                        })
                      : ""}
                    {field.transient
                      ? t("editor.verificationPage", {
                          defaultValue: " · Supplier verification page",
                        })
                      : ""}
                  </li>
                ))}
              </ul>
            ) : (
              <p>
                {t("editor.noInputFieldsSupplied", {
                  defaultValue: "No input fields supplied.",
                })}
              </p>
            )}
            {(offer.code_request || offer.google_prompt || offer.game_exit) && (
              <p>
                {t("editor.customerParticipationMayBeRequestedDuringDelivery", {
                  defaultValue:
                    "During delivery, the customer may be asked to {{value}}.",
                  value: new Intl.ListFormat(locale, {
                    type: "conjunction",
                  }).format([
                    ...(offer.code_request
                      ? [
                          t("editor.provideVerificationCode", {
                            defaultValue: "provide a verification code",
                          }),
                        ]
                      : []),
                    ...(offer.google_prompt
                      ? [
                          t("editor.respondToGooglePrompt", {
                            defaultValue: "respond to a Google prompt",
                          }),
                        ]
                      : []),
                    ...(offer.game_exit
                      ? [
                          t("editor.leaveGame", {
                            defaultValue: "leave the game",
                          }),
                        ]
                      : []),
                  ]),
                })}
              </p>
            )}
            {offer.instruction && (
              <p className="supplier-source-text">{offer.instruction}</p>
            )}
          </Disclosure>
          <div className="supplier-actions">
            <Button
              type="submit"
              className="button"
              busy={busy}
              busyLabel={t("editor.saving", { defaultValue: "Saving…" })}
            >
              {t("editor.savePrivateOffer", {
                defaultValue: "Save private offer",
              })}
            </Button>
            <Action
              disabled={busy}
              onClick={() => {
                if (changed) setDiscard(true);
                else close(false);
              }}
            >
              {t("editor.backToProducts", { defaultValue: "Back to products" })}
            </Action>
          </div>
        </form>
      </ActionFields>
      <Feedback>
        {t("editor.theseSettingsStayPrivateUntilAppliedTo", {
          defaultValue:
            "These settings stay private until applied to a draft. Existing publications keep their saved pricing rule.",
        })}
      </Feedback>
    </section>
  );
}
