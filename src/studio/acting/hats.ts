/** Topi yang lepas dari kepala pemakainya: jatuh, tergeletak, dipungut, ditepuk debunya, lalu dipakai lagi. Topinya yang itu juga, bukan salinan yang dibuat baru. */
import * as T from 'three';
import { inkMaterial } from '../../assets/toy';
import { smoothstep } from '../../sim/mathx';
import type { Human } from '../../sim/acting/human';
import { note } from '../../sim/acting/moveList';
import { put, type Place } from '../../sim/acting/things';
import type { AnyStage } from './stage';

/** Salinan bentuknya dengan garis tintanya sendiri, supaya di lantai pun ia sama dengan waktu dipakai. */
function lined(hat: T.Object3D) {
  const g = new T.Group(), copy = hat.clone(true);
  copy.visible = true; copy.position.set(0, 0, 0); copy.rotation.set(0, 0, 0); copy.scale.setScalar(1);
  copy.children.slice().forEach((o) => {
    if (!(o instanceof T.Mesh)) return;
    const geo = (o.geometry as T.BufferGeometry).clone(), p = geo.attributes.position, n = geo.attributes.normal, s = o.scale;
    if (!n) return;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + (n.getX(i) * 0.0027) / s.x, p.getY(i) + (n.getY(i) * 0.0027) / s.y, p.getZ(i) + (n.getZ(i) * 0.0027) / s.z);
    const ink = new T.Mesh(geo, inkMaterial); ink.position.copy(o.position); ink.quaternion.copy(o.quaternion); ink.scale.copy(o.scale); copy.add(ink);
  });
  g.add(copy); g.name = 'Loose hat';
  return g;
}
/** Dari frame `from` sampai `to` topi pemeran `who` tidak di kepalanya, tapi di `at` (dunia). `null` = tidak terlihat. */
export function looseHat(stage: AnyStage, who: string, from: number, to: number | (() => number), at: (t: number) => Place | null) {
  stage.add((set) => {
    let own: T.Object3D | undefined, loose: T.Object3D | undefined;
    return {
      update(t, on) {
        const head = on.actors.get(who)?.view.headGroup, hat = head?.getObjectByName('Hat'), off = t >= from && t < (typeof to === 'number' ? to : to());
        // Garis tinta kepalanya digambar menurut letak topinya, jadi topi yang lepas juga dikecilkan sampai garisnya hilang.
        if (hat) { own = hat; hat.visible = !off; hat.scale.setScalar(off ? 1e-4 : 1); }
        if (off && own && !loose) { loose = lined(own); set.add(loose); }
        if (loose) put(loose, off ? at(t) : null);
      },
      hide() { if (own) { own.visible = true; own.scale.setScalar(1); } },
    };
  });
}

/**
 * Melepas topinya sendiri dan menekannya ke dada: tangannya naik ke pinggir topi, topi itu terangkat lewat atas kepala, lalu turun di
 * depan dadanya, mahkotanya ke luar. `t` = saat topinya lepas dari kepala, `out` = lamanya sampai di dada, frame.
 */
export function capToChest(stage: AnyStage, h: Human, who: string, t: number, o: { side?: 'L' | 'R'; out?: number; until?: number } = {}) {
  const side = o.side ?? 'R', sd = side === 'L' ? 1 : -1, out = o.out ?? 24, end = t + out, s = h.home.scale, X = new T.Vector3(1, 0, 0);
  /** Letak pusat topi dan arahnya: di kepala, terangkat, lalu di depan dada. */
  const at = (q: number): Place => {
    const u = smoothstep(t, end, q), over = Math.sin(Math.PI * Math.min(1, u * 1.15)), head = h.facing('head', q), chest = h.facing('chest', q);
    const a = h.part('head', q, [0, 0.096, -0.004]), b = h.part('chest', q, [0.03 * sd, -0.1, 0.235]), p = a.clone().lerp(b, u).add(new T.Vector3(0.05 * sd * over, 0.1 * over, 0.2 * over).multiplyScalar(s).applyQuaternion(chest));
    return { p, q: head.clone().slerp(chest.clone().multiply(new T.Quaternion().setFromAxisAngle(X, 1.32)), u), s };
  };
  /** Pinggir topinya di sisi tangan itu. */
  const brim = (q: number) => { const c = at(q); return c.p.clone().add(new T.Vector3(0.155 * sd, -0.01, 0.04).multiplyScalar(s).applyQuaternion(c.q as T.Quaternion)); };
  looseHat(stage, who, t, o.until ?? 1e7, at);
  h.pin(side, t - 13, o.until ?? 1e7, brim, { space: 'world', in: 12, out: 10, by: 'pinch' }).hand(t - 12, side, 'buka', 6).hand(t - 2, side, 'cubit', 3);
  note(h, t, 'melepas topi', 'diangkat lewat kepala, ditekan ke dada');
  return { at, brim, end };
}
