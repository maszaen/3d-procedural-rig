/**
 * Napas orang yang diam: hanya dadanya yang mengembang. Kulit mesh badan, baju, rompi, tali celana, dan garis tintanya didorong ke luar
 * bersama-sama, paling banyak di depan dan sedikit di sisi. Punggung, bahu, kepala, dan tangannya tidak ikut bergerak.
 * Dorongannya disimpan sekali sebagai morph di tiap mesh, jadi tiap frame cukup satu angka.
 */
import * as T from 'three';
import { DIM } from '../dims';
import { smoothstep } from '../mathx';
import type { StickmanView } from '../view';

/** Sejauh apa dada maju di tarikan paling dalam, meter. */
export const SWELL = 0.021;
/** Lebar dan tebal badan, untuk arah dorongannya. */
const WIDE = DIM.torsoR * DIM.torsoWidth, DEEP = DIM.torsoR * DIM.torsoDepth;

/** Dorongan di titik `p`, dari tengah badan (+y atas, +z depan), untuk tarikan 1. */
export function swellAt(p: T.Vector3, out = new T.Vector3()) {
  const high = smoothstep(-0.15, 0.03, p.y) * (1 - smoothstep(0.1, 0.205, p.y)), n = Math.hypot(p.x / WIDE, p.z / DEEP) || 1, side = p.x / WIDE / n, front = p.z / DEEP / n, near = Math.min(1, n);
  return out.set(side * 0.42, 0.16 * Math.max(0, front), front > 0 ? front * (0.55 + 0.45 * front) : front * 0.16).multiplyScalar(SWELL * high * near);
}

interface Chest { meshes: T.Mesh[] }
/** Beri satu mesh morph dadanya. `to` = dari ruang geometri ke ruang badan. `own` = titik mana yang milik badan. */
function morph(mesh: T.Mesh, to: T.Matrix4, own?: (i: number) => T.Matrix4 | null) {
  const rest = mesh.geometry.getAttribute('position'), d = new Float32Array(rest.count * 3), p = new T.Vector3(), q = new T.Vector3(), back = new T.Matrix3(), seen = new Map<T.Matrix4, T.Matrix3>();
  let any = false;
  for (let i = 0; i < rest.count; i++) {
    const m = own ? own(i) : to;
    if (!m) continue;
    let inv = seen.get(m);
    if (!inv) seen.set(m, (inv = back.clone().setFromMatrix4(m).invert()));
    swellAt(p.fromBufferAttribute(rest, i).applyMatrix4(m), q).applyMatrix3(inv);
    if (q.lengthSq() < 1e-12) continue;
    d[i * 3] = q.x; d[i * 3 + 1] = q.y; d[i * 3 + 2] = q.z; any = true;
  }
  if (!any) return false;
  // Bola dan tabung dasar dipakai bersama banyak tokoh: yang bernapas punya salinannya sendiri.
  mesh.geometry = mesh.geometry.clone();
  mesh.geometry.morphAttributes.position = [new T.Float32BufferAttribute(d, 3)];
  mesh.geometry.morphTargetsRelative = true;
  mesh.updateMorphTargets();
  return true;
}
const scaled = (o: T.Object3D, y = 0) => new T.Matrix4().makeTranslation(0, y, 0).multiply(new T.Matrix4().makeScale(o.scale.x, o.scale.y, o.scale.z));

function build(view: StickmanView): Chest {
  const meshes: T.Mesh[] = [], jacket = view.group.getObjectByName('Jacket'), half = DIM.torsoLen / 2, take = (m: T.Mesh, to: T.Matrix4) => { if (m.visible && morph(m, to)) meshes.push(m); };
  const whole = new T.Matrix4(), body = new Map<T.Object3D, T.Matrix4>([[view.torsoCyl, scaled(view.torsoCyl)], [view.torsoOutCyl, scaled(view.torsoOutCyl)], [view.chestCap, scaled(view.chestCap, half)], [view.chestOutCap, scaled(view.chestOutCap, half)]]);
  if (jacket) {
    body.set(jacket, whole);
    const walk = (o: T.Object3D, up: T.Matrix4) => { for (const c of o.children) { c.updateMatrix(); const m = up.clone().multiply(c.matrix); if ((c as T.Mesh).isMesh) take(c as T.Mesh, m); walk(c, m); } };
    walk(jacket, whole);
  }
  for (const m of [view.torsoCyl, view.torsoOutCyl, view.chestCap, view.chestOutCap]) take(m, body.get(m)!);
  const ink = view.group.getObjectByName('BodyInk') as T.SkinnedMesh | undefined;
  if (ink) {
    const bone = ink.geometry.getAttribute('skinIndex'), of = ink.skeleton.bones.map((b) => body.get(b) ?? null);
    if (morph(ink, whole, (i) => of[bone.getX(i)])) meshes.push(ink);
  }
  return { meshes };
}

/** Kembangkan dada tokoh ini. 0 = kosong, 1 = tarikan paling dalam. */
export function swell(view: StickmanView, k: number) {
  let c = view.group.userData.chest as Chest | undefined;
  if (!c) { if (k <= 0) return; c = view.group.userData.chest = build(view); }
  for (const m of c.meshes) m.morphTargetInfluences![0] = k;
}

/** Satu tarikan napas: naik lebih cepat, turun lebih pelan, lalu diam sebentar. `u` = putarannya, 1 = satu napas. */
export function lungs(u: number) {
  const p = u - Math.floor(u);
  return p < 0.4 ? smoothstep(0, 0.4, p) : 1 - smoothstep(0.42, 0.9, p);
}
