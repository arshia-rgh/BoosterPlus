// Synthetic MEDIA202 review data. No customer data, real files or live identifiers.
import { emptyConfiguration, emptyField } from "../../../app/catalog/model";
import {
  productSchema,
  publicListingSchema,
  type Listing,
  type Product,
  type PublicListing,
} from "../../../app/resale/model";
import type { Submission } from "../../../app/submissions/model";
import type { SlotMedia } from "../../../app/media/video-model";
import type { Block, Definition } from "../../../app/news/model";
import {
  emptyBlock,
  emptyDefinition,
  videoPath,
} from "../../../app/news/model";
import type { FieldIssue } from "../../../app/ui/form-validation";
import account from "../readability/account.json";
import { BROKEN_SLOT, LIGHT_SLOT, V_BROKEN, V_PUBLIC } from "./ids";

export const NOW = "2026-10-29T09:00:00Z";
export const MiB = 1024 * 1024;
const uuid = (prefix: string, n: number) =>
  `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;

/* Public listing and its media. Ids are hex so the public schemas accept them. */
export const LISTING = "0202a000-0000-4000-8000-000000000166";
export const RELEASE = "0202a000-0000-4000-8000-000000001166";
export const image = (n: number) =>
  `/api/v1/accounts/${LISTING}/images/${String(n)}?release=${RELEASE}`;
/** Answered with 404 by the review server (picture failure). */
export const BROKEN_IMAGE = image(BROKEN_SLOT);
export { V_BROKEN, V_PUBLIC };

const base = publicListingSchema.parse({ ...account, id: LISTING });
function publicListing(change: Partial<PublicListing>): PublicListing {
  return {
    ...structuredClone(base),
    id: LISTING,
    release_id: RELEASE,
    ...change,
  };
}
const video = (url: string) => ({
  url,
  duration_ms: 161000,
  width: 1920,
  height: 1080,
});
export const detailListings: Record<string, PublicListing> = {
  "detail-pictures": publicListing({ images: [image(0), image(1), image(2)] }),
  "detail-video": publicListing({
    images: [image(0), image(1), image(2), image(3), image(4)],
    thumbnail: true,
    video: video(`/api/v1/videos/${V_PUBLIC}`),
  }),
  "detail-video-only": publicListing({
    images: [image(0)],
    thumbnail: true,
    video: video(`/api/v1/videos/${V_PUBLIC}`),
  }),
  "detail-none": publicListing({ images: [] }),
  "detail-failures": publicListing({
    images: [image(0), image(1), BROKEN_IMAGE],
    thumbnail: true,
    video: video(`/api/v1/videos/${V_BROKEN}`),
  }),
};

/** Marketplace cards with and without the Video chip. */
export const cardListings: PublicListing[] = [
  publicListing({
    id: uuid("0202c001", 1),
    images: [image(0)],
    thumbnail: true,
    video: video(`/api/v1/videos/${V_PUBLIC}`),
  }),
  publicListing({ id: uuid("0202c001", 2), images: [image(1)] }),
  publicListing({
    id: uuid("0202c001", 3),
    images: [],
    video: video(`/api/v1/videos/${V_PUBLIC}`),
  }),
  publicListing({
    id: uuid("0202c001", 4),
    images: [image(2)],
    product: {
      ...base.product,
      title:
        "Mythical Glory account with a longer Collector and Legend collection title",
    },
  }),
  // The Video chip over a light picture (contrast check, B4).
  publicListing({
    id: uuid("0202c001", 5),
    images: [image(LIGHT_SLOT)],
    thumbnail: true,
    video: video(`/api/v1/videos/${V_PUBLIC}`),
  }),
];

/* Seller uploads (submission slots). */
export const SUBMISSION = uuid("0202d000", 1);
export const CONVERSATION = uuid("0202d000", 2);
/** Its admin thread contains a seller attachment sent before MEDIA202. */
export const LEGACY_CONVERSATION = uuid("0202d000", 3);
const slotItem = (
  slot: SlotMedia["slot"],
  n: number,
  extra: Partial<SlotMedia> = {},
): SlotMedia => ({
  slot,
  kind: slot === "video" ? "video" : "image",
  id: uuid("0202e000", n),
  current: true,
  state: "ready",
  size: 1258291,
  content_type: "image/png",
  bound_at: NOW,
  width: 1080,
  height: 2400,
  ...extra,
});
export const sellerVideo = slotItem("video", 4, {
  content_type: "video/mp4",
  size: 190840832,
  duration_ms: 161000,
  width: 1920,
  height: 1080,
});
export const sellerAll: SlotMedia[] = [
  slotItem("profile", 1),
  slotItem("seasons", 2, { content_type: "image/jpeg", size: 845000 }),
  slotItem("other", 3, {
    content_type: "image/webp",
    size: 512000,
    width: 1600,
    height: 900,
  }),
  sellerVideo,
  slotItem("profile", 5, { current: false, size: 990000 }),
  // A superseded file whose check has not finished: "Not ready", no preview.
  slotItem("other", 7, { current: false, state: "processing" }),
];
export const sellerPartial: SlotMedia[] = [
  slotItem("profile", 1),
  slotItem("other", 3, { state: "processing" }),
  slotItem("video", 6, {
    content_type: "video/mp4",
    state: "rejected",
    size: 3 * MiB,
  }),
];
export function submission(
  media: SlotMedia[],
  conversation = CONVERSATION,
): Submission {
  return {
    submission: {
      id: SUBMISSION,
      version: 3,
      title: "My Mythic account",
      game: "Mobile Legends",
      slug: "mobile-legends",
      state: "submitted",
      created_at: NOW,
      updated_at: NOW,
    },
    offer: {
      id: "release",
      game_id: "game",
      slug: "mobile-legends",
      version: 1,
      configuration: emptyConfiguration("Mobile Legends"),
      paused: false,
      created_at: NOW,
    },
    answers: {},
    ownership_notes: "",
    ownership_declared: true,
    ownership_statement: "authority",
    note: "",
    conversation_id: conversation,
    media,
  };
}

/* Staff listing media (admin artwork ids are UUIDs, as the editor requires). */
export const LISTING_DRAFT = uuid("0202f000", 1);
export const THUMB = uuid("0202f100", 1);
export const PICTURES = [2, 3, 4, 5].map((n) => uuid("0202f100", n));
export const V_LISTING = uuid("0202f200", 1);
export const V_LISTING_HEVC = uuid("0202f200", 2);
export const LEGACY = [1, 2, 3, 4, 5, 6].map((n) => uuid("0202f300", n));
const draft: Product = productSchema.parse(account.product);
export function product(change: Partial<Product> = {}): Product {
  return { ...structuredClone(draft), media_ids: [], ...change };
}
export const listingVideo = (
  id: string,
  codec = "avc1",
): NonNullable<Listing["video"]> => ({
  id,
  state: "ready",
  duration_ms: 161000,
  width: 1920,
  height: 1080,
  video_codec: codec,
  size: 40_000_000,
});
export const fullMedia: Partial<Product> = {
  thumbnail_id: THUMB,
  picture_ids: [...PICTURES],
  video_id: V_LISTING,
};
/** The private staff preview of a draft with listing media. */
export function previewListing(): PublicListing {
  return {
    id: LISTING_DRAFT,
    release_id: "",
    game: "Mobile Legends",
    slug: "mobile-legends",
    state: "draft",
    product: product(fullMedia),
    images: [],
  };
}
export const legacyIssues: FieldIssue[] = [
  { path: "product.media_ids", message: "Keep up to 4 pictures." },
];

/* Staff upload sizes identify each scripted upload in the network fixture. */
export const SIZE = {
  sellerUploading: 12.5 * MiB,
  sellerPaused: 9.5 * MiB + 1,
  sellerStopped: 9.5 * MiB + 2,
  sellerWaiting: 9.5 * MiB + 3,
  listingUploading: 12.5 * MiB + 4,
  newsUploading: 12.5 * MiB + 5,
  sellerThrottled: 12.5 * MiB + 6,
  sellerRejected: 3 * MiB,
  resume: 9.5 * MiB,
  /* Seller dialog pictures (exact padded PNG sizes). */
  picUploading: 1_500_001,
  picReplacing: 1_500_002,
  picDelayed: 1_500_003,
} as const;
export const V = {
  sellerUploading: uuid("0202b100", 1),
  sellerPaused: uuid("0202b100", 2),
  sellerStopped: uuid("0202b100", 3),
  sellerWaiting: uuid("0202b100", 4),
  sellerRejected: uuid("0202b100", 5),
  resume: uuid("0202b100", 6),
  listingUploading: uuid("0202b100", 7),
  newsUploading: uuid("0202b100", 8),
  sellerThrottled: uuid("0202b100", 9),
  newsReady: uuid("0202b200", 1),
  newsChecking: uuid("0202b200", 2),
  newsHevc: uuid("0202b200", 3),
  newsHeavy: uuid("0202b200", 4),
  newsAdvised: uuid("0202b200", 6),
} as const;
/** Unique resume scopes so scripted uploads never share a resume record. */
export const RESUME_SCOPE = "media202-resume-submission";

/* Seller "Sell your account" dialog scenes (step 2 slot states). */
export const DIALOG_SUBMISSION = uuid("0202d100", 1);
export const DIALOG_CONVERSATION = uuid("0202d100", 2);
const ready = (slot: SlotMedia["slot"], n: number): SlotMedia =>
  slotItem(slot, 20 + n, {
    id: uuid("0202d200", n),
    ...(slot === "video"
      ? {
          content_type: "video/mp4",
          size: 190840832,
          duration_ms: 161000,
          width: 1920,
          height: 1080,
        }
      : {}),
  });
/** Server media each dialog scene starts with; scripted choices do the rest. */
export const dialogMedia: Record<string, SlotMedia[]> = {
  uploading: [
    ready("seasons", 2),
    slotItem("other", 23, { id: uuid("0202d200", 3), state: "processing" }),
  ],
  interrupted: [
    ready("profile", 1),
    slotItem("other", 23, { id: uuid("0202d200", 3), state: "rejected" }),
  ],
  waiting: [ready("profile", 1), ready("seasons", 2)],
  stopped: [ready("profile", 1)],
  throttled: [ready("profile", 1)],
  rejected: [ready("profile", 1)],
  ready: [
    ready("profile", 1),
    ready("seasons", 2),
    ready("other", 3),
    ready("video", 4),
  ],
  reopened: [ready("profile", 1)],
  "reopened-resumed": [ready("profile", 1)],
  "needs-information": [ready("profile", 1)],
};
export function dialogSubmission(scene: string): Submission {
  const value = submission(
    structuredClone(dialogMedia[scene] ?? []),
    DIALOG_CONVERSATION,
  );
  value.submission = {
    ...value.submission,
    id: DIALOG_SUBMISSION,
    title: "My Mythic account",
    state: scene === "needs-information" ? "needs_information" : "draft",
  };
  value.offer = {
    ...value.offer,
    configuration: {
      ...value.offer.configuration,
      intake: {
        name: "Account details",
        description:
          "Mention your rank, server and notable items. Your review remains private.",
        fields: [
          {
            ...emptyField("region"),
            key: "region",
            label: "Region",
            type: "short_text",
            stage: "order",
            required: true,
            max_length: 80,
          },
        ],
        rules: [],
      },
    },
  };
  value.answers = { region: "Europe" };
  if (scene === "required") {
    // MEDIA203: every required-answer kind, nothing answered yet.
    const intake = value.offer.configuration.intake;
    if (intake)
      intake.fields = [
        {
          ...emptyField("region"),
          key: "region",
          label: "Region",
          type: "select",
          stage: "order",
          required: true,
          options: [
            { key: "europe", label: "Europe", units: 0 },
            { key: "asia", label: "Asia", units: 0 },
            { key: "americas", label: "Americas", units: 0 },
          ],
        },
        {
          ...emptyField("platform"),
          key: "platform",
          label: "Platform",
          type: "radio",
          stage: "order",
          required: true,
          options: [
            { key: "mobile", label: "Mobile", units: 0 },
            { key: "pc", label: "PC emulator", units: 0 },
          ],
        },
        {
          ...emptyField("mobile_device"),
          key: "mobile_device",
          label: "Phone model",
          type: "short_text",
          stage: "order",
          required: true,
          max_length: 60,
          visible_when: {
            op: "eq",
            field: "platform",
            values: ["mobile"],
            children: [],
          },
        },
        {
          ...emptyField("server_id"),
          key: "server_id",
          label: "Server ID",
          help: "Shown under your profile name in the game.",
          type: "short_text",
          stage: "order",
          required: true,
          max_length: 20,
        },
        {
          ...emptyField("modes"),
          key: "modes",
          label: "Modes you play",
          type: "multiselect",
          stage: "order",
          required: true,
          min_selections: 1,
          max_selections: 3,
          options: [
            { key: "ranked", label: "Ranked", units: 0 },
            { key: "classic", label: "Classic", units: 0 },
            { key: "brawl", label: "Brawl", units: 0 },
          ],
        },
      ];
    value.answers = {};
  }
  value.ownership_declared = false;
  value.note =
    scene === "needs-information"
      ? "Please replace the profile picture with one that shows your rank."
      : "";
  return value;
}

/* News. */
export const ARTICLE = uuid("0202a100", 1);
const videoBlock = (url: string, alt: string, source: string, text = "") => ({
  ...emptyBlock("video"),
  url,
  alt,
  source,
  text,
});
export const editorBlocks: Block[] = [
  {
    ...emptyBlock("paragraph"),
    text: "Season 34 adds a new ranked reward track and adjusts two heroes.",
  },
  videoBlock("", "", ""),
  videoBlock("", "Ranked reward walkthrough", "PLAYORA Editorial Team"),
  videoBlock(
    videoPath(V.newsChecking),
    "Patch hero changes",
    "PLAYORA Editorial Team",
  ),
  videoBlock(
    videoPath(V.newsReady),
    "Season 34 reward skins shown in the lobby",
    "PLAYORA Editorial Team · recorded in game",
    "Season 34 rewards",
  ),
  videoBlock(videoPath(V.newsHevc), "", "PLAYORA Editorial Team"),
];
/** MEDIA211 streaming notes (warnings only): heavy and advisory. */
export const streamingBlocks: Block[] = [
  videoBlock(
    videoPath(V.newsHeavy),
    "Phone recording of the new skin",
    "PLAYORA Editorial Team",
  ),
  videoBlock(
    videoPath(V.newsAdvised),
    "Ranked reward walkthrough",
    "PLAYORA Editorial Team",
  ),
];
export const streamingIssues: FieldIssue[] = [];
export const newsIssues: FieldIssue[] = [
  { path: "blocks.1.url", message: "Upload a video for this block." },
  {
    path: "blocks.5.alt",
    message: "Describe this video in 1–300 characters.",
  },
];
export const article: Definition = {
  ...emptyDefinition,
  title: "Season 34: ranked rewards and hero adjustments",
  slug: "season-34-ranked-rewards",
  kind: "update",
  summary: "What changes in the new season, with short gameplay videos.",
  source: "Synthetic review article. Recorded by the PLAYORA Editorial Team.",
  blocks: [
    {
      ...emptyBlock("paragraph"),
      text: "The new season starts with a reward track for every rank.",
    },
    videoBlock(
      `/api/v1/videos/${V_PUBLIC}`,
      "Season 34 reward skins shown in the lobby",
      "PLAYORA Editorial Team",
      "Season 34 rewards",
    ),
    { ...emptyBlock("heading"), text: "Hero adjustments" },
    {
      ...emptyBlock("paragraph"),
      text: "Two heroes receive balance changes. The clip below is unavailable on purpose to show the failure state.",
    },
    videoBlock(
      `/api/v1/videos/${V_BROKEN}`,
      "Hero adjustment comparison",
      "PLAYORA Editorial Team",
    ),
  ],
};
