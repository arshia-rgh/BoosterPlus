import { OwnConnectionNotice } from "../ui/connection-notice";
import { retryConnection } from "../ui/connection-notice-store";
import { localizedText } from "../i18n/message";
import type { Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import {
  DiscountBadges,
  DiscountRow,
  RowDiscountBadge,
  RowRequestBadge,
  SellerRequestBanner,
} from "../discounts/discount-row";
import {
  ListingReadiness,
  useSellingProgress,
  type ReadinessResource,
} from "../submissions/selling-progress";
import { Loading } from "../ui/loading";
import { AgreementTemplate } from "./agreement-template";
import { BuyerPriceInput } from "./commission-fields";
import { FieldValidation, ValidationSummary } from "../ui/form-validation";
import { useActionValidation } from "../ui/action-validation";
import { productIssues } from "./validation";
import { listingSkinCollection } from "./account-summary";
import SummaryFields from "./summary-fields";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  Link,
  useBlocker,
  useLocation,
  useParams,
  useSearchParams,
  type Location,
} from "../portal-router";
import {
  Action,
  Check,
  ErrorNotice,
  NumberInput,
  Select,
  Text,
} from "../catalog/controls";
import { relatedRecord } from "../payments/finance-context";
import { AuthorizedIdentity } from "../identity/frame";
import { sessionEventMatches } from "../identity/portal";
import { denied } from "../support/chat-state";
import { RecordShell } from "../ui/record-shell";
import "../orders/admin-workspace.css";
import { StatusBadge } from "../ui/primitives";
import { DataTable, TablePagination, type Column } from "../ui/data-table";
import {
  CreatePlayoraListing,
  OwnershipChip,
  OwnershipPanel,
  saleOutcome,
  sourceLabel,
} from "./ownership";
import { errorMessage, post } from "../identity/api";
import ListingPreview from "./listing-preview";
import { useResource } from "../orders/resource";
import { submissionSchema } from "../submissions/model";
import { z } from "../validation";
import { slotMediaSchema } from "../media/video-model";
import { useMediaActivity } from "../media/slot";
import { ListingMediaEditor } from "./listing-media";
import { tabRow } from "../ui/primitives/tabs";
import {
  inventorySchema,
  listingSchema,
  type Listing,
  type Product,
} from "./model";

