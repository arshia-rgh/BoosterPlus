import { expect, it } from "vitest";
import { listingSchema, publicListingSchema } from "./model";

const release = "11111111-1111-4111-8111-111111111111";
const product = {
  title: "Mythic account",
  description: "Reviewed account description",
  region: "Europe",
  rank: "Mythic",
  attributes: [],
  media_ids: [],
  currency: "USD",
  amount_minor: "1050",
  sale_terms: "Sale terms",
  transfer_requirements: "Transfer terms",
  dispute_terms: "Dispute terms",
  acknowledgement_terms: "Acknowledgement terms",
  dispute_hours: 24,
  delivery_min_hours: 1,
  delivery_max_hours: 24,
};
const listing = {
  id: "acc",
  release_id: release,
  game: "Mobile Legends",
  slug: "mobile-legends",
  state: "published",
  product,
  images: [`/api/v1/accounts/acc/images/0?release=${release}`],
};

it("accepts the thumbnail flag and same-origin public video streams only", () => {
  const parsed = publicListingSchema.parse({
    ...listing,
    images: [0, 1, 4].map(
      (slot) =>
        `/api/v1/accounts/acc/images/${String(slot)}?release=${release}`,
    ),
    thumbnail: true,
    video: { url: "/api/v1/videos/22222222-2222-4222-8222-222222222222" },
  });
  expect(parsed.thumbnail).toBe(true);
  // List responses may omit metadata; it defaults to unknown (0).
  expect(parsed.video).toEqual({
    url: "/api/v1/videos/22222222-2222-4222-8222-222222222222",
    duration_ms: 0,
    width: 0,
    height: 0,
  });
  for (const url of [
    "https://cdn.example/videos/22222222-2222-4222-8222-222222222222",
    "/api/v1/videos/22222222-2222-4222-8222-222222222222?x=1",
    "/api/v1/admin/media/videos/22222222-2222-4222-8222-222222222222/content",
    "/api/v1/videos/../../admin",
  ])
    expect(
      publicListingSchema.safeParse({ ...listing, video: { url } }).success,
    ).toBe(false);
});

it("keeps the earlier public image path rule and legacy listings unchanged", () => {
  const legacy = publicListingSchema.parse(listing);
  expect(legacy.thumbnail).toBeUndefined();
  expect(legacy.video).toBeUndefined();
  for (const image of [
    `/api/v1/accounts/acc/images/8?release=${release}`,
    `/api/v1/artwork/${release}/wide`,
    `https://example.com/api/v1/accounts/acc/images/0?release=${release}`,
  ])
    expect(
      publicListingSchema.safeParse({ ...listing, images: [image] }).success,
    ).toBe(false);
});

it("reads staff listing media and the draft video summary", () => {
  const row = listingSchema.parse({
    id: "listing",
    submission_id: "submission",
    offer_id: "offer",
    origin: "playora",
    ownership: "playora",
    version: 2,
    state: "draft",
    game: "Mobile Legends",
    slug: "mobile-legends",
    release_id: "",
    draft: {
      ...product,
      thumbnail_id: release,
      picture_ids: [release.replace(/1/g, "3")],
      video_id: release.replace(/1/g, "4"),
    },
    video: {
      id: release.replace(/1/g, "4"),
      state: "ready",
      duration_ms: 161000,
      width: 1920,
      height: 1080,
      video_codec: "hvc1",
    },
  });
  expect(row.draft.picture_ids).toHaveLength(1);
  expect(row.video?.video_codec).toBe("hvc1");
  expect(
    listingSchema.safeParse({
      ...row,
      video: { ...row.video, state: "processing" },
    }).success,
  ).toBe(false);
});
