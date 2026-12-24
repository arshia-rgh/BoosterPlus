// Mirror root.tsx: the token layer loads first and declares the cascade
// layer order that every other stylesheet relies on (DESIGN.md §13).
import "../../../app/ui/tokens.css";
// Isolated MEDIA202 rendered-review fixture. Synthetic data only; every API
// call is answered in-page (network.ts) and media come from the review server.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router";
import {
  MediaSlot,
  MediaSlotGrid,
  useMediaActivity,
  type MediaSlotAdapter,
  type MediaSlotItem,
} from "../../../app/media/slot";
import { AccountProduct } from "../../../app/resale/account-product";
import { AccountCard } from "../../../app/resale/account-presentation";
import { ListingMediaEditor } from "../../../app/resale/listing-media";
import ListingPreview from "../../../app/resale/listing-preview";
import {
  AdminSellerMedia,
  sellSlots,
} from "../../../app/submissions/sell-media";
import { ArticleContent } from "../../../app/news/content";
import { BlocksEditor } from "../../../app/news/blocks";
import { resumeKey } from "../../../app/media/video-upload";
import { SellAccountDialog } from "../../../app/submissions/sell-dialog";
import AccountGallery from "../../../app/resale/gallery";
import {
  FieldValidation,
  ValidationSummary,
  useFormValidation,
  type FieldIssue,
} from "../../../app/ui/form-validation";
import type { Listing, Product } from "../../../app/resale/model";
import type { SlotMedia } from "../../../app/media/video-model";
import type { Block } from "../../../app/news/model";
import {
  ARTICLE,
  DIALOG_SUBMISSION,
  LEGACY,
  LEGACY_CONVERSATION,
  LISTING,
  LISTING_DRAFT,
  NOW,
  RESUME_SCOPE,
  SIZE,
  V,
  V_LISTING,
  V_LISTING_HEVC,
  V_PUBLIC,
  article,
  cardListings,
  detailListings,
  dialogSubmission,
  image,
  editorBlocks,
  fullMedia,
  legacyIssues,
  listingVideo,
  newsIssues,
  streamingBlocks,
  streamingIssues,
  previewListing,
  product,
  sellerAll,
  sellerPartial,
  submission,
} from "./data";
import { connection, installNetwork, openGate } from "./network";
import {
  button,
  choose,
  recordVideo,
  mp4File,
  phase,
  pngFile,
  progress,
  slot,
  until,
} from "./script";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
import "../../../app/styles.css";
// The root layout's SiteFooter brings the shared icon and chrome rules.
import "../../../app/ui/site-chrome.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/champagne.css";
import "../../../app/ui/workspace.css";
import "../../../app/admin/admin.css";
import "../../../app/experience/experience.css";
import "../../../app/catalog/admin-workspace.css";

const params = new URLSearchParams(location.search);
const view = params.get("view") ?? "slots";
/** Sell dialog scene (step 2 slot states inside the real dialog). */
const scene = params.get("scene") ?? "ready";
const admin =
  view.startsWith("seller-media") ||
  view.startsWith("listing") ||
  view === "news-editor" ||
  view === "news-streaming";
document.body.dataset.portal = admin ? "admin" : "customer";
document.body.className = admin ? "admin-app" : "storefront-app";
// A reload never inherits resume records from an earlier scripted run.
for (const key of Object.keys(localStorage))
  if (key.startsWith("video-upload:")) localStorage.removeItem(key);
const draft = view === "sell-dialog" ? dialogSubmission(scene) : undefined;
installNetwork({
  signedIn: view === "slots" || view === "sell-dialog",
  account: detailListings[view],
  download: params.get("download") ?? "ok",
  draft,
  uncertainRemoval: scene === "waiting" ? "seasons" : undefined,
});

/* ------------------------------------------------------------------------ */
/* Frames */

