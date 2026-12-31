/**
 * Tali yang dipotong urat demi urat: tiga untainya terpilin, yang putus melenting dan terurai ke dua arah, yang tersisa makin tegang.
 * Menggantikan sepotong tali di sekitar mata pisaunya.
 */
import * as T from 'three';
import { smoothstep } from '../sim/mathx';
import { HEMP, RopeMesh } from './rope';

export interface CutState {
  /** Tengah potongan, dan arah talinya. */
  at: T.Vector3; along: T.Vector3;
  /** Lama sejak tiap untai putus, frame. Minus = masih utuh. */
  gone: [number, number, number];
  /** Belahan atasnya sudah pergi bersama talinya: hanya sisa di bawah yang digambar. */
  half?: boolean;
  /** Untai yang tersisa terurai pilinannya, radian, dan tertarik oleh yang meronta di ujungnya, 0..1. */
  spin?: number; strain?: number;
}
export function ropeCut(r = 0.0155, color = HEMP, half = 0.085) {
  const g = new T.Group(), thin = r * 0.56, N = 14;
  // Tiap untai dua belahan. Selagi utuh kedua belahannya bertemu di tengah.
  const strands = [0, 1, 2].map(() => [0, 1].map(() => { const m = new RopeMesh({ r: thin, length: half * 1.7, color, lay: 3.2, ink: 0.0009 }); g.add(m.group); return m; }));
  const hairs = new T.InstancedMesh(new T.CylinderGeometry(0.00035, 0.0002, 0.02, 4), new T.MeshStandardMaterial({ color: new T.Color(color).offsetHSL(0, 0, 0.12), roughness: 1 }), 60);
  hairs.frustumCulled = false; g.add(hairs);
  const o = new T.Object3D(), up = new T.Vector3(0, 1, 0);
  return {
    group: g,
    shape({ at, along, gone, half: rest, spin = 0, strain = 0 }: CutState) {
      for (const [, top] of strands) top.group.visible = !rest;
      const z = along.clone().normalize(), x = new T.Vector3(1, 0, 0).addScaledVector(z, -z.x).normalize(), y = new T.Vector3().crossVectors(z, x), left = gone.filter((q) => q < 0).length;
      let hair = 0;
      gone.forEach((age, i) => {
        const base = (i / 3) * Math.PI * 2, open = age < 0 ? 0 : smoothstep(0, 3, age) * (1 + 0.35 * Math.exp(-age / 5) * Math.sin(age * 1.9)), slack = age < 0 ? 0 : smoothstep(0, 7, age);
        for (const s of [0, 1] as const) {
          const dir = s ? 1 : -1, pts: T.Vector3[] = [];
          for (let k = 0; k <= N; k++) {
            const u = 1 - k / N, d = u * half, live = left < 3 && age < 0, a = base + (live ? spin : 0) + dir * d * 58 * (live ? 1 - 0.45 * strain : 1 - 0.55 * slack * (1 - u)), out = r * 0.5 * (live ? 0.8 - 0.45 * strain : 1);
            const p = at.clone().addScaledVector(z, dir * d).addScaledVector(x, Math.cos(a) * out).addScaledVector(y, Math.sin(a) * out);
            // Ujung yang putus melengkung keluar dan mundur.
            const e = (1 - u) ** 1.6 * open, bow = base + i * 0.7 + (s ? 0.5 : -0.4);
            p.addScaledVector(z, dir * e * half * 0.34).addScaledVector(x, Math.cos(bow) * e * 0.042).addScaledVector(y, Math.sin(bow) * e * 0.042);
            pts.push(p);
          }
          strands[i][s].shape(pts);
          if (age >= 0 && !(rest && s)) for (let h = 0; h < 10 && hair < 60; h++) { const w = h * 2.4 + i, tip = pts[N]; o.position.copy(tip); o.quaternion.setFromUnitVectors(up, new T.Vector3().addScaledVector(z, -dir * 0.9).addScaledVector(x, Math.cos(w) * 0.8).addScaledVector(y, Math.sin(w) * 0.8).normalize()); o.scale.set(1, 0.6 + 0.7 * ((h * 0.37) % 1), 1); o.updateMatrix(); hairs.setMatrixAt(hair++, o.matrix); }
        }
      });
      hairs.count = hair; hairs.instanceMatrix.needsUpdate = true;
    },
  };
}
