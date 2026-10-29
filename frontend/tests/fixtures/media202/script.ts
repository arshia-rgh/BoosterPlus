// Drives slots into their review states through the real file-input path.

/** The scripted step currently awaited, reported if the fixture stalls. */
export const progress = { step: "start" };

/** Waits for a DOM condition; throws with a readable label on timeout. */
export async function until(
  check: () => boolean,
  label: string,
  timeout = 20000,
) {
  progress.step = label;
  const end = performance.now() + timeout;
  while (!check()) {
    if (performance.now() > end) throw new Error(`Timed out: ${label}`);
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

/** Selects a file exactly as the native chooser would (change event). */
export function choose(input: Element | null | undefined, file: File) {
  if (!(input instanceof HTMLInputElement))
    throw new Error("Missing file input");
  const transfer = new DataTransfer();
  transfer.items.add(file);
  input.files = transfer.files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

/**
 * A small synthetic PNG screenshot (canvas). `size` pads it to an exact byte
 * count (trailing bytes after IEND are ignored by decoders) so the in-page
 * network can script each upload by its declared size.
 */
export async function pngFile(
  name: string,
  label: string,
  hue: number,
  size?: number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 540;
  canvas.height = 1200;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 540, 1200);
    gradient.addColorStop(0, `hsl(${String(hue)} 45% 20%)`);
    gradient.addColorStop(1, `hsl(${String(hue + 40)} 55% 36%)`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, 540, 1200);
    context.fillStyle = "#e7c78a";
    context.font = "bold 44px sans-serif";
    context.textAlign = "center";
    context.fillText(label, 270, 600);
  }
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/png");
  });
  const body = blob ?? new Blob([new Uint8Array(64)]);
  const parts: BlobPart[] = [body];
  if (size !== undefined) {
    if (body.size > size)
      throw new Error(`Synthetic ${name} exceeds ${String(size)} bytes`);
    parts.push(new Uint8Array(size - body.size));
  }
  return new File(parts, name, { type: "image/png", lastModified: 1 });
}

/**
 * A synthetic MP4 head: one `ftyp` box with allowlisted brands, which is all
 * the client pre-check reads. Built in the page, so scripted uploads never
 * wait on a network fetch of the sample (the earlier fetch was the only
 * unbounded step before the ready marker). It has no decodable frame, which
 * also exercises the glyph + file name fallback (MEDIA202 R1-01).
 */
export function mp4Head(): Uint8Array<ArrayBuffer> {
  const text = (value: string) => [...new TextEncoder().encode(value)];
  return new Uint8Array([
    0,
    0,
    0,
    24,
    ...text("ftyp"),
    ...text("isom"),
    0,
    0,
    2,
    0,
    ...text("isom"),
    ...text("mp41"),
  ]);
}

/** A synthetic video padded to an exact scripted size. */
export function mp4File(name: string, size: number) {
  const head = mp4Head();
  return new File(
    [head, new Uint8Array(Math.max(0, size - head.byteLength))],
    name,
    { type: "video/mp4", lastModified: 1 },
  );
}

/** The slot card at `index` within a review group. */
export function slot(group: string, index: number): HTMLElement {
  const card = document
    .querySelectorAll<HTMLElement>(`[data-group="${group}"] .media-slot`)
    .item(index);
  if (!(card instanceof HTMLElement))
    throw new Error(`Missing slot ${group}[${String(index)}]`);
  return card;
}

export function phase(card: HTMLElement) {
  return card.dataset.phase ?? "";
}

export function button(card: HTMLElement, text: string) {
  const match = [...card.querySelectorAll("button")].find(
    (b) => b.textContent.trim() === text,
  );
  if (!match) throw new Error(`Missing button ${text}`);
  return match;
}

/**
 * A short playable WebM recorded from a canvas in the page (MediaRecorder),
 * so viewer sizing is reviewed with real 16:9 and portrait frames without a
 * committed binary. Returns a blob URL.
 */
export async function recordVideo(
  width: number,
  height: number,
  ms = 1200,
): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  const draw = (time: number) => {
    const gradient = context.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#173a2a");
    gradient.addColorStop(1, "#2f6a4c");
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
    context.strokeStyle = "#e7c78a";
    context.lineWidth = 8;
    context.strokeRect(4, 4, width - 8, height - 8);
    context.fillStyle = "#e7c78a";
    context.beginPath();
    context.arc(
      width / 2 + (Math.sin(time / 200) * width) / 4,
      height / 2,
      Math.min(width, height) / 8,
      0,
      Math.PI * 2,
    );
    context.fill();
    context.fillStyle = "#f1f7f2";
    context.font = `bold ${String(Math.round(Math.min(width, height) / 10))}px sans-serif`;
    context.textAlign = "center";
    context.fillText(
      `${String(width)} × ${String(height)}`,
      width / 2,
      height / 4,
    );
  };
  draw(0);
  const type = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ].find((value) => MediaRecorder.isTypeSupported(value));
  if (!type) throw new Error("MediaRecorder cannot record WebM");
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType: type });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size) chunks.push(event.data);
  };
  const stopped = new Promise<void>((resolve) => {
    recorder.onstop = () => {
      resolve();
    };
  });
  recorder.start(100);
  const start = performance.now();
  await new Promise<void>((resolve) => {
    const timer = setInterval(() => {
      const elapsed = performance.now() - start;
      draw(elapsed);
      if (elapsed >= ms) {
        clearInterval(timer);
        resolve();
      }
    }, 33);
  });
  recorder.stop();
  await stopped;
  for (const track of stream.getTracks()) track.stop();
  return URL.createObjectURL(new Blob(chunks, { type: "video/webm" }));
}