function AdminFrame({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <main
      id="main"
      className="admin-body catalog-page"
      style={{ maxWidth: 1180, margin: "auto", padding: "1rem" }}
    >
      <h1>{title}</h1>
      <p className="quiet">Isolated MEDIA202 review · synthetic data only</p>
      {children}
    </main>
  );
}
function PublicFrame({ children }: { children: ReactNode }) {
  return <div className="experience browse-experience">{children}</div>;
}

/** Field issues as a real publish attempt shows them (summary + inline). */
function Validated({
  issues,
  children,
}: {
  issues: readonly FieldIssue[];
  children: ReactNode;
}) {
  const [current, setCurrent] = useState(issues);
  // A later refused save replaces the issues without remounting the editor
  // (remounting would stop its running uploads).
  const [source, setSource] = useState(issues);
  if (source !== issues) {
    setSource(issues);
    setCurrent(issues);
  }
  const validation = useFormValidation(current, (name) => {
    setCurrent((old) => old.filter((issue) => issue.path !== name));
  });
  return (
    <FieldValidation.Provider value={validation}>
      <ValidationSummary
        issues={validation.issues}
        fields={validation.fields}
        focus={validation.focus}
      />
      {children}
    </FieldValidation.Provider>
  );
}

/* ------------------------------------------------------------------------ */
/* MediaSlot state gallery (seller modal step 2 slot cards). */

const picture = (n: number): MediaSlotItem => ({
  id: `ready-${String(n)}`,
  kind: "image",
  state: "ready",
  src: `/api/v1/media/ready-${String(n)}/content?expires=1&signature=fixture`,
});
const readyVideo: MediaSlotItem = {
  id: V_PUBLIC,
  kind: "video",
  state: "ready",
  src: `/api/v1/videos/${V_PUBLIC}`,
  durationMs: 161000,
};
type Card = {
  key: (typeof sellSlots)[number]["key"];
  value?: MediaSlotItem;
  error?: string;
  /** Picture conversation scope or video submission scope. */
  scope?: string;
  bind?: (id: string) => Promise<void> | void;
};
const uncertain = (id: string) =>
  id ? undefined : Promise.reject(new Error("Removal not confirmed"));
const groups: { name: string; title: string; cards: Card[] }[] = [
  {
    name: "empty",
    title: "All empty",
    cards: [
      { key: "profile" },
      { key: "seasons" },
      { key: "other" },
      { key: "video" },
    ],
  },
  {
    name: "invalid",
    title: "Needs attention",
    cards: [
      { key: "profile", error: "Add a profile picture." },
      { key: "seasons" },
      { key: "other" },
      { key: "video", scope: "invalid" },
    ],
  },
  {
    name: "uploading",
    title: "Uploading",
    cards: [
      { key: "profile", scope: "uploading" },
      { key: "seasons", scope: "replacing", value: picture(2) },
      {
        key: "other",
        value: { ...picture(3), id: "checking", state: "processing" },
      },
      { key: "video", scope: "uploading" },
    ],
  },
  {
    name: "interrupted",
    title: "Paused or offline",
    cards: [
      { key: "video", scope: "paused" },
      { key: "video", scope: "waiting" },
    ],
  },
  {
    name: "checks",
    title: "Checks and ready files",
    cards: [
      { key: "profile", scope: "delayed" },
      { key: "seasons", value: picture(2) },
      { key: "other", value: picture(3) },
      { key: "video", value: readyVideo },
    ],
  },
  {
    name: "problems",
    title: "Not accepted, stopped or uncertain",
    cards: [
      {
        key: "profile",
        value: { id: "rejected", kind: "image", state: "rejected" },
      },
      { key: "seasons", value: picture(4), bind: uncertain },
      { key: "video", scope: "rejected" },
      { key: "video", scope: "stopped" },
    ],
  },
  {
    name: "reopened",
    title: "Reopened draft",
    cards: [{ key: "video", scope: RESUME_SCOPE }],
  },
];
// The reopened draft finds an unfinished upload of the same file (42%).
localStorage.setItem(
  resumeKey(RESUME_SCOPE, "video"),
  JSON.stringify({
    request_key: "media202-resume",
    size: SIZE.resume,
    lastModified: 1,
    saved_at: Date.now(),
    id: V.resume,
    percent: 42,
  }),
);