/** The submission read also carries the seller's slot uploads (MEDIA202). */
const sellerSubmissionSchema = submissionSchema.extend({
  media: z.array(slotMediaSchema).default([]),
});
type SellerSubmission = z.infer<typeof sellerSubmissionSchema>;
const textFields = [
  ["title", "Public account title"],
  ["description", "Public account description"],
  ["region", "Public region"],
  ["rank", "Public rank"],
  ["sale_terms", "Buyer sale terms"],
  ["transfer_requirements", "Buyer transfer requirements"],
  ["dispute_terms", "Buyer dispute terms"],
  ["acknowledgement_terms", "Buyer acknowledgement terms"],
] as const;
function productText(product: Product, key: (typeof textFields)[number][0]) {
  switch (key) {
    case "title":
      return product.title;
    case "description":
      return product.description;
    case "region":
      return product.region;
    case "rank":
      return product.rank;
    case "sale_terms":
      return product.sale_terms;
    case "transfer_requirements":
      return product.transfer_requirements;
    case "dispute_terms":
      return product.dispute_terms;
    case "acknowledgement_terms":
      return product.acknowledgement_terms;
  }
}
type EditorProps = {
  row: Listing;
  changed: () => void;
  back: string;
  loading: boolean;
  suspended: boolean;
};
// Seller rows read their submission and selling progress; PLAYORA-created rows
// have neither, so their readiness comes from the listing itself.
function SellerEditor(props: EditorProps) {
  const submission = useResource(
    `/admin/submissions/${props.row.submission_id}`,
    sellerSubmissionSchema,
  );
  const progress = useSellingProgress(
    props.row.submission_id,
    true,
    props.row.version,
  );
  return <Editor {...props} submission={submission} progress={progress} />;
}
function PlayoraEditor(props: EditorProps) {
  const progress: ReadinessResource = {
    data: {
      blockers: props.row.blockers ?? [],
      listing_id: props.row.id,
      listing_state: props.row.state,
    },
    error: null,
    loading: props.loading,
    reload: props.changed,
  };
  return <Editor {...props} submission={null} progress={progress} />;
}
function Editor({
  row,
  changed,
  back,
  loading,
  suspended,
  submission,
  progress,
}: EditorProps & {
  submission: ReturnType<typeof useResource<SellerSubmission>> | null;
  progress: ReadinessResource;
}) {
  const { t } = useI18n("resale");
  const owned = row.origin === "playora",
    playoraOwned = row.ownership === "playora";
  const [product, setProduct] = useState(row.draft),
    [reviewed, setReviewed] = useState(false),
    [baseVersion, setBaseVersion] = useState(row.version),
    [dirty, setDirty] = useState(false),
    [preview, setPreview] = useState(false),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false),
    [action, setAction] = useState(""),
    [published, setPublished] = useState(false);
  const publishedNotice = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (published) publishedNotice.current?.focus();
  }, [published]);
  const [params, setParams] = useSearchParams();
  const location: Location<unknown> = useLocation();
  const validation = useActionValidation((target) => {
    const section = target.closest<HTMLElement>("[data-editor-section]")
      ?.dataset.editorSection;
    if (section && params.get("section") !== section) {
      setParams(
        (next) => {
          next.set("section", section);
          return next;
        },
        {
          replace: true,
          preventScrollReset: true,
          state: location.state,
        },
      );
    }
  });
  const lock = useRef(false);
  const leavePrompt = useRef<HTMLElement>(null);
  // Listing media uploads keep running across sections; leaving stops them.
  const media = useMediaActivity({ guardUnload: true });
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (dirty || busy || media.sending) &&
      currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (!dirty && !busy) return;
    const prevent = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", prevent);
    return () => {
      window.removeEventListener("beforeunload", prevent);
    };
  }, [dirty, busy]);
  useEffect(() => {
    if (blocker.state === "blocked") {
      leavePrompt.current?.focus();
      leavePrompt.current?.scrollIntoView({ block: "center" });
    }
  }, [blocker.state]);
  const stale = row.version > baseVersion;
  function reset(current: Listing) {
    setProduct(current.draft);
    setBaseVersion(current.version);
    setDirty(false);
    setReviewed(false);
    setPreview(false);
    setError(null);
    validation.clear();
  }
  if (stale && !dirty && !busy) reset(row);
  const updateMedia = useCallback((change: (p: Product) => Product) => {
    setProduct(change);
    setReviewed(false);
    setPreview(false);
    setDirty(true);
  }, []);
  function mediaIssues() {
    const busyKey = [...media.activity].find(
      ([, activity]) => activity === "sending" || activity === "checking",
    )?.[0];
    if (!busyKey) return [];
    return [
      {
        path: busyKey.startsWith("video")
          ? "product.video_id"
          : busyKey.startsWith("thumbnail")
            ? "product.thumbnail_id"
            : "product.picture_ids",
        message: localizedText("resale:inventory.waitForUploadsToFinish", {
          defaultValue: "Wait for uploads to finish.",
        }),
      },
    ];
  }
  function edit<K extends keyof Product>(key: K, value: Product[K]) {
    setProduct((p) => ({ ...p, [key]: value }));
    setReviewed(false);
    setPreview(false);
    setDirty(true);
  }
  const listingProduct = product.skin_collection
    ? {
        ...product,
        skin_collection: listingSkinCollection(product.skin_collection),
      }
    : product;
  async function act(action: string) {
    if (lock.current || stale || loading || suspended) return;
    if (
      action !== "withdraw" &&
      !validation.check([
        ...productIssues(listingProduct, action === "publish", localizedText),
        ...(action === "publish" ? mediaIssues() : []),
      ])
    )
      return;
    lock.current = true;
    setBusy(true);
    setAction(action);
    setError(null);
    const first = row.release_id === "";
    try {
      const saved = await post(
        `/admin/account-listings/${row.id}/${action}`,
        {
          version: baseVersion,
          product: listingProduct,
          public_reviewed: reviewed,
        },
        listingSchema,
      );
      reset(saved);
      setPublished(action === "publish" && first);
      changed();
      progress.reload();
    } catch (cause) {
      validation.server(cause);
      setError(cause);
    } finally {
      lock.current = false;
      setBusy(false);
      setAction("");
    }
  }
  return (
    <FieldValidation value={validation.validation}>
      <div className="admin-order-workspace ownership-record">
        {blocker.state === "blocked" && (
          <section
            ref={leavePrompt}
            tabIndex={-1}
            role="alert"
            aria-label={t("inventory.unsavedListingChanges", {
              defaultValue: "Unsaved listing changes",
            })}
          >
            <h2>
              {t("inventory.keepYourListingDraft", {
                defaultValue: "Keep your listing draft?",
              })}
            </h2>
            <p>
              {t("inventory.leavingThisAccountListingDiscardsUnsavedEdits", {
                defaultValue:
                  "Leaving this account listing discards unsaved edits. Local listing sections preserve your draft.",
              })}
            </p>
            <Action
              onClick={() => {
                blocker.reset();
              }}
            >
              {t("inventory.stayWithThisDraft", {
                defaultValue: "Stay with this draft",
              })}
            </Action>
            <Action
              variant="destructive"
              disabled={busy}
              onClick={() => {
                blocker.proceed();
              }}
            >
              {t("inventory.discardDraftAndLeave", {
                defaultValue: "Discard draft and leave",
              })}
            </Action>
          </section>
        )}
        <RecordShell
          id={row.id}
          title={t("inventory.accountListing", {
            defaultValue: "Account listing",
          })}
          compactReference
          workspace="Admin workspace"
          stickyStatus={statusLabel(row.state, t)}
          back={{
            to: back,
            state: location.state,
            label:
              !owned && back.startsWith("/admin/submissions/")
                ? t("inventory.accountSale", { defaultValue: "Account sale" })
                : t("inventory.accountInventory", {
                    defaultValue: "Account inventory",
                  }),
          }}
          sections={[
            {
              id: "details",
              label: t("inventory.listingDetails", {
                defaultValue: "Listing details",
              }),
            },
            {
              id: "images",
              label: t("inventory.listingMedia", {
                defaultValue: "Listing media",
              }),
            },
            {
              id: "terms",
              label: t("inventory.buyerTerms", { defaultValue: "Buyer terms" }),
            },
            {
              id: "publication",
              label: t("inventory.previewPublication", {
                defaultValue: "Preview & publication",
              }),
            },
          ]}
          status={
            <>
              <strong>
                {row.draft.title ||
                  t("inventory.untitledAccount", {
                    defaultValue: "Untitled account",
                  })}
              </strong>
              <span>{row.game}</span>
              <OwnershipChip row={row} />
              <StatusBadge tone={statusTone(row.state)}>
                {statusLabel(row.state, t)}
              </StatusBadge>
              <Action variant="secondary" disabled={loading} onClick={changed}>
                {t("inventory.refreshInventoryItem", {
                  defaultValue: "Refresh inventory item",
                })}
              </Action>
            </>
          }
        >
          {(section) => (
            <>
              <OwnershipPanel row={row} />
              {!owned && (
                <Link
                  to={`/admin/submissions/${row.submission_id}?section=agreement`}
                  state={{
                    inventorySearch:
                      typeof location.state === "object" &&
                      location.state !== null &&
                      "inventorySearch" in location.state &&
                      typeof location.state.inventorySearch === "string"
                        ? location.state.inventorySearch.slice(0, 2048)
                        : undefined,
                    inventoryID: row.id,
                    inventorySection:
                      new URLSearchParams(location.search).get("section") ??
                      "details",
                  }}
                >
                  {t("inventory.sellerAgreementAndSaleProgress", {
                    defaultValue: "Seller agreement and sale progress",
                  })}
                </Link>
              )}
              <ErrorNotice error={error} hideIssues />
              <ValidationSummary
                issues={validation.validation.issues}
                fields={validation.validation.fields}
              />
              {stale && dirty && (
                <section role="alert">
                  <p>
                    {t("inventory.thisListingChangedYourDraftIsRetained", {
                      defaultValue:
                        "This listing changed. Your draft is retained, but you must load the current version before saving or publishing.",
                    })}
                  </p>
                  <Action
                    onClick={() => {
                      reset(row);
                    }}
                  >
                    {t("inventory.discardDraftAndLoadCurrentListing", {
                      defaultValue: "Discard draft and load current listing",
                    })}
                  </Action>
                </section>
              )}
              <fieldset
                className="account-listing-editor"
                disabled={
                  busy ||
                  loading ||
                  suspended ||
                  stale ||
                  ["reserved", "sold"].includes(row.state)
                }
              >
                <legend>
                  {t("inventory.accountListingEditor", {
                    defaultValue: "Account listing editor",
                  })}
                </legend>
                <div
                  hidden={section !== "details"}
                  data-editor-section="details"
                >
                  {!product.commission && product.amount_minor !== "" && (
                    <p>
                      {t("inventory.thisSavedListingUsesItsEarlierPrice", {
                        defaultValue:
                          "This saved listing uses its earlier price. Enter an explicit base below to apply the new 5% buyer commission on its next release. Existing orders keep their agreed total.",
                      })}
                    </p>
                  )}
                  <BuyerPriceInput
                    key={baseVersion}
                    consignment={row.origin === "consignment"}
                    price={product.commission}
                    change={(commission) => {
                      setProduct((p) => ({
                        ...p,
                        commission,
                        currency: "USD",
                        amount_minor: commission.total_minor,
                      }));
                      setDirty(true);
                      setReviewed(false);
                      setPreview(false);
                    }}
                  />
                  {playoraOwned ? (
                    <DiscountRow
                      kind="account_listing"
                      itemRef={row.id}
                      label={t("inventory.theListing", {
                        defaultValue: "the listing",
                      })}
                    />
                  ) : (
                    <SellerRequestBanner listingId={row.id} />
                  )}
                </div>
                {textFields.map(([key, label]) => (
                  <div
                    key={key}
                    data-editor-section={
                      [
                        "title",
                        "description",
                        "region",
                        "rank",
                        "currency",
                        "amount_minor",
                      ].includes(key)
                        ? "details"
                        : "terms"
                    }
                    hidden={
                      section !==
                      ([
                        "title",
                        "description",
                        "region",
                        "rank",
                        "currency",
                        "amount_minor",
                      ].includes(key)
                        ? "details"
                        : "terms")
                    }
                  >
                    <Text
                      name={`product.${key}`}
                      label={t(`inventoryFields.${key}`, {
                        defaultValue: label,
                      })}
                      value={productText(product, key)}
                      change={(v) => {
                        edit(key, v);
                      }}
                      multiline={[
                        "description",
                        "sale_terms",
                        "transfer_requirements",
                        "dispute_terms",
                        "acknowledgement_terms",
                      ].includes(key)}
                    />
                  </div>
                ))}
                <div
                  hidden={section !== "details"}
                  data-editor-section="details"
                >
                  <SummaryFields
                    staff={owned}
                    product={product}
                    submission={submission?.data ?? undefined}
                    change={(next) => {
                      setProduct(next);
                      setDirty(true);
                      setReviewed(false);
                      setPreview(false);
                    }}
                  />
                </div>
                <div hidden={section !== "terms"} data-editor-section="terms">
                  <AgreementTemplate
                    label={t("inventory.replaceWithApprovedBuyerTerms", {
                      defaultValue: "Replace with approved buyer terms",
                    })}
                    apply={(defaults) => {
                      setProduct((p) => ({
                        ...p,
                        sale_terms: defaults.buyer.sale_terms,
                        transfer_requirements:
                          defaults.buyer.transfer_requirements,
                        dispute_terms: defaults.buyer.dispute_terms,
                        acknowledgement_terms:
                          defaults.buyer.acknowledgement_terms,
                        dispute_hours: 168,
                      }));
                      setDirty(true);
                      setReviewed(false);
                      setPreview(false);
                    }}
                  />
                  <NumberInput
                    name="product.dispute_hours"
                    label={t("inventory.initialBuyerInspectionHours", {
                      defaultValue: "Initial buyer inspection hours",
                    })}
                    value={product.dispute_hours}
                    change={(v) => {
                      edit("dispute_hours", v);
                    }}
                  />
                  <NumberInput
                    name="product.delivery_min_hours"
                    label={t("inventory.earliestDeliveryHours", {
                      defaultValue: "Earliest delivery hours",
                    })}
                    value={product.delivery_min_hours}
                    change={(v) => {
                      edit("delivery_min_hours", v);
                    }}
                  />
                  <NumberInput
                    name="product.delivery_max_hours"
                    label={t("inventory.latestDeliveryHours", {
                      defaultValue: "Latest delivery hours",
                    })}
                    value={product.delivery_max_hours}
                    change={(v) => {
                      edit("delivery_max_hours", v);
                    }}
                  />
                </div>
                <div
                  hidden={section !== "details"}
                  data-editor-section="details"
                >
                  <h2 className="section-heading">
                    {t("inventory.publicAccountCharacteristics", {
                      defaultValue: "Public account characteristics",
                    })}
                  </h2>
                  {product.attributes.map((item, index) => (
                    <fieldset key={index}>
                      <legend>
                        {t("inventory.characteristic", {
                          defaultValue: "Characteristic {{value}}",
                          value: index + 1,
                        })}
                      </legend>
                      <Text
                        name={`product.attributes.${String(index)}.label`}
                        label={t("inventory.characteristicName", {
                          defaultValue: "Characteristic {{value}} name",
                          value: String(index + 1),
                        })}
                        value={item.label}
                        change={(v) => {
                          edit(
                            "attributes",
                            product.attributes.map((a, i) =>
                              i === index ? { ...a, label: v } : a,
                            ),
                          );
                        }}
                      />
                      <Text
                        name={`product.attributes.${String(index)}.value`}
                        label={t("inventory.characteristicValue", {
                          defaultValue: "Characteristic {{value}} value",
                          value: String(index + 1),
                        })}
                        value={item.value}
                        change={(v) => {
                          edit(
                            "attributes",
                            product.attributes.map((a, i) =>
                              i === index ? { ...a, value: v } : a,
                            ),
                          );
                        }}
                      />
                      <Action
                        // Round 14 (S3): removing is not a primary; a row
                        // removal is a quiet secondary (#695).
                        variant="secondary"
                        onClick={() => {
                          edit(
                            "attributes",
                            product.attributes.filter((_, i) => i !== index),
                          );
                        }}
                      >
                        {t("inventory.removeCharacteristic", {
                          defaultValue: "Remove characteristic {{value}}",
                          value: index + 1,
                        })}
                      </Action>
                    </fieldset>
                  ))}
                  <Action
                    variant="secondary"
                    disabled={product.attributes.length >= 30}
                    onClick={() => {
                      edit("attributes", [
                        ...product.attributes,
                        { label: "", value: "" },
                      ]);
                    }}
                  >
                    {t("inventory.addAccountCharacteristic", {
                      defaultValue: "Add account characteristic",
                    })}
                  </Action>
                </div>
                <div hidden={section !== "images"} data-editor-section="images">
                  <ListingMediaEditor
                    listingId={row.id}
                    product={product}
                    update={updateMedia}
                    video={row.video}
                    owned={owned}
                    visible={section === "images"}
                    report={media.report}
                    seller={
                      submission
                        ? {
                            media: submission.data?.media ?? [],
                            error: submission.error,
                            reload: submission.reload,
                          }
                        : undefined
                    }
                  />
                </div>
                <div hidden={section !== "publication"}>
                  <h2 className="section-heading">
                    {t("inventory.previewPublication", {
                      defaultValue: "Preview & publication",
                    })}
                  </h2>
                  <ListingReadiness
                    owned={owned}
                    resource={progress}
                    submissionID={row.submission_id}
                    dirty={dirty}
                    reviewed={reviewed}
                    preview={preview}
                  />
                  {progress.data?.listing_state === "published" &&
                    !published && (
                      <p role="status">
                        {t(
                          "inventory.thisAccountIsLivePublishingAgainReplaces",
                          {
                            defaultValue:
                              "This account is live. Publishing again replaces its public version; existing orders keep their accepted terms.",
                          },
                        )}
                      </p>
                    )}
                  {progress.data?.listing_state === "withdrawn" && (
                    <p role="status">
                      {t("inventory.thisListingIsPausedCompleteTheSteps", {
                        defaultValue:
                          "This listing is paused. Complete the steps below to publish it again.",
                      })}
                    </p>
                  )}
                  <p>
                    {t(
                      "inventory.previewTheSavedListingBeforePublishingDraft",
                      {
                        defaultValue:
                          "Preview the saved listing before publishing. Draft changes are private until publication.",
                      },
                    )}
                  </p>
                  {published && (
                    <p
                      role="status"
                      tabIndex={-1}
                      ref={publishedNotice}
                      className="ownership-success"
                    >
                      {t("inventory.publishedBuyersCanNowFindThisAccount", {
                        defaultValue:
                          "Published. Buyers can now find this account on the {{game}} Accounts page.",
                        game: row.game,
                      })}
                    </p>
                  )}
                  <Check
                    label={
                      playoraOwned
                        ? t("inventory.confirmOwned", {
                            defaultValue:
                              "I confirm PLAYORA owns this account, and I reviewed every public field and image and removed private information.",
                          })
                        : t("inventory.confirmSeller", {
                            defaultValue:
                              "I reviewed every public field and selected image, with permission to publish, and removed private information",
                          })
                    }
                    value={reviewed}
                    change={setReviewed}
                  />
                  <Action
                    onClick={() => {
                      setPreview((v) => !v);
                    }}
                  >
                    {t("inventory.listingPreview", {
                      defaultValue: "{{value}} listing preview",
                      value: preview
                        ? t("inventory.hide", { defaultValue: "Hide" })
                        : t("inventory.show", { defaultValue: "Show" }),
                    })}
                  </Action>
                  <Action
                    // A clean form's next step is publishing (#636).
                    variant={dirty ? "secondary" : "primary"}
                    disabled={
                      !reviewed ||
                      dirty ||
                      !preview ||
                      progress.loading ||
                      !!progress.error ||
                      !progress.data ||
                      progress.data.blockers.some((code) =>
                        ["seller_payment", "game_unavailable"].includes(code),
                      )
                    }
                    onClick={() => void act("publish")}
                  >
                    {busy && action === "publish"
                      ? t("inventory.publishing", {
                          defaultValue: "Publishing…",
                        })
                      : t("inventory.publishAccountListing", {
                          defaultValue: "Publish account listing",
                        })}
                  </Action>
                  {row.state === "published" && (
                    <Action onClick={() => void act("withdraw")}>
                      {t("inventory.pausePublicListing", {
                        defaultValue: "Pause public listing",
                      })}
                    </Action>
                  )}
                </div>
                {section !== "publication" && (
                  <Link
                    className="button secondary compact"
                    to={`?section=${section === "details" ? "images" : section === "images" ? "terms" : "publication"}`}
                    state={location.state}
                    preventScrollReset
                  >
                    {section === "details"
                      ? t("inventory.continueMedia", {
                          defaultValue: "Continue to listing media",
                        })
                      : section === "images"
                        ? t("inventory.continueTerms", {
                            defaultValue: "Continue to buyer terms",
                          })
                        : t("inventory.continuePublication", {
                            defaultValue: "Continue to preview & publication",
                          })}
                  </Link>
                )}
                <Action
                  variant={
                    section === "publication" && !dirty
                      ? "secondary"
                      : "primary"
                  }
                  disabled={!dirty}
                  onClick={() => void act("save")}
                >
                  {t("inventory.saveAccountListing", {
                    defaultValue: "Save account listing",
                  })}
                </Action>
                {dirty && (
                  <p role="status">
                    {t("inventory.youHaveUnsavedChangesSaveThemBefore", {
                      defaultValue:
                        "You have unsaved changes. Save them before publication.",
                    })}
                  </p>
                )}
              </fieldset>
              {section === "publication" && preview && (
                <ListingPreview
                  key={JSON.stringify([
                    product.media_ids,
                    product.cover_media_id,
                    product.thumbnail_id,
                    product.picture_ids,
                    product.video_id,
                  ])}
                  artwork={owned}
                  videoDurationMs={
                    row.video?.id === product.video_id
                      ? (row.video?.duration_ms ?? 0)
                      : 0
                  }
                  listing={{
                    id: row.id,
                    release_id: row.release_id,
                    game: row.game,
                    slug: row.slug,
                    state: row.state,
                    product: listingProduct,
                    images: [],
                  }}
                />
              )}
              {["reserved", "sold"].includes(row.state) && (
                <p>
                  {t("inventory.reservedOrPaidInventoryIsLockedHandle", {
                    defaultValue:
                      "Reserved or paid inventory is locked. Handle payment or delivery issues through the buyer order and its service case.",
                  })}
                </p>
              )}
            </>
          )}
        </RecordShell>
      </div>
    </FieldValidation>
  );
}
function InventorySession() {
  const { t } = useI18n("resale");
  const { id = "" } = useParams();
  const location: Location<unknown> = useLocation();
  const identity = useContext(AuthorizedIdentity);
  const resource = useResource(
    `/admin/account-listings/${encodeURIComponent(id)}`,
    listingSchema,
  );
  const [saved, setSaved] = useState<Listing | null>(null),
    [interrupted, setInterrupted] = useState(false),
    [checking, setChecking] = useState(false);
  const wrong =
    !!identity &&
    (identity.session.portal !== "admin" ||
      !identity.session.user ||
      identity.session.mfa_required ||
      !identity.session.capabilities.includes("admin"));
  const lost = wrong || interrupted || denied(resource.error);
  if (lost && saved) setSaved(null);
  else if (!lost && !checking && resource.data && saved !== resource.data)
    setSaved(resource.data);
  const reloadResource = resource.reload;
  const reload = useCallback(() => {
    if (lost) setChecking(true);
    setInterrupted(false);
    reloadResource();
  }, [lost, reloadResource]);
  useEffect(() => {
    const change = (event: Event) => {
      if (sessionEventMatches(event, "admin")) setInterrupted(true);
    };
    window.addEventListener("boosterplus:session-changed", change);
    return () => {
      window.removeEventListener("boosterplus:session-changed", change);
    };
  }, []);
  const back =
    relatedRecord(location.state, "submissionID") ??
    "/admin/accounts" +
      (typeof location.state === "object" &&
      location.state !== null &&
      "inventorySearch" in location.state &&
      typeof location.state.inventorySearch === "string" &&
      location.state.inventorySearch.length < 2048
        ? "?" + new URLSearchParams(location.state.inventorySearch).toString()
        : "");
  if (checking && resource.loading)
    return (
      <Loading
        compact
        label={t("inventory.checkingInventoryAccess", {
          defaultValue: "Checking inventory access…",
        })}
      />
    );
  if (checking && !resource.loading) setChecking(false);
  if (lost)
    return (
      <section role="alert">
        <p>
          {t("inventory.inventoryAccessChangedPrivateDetailsAndUnsaved", {
            defaultValue:
              "Inventory access changed. Private details and unsaved drafts have been cleared.",
          })}
        </p>
        <Link to="/admin/login">
          {t("inventory.adminSignIn", { defaultValue: "Admin sign-in" })}
        </Link>
        <Action disabled={resource.loading} onClick={reload}>
          {t("inventory.checkInventoryAccess", {
            defaultValue: "Check inventory access",
          })}
        </Action>
      </section>
    );
  const row = resource.data ?? saved;
  const suspended = !!resource.error;
  return (
    <>
      <ErrorNotice error={resource.error} />
      {resource.loading && (
        <p role="status">
          {t("inventory.checkingCurrentInventory", {
            defaultValue: "Checking current inventory…",
          })}
        </p>
      )}
      {suspended && (
        <section>
          <p>
            <OwnConnectionNotice>
              {t("inventory.theListingIsHiddenWhileTheConnection", {
                defaultValue:
                  "The listing is hidden while the connection is unavailable. Ordinary drafts stay in this tab.",
              })}
            </OwnConnectionNotice>
          </p>
          <Action
            disabled={resource.loading}
            onClick={() => {
              retryConnection();
              reload();
            }}
          >
            {t("inventory.retryInventory", { defaultValue: "Retry inventory" })}
          </Action>
        </section>
      )}
      {row && (
        <div hidden={suspended}>
          <EditorFor
            row={row}
            changed={reload}
            back={back}
            loading={resource.loading}
            suspended={suspended}
          />
        </div>
      )}
    </>
  );
}
function EditorFor(props: EditorProps) {
  return props.row.origin === "playora" ? (
    <PlayoraEditor {...props} />
  ) : (
    <SellerEditor {...props} />
  );
}
export function InventoryDetail() {
  const { id } = useParams();
  return <InventorySession key={id} />;
}
const statusOptions = [
  ["", "All statuses"],
  ["draft", "Draft"],
  ["published", "Published"],
  ["reserved", "Reserved"],
  ["sold", "Sold"],
  ["withdrawn", "Paused"],
] as const;
const statusLabel = (state: string, t?: Translator) => {
  const label =
    statusOptions.find(([key]) => key === state)?.[1] ?? "Needs review";
  const key = statusOptions.some(([key]) => key === state)
    ? state || "all"
    : "unknown";
  return t
    ? t(`resale:inventoryStates.${key}`, { defaultValue: label })
    : label;
};
const statusTone = (state: string) =>
  state === "published"
    ? "positive"
    : state === "reserved"
      ? "warning"
      : state === "sold"
        ? "info"
        : "neutral";
