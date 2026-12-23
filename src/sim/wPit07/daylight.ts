import * as T from 'three';
import { ground } from './ground';

export const SUN_DIRECTION = new T.Vector3(0.86, 1, 0.54).normalize();

export interface DaylightOptions {
  /** Tinggi lantai di bawah (x, z). `eyeY` = tinggi kamera, untuk peta bertingkat seperti jembatan di atas ngarai. */
  floor?: (x: number, z: number, eyeY: number) => number;
  /** Pusatkan bayangan di jarak fokus kamera film (`userData.shadowFocus`), untuk lensa panjang. */
  tele?: boolean;
  /** false = lampu dan bayangan dibiarkan (mis. tema malam). */
  active?: () => boolean;
}

// Use a tighter shadow projection on the installations than on the aerials.
// The light direction stays in world space. Snapping in the two axes of the
// light's image plane keeps the shadow grid still during a tracking shot.
export function filmDaylight(scene: T.Scene, sun: T.DirectionalLight, { floor = ground, tele, active }: DaylightOptions = {}) {
  const previous = scene.onBeforeRender;
  const light = SUN_DIRECTION;
  const right = new T.Vector3().crossVectors(sun.up, light).normalize();
  const up = new T.Vector3().crossVectors(light, right);
  const eye = new T.Vector3(),
    dir = new T.Vector3();
  const shadow = sun.shadow;
  sun.color.setHex(0xffefda);
  sun.intensity = 3.32;
  shadow.radius = 2.05;
  scene.onBeforeRender = function (...args) {
    previous.apply(this, args);
    if (!sun.castShadow || active?.() === false) return;
    const camera = args[2];
    camera.getWorldPosition(eye);
    camera.getWorldDirection(dir);
    const altitude = Math.max(0, eye.y - floor(eye.x, eye.z, eye.y));
    const focus = tele ? (camera.userData.shadowFocus as number | undefined) : undefined;
    const reach = focus && camera instanceof T.PerspectiveCamera
      ? focus * Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * camera.aspect : 0;
    const frameWidth =
      camera instanceof T.OrthographicCamera ? (camera.right - camera.left) / camera.zoom : 0;
    const radius = focus
      ? T.MathUtils.clamp(9 + 1.35 * reach, 15, 335)
      : T.MathUtils.clamp(Math.max(26, 15 + 2.45 * altitude, frameWidth), 26, 335);
    const sc = shadow.camera;
    if (sc.right !== radius) {
      sc.left = sc.bottom = -radius;
      sc.right = sc.top = radius;
      sc.updateProjectionMatrix();
    }
    const texel = (2 * radius) / shadow.mapSize.x;
    shadow.normalBias = Math.min(0.066, texel * 1.08);
    shadow.bias = -Math.max(0.000004, (texel * 0.23) / sc.far);
    const aim = sun.target.position.copy(eye).addScaledVector(dir, focus ?? Math.min(0.52 * radius, 32));
    if (!focus) aim.y = floor(aim.x, aim.z, eye.y);
    for (const axis of [right, up]) {
      const at = aim.dot(axis);
      aim.addScaledVector(axis, Math.round(at / texel) * texel - at);
    }
    sun.position.copy(aim).addScaledVector(light, 460);
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
  };
  return () => {
    scene.onBeforeRender = previous;
  };
}