// A reopened sell dialog draft finds the same unfinished upload (42%).
if (view === "sell-dialog" && scene.startsWith("reopened"))
  localStorage.setItem(
    resumeKey(DIALOG_SUBMISSION, "video"),
    JSON.stringify({
      request_key: "media202-dialog-resume",
      size: SIZE.resume,
      lastModified: 1,
      saved_at: Date.now(),
      id: V.resume,
      percent: 42,
    }),
  );

function SlotGallery() {
  const [live, setLive] = useState("");
  const announce = useCallback((message: string) => {
    setLive(message);
  }, []);
  return (
    <div className="experience workspace-experience">
      <main
        id="main"
        className="workspace-experience catalog-page"
        style={{ maxWidth: 1080, margin: "auto", padding: "1rem" }}
      >
        <h1>Photos &amp; video slot states</h1>
        <p className="quiet">Isolated MEDIA202 review · synthetic data only</p>
        {groups.map((group) => (
          <section
            key={group.name}
            data-group={group.name}
            aria-labelledby={`group-${group.name}`}
          >
            <h2 id={`group-${group.name}`}>{group.title}</h2>
            <MediaSlotGrid label={group.title}>
              {group.cards.map((card, index) => {
                const definition = sellSlots.find((s) => s.key === card.key);
                if (!definition) return null;
                const adapter: MediaSlotAdapter =
                  definition.kind === "video"
                    ? {
                        kind: "video",
                        purpose: "seller",
                        submissionId:
                          card.scope === RESUME_SCOPE
                            ? RESUME_SCOPE
                            : `media202-${group.name}-${card.scope ?? String(index)}`,
                      }
                    : {
                        kind: "seller-picture",
                        conversationId: card.scope ?? "none",
                      };
                return (
                  <MediaSlot
                    key={`${group.name}-${String(index)}`}
                    title={definition.title}
                    help={definition.help}
                    tag={definition.required ? "Required" : undefined}
                    adapter={adapter}
                    value={card.value ?? null}
                    error={card.error}
                    announce={announce}
                    bind={card.bind ?? (() => undefined)}
                  />
                );
              })}
            </MediaSlotGrid>
          </section>
        ))}
        <p className="media-slot-live" role="status">
          {live}
        </p>
      </main>
    </div>
  );
}

async function scriptSlots() {
  const step = async (
    group: string,
    index: number,
    file: File | null,
    target: (card: HTMLElement) => boolean,
    label: string,
  ) => {
    const card = slot(group, index);
    if (file) choose(card.querySelector("input[type=file]"), file);
    await until(() => target(slot(group, index)), label);
  };
  const is = (value: string) => (card: HTMLElement) => phase(card) === value;
  const says = (value: string) => (card: HTMLElement) =>
    card.textContent.includes(value);
  await step(
    "invalid",
    1,
    new File(["login notes"], "notes.txt", { type: "text/plain" }),
    is("invalid"),
    "invalid type",
  );
  await step(
    "invalid",
    2,
    new File([new Uint8Array(4 * 1024 * 1024 + 1)], "large.png", {
      type: "image/png",
    }),
    is("invalid"),
    "invalid size",
  );
  await step(
    "invalid",
    3,
    new File([new Uint8Array(64)], "clip.avi", { type: "video/x-msvideo" }),
    is("invalid"),
    "invalid video",
  );
  await step(
    "uploading",
    0,
    await pngFile("profile.png", "Profile", 150),
    says("Uploading 42%"),
    "uploading picture",
  );
  await step(
    "uploading",
    1,
    await pngFile("seasons-new.png", "Seasons", 190),
    says("Replacing… 30%"),
    "replacing picture",
  );
  await step(
    "uploading",
    3,
    mp4File("elite-skins.mp4", SIZE.sellerUploading),
    says("Uploading 42%"),
    "uploading video",
  );
  await step(
    "interrupted",
    0,
    mp4File("elite-skins.mp4", SIZE.sellerPaused),
    is("uploading"),
    "paused video upload",
  );
  button(slot("interrupted", 0), "Pause").click();
  await until(() => is("paused")(slot("interrupted", 0)), "paused");
  await step(
    "checks",
    0,
    await pngFile("profile.png", "Profile", 120),
    is("delayed"),
    "check delayed",
  );
  button(slot("problems", 1), "Remove").click();
  await until(
    () => is("removal_uncertain")(slot("problems", 1)),
    "removal not confirmed",
  );
  await step(
    "problems",
    2,
    mp4File("long-video.mp4", SIZE.sellerRejected),
    is("rejected"),
    "rejected video",
  );
  await step(
    "problems",
    3,
    mp4File("elite-skins.mp4", SIZE.sellerStopped),
    is("stopped"),
    "stopped video",
  );
  await step("reopened", 0, null, is("stopped"), "reopened draft");
  // Last: the connection drops while this upload is about to send a chunk.
  connection.offline = true;
  await step(
    "interrupted",
    1,
    mp4File("elite-skins.mp4", SIZE.sellerWaiting),
    is("waiting"),
    "waiting for connection",
  );
}

