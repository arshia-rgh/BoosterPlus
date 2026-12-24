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
  publicationTodo,
} from "../submissions/admin-readiness";
import { consentMissing } from "../orders/consent-issue";
import {
  useSellingProgress,
  type ReadinessResource,
} from "../submissions/selling-progress";
import { Loading } from "../ui/loading";
import { AgreementTemplate } from "./agreement-template";
import { BuyerPriceInput } from "./commission-fields";
import { FieldValidation } from "../ui/form-validation";
import { useActionValidation } from "../ui/action-validation";
import { productIssues } from "./validation";
import { listingSkinCollection } from "./account-summary";
import SummaryFields from "./summary-fields";
import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  Link,
  useBlocker,
  useLocation,
  useParams,
  useSearchParams,
  type Location,
} from "../portal-router";
import {
  Check,
  ErrorNotice,
  Issues,
  NumberInput,
  Text,
} from "../catalog/controls";
import { AuthorizedIdentity } from "../identity/frame";
import { sessionEventMatches } from "../identity/portal";
import { denied } from "../support/chat-state";
import "../catalog/form-rhythm.css";
import { HiddenDetails } from "../ui/hidden-details";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";
import { tabRow } from "../ui/primitives/tabs";
import { sectionLocation } from "../ui/record-section";
import { separator } from "../ui/separators";
import { financeViewLabel, financeViewPath } from "../payments/finance-views";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import type { ListTone } from "../ui/list-rows";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { GameThumbnail } from "../catalog/game-thumbnail";
import { GameTag } from "../ui/primitives/surfaces";
import {
  CardHead,
  PageActions,
  Pill,
  StaffFilters,
  StaffPager,
} from "../admin/staff-page";
import {
  AccountCell,
  RefreshButton,
  useApprovedGames,
} from "../submissions/admin-rows";
import {
  CreatePlayoraListing,
  ownershipLabel,
  useEditable,
  saleOutcome,
  sourceLabel,
} from "./ownership";
import { post } from "../identity/api";
import ListingPreview from "./listing-preview";
import { useResource } from "../orders/resource";
import { submissionSchema } from "../submissions/model";
import { z } from "../validation";
import { slotMediaSchema } from "../media/video-model";
import { useMediaActivity } from "../media/slot";
import { ListingMediaEditor } from "./listing-media";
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
const textFields = {
  title: "Public account title",
  description: "Public account description",
  region: "Public region",
  rank: "Public rank",
  sale_terms: "Buyer sale terms",
  transfer_requirements: "Buyer transfer requirements",
  dispute_terms: "Buyer dispute terms",
  acknowledgement_terms: "Buyer acknowledgement terms",
};
type TextField = keyof typeof textFields;
function productText(product: Product, key: TextField) {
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
  row: read,
  changed,
  loading,
  suspended,
  submission,
  progress,
}: EditorProps & {
  submission: ReturnType<typeof useResource<SellerSubmission>> | null;
  progress: ReadinessResource;
}) {
  const { t, formatMinor } = useI18n("resale");
  // This editor's own last answer, until the page has read it again.
  const [answer, setAnswer] = useState<Listing | null>(null);
  const row = answer && answer.version > read.version ? answer : read;
  const approved = useApprovedGames();
  const gameField = useId();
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
    // Publish was pressed with items still open.
    [asked, setAsked] = useState(false);
  const checklist = useRef<HTMLElement>(null);
  const previewButton = useRef<HTMLButtonElement>(null);
  // Publishing and pausing take their own buttons away: the result has focus.
  const result = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (done) result.current?.focus();
  }, [done]);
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
  // "Continue to …" goes to the next section's tab, back at the top.
  const editor = useRef<HTMLElement>(null);
  const continued = useRef(false);
  useEffect(() => {
    if (!continued.current) return;
    continued.current = false;
    editor.current
      ?.querySelector<HTMLElement>('.staff-tab[aria-current="page"]')
      ?.focus();
  }, [params]);
  const leavePrompt = useRef<HTMLDivElement>(null);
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
    setAsked(false);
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
      setAnswer(saved);
      // Pausing changes nothing in the draft: unsaved edits stay.
      if (action === "withdraw") setBaseVersion(saved.version);
      else reset(saved);
      if (action !== "save") setDone((count) => count + 1);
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
  const live = row.state === "published",
    // Buyers already see exactly this draft.
    settled = live && !dirty && !row.unpublished_changes;
  const todo = publicationTodo({
    blockers: progress.data?.blockers ?? [],
    issues: productIssues(listingProduct, true, localizedText),
    dirty,
    preview,
  });
  function publish() {
    if (todo.length) {
      setAsked(true);
      checklist.current?.focus();
      return;
    }
    if (
      !reviewed &&
      !validation.check([
        { path: "public_reviewed", message: consentMissing() },
      ])
    )
      return;
    void act("publish");
  }
  const text = (key: TextField, multiline = false) => (
    <Text
      name={`product.${key}`}
      // eslint-disable-next-line security/detect-object-injection -- key is the closed TextField union.
      label={t(`inventoryFields.${key}`, { defaultValue: textFields[key] })}
      dir="auto"
      value={productText(product, key)}
      change={(value) => {
        edit(key, value);
      }}
      multiline={multiline}
    />
  );
  const locked = ["reserved", "sold"].includes(row.state);
  const frozen = busy || loading || suspended || stale || locked;
  const sections = [
    {
      id: "details",
      label: t("inventory.listingDetails", { defaultValue: "Listing details" }),
    },
    {
      id: "images",
      label: t("inventory.listingMedia", { defaultValue: "Listing media" }),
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
  ];
  const requested = params.get("section");
  const section =
    sections.find((item) => item.id === requested)?.id ?? "details";
  const leave = blocker.state === "blocked" && (
    <div ref={leavePrompt} tabIndex={-1}>
      <Note
        tone="warning"
        urgent
        title={t("inventory.keepYourListingDraft", {
          defaultValue: "Keep your listing draft?",
        })}
        action={
          <>
            <Button
              variant="secondary"
              data-size="sm"
              onClick={() => {
                blocker.reset();
              }}
            >
              {t("inventory.stayWithThisDraft", {
                defaultValue: "Stay with this draft",
              })}
            </Button>
            <Button
              variant="destructive"
              data-size="sm"
              disabled={busy}
              onClick={() => {
                blocker.proceed();
              }}
            >
              {t("inventory.discardDraftAndLeave", {
                defaultValue: "Discard draft and leave",
              })}
            </Button>
          </>
        }
      >
        {t("inventory.leavingThisAccountListingDiscardsUnsavedEdits", {
          defaultValue:
            "Leaving this account listing discards unsaved edits. Local listing sections preserve your draft.",
        })}
      </Note>
    </div>
  );
  return (
    <FieldValidation value={validation.validation}>
      {/* The links stay while the details are hidden (#919), so does this. */}
      {suspended && leave && <div className="staff-page">{leave}</div>}
      <div hidden={suspended}>
        <div className="staff-page ownership-record">
          {!suspended && (
            <EditorActions
              loading={loading}
              refresh={changed}
              saving={busy && action === "save"}
              disabled={!dirty || (frozen && action !== "save")}
              save={() => void act("save")}
            />
          )}
          {!suspended && leave}
          {locked && (
            <Note tone="warning">
              {t("inventory.reservedOrPaidInventoryIsLockedHandle", {
                defaultValue:
                  "Reserved or paid inventory is locked. Handle payment or delivery issues through the buyer order and its service case.",
              })}
            </Note>
          )}
          <SaleFacts row={row} />
          <ErrorNotice error={error} hideIssues />
          <Issues
            // The missing tick is named on its own box (DESIGN §6.9).
            issues={validation.validation.issues.filter(
              (issue) => issue.path !== "public_reviewed",
            )}
          />
          {stale && dirty && (
            <Note
              tone="warning"
              action={
                <Button
                  variant="secondary"
                  data-size="sm"
                  onClick={() => {
                    reset(row);
                  }}
                >
                  {t("inventory.discardDraftAndLoadCurrentListing", {
                    defaultValue: "Discard draft and load current listing",
                  })}
                </Button>
              }
            >
              {t("inventory.thisListingChangedYourDraftIsRetained", {
                defaultValue:
                  "This listing changed. Your draft is retained, but you must load the current version before saving or publishing.",
              })}
            </Note>
          )}
          <section
            ref={editor}
            className="ui-card"
            data-editor-region
            aria-label={t("inventory.accountListingEditor", {
              defaultValue: "Account listing editor",
            })}
          >
            <nav
              ref={tabRow}
              className="staff-tabs"
              aria-label={t("inventory.accountListingEditor", {
                defaultValue: "Account listing editor",
              })}
            >
              {sections.map((item) => (
                <Link
                  key={item.id}
                  className="staff-tab"
                  to={sectionLocation(
                    location.pathname,
                    location.search,
                    item.id,
                  )}
                  state={location.state}
                  preventScrollReset
                  aria-current={item.id === section ? "page" : undefined}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <fieldset
              className="listing-form"
              disabled={frozen}
              // Hidden, not removed: uploads keep running across sections.
              hidden={section === "publication"}
            >
              <div
                hidden={section !== "details"}
                className="listing-form"
                data-editor-section="details"
              >
                <div className="listing-pair">
                  {text("title")}
                  <div className="catalog-label">
                    <label htmlFor={gameField}>
                      {t("inventory.game", { defaultValue: "Game" })}
                    </label>
                    <input
                      id={gameField}
                      type="text"
                      value={row.game}
                      disabled
                    />
                  </div>
                </div>
                <div className="listing-pair">
                  {text("region")}
                  {text("rank")}
                </div>
                {text("description", true)}
                <h3 className="staff-h4 listing-part">
                  {t("inventory.price", { defaultValue: "Price" })}
                </h3>
                {!product.commission && product.amount_minor !== "" && (
                  <p className="staff-small staff-muted">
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
                <SummaryFields
                  product={product}
                  submission={submission?.data ?? undefined}
                  change={(next) => {
                    setProduct(next);
                    setReviewed(false);
                    setPreview(false);
                    setDirty(true);
                  }}
                />
                <Characteristics
                  items={product.attributes}
                  change={(items) => {
                    edit("attributes", items);
                  }}
                />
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
                  uploading={media.busy}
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
              <div
                hidden={section !== "terms"}
                className="listing-form"
                data-editor-section="terms"
              >
                <div className="listing-hours">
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
                {text("sale_terms", true)}
                {text("transfer_requirements", true)}
                {text("dispute_terms", true)}
                {text("acknowledgement_terms", true)}
              </div>
              {dirty && (
                <p role="status" className="staff-small staff-muted">
                  {t("inventory.youHaveUnsavedChangesSaveThemBefore", {
                    defaultValue:
                      "You have unsaved changes. Save them before publication.",
                  })}
                </p>
              )}
              <Link
                className="btn"
                data-variant="primary"
                to={sectionLocation(
                  location.pathname,
                  location.search,
                  section === "details"
                    ? "images"
                    : section === "images"
                      ? "terms"
                      : "publication",
                )}
                state={location.state}
                preventScrollReset
                onClick={() => {
                  continued.current = true;
                }}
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
                <Icon name="arrow-right" directional />
              </Link>
            </fieldset>
            {section === "publication" && (
              <div className="listing-form">
                {settled || row.state === "withdrawn" ? (
                  <div ref={result} tabIndex={-1} className="listing-result">
                    {row.state === "withdrawn" ? (
                      <Note>
                        {t("inventory.thisListingIsPausedCompleteTheSteps", {
                          defaultValue:
                            "This listing is paused. Complete the steps below to publish it again.",
                        })}
                      </Note>
                    ) : progress.data?.blockers.includes("game_unavailable") ? (
                      <Note
                        tone="warning"
                        action={
                          <Link
                            className="btn"
                            data-variant="secondary"
                            data-size="sm"
                            to="/admin/catalog"
                          >
                            {t(
                              "submissions:sellingProgress.enableAccountSalesForThisGame",
                              {
                                defaultValue:
                                  "Enable account sales for this game",
                              },
                            )}
                          </Link>
                        }
                      >
                        {t("inventory.publishedButSalesAreOff", {
                          defaultValue:
                            "Published, but buyers can’t see this account while {{game}} account sales are off.",
                          game: row.game,
                        })}
                      </Note>
                    ) : (
                      <Note>
                        {t("inventory.publishedBuyersCanNowFindThisAccount", {
                          defaultValue:
                            "Published. Buyers can now find this account on the {{game}} Accounts page.",
                          game: row.game,
                        })}
                      </Note>
                    )}
                  </div>
                ) : (
                  live && (
                    <Note>
                      {t("inventory.thisAccountIsLivePublishingAgainReplaces", {
                        defaultValue:
                          "This account is live. Publishing again replaces its public version; existing orders keep their accepted terms.",
                      })}
                    </Note>
                  )
                )}
                {!settled && !locked && (
                  <>
                    <p className="staff-small staff-muted">
                      {t(
                        "inventory.previewTheSavedListingBeforePublishingDraft",
                        {
                          defaultValue:
                            "Preview the saved listing before publishing. Draft changes are private until publication.",
                        },
                      )}
                    </p>
                    <ListingReadiness
                      resource={progress}
                      submissionID={row.submission_id}
                      todo={todo}
                      asked={asked}
                      panel={checklist}
                      showPreview={() => {
                        setPreview(true);
                        previewButton.current?.focus();
                      }}
                    />
                  </>
                )}
                <div className="listing-row">
                  <span className="sales-thumb" aria-hidden="true">
                    <GameThumbnail
                      slug={row.slug}
                      approved={approved.has(row.slug)}
                      className="sales-thumb-art"
                    />
                  </span>
                  <div className="listing-row-main">
                    <strong>
                      <bdi>
                        {product.title ||
                          t("inventory.untitledAccount", {
                            defaultValue: "Untitled account",
                          })}
                      </bdi>
                    </strong>
                    <GameTag game={row.slug}>{row.game}</GameTag>
                  </div>
                  {/^[1-9][0-9]{0,11}$/.test(product.amount_minor) && (
                    <span className="listing-row-price">
                      <span className="staff-small staff-subtle">
                        {t("inventory.buyerPays", {
                          defaultValue: "Buyer pays",
                        })}
                      </span>
                      <span className="staff-money">
                        {product.currency} {formatMinor(product.amount_minor)}
                      </span>
                    </span>
                  )}
                </div>
                <button
                  ref={previewButton}
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  aria-expanded={preview}
                  onClick={() => {
                    setPreview((shown) => !shown);
                  }}
                >
                  {t("inventory.previewSavedListing", {
                    defaultValue: "Preview saved listing",
                  })}
                </button>
                {preview && (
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
                      product: {
                        ...listingProduct,
                        title:
                          listingProduct.title ||
                          t("inventory.untitledAccount", {
                            defaultValue: "Untitled account",
                          }),
                      },
                      images: [],
                    }}
                  />
                )}
                {!locked && (
                  <fieldset className="listing-form" disabled={frozen}>
                    {!settled && (
                      <Check
                        name="public_reviewed"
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
                    )}
                    <div className="listing-actions">
                      {!settled && (
                        <Button
                          variant="primary"
                          busy={busy && action === "publish"}
                          busyLabel={t("inventory.publishing", {
                            defaultValue: "Publishing…",
                          })}
                          disabled={!progress.data || !!progress.error}
                          onClick={publish}
                        >
                          {t("inventory.publishAccountListing", {
                            defaultValue: "Publish account listing",
                          })}
                        </Button>
                      )}
                      {live && (
                        <Button
                          variant="secondary"
                          busy={busy && action === "withdraw"}
                          onClick={() => void act("withdraw")}
                        >
                          {t("inventory.pausePublicListing", {
                            defaultValue: "Pause public listing",
                          })}
                        </Button>
                      )}
                    </div>
                  </fieldset>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </FieldValidation>
  );
}
/** Public account characteristics: one row each, name beside value. */
function Characteristics({
  items,
  change,
}: {
  items: Product["attributes"];
  change: (items: Product["attributes"]) => void;
}) {
  const { t, formatNumber } = useI18n("resale");
  const add = useId();
  const edit = (
    index: number,
    next: Partial<Product["attributes"][number]>,
  ) => {
    change(items.map((item, i) => (i === index ? { ...item, ...next } : item)));
  };
  return (
    <section className="listing-form">
      <h3 className="staff-h4">
        {t("inventory.publicAccountCharacteristics", {
          defaultValue: "Public account characteristics",
        })}
      </h3>
      {items.map((item, index) => {
        const value = formatNumber(index + 1);
        return (
          <div key={index} className="listing-characteristic">
            <Text
              name={`product.attributes.${String(index)}.label`}
              label={t("inventory.characteristicName", {
                defaultValue: "Characteristic {{value}} name",
                value,
              })}
              value={item.label}
              change={(label) => {
                edit(index, { label });
              }}
            />
            <Text
              name={`product.attributes.${String(index)}.value`}
              label={t("inventory.characteristicValue", {
                defaultValue: "Characteristic {{value}} value",
                value,
              })}
              value={item.value}
              change={(next) => {
                edit(index, { value: next });
              }}
            />
            <button
              type="button"
              className="btn"
              data-variant="quiet"
              data-size="sm"
              aria-label={t("inventory.removeCharacteristic", {
                defaultValue: "Remove characteristic {{value}}",
                value,
              })}
              onClick={() => {
                change(items.filter((_, i) => i !== index));
                requestAnimationFrame(() =>
                  document.getElementById(add)?.focus(),
                );
              }}
            >
              {t("listingMedia.remove", { defaultValue: "Remove" })}
            </button>
          </div>
        );
      })}
      <Button
        id={add}
        variant="secondary"
        data-size="sm"
        disabled={items.length >= 30}
        onClick={() => {
          change([...items, { label: "", value: "" }]);
        }}
      >
        <Icon name="plus" size="sm" />
        {t("inventory.addAccountCharacteristic", {
          defaultValue: "Add account characteristic",
        })}
      </Button>
    </section>
  );
}
/** Whose account this is, its agreement and its status (canvas AdmAccount). */
function SaleFacts({ row }: { row: Listing }) {
  const { t } = useI18n("resale");
  const location: Location<unknown> = useLocation();
  const heading = useId();
  const seller = row.origin !== "playora";
  return (
    <section className="ui-card" aria-labelledby={heading}>
      <CardHead
        id={heading}
        title={t("inventory.sellerAgreementAndSaleProgress", {
          defaultValue: "Seller agreement and sale progress",
        })}
        note={
          <>
            <bdi>
              {row.draft.title ||
                t("inventory.untitledAccount", {
                  defaultValue: "Untitled account",
                })}
            </bdi>
            {separator}
            {row.game}
          </>
        }
      />
      <dl className="staff-facts ownership-facts">
        <div>
          <dt>{t("ownership.ownership", { defaultValue: "Ownership" })}</dt>
          <dd>{ownershipLabel(row.ownership, t)}</dd>
          <dd className="staff-small staff-subtle">
            {sourceLabel(row.origin, t)}
          </dd>
        </div>
        {seller && (
          <div>
            <dt>
              {t("inventory.sellerAgreement", {
                defaultValue: "Seller agreement",
              })}
            </dt>
            <dd>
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
                <span className="staff-mono">
                  {row.submission_id.slice(0, 8)}
                </span>
              </Link>
            </dd>
          </div>
        )}
        <div>
          <dt>
            {t("inventory.sellerProceeds", { defaultValue: "Seller proceeds" })}
          </dt>
          {seller && (
            <dd>
              <Link to={financeViewPath("payouts")}>
                {financeViewLabel("payouts", t)}
              </Link>
            </dd>
          )}
          <dd className={seller ? "staff-small staff-subtle" : undefined}>
            {saleOutcome(row.origin, t)}
            {row.origin === "buy_first" &&
              row.seller_payout_confirmed === false &&
              t("ownership.unconfirmedPayout", {
                defaultValue:
                  " The seller payout is not confirmed yet, so this account can’t be published.",
              })}
          </dd>
        </div>
        <div>
          <dt>{t("inventory.status", { defaultValue: "Status" })}</dt>
          <dd>
            <Pill tone={listingTone(row.state)}>
              {statusLabel(row.state, t)}
            </Pill>
          </dd>
        </div>
      </dl>
    </section>
  );
}
/** Also shown while the account loads, so the page doesn't move when it arrives. */
function EditorActions({
  loading,
  refresh,
  saving = false,
  disabled = true,
  save,
}: {
  loading: boolean;
  refresh: () => void;
  saving?: boolean;
  disabled?: boolean;
  save?: () => void;
}) {
  const { t } = useI18n("resale");
  return (
    <PageActions>
      <Button variant="secondary" busy={loading} onClick={refresh}>
        <Icon name="refresh" size="sm" />
        {t("inventory.refreshInventoryItem", {
          defaultValue: "Refresh inventory item",
        })}
      </Button>
      <span data-edit-entry>
        <Button
          variant="primary"
          busy={saving}
          busyLabel={t("inventory.saving", { defaultValue: "Saving…" })}
          disabled={disabled}
          onClick={save}
        >
          {t("inventory.saveAccountListing", {
            defaultValue: "Save account listing",
          })}
        </Button>
      </span>
    </PageActions>
  );
}
function InventorySession() {
  const { t } = useI18n("resale");
  const { id = "" } = useParams();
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
      <div className="staff-page">
        <Note
          tone="danger"
          urgent
          action={
            <>
              <Link
                className="btn"
                data-variant="secondary"
                data-size="sm"
                to="/admin/login"
              >
                {t("inventory.adminSignIn", { defaultValue: "Admin sign-in" })}
              </Link>
              <Button
                variant="secondary"
                data-size="sm"
                busy={resource.loading}
                onClick={reload}
              >
                {t("inventory.checkInventoryAccess", {
                  defaultValue: "Check inventory access",
                })}
              </Button>
            </>
          }
        >
          {t("inventory.inventoryAccessChangedPrivateDetailsAndUnsaved", {
            defaultValue:
              "Inventory access changed. Private details and unsaved drafts have been cleared.",
          })}
        </Note>
      </div>
    );
  const row = resource.data ?? saved;
  const suspended = !!resource.error;
  return (
    <>
      {!row && resource.loading && (
        <>
          <EditorActions loading refresh={reload} />
          <p className="staff-panel-line" role="status">
            {t("inventory.checkingCurrentInventory", {
              defaultValue: "Checking current inventory…",
            })}
          </p>
        </>
      )}
      {suspended && (
        <div className="staff-page">
          <HiddenDetails
            error={resource.error}
            reload={reload}
            busy={resource.loading}
          >
            {t("inventory.theListingIsHiddenWhileTheConnection", {
              defaultValue:
                "The listing is hidden while the connection is unavailable. Ordinary drafts stay in this tab.",
            })}
          </HiddenDetails>
        </div>
      )}
      {row && (
        <EditorFor
          row={row}
          changed={reload}
          loading={resource.loading}
          suspended={suspended}
        />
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
const listingTone = (state: string): ListTone =>
  state === "published"
    ? "done"
    : state === "reserved"
      ? "action"
      : state === "sold"
        ? "working"
        : "closed";
const owners = [
  ["", "All", "listings"],
  ["playora", "PLAYORA-owned", "PLAYORA-owned listings"],
  ["consignment", "Seller consignment", "seller consignment listings"],
] as const;
/**
 * The page's primary action (04 §14.1): opens the add dialog by URL so
 * the header and the list share one state.
 */
export function AddPlayoraAccountLink() {
  const { t } = useI18n("resale");
  const [params] = useSearchParams();
  const next = new URLSearchParams(params);
  next.set("new", "1");
  return (
    <Link
      id="account-inventory-add"
      className="btn"
      data-variant="primary"
      data-edit-entry
      to={{ pathname: "/admin/accounts", search: `?${next.toString()}` }}
      preventScrollReset
    >
      <Icon name="plus" size="sm" />
      {t("inventory.addAPLAYORAAccount", {
        defaultValue: "Add a PLAYORA account",
      })}
    </Link>
  );
}
export function AccountInventory() {
  const { t, locale, formatMinor, formatNumber } = useI18n("resale");
  const [params, setParams] = useSearchParams();
  const rawOwner = params.get("owner") ?? "",
    owner =
      rawOwner === "playora" || rawOwner === "consignment" ? rawOwner : "",
    state = statusOptions.some(([key]) => key === params.get("state"))
      ? (params.get("state") ?? "")
      : "",
    after = params.get("after") ?? "";
  const creating = params.get("new") === "1";
  const editable = useEditable();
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
    // A new filter starts at page 1 (the pager's trail goes too).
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
  // The record returns here without the open add dialog.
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
  const approved = useApprovedGames();
  const heads = [
    t("inventory.account", { defaultValue: "Account" }),
    t("inventory.status", { defaultValue: "Status" }),
    t("inventory.game", { defaultValue: "Game" }),
    t("inventory.ownership", { defaultValue: "Ownership" }),
    t("inventory.onSale", { defaultValue: "On sale" }),
    t("inventory.buyerPays", { defaultValue: "Buyer pays" }),
    t("inventory.discount", { defaultValue: "Discount" }),
  ];
  const widths = ["28", "11", "15", "16", "8", "12", "10"];
  const rows = resource.data?.items;
  return (
    <div className="staff-page">
      {creating && editable && (
        <CreatePlayoraListing
          search={returnSearch}
          close={() => {
            setParams((previous) => query({ new: "" }, previous), {
              preventScrollReset: true,
            });
          }}
        />
      )}
      <section
        className="ui-card sales-queue"
        aria-labelledby="account-inventory-heading"
      >
        <CardHead
          id="account-inventory-heading"
          title={t("inventory.accountInventory", {
            defaultValue: "Account inventory",
          })}
        >
          <Link className="staff-card-link" to="/admin/submissions">
            {t("inventory.reviewSellerSubmissions", {
              defaultValue: "Review seller submissions",
            })}
          </Link>
        </CardHead>
        <div className="sales-filters">
          <SegmentedControl
            label={t("inventory.ownership", { defaultValue: "Ownership" })}
            value={owner}
            options={owners.map(([key, englishLabel]) => {
              const total = count(key);
              const label = t(`inventoryOwners.${key || "all"}`, {
                defaultValue: englishLabel,
              });
              return {
                value: key,
                label:
                  total === undefined
                    ? label
                    : t("inventory.ownerCount", {
                        defaultValue: "{{owner}} ({{countLabel}})",
                        owner: label,
                        countLabel: formatNumber(total),
                      }),
              };
            })}
            onChange={(value) => {
              setParams(
                (previous) => query({ owner: value, after: "" }, previous),
                { preventScrollReset: true },
              );
            }}
          />
          <div className="sales-filters-end">
            <StaffFilters
              label={t("inventory.filterInventory", {
                defaultValue: "Filter inventory",
              })}
              selects={[
                {
                  key: "state",
                  label: t("inventory.status", { defaultValue: "Status" }),
                  value: state,
                  options: statusOptions.map(([key]) => [
                    key,
                    statusLabel(key, t),
                  ]),
                },
              ]}
              apply={(_, value) => {
                setState(value);
              }}
            />
            <RefreshButton loading={resource.loading} onClick={resource.reload}>
              {t("inventory.refreshInventory", {
                defaultValue: "Refresh inventory",
              })}
            </RefreshButton>
          </div>
        </div>
        <p className="staff-small staff-muted">
          {t("inventory.pLAYORAOwnedAccountsAreSoldForPLAYORASeller", {
            defaultValue:
              "PLAYORA-owned accounts are sold for PLAYORA. Seller consignment accounts are sold for their seller.",
          })}
        </p>
        <p role="status" className="sr-only">
          {resource.loading
            ? ""
            : shown !== undefined
              ? t("inventory.showing", {
                  defaultValue: "Showing {{value}} {{value1}}.",
                  value: String(shown),
                  value1:
                    shown === 1 ? current[2].replace(/s$/, "") : current[2],
                })
              : t("inventory.inventoryUpdated", {
                  defaultValue: "Inventory updated.",
                })}
        </p>
        {resource.error ? (
          <RegionError
            error={resource.error}
            message={t("inventory.couldNotLoad", {
              defaultValue:
                "We couldn’t load the accounts. Your filters are kept.",
            })}
            retry={resource.reload}
            busy={resource.loading}
          />
        ) : !rows ? (
          <p className="staff-panel-line sales-loading" role="status">
            <Icon name="hourglass-medium" />
            <span>
              {t("inventory.loadingInventory", {
                defaultValue: "Loading inventory…",
              })}
            </span>
          </p>
        ) : (
          <>
            {!rows.length ? (
              <>
                <p className="staff-panel-line">{emptyMessage}</p>
                {!after && state && (
                  <button
                    type="button"
                    className="btn sales-show-all"
                    data-variant="secondary"
                    data-size="sm"
                    onClick={() => {
                      setState("");
                    }}
                  >
                    {t("inventory.showAllStatuses", {
                      defaultValue: "Show all statuses",
                    })}
                  </button>
                )}
              </>
            ) : (
              <DiscountBadges category="accounts" requests>
                <div className="staff-table-wrap">
                  <table className="staff-t">
                    <caption>
                      {t("inventory.accountInventory", {
                        defaultValue: "Account inventory",
                      })}
                    </caption>
                    <thead>
                      <tr>
                        {heads.map((head, index) => (
                          <th
                            key={head}
                            scope="col"
                            data-w={widths.at(index)}
                            data-end={index === 5 ? "" : undefined}
                          >
                            {head}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.id} data-listing={row.id}>
                          <td data-label={heads[0]}>
                            <AccountCell
                              slug={row.slug}
                              approved={approved.has(row.slug)}
                              title={
                                row.draft.title ||
                                t("inventory.untitledReviewedAccount", {
                                  defaultValue: "Untitled reviewed account",
                                })
                              }
                              reference={row.id}
                              to={`/admin/accounts/${row.id}?section=details`}
                              state={{ inventorySearch: returnSearch }}
                            />
                          </td>
                          <td data-label={heads[1]}>
                            <Pill tone={listingTone(row.state)}>
                              {statusLabel(row.state, t)}
                            </Pill>
                          </td>
                          <td data-label={heads[2]}>
                            <GameTag game={row.slug}>{row.game}</GameTag>
                          </td>
                          <td data-label={heads[3]}>
                            {ownershipLabel(row.ownership, t)}
                          </td>
                          <td data-label={heads[4]}>
                            <span className="staff-cell">
                              {/* As the board draws it, a reserved account
                                  still counts as on sale. */}
                              {["published", "reserved"].includes(row.state) &&
                              !row.blockers?.includes("game_unavailable")
                                ? t("inventory.yes", { defaultValue: "Yes" })
                                : t("inventory.no", { defaultValue: "No" })}
                              {row.origin === "buy_first" &&
                                row.seller_payout_confirmed === false && (
                                  <span className="staff-small staff-subtle">
                                    {t("inventory.sellerPayoutNotConfirmed", {
                                      defaultValue:
                                        "Seller payout not confirmed yet.",
                                    })}
                                  </span>
                                )}
                            </span>
                          </td>
                          <td data-label={heads[5]} data-end="">
                            {/^[1-9][0-9]{0,11}$/.test(
                              row.draft.amount_minor,
                            ) ? (
                              <span className="staff-money">
                                {row.draft.currency}{" "}
                                {formatMinor(row.draft.amount_minor)}
                              </span>
                            ) : (
                              <span className="staff-small staff-subtle">
                                {t("inventory.priceNotSet", {
                                  defaultValue: "Price not set",
                                })}
                              </span>
                            )}
                          </td>
                          <td data-label={heads[6]}>
                            <span className="sales-discount">
                              {row.ownership === "playora" ? (
                                <RowDiscountBadge
                                  kind="account_listing"
                                  itemRef={row.id}
                                  enabled={row.state === "published"}
                                />
                              ) : (
                                <RowRequestBadge listingId={row.id} />
                              )}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </DiscountBadges>
            )}
            <StaffPager
              label={t("inventory.inventoryPages", {
                defaultValue: "Inventory pages",
              })}
              count={rows.length}
              next={resource.data?.next ?? ""}
              nextLabel={t("ui:dataTable.next", { defaultValue: "Next" })}
            />
          </>
        )}
      </section>
    </div>
  );
}
