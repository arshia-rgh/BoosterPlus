import mlbbDepth from "./mlbb-depth-768.jpg";

/**
 * World depth island (DESIGN §11.2, D4; docs/redesign/06-3d-plan.md §3).
 * Raw WebGL 2, one fragment shader on a full-screen triangle. The hero
 * aperture's own decoded image is the colour texture; a greyscale depth map
 * (white = near) shifts near layers against far ones. The effect starts and
 * ends on a frame identical to the still image, settles once, then releases
 * the GL context and removes its canvas. No loop, no pointer input.
 */

type Scene = {
  depth: string;
  /** Subject centre in image UV (y down): dolly centre and the one radial light. */
  focusPoint: [number, number];
};

const scenes: Partial<Record<string, Scene>> = {
  mlbb: { depth: mlbbDepth, focusPoint: [0.7, 0.33] },
};

/**
 * The focus plane sits on the subject (depth ≈ 0.95), so the character stays
 * still and the world behind her moves: no tearing on hair, face or string
 * (design review W3D-01). Far layers shift by up to ~0.9 × shiftAmount in
 * image UV at the peak, along shiftDirection.
 */
const focusDepth = 0.93;
const shiftAmount = 0.01;
const shiftDirection: [number, number] = [1, -0.35];
/** Far layers grow by up to ~2% at the peak: the view eases into the world. */
const dollyAmount = 0.02;
/** Luminance lift of the one radial light at the peak (7%). */
const lightAmount = 0.07;

export type Box = { width: number; height: number };
export type Position = { x: number; unit: "%" | "px" }[];

/** Parses a computed `object-position` ("50% 30%", "12px 0%"). */
export function parsePosition(value: string): Position {
  const parts = value.trim().split(/\s+/).slice(0, 2);
  const parsed = parts.map((part) => {
    const unit: "%" | "px" = part.endsWith("px") ? "px" : "%";
    const x = Number.parseFloat(part);
    return { x: Number.isFinite(x) ? x : 50, unit };
  });
  while (parsed.length < 2) parsed.push({ x: 50, unit: "%" });
  return parsed;
}

/**
 * The UV transform `object-fit: cover` applies: image UV = box UV × scale +
 * offset, so the GL frame lines up with the still image pixel for pixel.
 */
export function coverTransform(box: Box, image: Box, position: Position) {
  const fit = Math.max(box.width / image.width, box.height / image.height);
  const drawn = [image.width * fit, image.height * fit] as const;
  const size = [box.width, box.height] as const;
  const result = { scale: [0, 0], offset: [0, 0] };
  for (const axis of [0, 1] as const) {
    // eslint-disable-next-line security/detect-object-injection -- axis is the literal 0 | 1.
    const place = position[axis] ?? { x: 50, unit: "%" as const };
    // eslint-disable-next-line security/detect-object-injection -- axis is the literal 0 | 1.
    const free = size[axis] - drawn[axis];
    const start = place.unit === "px" ? place.x : (free * place.x) / 100;
    // eslint-disable-next-line security/detect-object-injection -- axis is the literal 0 | 1.
    result.scale[axis] = size[axis] / drawn[axis];
    // eslint-disable-next-line security/detect-object-injection -- axis is the literal 0 | 1.
    result.offset[axis] = -start / drawn[axis];
  }
  return result;
}

/**
 * Depth amount over normalized time: 0 at both ends with zero velocity, a
 * rise to the peak at about t = 0.35 and a settle that keeps moving until
 * the end (no static tail).
 */
export function settle(t: number) {
  if (t <= 0 || t >= 1) return 0;
  const eased = 1 - (1 - t) ** 1.6;
  return Math.sin(Math.PI * eased) ** 2;
}

/** Reads a motion token ("420ms") so the effect follows DESIGN §10.1. */
function token(name: string, fallback: number) {
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value)) return fallback;
  return raw.endsWith("ms") ? value : value * 1000;
}