/* ------------------------------------------------------------------------ */
/* Admin listing media editor. */

const replacedOther: SlotMedia = {
  slot: "other",
  kind: "image",
  id: "0202e000-0000-4000-8000-000000000009",
  current: false,
  state: "processing",
  size: 400000,
  content_type: "image/jpeg",
  bound_at: NOW,
};
const sellerOriginals: SlotMedia[] = [...sellerAll, replacedOther].filter(
  (item) => item.slot !== "seasons",
);
const listingViews: Record<
  string,
  {
    title: string;
    product: Product;
    video?: Listing["video"];
    seller: boolean;
    issues?: readonly FieldIssue[];
  }
> = {
  "listing-empty": {
    title: "Seller listing · no listing media yet",
    product: product(),
    seller: true,
  },
  "listing-full": {
    title: "Seller listing · card picture, four pictures and video",
    product: product(fullMedia),
    video: listingVideo(V_LISTING),
    seller: true,
  },
  "listing-legacy": {
    title: "Seller listing · earlier gallery",
    product: product({
      media_ids: [...LEGACY],
      cover_media_id: LEGACY[1] ?? "",
    }),
    seller: true,
    issues: legacyIssues,
  },
  "listing-blocked": {
    title: "Seller listing · publication blocked",
    product: product({ ...fullMedia, thumbnail_id: "" }),
    video: listingVideo(V_LISTING),
    seller: true,
  },
  "listing-owned": {
    title: "PLAYORA-owned listing",
    product: product(fullMedia),
    video: listingVideo(V_LISTING),
    seller: false,
  },
  "listing-codec": {
    title: "PLAYORA-owned listing · video not H.264",
    product: product({ ...fullMedia, video_id: V_LISTING_HEVC }),
    video: listingVideo(V_LISTING_HEVC, "hvc1"),
    seller: false,
  },
  "listing-uploading": {
    title: "PLAYORA-owned listing · video uploading",
    product: product({ ...fullMedia, video_id: "" }),
    seller: false,
  },
};
function ListingEditorView({ name }: { name: string }) {
  const config = listingViews[name] ?? listingViews["listing-empty"];
  const [value, setValue] = useState(() => config?.product ?? product());
  const media = useMediaActivity();
  if (!config) return null;
  const issues =
    config.issues ??
    (name === "listing-blocked"
      ? [{ path: "product.thumbnail_id", message: "Add a card picture." }]
      : []);
  return (
    <AdminFrame title={config.title}>
      <Validated issues={issues}>
        <ListingMediaEditor
          listingId={LISTING_DRAFT}
          product={value}
          update={(change) => {
            setValue((old) => change(old));
          }}
          video={config.video}
          seller={config.seller ? { media: sellerOriginals } : undefined}
          visible
          owned={!config.seller}
          report={media.report}
        />
      </Validated>
    </AdminFrame>
  );
}

/* ------------------------------------------------------------------------ */
/* News editor. */

