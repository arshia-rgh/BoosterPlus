import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { connectionLabel, connectionOptions } from "./model";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { Action, Check, ErrorNotice, Select, Text } from "../catalog/controls";
import { APIError, get, post } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { denied } from "../support/chat-state";
import { draftSchema } from "../shop/model";
import { Loading } from "../ui/loading";
import { librarySchema, type Library } from "./model";
import {
  RoutingReview,
  type RoutingInput,
  type RoutingLinkReview,
} from "./routing-review";
import {
  routingCatalogSchema,
  routingSourceSchema,
  routingEndpoint,
  sourceKey,
  routingPriceEvidence,
  routingComparison,
  type RoutingCatalog,
  type RoutingSource,
  type RoutingIdentity,
  type RoutingField,
} from "./routing-api";
import "./routing-workspace.css";

type Props = {
  id: string;
  game: string;
  version: number;
  visible: boolean;
  disabled: boolean;
  changed: () => void;
  accessLost: () => void;
  draftChange: (key: string, dirty: boolean, busy: boolean) => void;
};
export function RoutingWorkspace(props: Props) {
  const identity = useContext(AuthorizedIdentity);
  const session = identity?.session,
    user = session?.user;
  if (
    !session ||
    session.portal !== "admin" ||
    session.mfa_required ||
    !session.capabilities.includes("admin") ||
    !user ||
    !["owner", "administrator"].includes(user.role)
  )
    return null;
  return (
    <PrivateWorkspace
      key={`${props.id}:${user.id}:${user.role}`}
      {...props}
      viewer={{ identityKey: user.id, portal: session.portal, role: user.role }}
    />
  );
}