const vertexSource = `#version 300 es
in vec2 corner;
out vec2 box;
void main() {
  box = corner * 0.5 + 0.5;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

const fragmentSource = `#version 300 es
precision highp float;
in vec2 box;
uniform sampler2D art;
uniform sampler2D depth;
uniform vec4 cover;
uniform vec2 shift;
uniform float dolly;
uniform float light;
uniform vec2 focusPoint;
uniform vec2 aspect;
uniform float focusDepth;
out vec4 color;
void main() {
  vec2 uv = vec2(box.x, 1.0 - box.y) * cover.xy + cover.zw;
  vec2 at = uv;
  for (int i = 0; i < 3; i++) {
    float d = texture(depth, at).r - focusDepth;
    // Far layers (d < 0) sample nearer the focus point, so they grow.
    at = uv - shift * d + (uv - focusPoint) * dolly * d;
  }
  vec3 base = texture(art, at).rgb;
  vec2 r = (at - focusPoint) * aspect;
  color = vec4(base * (1.0 + light * exp(-dot(r, r) * 5.0)), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
    throw new Error("shader");
  return shader;
}

function loadImage(src: string) {
  const image = new Image();
  image.decoding = "async";
  image.src = src;
  return image.decode().then(() => image);
}

export type WorldDepthOptions = {
  aperture: HTMLElement;
  image: HTMLImageElement;
  game: string;
  /** Milliseconds after navigation start; later than this, nothing plays. */
  deadline: number;
  onStart?: () => void;
};

/**
 * Plays the effect once. Returns a disposer that ends it at once on the still
 * image and releases every resource; safe to call more than once.
 */
export function playWorldDepth({
  aperture,
  image,
  game,
  deadline,
  onStart,
}: WorldDepthOptions): () => void {
  // eslint-disable-next-line security/detect-object-injection -- read-only lookup in a fixed map; unknown keys give undefined.
  const scene = scenes[game];
  if (!scene) return () => undefined;
  const canvas = document.createElement("canvas");
  canvas.className = "world-depth";
  canvas.setAttribute("aria-hidden", "true");
  let gl: WebGL2RenderingContext | null = null;
  let frame = 0;
  let disposed = false;
  let visible = true;
  const timers: number[] = [];
  const cleanups: (() => void)[] = [];

  const release = () => {
    cancelAnimationFrame(frame);
    timers.forEach((timer) => {
      window.clearTimeout(timer);
    });
    cleanups.forEach((cleanup) => {
      cleanup();
    });
    cleanups.length = 0;
    if (gl && !gl.isContextLost())
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    gl = null;
    canvas.remove();
  };
  // Leave on the still frame: fade out (or at once), then release.
  const finish = (immediate: boolean) => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    if (immediate || canvas.dataset.state !== "on") {
      release();
      return;
    }
    canvas.dataset.state = "leaving";
    timers.push(window.setTimeout(release, token("--dur-base", 200) + 40));
  };

  const start = async () => {
    const depthImage = await loadImage(scene.depth);
    await image.decode();
    if (disposed) return;
    if (
      performance.now() > deadline ||
      document.hidden ||
      !visible ||
      image.naturalWidth === 0
    ) {
      finish(true);
      return;
    }
    const rect = aperture.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * ratio));
    canvas.height = Math.max(1, Math.round(rect.height * ratio));
    const context = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: "low-power",
      failIfMajorPerformanceCaveat: true,
    });
    if (!context) {
      finish(true);
      return;
    }
    gl = context;
    const program = gl.createProgram();
    const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error("program");
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const corner = gl.getAttribLocation(program, "corner");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

    const art = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, art);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const depth = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.R8,
      gl.RED,
      gl.UNSIGNED_BYTE,
      depthImage,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const at = (name: string) => gl?.getUniformLocation(program, name) ?? null;
    gl.uniform1i(at("art"), 0);
    gl.uniform1i(at("depth"), 1);
    const transform = coverTransform(
      { width: rect.width, height: rect.height },
      { width: image.naturalWidth, height: image.naturalHeight },
      parsePosition(getComputedStyle(image).objectPosition),
    );
    gl.uniform4f(
      at("cover"),
      transform.scale[0] ?? 1,
      transform.scale[1] ?? 1,
      transform.offset[0] ?? 0,
      transform.offset[1] ?? 0,
    );
    gl.uniform2f(at("focusPoint"), scene.focusPoint[0], scene.focusPoint[1]);
    gl.uniform2f(at("aspect"), image.naturalWidth / image.naturalHeight, 1);
    gl.uniform1f(at("focusDepth"), focusDepth);
    const shift = at("shift");
    const dolly = at("dolly");
    const light = at("light");
    gl.viewport(0, 0, canvas.width, canvas.height);

    const draw = (amount: number) => {
      if (!gl) return;
      gl.uniform2f(
        shift,
        shiftAmount * shiftDirection[0] * amount,
        shiftAmount * shiftDirection[1] * amount,
      );
      gl.uniform1f(dolly, dollyAmount * amount);
      gl.uniform1f(light, lightAmount * amount);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    // The shaders and buffers are owned by the context, which is lost on
    // release; delete them explicitly as well so nothing waits on GC.
    cleanups.push(() => {
      gl?.deleteTexture(art);
      gl?.deleteTexture(depth);
      gl?.deleteBuffer(buffer);
      gl?.deleteProgram(program);
      gl?.deleteShader(vertex);
      gl?.deleteShader(fragment);
    });

    // Frame 0 equals the still image, so the canvas can appear without a seam.
    draw(0);
    aperture.append(canvas);
    onStart?.();
    // Next frame: let the canvas commit at opacity 0 before it fades in.
    frame = requestAnimationFrame(() => {
      canvas.dataset.state = "on";
    });
    const fadeIn = token("--dur-fast", 140);
    const duration = 3 * token("--dur-world", 420);
    const begin = performance.now() + fadeIn;
    const tick = (now: number) => {
      const t = (now - begin) / duration;
      if (t >= 1) {
        draw(0);
        finish(false);
        return;
      }
      draw(settle(Math.max(0, t)));
      frame = requestAnimationFrame(tick);
    };
    timers.push(
      window.setTimeout(() => {
        if (!disposed) frame = requestAnimationFrame(tick);
      }, fadeIn),
    );
  };

  // Anything that would leave the effect out of step with the page ends it
  // on the still image: hidden tab, hero out of view, resize, lost context.
  const onHidden = () => {
    if (document.hidden) finish(true);
  };
  document.addEventListener("visibilitychange", onHidden);
  cleanups.push(() => {
    document.removeEventListener("visibilitychange", onHidden);
  });
  const onLost = (event: Event) => {
    event.preventDefault();
    finish(true);
  };
  canvas.addEventListener("webglcontextlost", onLost);
  cleanups.push(() => {
    canvas.removeEventListener("webglcontextlost", onLost);
  });
  let sized = false;
  const resize =
    typeof ResizeObserver === "function"
      ? new ResizeObserver(() => {
          // The first callback reports the initial size.
          if (sized) finish(true);
          sized = true;
        })
      : null;
  resize?.observe(aperture);
  cleanups.push(() => resize?.disconnect());
  const view =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver(
          ([entry]) => {
            visible = (entry?.intersectionRatio ?? 0) >= 0.5;
            if (!visible && canvas.isConnected) finish(true);
          },
          { threshold: [0, 0.5, 1] },
        )
      : null;
  view?.observe(aperture);
  cleanups.push(() => view?.disconnect());

  start().catch(() => {
    finish(true);
  });
  return () => {
    finish(true);
    release();
  };
}