/** What the server answers a draft save while block 3's video is uploading. */
const refusedSave: FieldIssue[] = [
  ...newsIssues,
  { path: "blocks.2.url", message: "Upload a video for this block." },
];
function NewsEditorView({ streaming = false }: { streaming?: boolean }) {
  const [blocks, setBlocks] = useState<Block[]>(
    streaming ? streamingBlocks : editorBlocks,
  );
  const [issues, setIssues] = useState<readonly FieldIssue[]>(
    streaming ? streamingIssues : newsIssues,
  );
  const [status, setStatus] = useState("");
  return (
    <AdminFrame title="Article editor · video blocks">
      <Validated issues={issues}>
        <BlocksEditor value={blocks} change={setBlocks} scope={ARTICLE} />
      </Validated>
      <div className="form-actions">
        <button
          type="button"
          className="button"
          onClick={() => {
            // The save is refused (synthetic 422); the running upload is not
            // touched and continues to its next chunk.
            setIssues(refusedSave);
            setStatus("Not saved. Check the highlighted blocks.");
            openGate("news-saved");
          }}
        >
          Save draft
        </button>
        <p role="status">{status}</p>
      </div>
    </AdminFrame>
  );
}

/* ------------------------------------------------------------------------ */
/* Viewer video sizing (R2-03): a recorded 16:9 or portrait WebM. */

