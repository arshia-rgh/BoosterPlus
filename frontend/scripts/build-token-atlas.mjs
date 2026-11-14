// Derives the token emblem atlas (threejs-experience-spec §15.1, §16.3):
// ten 128 px cells from the existing ranks-176-v1.webp sprite, same rank
// order and recorded rights scope (mlbb-rank-artwork-2026-10-26.json),
// encoded as WebP by headless Chromium's canvas. Budget: ≤ 45 KB.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const source = new URL(
  "../public/artwork/mlbb-ranks/ranks-176-v1.webp",
  import.meta.url,
);
const target = new URL(
  "../public/artwork/scenes/ranks-128-tokens.webp",
  import.meta.url,
);
const sprite = (await readFile(source)).toString("base64");
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const dataUrl = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/webp;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 128;
    const context = canvas.getContext("2d");
    context.imageSmoothingQuality = "high";
    for (let cell = 0; cell < 10; cell += 1)
      context.drawImage(
        image,
        cell * 176,
        0,
        176,
        176,
        cell * 128,
        0,
        128,
        128,
      );
    return canvas.toDataURL("image/webp", 0.42);
  }, sprite);
  const bytes = Buffer.from(dataUrl.split(",")[1], "base64");
  if (bytes.length > 45 * 1024)
    throw new Error(`Atlas ${bytes.length} bytes exceeds 45 KB`);
  await mkdir(new URL(".", target), { recursive: true });
  await writeFile(target, bytes);
  console.log(`ranks-128-tokens.webp: ${bytes.length} bytes`);
} finally {
  await browser.close();
}
