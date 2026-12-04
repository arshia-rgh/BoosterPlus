import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoColorSpace,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
  WebGLRenderer,
} from "three";
import mlbbDepth from "../home/world-depth/mlbb-depth-768.jpg";
import "./preview3d.css";

/**
 * 3D preview hero (06-3d-plan §7.2). The key art becomes a depth-displaced
 * mesh seen by a real perspective camera: pointer parallax, an intro dolly,
 * a slow idle drift, fireflies between the layers and a soft light that
 * follows the pointer. Runs while visible; pauses off-screen, in a hidden
 * tab and on request; releases every GPU resource on dispose.
 */

const depthMaps: Partial<Record<string, string>> = { mlbb: mlbbDepth };

const planeHeight = 2;
const displacement = 0.55;
const fov = 32;
const overscan = 1.08;

const meshVertex = /* glsl */ `
uniform sampler2D depthMap;
uniform float displacement;
varying vec2 vUv;
varying float vDepth;
void main() {
  vUv = uv;
  float d = texture2D(depthMap, vec2(uv.x, 1.0 - uv.y)).r;
  vDepth = d;
  vec3 p = position + vec3(0.0, 0.0, (d - 0.5) * displacement);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const meshFragment = /* glsl */ `
uniform sampler2D art;
uniform vec2 pointer;
uniform float glow;
uniform float reveal;
varying vec2 vUv;
varying float vDepth;
void main() {
  vec3 base = texture2D(art, vUv).rgb;
  vec2 r = vUv - pointer;
  float light = glow * exp(-dot(r, r) * 9.0) * (0.4 + vDepth);
  // Far layers sink into a cool haze, near layers keep full colour.
  vec3 haze = mix(base, base * vec3(0.78, 0.92, 0.95), (1.0 - vDepth) * 0.35);
  vec3 lit = haze * (1.0 + light) + vec3(0.36, 0.89, 0.63) * light * 0.08;
  gl_FragColor = vec4(lit * reveal, 1.0);
}`;

const sparkVertex = /* glsl */ `
attribute float seed;
uniform float time;
uniform float pointScale;
varying float vSeed;
varying float vTwinkle;
void main() {
  vSeed = seed;
  vec3 p = position;
  p.y += mod(time * (0.03 + seed * 0.05) + seed * 7.0, 2.4) - 1.2;
  p.x += sin(time * (0.4 + seed) + seed * 12.0) * 0.06;
  vec4 view = modelViewMatrix * vec4(p, 1.0);
  vTwinkle = 0.45 + 0.55 * sin(time * (1.5 + seed * 2.5) + seed * 31.0);
  // World size 0.008–0.026 units, projected to pixels.
  gl_PointSize = (0.008 + seed * 0.018) * pointScale / -view.z;
  gl_Position = projectionMatrix * view;
}`;

const sparkFragment = /* glsl */ `
uniform vec3 colorA;
uniform vec3 colorB;
uniform float reveal;
varying float vSeed;
varying float vTwinkle;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  vec3 c = mix(colorA, colorB, step(0.6, vSeed));
  gl_FragColor = vec4(c, a * a * vTwinkle * reveal);
}`;

function parsePosition(value: string) {
  return value
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => {
      const n = Number.parseFloat(part);
      return Number.isFinite(n) && part.endsWith("%") ? n / 100 : 0.5;
    });
}

export type HeroSceneOptions = {
  host: HTMLElement;
  image: HTMLImageElement;
  game: string;
  onReady: () => void;
};

export type HeroScene = {
  setPaused: (paused: boolean) => void;
  dispose: () => void;
};

export function createHeroScene({
  host,
  image,
  game,
  onReady,
}: HeroSceneOptions): HeroScene {
  // eslint-disable-next-line security/detect-object-injection -- fixed lookup map.
  const depthSource = depthMaps[game];
  const coarse = matchMedia("(pointer: coarse)").matches;
  const renderer = new WebGLRenderer({
    antialias: !coarse,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(new Color(0x06110d));
  const canvas = renderer.domElement;
  canvas.className = "preview3d-canvas";
  canvas.setAttribute("aria-hidden", "true");

  const scene = new Scene();
  const camera = new PerspectiveCamera(fov, 1, 0.1, 50);
  const aspect = image.naturalWidth / image.naturalHeight || 1.5;
  const planeWidth = planeHeight * aspect;

  const art = new Texture(image);
  art.colorSpace = SRGBColorSpace;
  art.minFilter = LinearMipmapLinearFilter;
  art.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  art.needsUpdate = true;
  let depth: Texture | null = null;

  const segments = coarse ? [120, 80] : [240, 160];
  const plane = new PlaneGeometry(
    planeWidth,
    planeHeight,
    segments[0],
    segments[1],
  );
  const meshMaterial = new ShaderMaterial({
    vertexShader: meshVertex,
    fragmentShader: meshFragment,
    uniforms: {
      art: { value: art },
      depthMap: { value: null },
      displacement: { value: displacement },
      pointer: { value: new Vector2(0.7, 0.35) },
      glow: { value: 0 },
      reveal: { value: 0 },
    },
  });
  const mesh = new Mesh(plane, meshMaterial);
  scene.add(mesh);

  const count = coarse ? 90 : 220;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * planeWidth;
    positions[i * 3 + 1] = (Math.random() - 0.5) * planeHeight;
    positions[i * 3 + 2] = Math.random() * 0.7 - 0.15;
    // eslint-disable-next-line security/detect-object-injection -- numeric index into a typed array.
    seeds[i] = Math.random();
  }
  const sparkGeometry = new BufferGeometry();
  sparkGeometry.setAttribute("position", new BufferAttribute(positions, 3));
  sparkGeometry.setAttribute("seed", new BufferAttribute(seeds, 1));
  const sparkMaterial = new ShaderMaterial({
    vertexShader: sparkVertex,
    fragmentShader: sparkFragment,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      time: { value: 0 },
      pointScale: { value: 1 },
      colorA: { value: new Color(0x5be3a0) },
      colorB: { value: new Color(0x8cc8f0) },
      reveal: { value: 0 },
    },
  });
  const sparks = new Points(sparkGeometry, sparkMaterial);
  scene.add(sparks);

  // Camera framing that matches the still's object-fit: cover and its
  // object-position, with overscan so parallax never shows the plane edge.
  const frame = { x: 0, y: 0, distance: 4 };
  const layout = () => {
    const width = host.clientWidth || 1;
    const height = host.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const tan = Math.tan((fov * Math.PI) / 360);
    const visibleHeight =
      camera.aspect > aspect
        ? planeWidth / camera.aspect / overscan
        : planeHeight / overscan;
    frame.distance = visibleHeight / (2 * tan) + displacement / 2;
    const visibleWidth = visibleHeight * camera.aspect;
    const [px = 0.5, py = 0.3] = parsePosition(
      getComputedStyle(image).objectPosition,
    );
    frame.x = (px - 0.5) * (planeWidth - visibleWidth);
    frame.y = -(py - 0.5) * (planeHeight - visibleHeight);
    camera.updateProjectionMatrix();
    const pointScale = sparkMaterial.uniforms.pointScale as { value: number };
    pointScale.value =
      (height * renderer.getPixelRatio()) /
      (2 * Math.tan((fov * Math.PI) / 360));
  };
  layout();

  // Pointer parallax (smoothed); touch devices get a slow automatic orbit.
  const target = { x: 0, y: 0 };
  const smooth = { x: 0, y: 0 };
  const onPointer = (event: PointerEvent) => {
    const rect = host.getBoundingClientRect();
    target.x = Math.max(
      -1,
      Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1),
    );
    target.y = Math.max(
      -1,
      Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1),
    );
  };
  const onLeave = () => {
    target.x = 0;
    target.y = 0;
  };
  window.addEventListener("pointermove", onPointer, { passive: true });
  host.addEventListener("pointerleave", onLeave);

  let paused = false;
  let visible = true;
  let frameId = 0;
  let last = performance.now();
  let clock = 0;
  let started = false;
  let disposed = false;
  const pointerUv = meshMaterial.uniforms.pointer?.value as Vector2;

  const render = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;
    const intro = Math.min(1, clock / 1.8);
    const eased = 1 - (1 - intro) ** 3;
    if (coarse) {
      target.x = Math.sin(clock * 0.35) * 0.6;
      target.y = Math.cos(clock * 0.27) * 0.3;
    }
    smooth.x += (target.x - smooth.x) * Math.min(1, dt * 4);
    smooth.y += (target.y - smooth.y) * Math.min(1, dt * 4);
    const drift = Math.sin(clock * 0.3) * 0.02;
    camera.position.set(
      frame.x + smooth.x * 0.16 + drift,
      frame.y - smooth.y * 0.1,
      frame.distance * (1 + (1 - eased) * 0.18),
    );
    camera.lookAt(frame.x + smooth.x * 0.04, frame.y - smooth.y * 0.03, 0);
    const uniforms = meshMaterial.uniforms;
    if (uniforms.reveal) uniforms.reveal.value = Math.min(1, clock / 0.35);
    if (uniforms.glow) uniforms.glow.value = coarse ? 0.12 : 0.22;
    pointerUv.set(
      0.5 + (frame.x + smooth.x * planeWidth * 0.35) / planeWidth,
      0.5 - (frame.y - smooth.y * planeHeight * 0.35) / planeHeight,
    );
    const sparkUniforms = sparkMaterial.uniforms;
    if (sparkUniforms.time) sparkUniforms.time.value = clock;
    if (sparkUniforms.reveal) sparkUniforms.reveal.value = eased;
    renderer.render(scene, camera);
    if (!started) {
      started = true;
      onReady();
    }
  };
  const loop = (now: number) => {
    frameId = 0;
    render(now);
    schedule();
  };
  function schedule() {
    if (!frameId && !paused && visible && !document.hidden && depth)
      frameId = requestAnimationFrame(loop);
  }

  const onVisibility = () => {
    last = performance.now();
    schedule();
  };
  document.addEventListener("visibilitychange", onVisibility);
  const view = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true;
    last = performance.now();
    schedule();
  });
  view.observe(host);
  const resize = new ResizeObserver(() => {
    layout();
    if (paused && depth) render(performance.now());
  });
  resize.observe(host);

  const onLost = (event: Event) => {
    event.preventDefault();
    dispose();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  host.append(canvas);
  if (depthSource)
    new TextureLoader().load(depthSource, (texture) => {
      if (disposed) {
        texture.dispose();
        return;
      }
      texture.colorSpace = NoColorSpace;
      texture.minFilter = LinearFilter;
      texture.generateMipmaps = false;
      depth = texture;
      if (meshMaterial.uniforms.depthMap)
        meshMaterial.uniforms.depthMap.value = texture;
      last = performance.now();
      schedule();
    });

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frameId);
    window.removeEventListener("pointermove", onPointer);
    host.removeEventListener("pointerleave", onLeave);
    document.removeEventListener("visibilitychange", onVisibility);
    canvas.removeEventListener("webglcontextlost", onLost);
    view.disconnect();
    resize.disconnect();
    plane.dispose();
    meshMaterial.dispose();
    sparkGeometry.dispose();
    sparkMaterial.dispose();
    art.dispose();
    depth?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }

  return {
    setPaused(next) {
      paused = next;
      last = performance.now();
      if (paused) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      } else schedule();
    },
    dispose,
  };
}