const shape = params.get("shape") === "portrait" ? "portrait" : "wide";
function ShapeViewerView() {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState("");
  useEffect(() => {
    let active = true;
    const [width, height] = shape === "portrait" ? [540, 960] : [960, 540];
    recordVideo(width, height)
      .then((value) => {
        if (active) setUrl(value);
      })
      .catch((cause: unknown) => {
        if (active)
          setFailed(cause instanceof Error ? cause.message : "unknown");
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <PublicFrame>
      <main id="main" className="page catalog-page">
        <h1>Viewer video · {shape === "portrait" ? "portrait" : "16:9"}</h1>
        {failed && <p role="alert">Recording failed: {failed}</p>}
        {url && (
          <AccountGallery
            images={[image(0), image(1)]}
            title="Mythic account · Collector collection"
            video={{ url, duration_ms: 1200 }}
          />
        )}
      </main>
    </PublicFrame>
  );
}

/** The gallery with the full-screen viewer, on the listing of `detail-…`. */
function GalleryView() {
  const listing = detailListings[view.replace("gallery-", "detail-")];
  if (!listing) return <p>Unknown review view</p>;
  return (
    <PublicFrame>
      <main id="main" className="page catalog-page">
        <h1>Gallery</h1>
        <AccountGallery
          images={listing.images}
          title={listing.product.title}
          thumbnail={listing.thumbnail}
          video={listing.video}
        />
      </main>
    </PublicFrame>
  );
}

/* ------------------------------------------------------------------------ */
/* The real "Sell your account" dialog on step 2, one scene per state set. */

function SellDialogView() {
  const [open, setOpen] = useState(true);
  const [value] = useState(() => dialogSubmission(scene));
  return (
    <div className="experience workspace-experience">
      <main
        id="main"
        className="workspace-experience catalog-page"
        style={{ maxWidth: 1080, margin: "auto", padding: "1rem" }}
      >
        <h1>Your account sales</h1>
        <p className="quiet">Isolated MEDIA202 review · synthetic data only</p>
        {open ? (
          <SellAccountDialog
            release={null}
            value={value}
            initialStep={scene === "required" ? "account" : "media"}
            onClose={() => {
              setOpen(false);
            }}
            onSubmitted={() => {
              setOpen(false);
            }}
          />
        ) : (
          <button
            type="button"
            className="button"
            onClick={() => {
              setOpen(true);
            }}
          >
            Continue selling
          </button>
        )}
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function Surface() {
  if (view === "slots") return <SlotGallery />;
  if (view === "cards")
    return (
      <PublicFrame>
        <main id="main" className="page catalog-page marketplace">
          <h1>Find your next account</h1>
          <div className="account-card-grid">
            {cardListings.map((listing) => (
              <AccountCard key={listing.id} listing={listing} heading="h2" />
            ))}
          </div>
        </main>
      </PublicFrame>
    );
  if (view === "seller-media" || view === "seller-media-partial")
    return (
      <AdminFrame title="Admin · Account submission review">
        <AdminSellerMedia
          value={
            view === "seller-media"
              ? submission(sellerAll)
              : submission(sellerPartial, LEGACY_CONVERSATION)
          }
        />
      </AdminFrame>
    );
  if (view === "listing-preview")
    return (
      <AdminFrame title="Admin · Preview & publication">
        <ListingPreview listing={previewListing()} videoDurationMs={161000} />
      </AdminFrame>
    );
  if (view in listingViews) return <ListingEditorView name={view} />;
  if (view === "news-editor") return <NewsEditorView />;
  if (view === "news-streaming") return <NewsEditorView streaming />;
  if (view === "sell-dialog") return <SellDialogView />;
  if (view === "viewer-shape") return <ShapeViewerView />;
  if (view.startsWith("gallery-")) return <GalleryView />;
  if (view === "news-article")
    return (
      <PublicFrame>
        <main id="main" className="page catalog-page">
          <ArticleContent value={article} />
        </main>
      </PublicFrame>
    );
  return <p>Unknown review view</p>;
}

const router = createMemoryRouter(
  [
    {
      path: "/accounts/:id",
      element: (
        <PublicFrame>
          <AccountProduct />
        </PublicFrame>
      ),
    },
    { path: "*", element: <Surface /> },
  ],
  {
    initialEntries: [
      view in detailListings ? `/accounts/${LISTING}` : "/review",
    ],
  },
);
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(<RouterProvider router={router} />);

/* Scripted states, then a ready marker the review spec waits for. */
// The scripts number the slots profile 0, seasons 1, other 2, video 3. The
// dialog now lists the required uploads first (profile, video) and the
// optional screenshots after them, so slots are found by their titles.
const dialogSlotTitles = [
  "Profile screenshot",
  "All seasons match & win rate",
  "Any other",
  "Skins video",
];
const dialogSlot = (index: number): HTMLElement => {
  const title = dialogSlotTitles.at(index);
  const card = [
    ...document.querySelectorAll<HTMLElement>(".sell-dialog .media-slot"),
  ].find(
    (slot) =>
      slot.querySelector(".media-slot-head strong")?.textContent === title,
  );
  if (!(card instanceof HTMLElement))
    throw new Error(`Missing dialog slot ${String(index)}`);
  return card;
};
const dialogInput = (index: number) =>
  dialogSlot(index).querySelector("input[type=file]");
const dialogPhase = (index: number, value: string) => () =>
  phase(dialogSlot(index)) === value;
const dialogSays = (index: number, value: string) => () =>
  dialogSlot(index).textContent.includes(value);

/** Drives the dialog's four slots (profile, seasons, other, video). */
async function scriptDialog() {
  await until(
    () => document.querySelectorAll(".sell-dialog .media-slot").length === 4,
    "dialog slots",
  );
  switch (scene) {
    case "uploading":
      choose(
        dialogInput(0),
        await pngFile("profile.png", "Profile", 150, SIZE.picUploading),
      );
      await until(dialogSays(0, "Uploading 42%"), "dialog picture uploading");
      await until(
        () => !!dialogSlot(1).querySelector("img"),
        "dialog seasons preview",
      );
      choose(
        dialogInput(1),
        await pngFile("seasons-new.png", "Seasons", 190, SIZE.picReplacing),
      );
      await until(dialogSays(1, "Replacing… 30%"), "dialog picture replacing");
      choose(dialogInput(3), mp4File("elite-skins.mp4", SIZE.sellerUploading));
      await until(dialogSays(3, "Uploading 42%"), "dialog video uploading");
      break;
    case "interrupted":
      choose(
        dialogInput(1),
        await pngFile("seasons.png", "Seasons", 120, SIZE.picDelayed),
      );
      await until(dialogPhase(1, "delayed"), "dialog check delayed");
      choose(dialogInput(3), mp4File("elite-skins.mp4", SIZE.sellerPaused));
      await until(dialogPhase(3, "uploading"), "dialog video sending");
      button(dialogSlot(3), "Pause").click();
      await until(dialogPhase(3, "paused"), "dialog video paused");
      break;
    case "waiting":
      await until(
        () =>
          [...dialogSlot(1).querySelectorAll("button")].some(
            (b) => b.textContent.trim() === "Remove",
          ),
        "dialog seasons ready",
      );
      button(dialogSlot(1), "Remove").click();
      await until(
        dialogPhase(1, "removal_uncertain"),
        "dialog removal not confirmed",
      );
      connection.offline = true;
      choose(dialogInput(3), mp4File("elite-skins.mp4", SIZE.sellerWaiting));
      await until(dialogPhase(3, "waiting"), "dialog waiting for connection");
      break;
    case "stopped":
      choose(dialogInput(3), mp4File("elite-skins.mp4", SIZE.sellerStopped));
      await until(dialogPhase(3, "stopped"), "dialog upload stopped");
      break;
    case "throttled":
      choose(dialogInput(3), mp4File("elite-skins.mp4", SIZE.sellerThrottled));
      await until(
        dialogSays(3, "Too many uploads. Continuing shortly"),
        "dialog too many uploads",
      );
      break;
    case "rejected":
      choose(
        dialogInput(2),
        new File(["login notes"], "notes.txt", { type: "text/plain" }),
      );
      await until(dialogPhase(2, "invalid"), "dialog invalid picture");
      choose(dialogInput(3), mp4File("long-video.mp4", SIZE.sellerRejected));
      await until(dialogPhase(3, "rejected"), "dialog rejected video");
      break;
    case "reopened":
      await until(
        dialogSays(3, "Upload stopped at 42%."),
        "dialog reopened draft",
      );
      break;
    case "reopened-resumed":
      await until(
        dialogSays(3, "Upload stopped at 42%."),
        "dialog reopened draft",
      );
      // The same file (same size and modification time) continues at 42%.
      choose(dialogInput(3), mp4File("elite-skins.mp4", SIZE.resume));
      await until(dialogSays(3, "Uploading 52%"), "dialog resumed upload");
      break;
    default:
      break;
  }
}

async function settle() {
  await until(() => !!document.querySelector("main"), "first render");
  if (view === "slots") await scriptSlots();
  if (view === "sell-dialog") await scriptDialog();
  if (view === "viewer-shape")
    await until(
      () =>
        !!document.querySelector(".account-gallery") ||
        !!document.querySelector('[role="alert"]'),
      "viewer video recorded",
      30000,
    );
  if (view === "listing-uploading") {
    choose(
      document.querySelector('input[aria-label="Video: Add video"]'),
      mp4File("listing-video.mp4", SIZE.listingUploading),
    );
    await until(
      () =>
        !!document
          .querySelector(".listing-media")
          ?.textContent.includes("Uploading 42%"),
      "listing video uploading",
    );
  }
  if (view === "news-editor") {
    choose(
      document.querySelector('[data-block-index="2"] input[type=file]'),
      mp4File("ranked-rewards.mp4", SIZE.newsUploading),
    );
    await until(
      () =>
        !!document
          .querySelector('[data-block-index="2"]')
          ?.textContent.includes("Uploading 42%"),
      "news video uploading",
    );
  }
}
/* Every scripted step is bounded: the spec always receives a ready marker
   (or the step that stalled) well inside its own 60 s wait. */
const SETTLE_LIMIT = 45000;
Promise.race([
  settle(),
  new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(new Error(`Timed out at step: ${progress.step}`));
    }, SETTLE_LIMIT);
  }),
])
  .then(() => {
    document.body.dataset.ready = "true";
  })
  .catch((cause: unknown) => {
    document.body.dataset.ready = "error";
    document.body.dataset.error =
      cause instanceof Error ? cause.message : "unknown";
  });
