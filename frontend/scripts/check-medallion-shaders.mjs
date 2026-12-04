// Medallion shader-link check (BT-10b). The storefront build prunes three's
// shader chunks (scripts/three-shader-prune.mjs); this proves, on the real
// GPU, that every program the medallions compile still links.
//
// Run against a storefront production build (BT-10b step 2: the medallions
// ship in every storefront build), for example:
//   node scripts/check-medallion-shaders.mjs http://implb.localhost:5401
//
// In headless Chromium on the GPU (environment.md §10) it records the four
// liveness checks and the WebGL renderer string, then on the home hero
// ladder (Epic V → Legend V) at 1440 × 900, DPR 2:
// - waits for both endpoints' first medallion frame (data-medallion="ready");
// - asks the medallion module to compile its scene (RoomEnvironment, the
//   shipped look) and reads every program's LINK_STATUS and info log;
// - fails on any unlinked program, any "Shader Error" or WebGL error in the
//   console, or any page error.
import { chromium } from "@playwright/test";

const origin = process.argv[2] ?? "http://127.0.0.1:5305";
const failures = [];
const browser = await chromium.launch({
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    reducedMotion: "no-preference",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(`page error: ${error.message}`));
  page.on("console", (message) => {
    const text = message.text();
    if (/Shader Error|WebGL: |GL_INVALID|THREE\.WebGLProgram/.test(text))
      errors.push(`console: ${text.slice(0, 300)}`);
  });
  await page.goto(`${origin}/`, { waitUntil: "load" });

  // environment.md §10: the four checks and the renderer string.
  const liveness = await page.evaluate(async () => {
    const frames = await new Promise((resolve) => {
      let count = 0;
      const start = performance.now();
      const tick = () => {
        count += 1;
        if (performance.now() - start < 2000) requestAnimationFrame(tick);
        else resolve(count);
      };
      requestAnimationFrame(tick);
    });
    const before = document.timeline.currentTime;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const timeline = Number(document.timeline.currentTime) - Number(before);
    const observed = await new Promise((resolve) => {
      const probe = document.createElement("div");
      probe.style.cssText = "position:fixed;top:0;left:0;width:4px;height:4px";
      document.body.append(probe);
      const started = performance.now();
      const io = new IntersectionObserver(() => {
        io.disconnect();
        probe.remove();
        resolve(performance.now() - started);
      });
      io.observe(probe);
      setTimeout(() => resolve(null), 1000);
    });
    const gl = document.createElement("canvas").getContext("webgl2");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return {
      visibility: document.visibilityState,
      frames,
      timeline: Math.round(timeline),
      io: observed === null ? null : Math.round(observed),
      renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null,
    };
  });
  console.log(`liveness: ${JSON.stringify(liveness)}`);
  if (
    liveness.visibility !== "visible" ||
    liveness.frames < 60 ||
    liveness.timeline < 900 ||
    liveness.io === null ||
    !/ANGLE|Metal|Apple|NVIDIA|AMD|Intel/i.test(liveness.renderer ?? "") ||
    /SwiftShader|llvmpipe|Software/i.test(liveness.renderer ?? "")
  )
    failures.push(
      `liveness checks failed (not valid GPU evidence): ${JSON.stringify(liveness)}`,
    );

  // Both endpoints draw a first frame on the hero ladder.
  const ready = await page
    .waitForFunction(
      () => document.querySelectorAll('[data-medallion="ready"]').length >= 2,
      undefined,
      { timeout: 15_000 },
    )
    .then(
      () => true,
      () => false,
    );
  const canvases = await page.evaluate(() => ({
    medallion: document.querySelectorAll("canvas.rank-medallion").length,
    ready: document.querySelectorAll('[data-medallion="ready"]').length,
  }));
  console.log(`endpoints: ${JSON.stringify(canvases)}`);
  if (!ready) failures.push("the two endpoint medallions never drew a frame");

  // Every program the shipped look compiles.
  const report = await page.evaluate(
    () => window.__playoraMedallions?.shaderReport() ?? null,
  );
  if (!report)
    failures.push("no medallion module on the page (not on the Full tier?)");
  for (const look of report ?? []) {
    console.log(
      `${look.light}: ${look.programs.length} programs: ${look.programs.map((program) => `${program.name}${program.linked ? "" : " (NOT LINKED)"}`).join(", ")}`,
    );
    if (!look.programs.length)
      failures.push(`${look.light}: no program compiled`);
    for (const program of look.programs)
      if (!program.linked)
        failures.push(
          `${look.light}: ${program.name} did not link: ${program.log.slice(0, 300)}`,
        );
  }
  failures.push(...errors);
  await context.close();
} finally {
  await browser.close();
}
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("Medallion shaders: PASS");