function PrivateWorkspace({
  id,
  game,
  version,
  visible,
  disabled,
  changed,
  accessLost,
  draftChange,
  viewer,
}: Props & { viewer: { identityKey: string; portal: string; role: string } }) {
  const { t, locale } = useI18n("suppliers");
  const [catalog, setCatalog] = useState<RoutingCatalog | null>(null),
    [sources, setSources] = useState<RoutingSource[]>([]);
  const [identity, setIdentity] = useState<RoutingIdentity | null>(null),
    [fields, setFields] = useState<RoutingField[]>([]);
  const [pricing, setPricing] = useState({
    markup_bps: 1500,
    override_minor: "",
  });
  const [reviewed, setReviewed] = useState<ReadonlySet<string>>(new Set()),
    [reviewing, setReviewing] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const [message, setMessage] = useState<LocalizedText>(""),
    [adoptConsent, setAdoptConsent] = useState(false),
    [reload, setReload] = useState(0);
  const alive = useRef(true),
    lock = useRef(false),
    errorBox = useRef<HTMLDivElement>(null);
  const stale = !!catalog && catalog.version !== version;
  const loading = visible && !catalog && !error;
  const pending = busy || loading;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    draftChange("routing", dirty, pending);
    return () => {
      draftChange("routing", false, false);
    };
  }, [draftChange, dirty, pending]);
  useEffect(() => {
    if (error) errorBox.current?.focus();
  }, [error]);
  useEffect(() => {
    if (!visible || catalog) return;
    let active = true;
    void get(routingEndpoint(id), routingCatalogSchema)
      .then((value) => {
        if (!active) return;
        setCatalog(value);
        setSources(value.sources);
        setFields(value.fields);
        setIdentity(
          value.identity ?? {
            game_id: value.game_id,
            edition: "",
            benefit: "",
            units: "",
            region: "",
            delivery: "",
            conditions: [],
          },
        );
        setPricing(value.pricing);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause);
          if (denied(cause)) accessLost();
        }
      });
    return () => {
      active = false;
    };
  }, [id, visible, catalog, reload, accessLost]);
  function invalidate() {
    setDirty(true);
    setReviewed(new Set());
    setAdoptConsent(false);
    setMessage("");
  }
  function editIdentity(next: RoutingIdentity) {
    setIdentity(next);
    invalidate();
  }
  const add = useCallback((source: RoutingSource) => {
    setSources((old) =>
      old.some((item) => sourceKey(item) === sourceKey(source))
        ? old
        : [...old, source],
    );
    setDirty(true);
    setReviewed(new Set());
    setAdoptConsent(false);
    setMessage("");
    setFields((old) => (old.length ? old : source.offer.fields));
  }, []);
  function reset() {
    setCatalog(null);
    setSources([]);
    setFields([]);
    setIdentity(null);
    setReviewed(new Set());
    setReviewing(null);
    setDirty(false);
    setAdoptConsent(false);
    setError(null);
    setMessage("");
    setReload((value) => value + 1);
  }
  async function save() {
    if (!catalog || !identity || lock.current || disabled || stale) return;
    if (sources.length !== 1) {
      const issue = new APIError(
        "Keep exactly one supplier offer before saving.",
      );
      issue.presentation = localizedText(
        "suppliers:routingWorkspace.keepOneOffer",
        { defaultValue: "Keep exactly one supplier offer before saving." },
      );
      setError(issue);
      return;
    }
    if (
      sources.some(
        (source) => !reviewed.has(sourceKey(source)) || source.blocked,
      )
    ) {
      const issue = new APIError(
        "Review every source before saving these links.",
      );
      issue.presentation = localizedText(
        "suppliers:routingWorkspace.reviewSources",
        { defaultValue: "Review every source before saving these links." },
      );
      setError(issue);
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await post(
        routingEndpoint(id),
        {
          version: catalog.version,
          identity,
          fields,
          sources: sources.map((source) => source.reference),
          pricing,
        },
        routingCatalogSchema,
      );
      if (!alive.current) return;
      setCatalog(result);
      setSources(result.sources);
      setFields(result.fields);
      setIdentity(result.identity);
      setPricing(result.pricing);
      setDirty(false);
      setReviewed(new Set());
      setMessage(
        localizedText(
          "suppliers:routingWorkspace.privateSourceReviewSavedThePublishedProduct",
          {
            defaultValue:
              "Private source review saved. The published product has not changed.",
          },
        ),
      );
      changed();
    } catch (cause) {
      if (alive.current) {
        setError(cause);
        if (denied(cause)) accessLost();
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function adopt() {
    if (
      !catalog ||
      !catalog.saved ||
      dirty ||
      !adoptConsent ||
      lock.current ||
      disabled ||
      stale
    )
      return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(
        routingEndpoint(id) + "/adopt",
        { version: catalog.version, binding_id: id },
        draftSchema,
      );
      if (!alive.current) return;
      reset();
      changed();
      setMessage(
        localizedText(
          "suppliers:routingWorkspace.thePrivateProductDraftNowUsesThe",
          {
            defaultValue:
              "The private product draft now uses the reviewed requirements. Preview and publish it when its publication checks pass.",
          },
        ),
      );
    } catch (cause) {
      if (alive.current) {
        setError(cause);
        if (denied(cause)) accessLost();
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  const source = sources.find((item) => sourceKey(item) === reviewing),
    first = sources[0],
    evidence = routingPriceEvidence(sources);
  const readyIdentity =
    !!identity &&
    !!identity.edition.trim() &&
    !!identity.benefit.trim() &&
    !!identity.units.trim() &&
    !!identity.region.trim() &&
    ["id", "code", "account"].includes(identity.delivery) &&
    identity.conditions.some((value) => value.trim());
  function inputs(values: RoutingField[]): RoutingInput[] {
    return values
      .filter(
        (
          field,
        ): field is RoutingField & { kind: "text" | "number" | "select" } =>
          ["text", "number", "select"].includes(field.kind),
      )
      .map((field) => ({
        id: field.id,
        label: field.label,
        kind: field.kind,
        required: field.required,
        secret: field.secret,
      }));
  }
  function confirm(
    review: RoutingLinkReview,
  ): Promise<"saved" | "stale" | "failed"> {
    if (
      !source ||
      !catalog ||
      stale ||
      disabled ||
      review.productRevision !== catalog.version
    )
      return Promise.resolve("stale");
    setSources((old) =>
      old.map((item) =>
        sourceKey(item) === sourceKey(source)
          ? {
              ...item,
              reference: {
                ...item.reference,
                inputs: review.inputs.map((input) => ({
                  field_id: input.fieldID,
                  provider_field_id: input.providerFieldID,
                })),
              },
            }
          : item,
      ),
    );
    setPricing({
      markup_bps: review.pricing.markupBPS,
      override_minor: review.pricing.overrideMinor,
    });
    setReviewed((old) => new Set(old).add(sourceKey(source)));
    setReviewing(null);
    setDirty(true);
    setAdoptConsent(false);
    return Promise.resolve("saved");
  }
  const locked = pending || disabled || stale;
  return (
    <section
      className="routing-workspace"
      aria-label={t("routingWorkspace.privateSupplierOffers", {
        defaultValue: "Private supplier offers",
      })}
    >
      <h2 className="section-heading">
        {t("routingWorkspace.supplierOffers", {
          defaultValue: "Supplier offers",
        })}
      </h2>
      <p>
        {t("routingWorkspace.reviewThisProductSSupplierOfferTheseControls", {
          defaultValue:
            "Review this product’s supplier offer. These controls prepare a private draft; they do not publish it or enable purchases.",
        })}
      </p>
      {!!error && (
        <div
          ref={errorBox}
          tabIndex={-1}
          role="alert"
          className="routing-review-error"
        >
          <ErrorNotice
            error={error}
            message={
              error instanceof APIError && error.status === 409
                ? t("routingWorkspace.theProductOrImportChangedReloadAnd", {
                    defaultValue:
                      "The product or import changed. Reload and review the current sources before saving again.",
                  })
                : undefined
            }
          />
          <Action
            disabled={pending}
            onClick={() => {
              reset();
              changed();
            }}
          >
            {t("routingWorkspace.reloadCurrentSourceReview", {
              defaultValue: "Reload current source review",
            })}
          </Action>
        </div>
      )}
      {pending && (
        <Loading
          compact
          label={t("routingWorkspace.loadingPrivateSourceReview", {
            defaultValue: "Loading private source review…",
          })}
        />
      )}
      {message && (
        <p role="status">{resolveLocalizedText(message, t, locale)}</p>
      )}
      {stale && (
        <p role="alert">
          {t("routingWorkspace.theProductRevisionChangedReloadTheCurrent", {
            defaultValue:
              "The product revision changed. Reload the current source review before saving.",
          })}
        </p>
      )}
      {catalog && identity && (
        <div
          className="routing-workspace-setup"
          role="group"
          aria-label={t("routingWorkspace.privateSourcingSetup", {
            defaultValue: "Private sourcing setup",
          })}
        >
          {disabled && (
            <p>
              {t(
                "routingWorkspace.saveOtherProductEditsBeforeReviewingSupplier",
                {
                  defaultValue:
                    "Save other product edits before reviewing supplier offers.",
                },
              )}
            </p>
          )}
          <Disclosure
            key={catalog.saved ? "saved" : "draft"}
            defaultOpen={!catalog.saved}
            className="routing-workspace-identity"
            summary={
              catalog.saved
                ? t("routingWorkspace.reviewedProductIdentity", {
                    defaultValue: "Reviewed product identity",
                  })
                : t("routingWorkspace.defineProduct", {
                    defaultValue: "1. Define the exact product",
                  })
            }
          >
            <p>
              {catalog.saved
                ? t("routingWorkspace.theSavedBenefitAndConditionsAreLocked", {
                    defaultValue:
                      "The saved benefit and conditions are locked. A different benefit requires another product.",
                  })
                : t(
                    "routingWorkspace.useConfirmedProductFactsTitlesOrDiamond",
                    {
                      defaultValue:
                        "Use confirmed product facts. Titles or diamond counts alone do not establish the same edition, bonus or region.",
                    },
                  )}
            </p>
            <fieldset
              disabled={catalog.saved || locked}
              className="routing-workspace-grid"
            >
              <Text
                label={t("routingWorkspace.edition", {
                  defaultValue: "Edition",
                })}
                value={identity.edition}
                maxLength={120}
                change={(edition) => {
                  editIdentity({ ...identity, edition });
                }}
              />
              <Text
                label={t("routingWorkspace.benefit", {
                  defaultValue: "Benefit",
                })}
                value={identity.benefit}
                maxLength={120}
                change={(benefit) => {
                  editIdentity({ ...identity, benefit });
                }}
              />
              <Text
                label={t("routingWorkspace.guaranteedUnitsPerPack", {
                  defaultValue: "Guaranteed units per pack",
                })}
                value={identity.units}
                maxLength={32}
                inputMode="decimal"
                change={(units) => {
                  editIdentity({ ...identity, units });
                }}
              />
              <Text
                label={t("routingWorkspace.region", { defaultValue: "Region" })}
                value={identity.region}
                maxLength={120}
                change={(region) => {
                  editIdentity({ ...identity, region });
                }}
              />
              <Select
                label={t("routingWorkspace.deliveryMethod", {
                  defaultValue: "Delivery method",
                })}
                value={identity.delivery}
                change={(delivery) => {
                  editIdentity({ ...identity, delivery });
                }}
                options={[
                  [
                    "",
                    t("routingWorkspace.chooseDelivery", {
                      defaultValue: "Choose delivery",
                    }),
                  ],
                  [
                    "id",
                    t("routingWorkspace.instantTopUp", {
                      defaultValue: "Instant top-up",
                    }),
                  ],
                  [
                    "code",
                    t("routingWorkspace.digitalCode", {
                      defaultValue: "Digital code",
                    }),
                  ],
                  [
                    "account",
                    t("routingWorkspace.accountSignIn", {
                      defaultValue: "Account sign-in",
                    }),
                  ],
                ]}
              />
              <Text
                label={t("routingWorkspace.exactPurchaseConditions", {
                  defaultValue: "Exact purchase conditions",
                })}
                multiline
                value={identity.conditions.join("\n")}
                maxLength={32000}
                change={(text) => {
                  editIdentity({ ...identity, conditions: text.split("\n") });
                }}
                help={t(
                  "routingWorkspace.oneConditionPerLineIncludingBonusEligibility",
                  {
                    defaultValue:
                      "One condition per line, including bonus eligibility and exclusions. State when there are no additional conditions.",
                  },
                )}
              />
            </fieldset>
            {!catalog.saved && fields.length > 0 && (
              <Disclosure
                summary={t("routingWorkspace.customerFieldLabels", {
                  defaultValue: "Customer field labels",
                })}
              >
                <fieldset disabled={locked}>
                  <legend className="sr-only">
                    {t("routingWorkspace.customerFieldLabels", {
                      defaultValue: "Customer field labels",
                    })}
                  </legend>
                  {fields.map((field, index) => (
                    <Text
                      key={field.id}
                      label={t("routingWorkspace.customerLabel", {
                        defaultValue: "Customer label · {{id}}",
                        id: field.id,
                      })}
                      value={field.label}
                      maxLength={120}
                      change={(label) => {
                        setFields((old) =>
                          old.map((item, i) =>
                            i === index ? { ...item, label } : item,
                          ),
                        );
                        invalidate();
                      }}
                    />
                  ))}
                </fieldset>
              </Disclosure>
            )}
          </Disclosure>
          {/* The identity stays readable while the form is locked: a disabled
              fieldset would also disable its disclosure trigger. */}
          <fieldset disabled={locked}>
            <legend className="sr-only">
              {t("routingWorkspace.supplierOfferReview", {
                defaultValue: "Supplier offer review",
              })}
            </legend>
            <section>
              <h3 className="subsection-heading">
                {t("routingWorkspace.2ReviewTheSupplierOffer", {
                  defaultValue: "2. Review the supplier offer",
                })}
              </h3>
              <p>
                {t("routingWorkspace.eachProductHasOneSupplierOfferReview", {
                  defaultValue:
                    "Each product has one supplier offer. Review it before saving.",
                })}
              </p>
              <ul className="routing-workspace-sources">
                {sources.map((item) => (
                  <li key={sourceKey(item)}>
                    <div>
                      <strong>
                        {item.name} · {item.offer.name}
                      </strong>
                      <span>
                        {connectionLabel(item.reference.connection, t)}
                      </span>
                      {item.reference.connection ===
                        "fazercards-production" && (
                        <span>
                          {t(
                            "routingWorkspace.purchasingIsManagedInSupplierCatalogDigital",
                            {
                              defaultValue:
                                "Purchasing is managed in Supplier catalog. Digital codes are not enabled for purchase.",
                            },
                          )}
                        </span>
                      )}
                      <span>
                        {item.blocked
                          ? t(
                              "routingWorkspace.sourceRequirementsNeedAttention",
                              {
                                defaultValue:
                                  "Source requirements need attention",
                              },
                            )
                          : reviewed.has(sourceKey(item))
                            ? t("routingWorkspace.reviewedInThisTab", {
                                defaultValue: "Reviewed in this tab",
                              })
                            : item.changed
                              ? t(
                                  "routingWorkspace.importChangedReviewRequired",
                                  {
                                    defaultValue:
                                      "Import changed · review required",
                                  },
                                )
                              : catalog.saved && !dirty && !stale
                                ? t("routingWorkspace.savedReview", {
                                    defaultValue: "Saved review",
                                  })
                                : t("routingWorkspace.needsReview", {
                                    defaultValue: "Needs review",
                                  })}
                      </span>
                      {item.issues.length > 0 && (
                        <Disclosure
                          summary={t("routingWorkspace.sourceReviewNotes", {
                            defaultValue: "Source review notes",
                          })}
                        >
                          <ul>
                            {item.issues.map((issue, index) => (
                              <li key={issue + String(index)}>
                                {issue.replaceAll("_", " ")}
                              </li>
                            ))}
                          </ul>
                          {item.reference.connection ===
                            "fazercards-production" && (
                            <p>
                              {t(
                                "routingWorkspace.missingRequiredFieldMetadataIsProposedAsRequired",
                                {
                                  defaultValue:
                                    "Missing required-field metadata is proposed as required. Confirm these fields during review; unsupported requirements stay blocked.",
                                },
                              )}
                            </p>
                          )}
                        </Disclosure>
                      )}
                    </div>
                    <Action
                      disabled={
                        !readyIdentity ||
                        item.blocked ||
                        !evidence ||
                        inputs(item.offer.fields).length !==
                          item.offer.fields.length ||
                        inputs(fields).length !== fields.length
                      }
                      onClick={() => {
                        setReviewing(sourceKey(item));
                      }}
                    >
                      {t("routingWorkspace.reviewSource", {
                        defaultValue: "Review source",
                      })}
                    </Action>
                    <Action
                      disabled={
                        catalog.mode === "legacy" &&
                        !catalog.saved &&
                        sourceKey(item) ===
                          sourceKey(catalog.sources[0] ?? item)
                      }
                      onClick={() => {
                        setSources((old) =>
                          old.filter(
                            (value) => sourceKey(value) !== sourceKey(item),
                          ),
                        );
                        invalidate();
                      }}
                    >
                      {t("routingWorkspace.removeOffer", {
                        defaultValue: "Remove offer",
                      })}
                    </Action>
                  </li>
                ))}
              </ul>
              {!evidence && sources.length === 1 && (
                <p role="status">
                  {t(
                    "routingWorkspace.thisOfferNeedsSupportedQuantityRulesAnd",
                    {
                      defaultValue:
                        "This offer needs supported quantity rules and an available imported price before review.",
                    },
                  )}
                </p>
              )}
              {sources.length > 1 && (
                <p role="status">
                  {catalog.mode === "legacy" && !catalog.saved
                    ? t(
                        "routingWorkspace.thisProductLinksMoreThanOneSupplier",
                        {
                          defaultValue:
                            "This product links more than one supplier offer. Keep the original offer (listed first) and remove the others before saving.",
                        },
                      )
                    : t(
                        "routingWorkspace.thisProductLinksMoreThanOneSupplier2",
                        {
                          defaultValue:
                            "This product links more than one supplier offer. Keep one and remove the others before saving.",
                        },
                      )}
                </p>
              )}
              {sources.length === 0 && (
                <SourceFinder
                  id={id}
                  sources={sources}
                  add={add}
                  accessLost={accessLost}
                />
              )}
            </section>
            {source && first && evidence && readyIdentity && (
              <RoutingReview
                viewer={viewer}
                snapshotKey={JSON.stringify([
                  catalog.version,
                  sources,
                  identity,
                  fields,
                ])}
                offer={{
                  id: sourceKey(source),
                  revision: source.reference.connection_version,
                  source:
                    source.reference.connection === "fazercards-production"
                      ? "fazercards"
                      : "nexus",
                  title: source.name + " · " + source.offer.name,
                  fields: inputs(source.offer.fields),
                }}
                products={[
                  {
                    id,
                    revision: catalog.version,
                    title: catalog.title,
                    fields: inputs(fields),
                    comparison: routingComparison(
                      identity,
                      game,
                      source,
                      first,
                      t,
                    ),
                    pricing: {
                      mode: pricing.override_minor ? "fixed" : "markup",
                      markupBPS: pricing.markup_bps,
                      overrideMinor: pricing.override_minor,
                      highestReviewedUnitCostUSD: evidence.cost,
                      catalogQuantity: evidence.quantity,
                      publishedMinor: null,
                    },
                  },
                ]}
                saveLabel={t("routingWorkspace.confirmSourceInThisDraft", {
                  defaultValue: "Confirm source in this draft",
                })}
                saveDescription={t(
                  "routingWorkspace.thisConfirmationStaysInTheCurrentTab",
                  {
                    defaultValue:
                      "This confirmation stays in the current tab. Use Save private supplier offer after review.",
                  },
                )}
                onCancel={() => {
                  setReviewing(null);
                }}
                onSave={confirm}
              />
            )}
            <div className="catalog-actions">
              <Action
                // A saved, clean offer's next step is Apply (#636).
                variant={catalog.saved && !dirty ? "secondary" : "primary"}
                disabled={
                  !dirty ||
                  sources.length !== 1 ||
                  sources.some(
                    (item) => !reviewed.has(sourceKey(item)) || item.blocked,
                  )
                }
                onClick={() => void save()}
              >
                {t("routingWorkspace.savePrivateSupplierOffer", {
                  defaultValue: "Save private supplier offer",
                })}
              </Action>
              <Action
                onClick={() => {
                  reset();
                  changed();
                }}
              >
                {t("routingWorkspace.discardLocalReviewAndReload", {
                  defaultValue: "Discard local review and reload",
                })}
              </Action>
            </div>
            {catalog.saved && (
              <section className="routing-review-notice">
                <h3 className="subsection-heading">
                  {t("routingWorkspace.savedImportedReference", {
                    defaultValue: "Saved imported reference",
                  })}
                </h3>
                <p>
                  {t("routingWorkspace.thisIsAnImportedReference", {
                    defaultValue:
                      "{{value}} . This is an imported reference, not a fresh checkout quote.",
                    value: catalog.catalog_amount_minor
                      ? `USD ${(BigInt(catalog.catalog_amount_minor) / 100n).toString()}.${(BigInt(catalog.catalog_amount_minor) % 100n).toString().padStart(2, "0")} at quantity ${catalog.catalog_quantity}`
                      : t("routingWorkspace.currentPriceNeedsReview", {
                          defaultValue: "Current price needs review",
                        }),
                  })}
                </p>
                <p>
                  {t(
                    "routingWorkspace.applyingRequirementsChangesOnlyThePrivateEditor",
                    {
                      defaultValue:
                        "Applying requirements changes only the private editor draft. The current publication stays unchanged. Review and publish the private draft through the normal publication controls.",
                    },
                  )}
                </p>
                <Check
                  label={t(
                    "routingWorkspace.applyTheseReviewedRequirementsAndPriceTo",
                    {
                      defaultValue:
                        "Apply these reviewed requirements and price to the private draft",
                    },
                  )}
                  value={adoptConsent}
                  change={setAdoptConsent}
                />
                <Action
                  variant={dirty ? "secondary" : "primary"}
                  disabled={
                    dirty ||
                    sources.length !== 1 ||
                    !adoptConsent ||
                    !catalog.catalog_amount_minor ||
                    sources.some((item) => item.blocked || item.changed)
                  }
                  onClick={() => void adopt()}
                >
                  {t("routingWorkspace.applyToPrivateProductDraft", {
                    defaultValue: "Apply to private product draft",
                  })}
                </Action>
              </section>
            )}
          </fieldset>
        </div>
      )}
    </section>
  );
}

function SourceFinder({
  id,
  sources,
  add,
  accessLost,
}: {
  id: string;
  sources: RoutingSource[];
  add: (source: RoutingSource) => void;
  accessLost: () => void;
}) {
  const { t } = useI18n("suppliers");
  const [connection, setConnection] = useState("nexus-production"),
    [query, setQuery] = useState(""),
    [library, setLibrary] = useState<Library | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const alive = useRef(true),
    lock = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  async function search(after = "") {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        q: query,
        ...(after ? { after, import: library?.import?.id ?? "" } : {}),
      });
      const result = await get(
        `/admin/shop/suppliers/${encodeURIComponent(connection)}/library?${params.toString()}`,
        librarySchema,
      );
      if (alive.current) setLibrary(result);
    } catch (cause) {
      if (alive.current) {
        setError(cause);
        if (denied(cause)) accessLost();
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function select(product: string, offer: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const params = new URLSearchParams({ connection, product, offer });
      const result = await get(
        routingEndpoint(id) + "/source?" + params.toString(),
        routingSourceSchema,
      );
      if (alive.current) add(result);
    } catch (cause) {
      if (alive.current) {
        setError(cause);
        if (denied(cause)) accessLost();
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  return (
    <Disclosure
      className="routing-workspace-finder"
      summary={t("routingWorkspace.chooseAnOfferFromThePrivateCatalog", {
        defaultValue: "Choose an offer from the private catalog",
      })}
    >
      <ErrorNotice error={error} />
      <fieldset disabled={busy}>
        <Select
          label={t("routingWorkspace.supplierCatalog", {
            defaultValue: "Supplier catalog",
          })}
          value={connection}
          options={connectionOptions(t)}
          change={(value) => {
            setConnection(value);
            setLibrary(null);
            setError(null);
          }}
        />
        <Text
          label={t("routingWorkspace.searchImportedProducts", {
            defaultValue: "Search imported products",
          })}
          value={query}
          maxLength={160}
          change={setQuery}
        />
        <Action onClick={() => void search()}>
          {t("routingWorkspace.searchCatalog", {
            defaultValue: "Search catalog",
          })}
        </Action>
        {busy && (
          <p role="status">
            {t("routingWorkspace.checkingImportedOffers", {
              defaultValue: "Checking imported offers…",
            })}
          </p>
        )}
        {library && (
          <ul className="routing-workspace-results">
            {library.items.flatMap((product) =>
              product.offers.map((offer) => {
                const exists = sources.some(
                  (source) =>
                    source.reference.connection === connection &&
                    source.reference.product_id === product.id &&
                    source.reference.offer_id === offer.id,
                );
                const claimed =
                  !!offer.pricing.shop_product_id &&
                  offer.pricing.shop_product_id !== id;
                return (
                  <li key={product.id + ":" + offer.id}>
                    <div>
                      <strong>
                        {product.name} · {offer.name}
                      </strong>
                      <span>
                        {offer.available
                          ? t("routingWorkspace.availableInThisImport", {
                              defaultValue: "Available in this import",
                            })
                          : t("routingWorkspace.unavailableInThisImport", {
                              defaultValue: "Unavailable in this import",
                            })}
                        {claimed
                          ? t("routingWorkspace.linkedElsewhere", {
                              defaultValue: " \u00b7 Linked to another product",
                            })
                          : ""}
                      </span>
                    </div>
                    <Action
                      disabled={exists || claimed}
                      onClick={() => void select(product.id, offer.id)}
                    >
                      {exists
                        ? t("routingWorkspace.alreadyAdded", {
                            defaultValue: "Already added",
                          })
                        : t("routingWorkspace.addForReview", {
                            defaultValue: "Add for review",
                          })}
                    </Action>
                  </li>
                );
              }),
            )}
          </ul>
        )}
        {library?.next && (
          <Action onClick={() => void search(library.next)}>
            {t("routingWorkspace.nextCatalogPage", {
              defaultValue: "Next catalog page",
            })}
          </Action>
        )}
        {library && !library.items.length && (
          <p>
            {t("routingWorkspace.noMatchingImportedOffers", {
              defaultValue: "No matching imported offers.",
            })}
          </p>
        )}
      </fieldset>
    </Disclosure>
  );
}