const owners = [
  ["", "All", "listings"],
  ["playora", "PLAYORA-owned", "PLAYORA-owned listings"],
  ["consignment", "Seller consignment", "seller consignment listings"],
] as const;
/**
 * The page's primary action (04 §14.1): opens the create panel by URL so
 * the header and the list share one state. Disabled while it is open.
 */
export function AddPlayoraAccountLink() {
  const { t } = useI18n("resale");
  const [params] = useSearchParams();
  const open = params.get("new") === "1";
  const next = new URLSearchParams(params);
  next.set("new", "1");
  return (
    <Link
      id="account-inventory-add"
      className="ui-button"
      data-edit-entry
      to={{ pathname: "/admin/accounts", search: `?${next.toString()}` }}
      aria-disabled={open || undefined}
      preventScrollReset
      onClick={(event) => {
        if (open) event.preventDefault();
      }}
    >
      {t("inventory.addAPLAYORAAccount", {
        defaultValue: "Add a PLAYORA account",
      })}
    </Link>
  );
}
export function AccountInventory() {
  const { t, locale, formatMinor } = useI18n("resale");
  const [params, setParams] = useSearchParams();
  const rawOwner = params.get("owner") ?? "",
    owner =
      rawOwner === "playora" || rawOwner === "consignment" ? rawOwner : "",
    state = statusOptions.some(([key]) => key === params.get("state"))
      ? (params.get("state") ?? "")
      : "",
    after = params.get("after") ?? "";
  const creating = params.get("new") === "1";
  useEffect(() => {
    // Unknown ownership values fall back to All without adding history.
    if (rawOwner && !owner) {
      setParams(
        (next) => {
          next.delete("owner");
          return next;
        },
        { replace: true },
      );
    }
  }, [rawOwner, owner, params, setParams]);
  const query = (changes: Record<string, string>, base = params) => {
    const next = new URLSearchParams(base);
    for (const [key, value] of Object.entries({ ...changes })) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    // A new filter starts at page 1 (TablePagination's trail goes too).
    if (!next.has("after")) {
      next.delete("offset");
      next.delete("pages");
    }
    return next;
  };
  const setState = (value: string) => {
    setParams((previous) => query({ state: value, after: "" }, previous), {
      preventScrollReset: true,
    });
  };
  const ownership =
    owner === "playora" ? "playora" : owner === "consignment" ? "seller" : "";
  const resource = useResource(
    `/admin/account-listings?state=${encodeURIComponent(state)}&ownership=${ownership}&after=${encodeURIComponent(after)}`,
    inventorySchema,
  );
  const counts = resource.data?.counts;
  const count = (key: string) =>
    !counts
      ? undefined
      : key === "playora"
        ? counts.playora
        : key === "consignment"
          ? counts.seller
          : counts.playora + counts.seller;
  const current = owners.find(([key]) => key === owner) ?? owners[0];
  const shown = count(owner);
  // The record returns here without the open create panel.
  const returnSearch = (() => {
    const next = new URLSearchParams(params);
    next.delete("new");
    return next.toString();
  })();
  const emptyMessage = after
    ? t("inventory.noMoreInventoryInThisView", {
        defaultValue: "No more inventory in this view.",
      })
    : state
      ? t("inventory.noAre", {
          defaultValue: "No {{value}} are {{value1}}.",
          value: t(`inventoryOwnerDescriptions.${current[0] || "all"}`, {
            defaultValue: current[2],
          }),
          value1:
            locale === "en"
              ? statusLabel(state, t).toLowerCase()
              : statusLabel(state, t),
        })
      : owner === "playora"
        ? t("inventory.noPLAYORAOwnedListingsYetAddOneOr", {
            defaultValue:
              "No PLAYORA-owned listings yet. Add one, or accept a buy-before-resale seller offer.",
          })
        : owner === "consignment"
          ? t("inventory.noSellerConsignmentListingsYetTheyAppear", {
              defaultValue:
                "No seller consignment listings yet. They appear when a seller accepts a consignment offer.",
            })
          : t("inventory.noAccountListingsYet", {
              defaultValue: "No account listings yet.",
            });
  const columns: Column<Listing>[] = [
    {
      key: "title",
      header: t("inventory.account", { defaultValue: "Account" }),
      cell: (row) =>
        row.draft.title ||
        t("inventory.untitledReviewedAccount", {
          defaultValue: "Untitled reviewed account",
        }),
      sortValue: (row) => row.draft.title,
    },
    {
      key: "state",
      header: t("inventory.status", { defaultValue: "Status" }),
      cell: (row) => (
        <StatusBadge tone={statusTone(row.state)}>
          {statusLabel(row.state, t)}
        </StatusBadge>
      ),
      sortValue: (row) => row.state,
    },
    {
      key: "game",
      header: t("inventory.game", { defaultValue: "Game" }),
      cell: (row) => row.game,
      sortValue: (row) => row.game,
    },
    {
      key: "ownership",
      header: t("inventory.ownership", { defaultValue: "Ownership" }),
      cell: (row) => (
        <span className="account-inventory-meta">
          <OwnershipChip row={row} />
          <span>{sourceLabel(row.origin, t)}</span>
        </span>
      ),
    },
    {
      key: "outcome",
      header: t("inventory.onSale", { defaultValue: "On sale" }),
      cell: (row) => (
        <span className="account-inventory-outcome">
          {t("inventory.onSale2", {
            defaultValue: "On sale: {{value}}{{value1}}",
            value:
              locale === "en"
                ? saleOutcome(row.origin, t).charAt(0).toLowerCase() +
                  saleOutcome(row.origin, t).slice(1)
                : saleOutcome(row.origin, t),
            value1:
              row.origin === "buy_first" &&
              row.seller_payout_confirmed === false
                ? t("inventory.sellerPayoutNotConfirmed", {
                    defaultValue: " Seller payout not confirmed yet.",
                  })
                : "",
          })}
        </span>
      ),
    },
    {
      key: "price",
      header: t("inventory.buyerPays", { defaultValue: "Buyer pays" }),
      numeric: true,
      cell: (row) =>
        /^[1-9][0-9]{0,11}$/.test(row.draft.amount_minor) ? (
          <span className="account-inventory-price">
            {/* AB2 (D1): the label stays neutral. Round 29: from 1280 the
                column header says it, so it is for screen readers only. */}
            <span className="account-inventory-price-label">
              {t("inventory.buyerPays", { defaultValue: "Buyer pays" })}{" "}
            </span>
            <span className="money">
              {row.draft.currency} {formatMinor(row.draft.amount_minor)}
            </span>
          </span>
        ) : (
          <span className="data-table-quiet">
            {t("inventory.priceNotSet", { defaultValue: "Price not set" })}
          </span>
        ),
      sortValue: (row) =>
        /^[1-9][0-9]{0,11}$/.test(row.draft.amount_minor)
          ? Number(row.draft.amount_minor)
          : 0,
    },
    {
      key: "discount",
      header: t("inventory.discount", { defaultValue: "Discount" }),
      cell: (row) =>
        row.ownership === "playora" ? (
          <RowDiscountBadge
            kind="account_listing"
            itemRef={row.id}
            enabled={row.state === "published"}
          />
        ) : (
          <RowRequestBadge listingId={row.id} />
        ),
    },
  ];
  return (
    <section className="account-inventory">
      <p className="account-inventory-intro">
        {t("inventory.pLAYORAOwnedAccountsAreSoldForPLAYORASeller", {
          defaultValue:
            "PLAYORA-owned accounts are sold for PLAYORA. Seller consignment accounts are sold for their seller.",
        })}
      </p>
      {/* Submissions is its own sidebar module (03 §2.5); no duplicate. */}
      {creating && (
        // R-088: no create panel on a phone, even from a ?new=1 link.
        <div data-edit-entry>
          <CreatePlayoraListing
            search={returnSearch}
            close={() => {
              setParams((previous) => query({ new: "" }, previous), {
                preventScrollReset: true,
              });
              requestAnimationFrame(() =>
                document.getElementById("account-inventory-add")?.focus(),
              );
            }}
          />
        </div>
      )}
      <div className="account-inventory-filters">
        {/* Ownership views are tabs (§6.5, 04 §14.2): an underline on the
            current view, never a filled pill. */}
        <div
          ref={tabRow}
          className="admin-view-nav ownership-filter"
          role="group"
          aria-label={t("inventory.ownership", { defaultValue: "Ownership" })}
        >
          {owners.map(([key, englishLabel]) => (
            <Link
              key={key}
              to={`?${query({ owner: key, after: "" }).toString()}`}
              aria-current={owner === key ? "true" : undefined}
              preventScrollReset
            >
              {t(`inventoryOwners.${key || "all"}`, {
                defaultValue: englishLabel,
              })}
              {count(key) !== undefined && (
                <span className="count">{count(key)}</span>
              )}
            </Link>
          ))}
        </div>
        <div className="account-inventory-tools">
          <div className="account-inventory-status">
            <Select
              label={t("inventory.status", { defaultValue: "Status" })}
              value={state}
              change={setState}
              options={statusOptions.map(([key]) => [key, statusLabel(key, t)])}
            />
          </div>
          <Action variant="secondary" onClick={resource.reload}>
            {t("inventory.refreshInventory", {
              defaultValue: "Refresh inventory",
            })}
          </Action>
        </div>
      </div>
      <p role="status" className="sr-only">
        {resource.loading
          ? ""
          : shown !== undefined
            ? t("inventory.showing", {
                defaultValue: "Showing {{value}} {{value1}}.",
                value: String(shown),
                value1: shown === 1 ? current[2].replace(/s$/, "") : current[2],
              })
            : t("inventory.inventoryUpdated", {
                defaultValue: "Inventory updated.",
              })}
      </p>
      <DiscountBadges category="accounts" requests>
        <DataTable<Listing>
          id="admin-account-inventory"
          label={t("inventory.accountInventory", {
            defaultValue: "Account inventory",
          })}
          columns={columns}
          rows={resource.data?.items ?? null}
          loading={resource.loading}
          error={
            resource.error
              ? t("inventory.yourFiltersAreKept", {
                  defaultValue: "Your filters are kept. {{value}}",
                  value: errorMessage(resource.error, t),
                })
              : null
          }
          onRetry={resource.reload}
          rowKey={(row) => row.id}
          rowName={(row) =>
            row.draft.title ||
            t("inventory.untitledReviewedAccount", {
              defaultValue: "Untitled reviewed account",
            })
          }
          rowData={(row) => ({ "data-listing": row.id })}
          rowLink={(row) => ({
            to: `/admin/accounts/${row.id}?section=details`,
            state: { inventorySearch: returnSearch },
            label:
              row.draft.title ||
              t("inventory.untitledReviewedAccount", {
                defaultValue: "Untitled reviewed account",
              }),
          })}
          rowActions={(row) => [
            {
              label: t("inventory.listingMedia", {
                defaultValue: "Listing media",
              }),
              to: `/admin/accounts/${row.id}?section=images`,
              state: { inventorySearch: returnSearch },
            },
            {
              label: t("inventory.previewPublication", {
                defaultValue: "Preview & publication",
              }),
              to: `/admin/accounts/${row.id}?section=publication`,
              state: { inventorySearch: returnSearch },
            },
          ]}
          empty={{
            title: after
              ? t("inventory.noMoreListings", {
                  defaultValue: "No more listings",
                })
              : t("inventory.nothingInThisView", {
                  defaultValue: "Nothing in this view",
                }),
            description: emptyMessage,
            action:
              !after && state ? (
                <Action
                  onClick={() => {
                    setState("");
                  }}
                >
                  {t("inventory.showAllStatuses", {
                    defaultValue: "Show all statuses",
                  })}
                </Action>
              ) : !after && !owner ? (
                <Link to="/admin/submissions">
                  {t("inventory.reviewSellerSubmissions", {
                    defaultValue: "Review seller submissions",
                  })}
                </Link>
              ) : undefined,
          }}
        />
      </DiscountBadges>
      {resource.data && (
        <TablePagination
          count={resource.data.items.length}
          next={resource.data.next}
          noun={["listing", "listings"]}
          label={t("inventory.inventoryPages", {
            defaultValue: "Inventory pages",
          })}
        />
      )}
    </section>
  );
}
