import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { authURL } from "./identity-fixtures";
import { sessionSchema } from "../../app/identity/api";
import { z } from "../../app/validation";

const mediaSchema = z.object({ id: z.string(), state: z.string() });

/**
 * MEDIA202: submitting an account sale requires a current profile picture.
 * Uploads a small synthetic picture through the seller media flow (intent,
 * bytes, finalize, scan) and binds it to the submission's profile slot.
 */
export async function addProfilePicture(
  page: Page,
  submission: string,
  conversation: string,
) {
  const bytes = readFileSync("tests/fixtures/proof.png");
  const session = sessionSchema.parse(
    await (await page.request.get(authURL(page, "session"))).json(),
  );
  const headers = {
    Origin: "http://127.0.0.1:4173",
    "X-CSRF-Token": session.csrf_token,
    "X-Playora-Portal": "customer",
  };
  const intent = await page.request.post("/api/v1/media", {
    headers,
    data: {
      request_key: randomUUID(),
      conversation_id: conversation,
      visibility: "public",
      checksum: createHash("sha256").update(bytes).digest("hex"),
      size: bytes.length,
      content_type: "image/png",
    },
  });
  expect(intent.ok(), `media intent: ${String(intent.status())}`).toBe(true);
  const { id } = mediaSchema.parse(await intent.json());
  const put = await page.request.put(`/api/v1/media/${id}/bytes`, {
    headers: { ...headers, "Content-Type": "application/octet-stream" },
    data: bytes,
  });
  expect(put.ok(), `media bytes: ${String(put.status())}`).toBe(true);
  const finalized = await page.request.post(`/api/v1/media/${id}/finalize`, {
    headers,
    data: {},
  });
  expect(finalized.ok(), `media finalize: ${String(finalized.status())}`).toBe(
    true,
  );
  await expect
    .poll(
      async () =>
        mediaSchema.parse(
          await (
            await page.request.get(`/api/v1/media/${id}`, { headers })
          ).json(),
        ).state,
      { timeout: 60000 },
    )
    .toBe("ready");
  const bound = await page.request.post(
    `/api/v1/submissions/${submission}/media`,
    { headers, data: { slot: "profile", media_id: id } },
  );
  expect(bound.ok(), `profile slot: ${String(bound.status())}`).toBe(true);
}

/**
 * SIMPLE234: submitting also requires a ready skins video. Uploads the small
 * synthetic MP4 through the chunked seller video flow the sell form uses
 * (media/video-upload.ts: intent with per-chunk checksums, chunk bytes,
 * finalize, scan) and binds it to the submission's video slot.
 */
export async function addSkinsVideo(page: Page, submission: string) {
  const bytes = readFileSync("tests/fixtures/media/sample-h264.mp4");
  const CHUNK = 4 * 1024 * 1024;
  const chunks: Buffer[] = [];
  for (let start = 0; start < bytes.length; start += CHUNK)
    chunks.push(bytes.subarray(start, start + CHUNK));
  const session = sessionSchema.parse(
    await (await page.request.get(authURL(page, "session"))).json(),
  );
  const headers = {
    Origin: "http://127.0.0.1:4173",
    "X-CSRF-Token": session.csrf_token,
    "X-Playora-Portal": "customer",
  };
  const intent = await page.request.post("/api/v1/media/videos", {
    headers,
    data: {
      request_key: randomUUID(),
      purpose: "seller",
      submission_id: submission,
      size: bytes.length,
      content_type: "video/mp4",
      chunks: chunks.map((chunk) =>
        createHash("sha256").update(chunk).digest("hex"),
      ),
    },
  });
  expect(intent.ok(), `video intent: ${String(intent.status())}`).toBe(true);
  const { id } = mediaSchema.parse(await intent.json());
  for (const [index, chunk] of chunks.entries()) {
    const put = await page.request.put(
      `/api/v1/media/videos/${id}/chunks/${String(index)}/bytes`,
      {
        headers: { ...headers, "Content-Type": "application/octet-stream" },
        data: chunk,
      },
    );
    expect(
      put.ok(),
      `video chunk ${String(index)}: ${String(put.status())}`,
    ).toBe(true);
  }
  const finalized = await page.request.post(
    `/api/v1/media/videos/${id}/finalize`,
    { headers, data: {} },
  );
  expect(finalized.ok(), `video finalize: ${String(finalized.status())}`).toBe(
    true,
  );
  await expect
    .poll(
      async () =>
        mediaSchema.parse(
          await (
            await page.request.get(`/api/v1/media/videos/${id}/status`, {
              headers,
            })
          ).json(),
        ).state,
      { timeout: 60000 },
    )
    .toBe("ready");
  const bound = await page.request.post(
    `/api/v1/submissions/${submission}/media`,
    { headers, data: { slot: "video", media_id: id } },
  );
  expect(bound.ok(), `video slot: ${String(bound.status())}`).toBe(true);
}
