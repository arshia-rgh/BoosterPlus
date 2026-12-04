import { Fog, Group, PerspectiveCamera, Scene } from "three";
import { hex } from "./palette";
import type {
  ItemModel,
  SceneFactory,
  SceneInstance,
  SceneModel,
} from "./types";
import { acquireKit, addLights } from "./world/materials";
import { Pieces, plinthSize } from "./world/objects";
import { Tween, durations, easeEnter } from "./world/motion";

/**
 * Shop item stage (threejs-experience-spec §9.3): a crystal cluster on a
 * plinth, inspectable by clamped turns. The HTML buttons own the turn; a
 * horizontal drag (fine pointer, 8 px threshold) asks for the same steps
 * through `select`, so the buttons and the scene can never disagree.
 */
const step = (15 * Math.PI) / 180;
const maxTurn = 2;

const createItemScene: SceneFactory = (context) => {
  const scene = new Scene();
  scene.fog = new Fog(hex("green-950"), 3.2, 6);
  const camera = new PerspectiveCamera(28, 1, 0.05, 20);
  const kit = acquireKit(context);
  addLights(scene).position.set(0, 0.6, 1.2);
  const pieces = new Pieces(kit);
  const turntable = new Group();
  scene.add(turntable);
  const plinth = pieces.plinth(0);
  // The cluster is the subject: a modest plinth, a larger cluster (M7).
  const plinthScale = 1.2;
  plinth.group.scale.setScalar(plinthScale);
  turntable.add(plinth.group);
  let cluster: Group | null = null;
  let crystals = 0;
  let turn = 0;
  const rotation = new Tween(0);
  const minimal = context.minimal;
  let drag: { x: number; turn: number; id: number } | null = null;

  const instance: SceneInstance = {
    scene,
    camera,
    ready: Promise.resolve(),
    update(next: SceneModel, first) {
      if (next.type !== "item") return;
      const model: ItemModel = next;
      if (model.crystals !== crystals) {
        if (cluster) turntable.remove(cluster);
        cluster = pieces.cluster(model.crystals);
        cluster.scale.setScalar(2.1);
        // Seated: the lowest culets rest on the plinth top instead of
        // hovering above it.
        cluster.position.y = plinthSize.height * plinthScale - 0.03;
        turntable.add(cluster);
        crystals = model.crystals;
      }
      turn = Math.max(-maxTurn, Math.min(maxTurn, Math.round(model.turn)));
      const now = performance.now();
      if (first || minimal) rotation.jump(turn * step);
      else rotation.set(turn * step, now, durations.world, easeEnter);
      context.invalidate();
    },
    frame(_dt, now) {
      const more = rotation.step(now);
      turntable.rotation.y = rotation.value;
      return more;
    },
    resize(width, height) {
      camera.aspect = width / height;
      // The cluster fills most of the stage height; the plinth grounds it.
      const distance = Math.max(
        1.55,
        0.62 / (Math.tan((14 * Math.PI) / 180) * Math.min(1, camera.aspect)),
      );
      camera.position.set(0, 0.62, distance);
      camera.lookAt(0, 0.27, 0);
      camera.updateProjectionMatrix();
    },
    pointer(event, phase) {
      if (event.pointerType !== "mouse") return;
      if (phase === "down") {
        drag = { x: event.clientX, turn, id: event.pointerId };
        context.element.dataset.pointer = "grab";
        return;
      }
      if (phase === "up" || phase === "leave") {
        drag = null;
        delete context.element.dataset.pointer;
        return;
      }
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      if (Math.abs(dx) < 8) return;
      const wanted = Math.max(
        -maxTurn,
        Math.min(maxTurn, drag.turn + Math.trunc(dx / 40)),
      );
      if (wanted !== turn) context.select?.(String(wanted));
    },
    dispose() {
      pieces.dispose();
      kit.release();
    },
  };
  return instance;
};

export default createItemScene;
