import {
  AdditiveBlending,
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  QuadraticBezierCurve3,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import "./preview3d.css";

/**
 * 3D preview rank stage (06-3d-plan §7.3). Two metal coins carry the rank
 * emblems from the sprite; they sit exactly where the existing CSS plates
 * are (read from the DOM every frame), spin when their rank changes and
 * bob gently. Between them an arched path of jade segments lights one per
 * rank level crossed, with energy flowing from current to target.
 */

const ranks = [
  "warrior",
  "elite",
  "master",
  "grandmaster",
  "epic",
  "legend",
  "mythic",
  "honor",
  "glory",
  "immortal",
] as const;
const slots = 10;
const fov = 30;
const cameraZ = 8;

type Coin = {
  group: Group;
  spin: Group;
  emblem: Mesh<PlaneGeometry, MeshBasicMaterial>;
  rim: MeshStandardMaterial;
  enamel: MeshStandardMaterial;
  texture: Texture;
  /** null until the first update, so "no rank" still applies once. */
  rank: string | undefined | null;
  spinStart: number;
};

export type RankSceneState = {
  from: string | undefined;
  to: string | undefined;
  steps: number;
};

export type RankScene = {
  update: (state: RankSceneState) => void;
  dispose: () => void;
};

const flowVertex = /* glsl */ `
attribute float phase;
uniform float pointScale;
varying float vPhase;
void main() {
  vPhase = phase;
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = 0.07 * pointScale / -view.z;
  gl_Position = projectionMatrix * view;
}`;
const flowFragment = /* glsl */ `
uniform vec3 color;
uniform float strength;
varying float vPhase;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(color, a * a * strength * (0.5 + 0.5 * vPhase));
}`;

export function createRankScene({
  host,
  stage,
  sprite,
  onReady,
}: {
  host: HTMLElement;
  stage: HTMLElement;
  sprite: string;
  onReady: () => void;
}): RankScene {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.className = "preview3d-canvas";
  canvas.setAttribute("aria-hidden", "true");

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04).texture;
  scene.environment = environment;
  const camera = new PerspectiveCamera(fov, 1, 0.1, 40);
  camera.position.set(0, 0.35, cameraZ);
  camera.lookAt(0, 0, 0);
  scene.add(new AmbientLight(0xffffff, 0.5));
  const key = new DirectionalLight(0xffffff, 1.6);
  key.position.set(-3, 4, 6);
  scene.add(key);

  const disposables: { dispose: () => void }[] = [room, pmrem, environment];
  const base = new TextureLoader().load(sprite, () => {
    loaded = true;
    schedule();
  });
  base.colorSpace = SRGBColorSpace;
  disposables.push(base);
  let loaded = false;

  const rimGeometry = new CylinderGeometry(0.62, 0.62, 0.14, 72, 1);
  const faceGeometry = new PlaneGeometry(1.08, 1.08);
  disposables.push(rimGeometry, faceGeometry);
  const makeCoin = (): Coin => {
    const group = new Group();
    const spin = new Group();
    group.add(spin);
    const rimMaterial = new MeshStandardMaterial({
      color: new Color(0x9fb3a8),
      metalness: 0.92,
      roughness: 0.26,
      transparent: true,
    });
    // Cylinder groups: side, top cap, bottom cap. Metal rim, dark enamel faces.
    const faceEnamel = new MeshStandardMaterial({
      color: new Color(0x0c1a15),
      metalness: 0.35,
      roughness: 0.55,
      transparent: true,
    });
    const rim = new Mesh(rimGeometry, [rimMaterial, faceEnamel, faceEnamel]);
    rim.rotation.x = Math.PI / 2;
    spin.add(rim);
    const texture = base.clone();
    texture.repeat.set(1 / slots, 1);
    const faceMaterial = new MeshBasicMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.04,
    });
    const emblem = new Mesh(faceGeometry, faceMaterial);
    emblem.position.z = 0.09;
    spin.add(emblem);
    const back = new Mesh(faceGeometry, faceMaterial);
    back.position.z = -0.09;
    back.rotation.y = Math.PI;
    spin.add(back);
    scene.add(group);
    disposables.push(rimMaterial, faceEnamel, faceMaterial, texture);
    return {
      group,
      spin,
      emblem,
      rim: rimMaterial,
      enamel: faceEnamel,
      texture,
      rank: null,
      spinStart: -1,
    };
  };
  const coins = [makeCoin(), makeCoin()] as const;

  const segmentGeometry = new CapsuleGeometry(0.035, 0.16, 4, 10);
  disposables.push(segmentGeometry);
  const segments = Array.from({ length: slots }, () => {
    const material = new MeshStandardMaterial({
      color: new Color(0x2a4237),
      emissive: new Color(0x5be3a0),
      emissiveIntensity: 0,
      roughness: 0.4,
      metalness: 0.1,
      transparent: true,
    });
    disposables.push(material);
    const mesh = new Mesh(segmentGeometry, material);
    scene.add(mesh);
    return { mesh, material, lit: 0, target: 0 };
  });

  const flowCount = 48;
  const flowGeometry = new BufferGeometry();
  const flowPositions = new Float32Array(flowCount * 3);
  const flowPhase = new Float32Array(flowCount);
  flowGeometry.setAttribute("position", new BufferAttribute(flowPositions, 3));
  flowGeometry.setAttribute("phase", new BufferAttribute(flowPhase, 1));
  const flowMaterial = new ShaderMaterial({
    vertexShader: flowVertex,
    fragmentShader: flowFragment,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      pointScale: { value: 1 },
      color: { value: new Color(0x7febb6) },
      strength: { value: 0 },
    },
  });
  disposables.push(flowGeometry, flowMaterial);
  scene.add(new Points(flowGeometry, flowMaterial));

  let state: RankSceneState = { from: undefined, to: undefined, steps: 0 };
  let clock = 0;
  let last = performance.now();
  let frameId = 0;
  let visible = true;
  let disposed = false;
  let ready = false;

  const setRank = (coin: Coin, rank: string | undefined) => {
    if (coin.rank === rank) return;
    const index = ranks.indexOf(rank as (typeof ranks)[number]);
    coin.texture.offset.set(index < 0 ? 0 : index / slots, 0);
    coin.emblem.visible = index >= 0;
    coin.rank = rank;
    coin.spinStart = clock;
  };

  const layout = () => {
    const width = host.clientWidth || 1;
    const height = host.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const pointScale = flowMaterial.uniforms.pointScale as { value: number };
    pointScale.value =
      (height * renderer.getPixelRatio()) /
      (2 * Math.tan((fov * Math.PI) / 360));
  };
  layout();

  // Where a DOM point lands on the plane z = depth, in world units.
  const ray = new Vector3();
  const toWorld = (x: number, y: number, depth: number) => {
    const rect = host.getBoundingClientRect();
    ray
      .set(
        ((x - rect.left) / rect.width) * 2 - 1,
        -((y - rect.top) / rect.height) * 2 + 1,
        0.5,
      )
      .unproject(camera)
      .sub(camera.position)
      .normalize();
    const distance = (depth - camera.position.z) / ray.z;
    return camera.position.clone().add(ray.multiplyScalar(distance));
  };
  const plates = () =>
    [...stage.querySelectorAll<HTMLElement>(".rank-goal-emblem")].slice(0, 2);
  const unitsPerPixel = (depth: number) => {
    const visibleHeight =
      2 * Math.tan((fov * Math.PI) / 360) * (camera.position.z - depth);
    return visibleHeight / (host.clientHeight || 1);
  };

  const curve = new QuadraticBezierCurve3(
    new Vector3(),
    new Vector3(),
    new Vector3(),
  );
  const point = new Vector3();
  const render = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;
    const elements = plates();
    coins.forEach((coin, side) => {
      // eslint-disable-next-line security/detect-object-injection -- side is 0 | 1.
      const element = elements[side];
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const depth = side === 1 ? 0.7 : 0;
      const centre = toWorld(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
        depth,
      );
      const size = rect.height * unitsPerPixel(depth);
      coin.group.position.copy(centre);
      coin.group.position.y += Math.sin(clock * 1.6 + side * 1.7) * 0.04;
      coin.group.scale.setScalar(size / 1.24);
      const spinAge = coin.spinStart < 0 ? 1 : (clock - coin.spinStart) / 0.9;
      const spinEase = spinAge >= 1 ? 1 : 1 - (1 - spinAge) ** 3;
      coin.spin.rotation.y =
        spinEase * Math.PI * 2 + Math.sin(clock * 0.8 + side) * 0.18;
      coin.spin.rotation.x = Math.sin(clock * 0.6 + side * 2) * 0.06;
      const empty = side === 1 && !state.to;
      coin.rim.opacity = empty ? 0.35 : 1;
      coin.enamel.opacity = empty ? 0.35 : 1;
    });

    const [current, target] = coins;
    const start = current.group.position;
    const end = target.group.position;
    const span = start.distanceTo(end);
    curve.v0.copy(start).setX(start.x + 0.62 * current.group.scale.x);
    curve.v2.copy(end).setX(end.x - 0.62 * target.group.scale.x);
    curve.v1
      .copy(curve.v0)
      .lerp(curve.v2, 0.5)
      .setY(Math.max(curve.v0.y, curve.v2.y) + span * 0.18);
    const shown = state.steps > 0 ? state.steps : 3;
    segments.forEach((segment, index) => {
      const active = index < shown;
      segment.mesh.visible = active;
      if (!active) return;
      const t = (index + 0.5) / shown;
      curve.getPoint(t, point);
      segment.mesh.position.copy(point);
      curve.getTangent(t, point);
      segment.mesh.rotation.set(
        0,
        0,
        Math.atan2(point.y, point.x) - Math.PI / 2,
      );
      segment.mesh.scale.setScalar(Math.min(1, (span / shown) * 2.2));
      segment.target = state.steps > 0 ? 1 : 0;
      const delay = index * 0.05;
      const rate = Math.min(1, dt * 6);
      if (clock > delay) segment.lit += (segment.target - segment.lit) * rate;
      segment.material.emissiveIntensity =
        segment.lit * (1.4 + 0.5 * Math.sin(clock * 3 - index * 0.6));
      segment.material.opacity = 0.45 + segment.lit * 0.55;
    });
    const strength = flowMaterial.uniforms.strength as
      { value: number } | undefined;
    if (strength)
      strength.value += ((state.steps > 0 ? 1 : 0) - strength.value) * dt * 4;
    for (let i = 0; i < flowCount; i += 1) {
      const t = (clock * 0.35 + i / flowCount) % 1;
      curve.getPoint(t, point);
      flowPositions[i * 3] = point.x;
      flowPositions[i * 3 + 1] = point.y + Math.sin(clock * 4 + i * 1.3) * 0.03;
      flowPositions[i * 3 + 2] = point.z;
      // eslint-disable-next-line security/detect-object-injection -- numeric index into a typed array.
      flowPhase[i] = Math.sin(t * Math.PI);
    }
    const positionAttribute = flowGeometry.getAttribute("position");
    const phaseAttribute = flowGeometry.getAttribute("phase");
    positionAttribute.needsUpdate = true;
    phaseAttribute.needsUpdate = true;
    renderer.render(scene, camera);
    if (!ready) {
      ready = true;
      onReady();
    }
  };
  const loop = (now: number) => {
    frameId = 0;
    render(now);
    schedule();
  };
  function schedule() {
    if (!frameId && !disposed && loaded && visible && !document.hidden)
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
  const resize = new ResizeObserver(layout);
  resize.observe(host);
  const onLost = (event: Event) => {
    event.preventDefault();
    dispose();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  host.append(canvas);

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frameId);
    document.removeEventListener("visibilitychange", onVisibility);
    canvas.removeEventListener("webglcontextlost", onLost);
    view.disconnect();
    resize.disconnect();
    disposables.forEach((item) => {
      item.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }

  return {
    update(next) {
      state = next;
      setRank(coins[0], next.from);
      setRank(coins[1], next.to);
      schedule();
    },
    dispose,
  };
}
