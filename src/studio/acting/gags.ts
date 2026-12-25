/** Lawakan siap pakai di atas panggung akting: benjol yang tumbuh di kepala, benda lengket yang mendarat di muka, dan judul yang melompat masuk. */
import * as T from 'three';
import { bump } from '../../assets/slapstick';
import { letter, spread } from '../../assets/letters';
import { smoothstep } from '../../sim/mathx';
import type { V3 } from '../../sim/acting/human';
import type { AnyStage } from './stage';

/** Benjol yang tumbuh di kepala `who` mulai frame `t` dan tidak kempes lagi. `at` di ruang kepala, `lift` = mengangkat topinya. */
export function growBump(stage: AnyStage, who: string, t0: number, o: { at?: V3; tilt?: V3; r?: number; settle?: number; peak?: number; lift?: boolean } = {}) {
  stage.add(() => {
    const lump = bump(o.r);
    lump.position.set(...(o.at ?? [-0.055, 0.085, 0.148]));
    lump.rotation.set(...(o.tilt ?? [1.0, 0, 0.3]));
    return {
      update(t, on) {
        const view = on.actors.get(who)?.view;
        if (!view) return;
        if (lump.parent !== view.headGroup) view.headGroup.add(lump);
        const size = t < t0 ? 0 : Math.min(o.peak ?? 1.25, (t - t0) / 3) * (t < t0 + 5 ? 1 : o.settle ?? 0.8);
        lump.visible = size > 0;
        lump.scale.setScalar(Math.max(0.01, size));
        // Hanya saat orangnya digambar: letak topinya baru dikembalikan oleh gambarnya sendiri, kalau tidak topinya naik terus.
        const hat = o.lift && size > 0 && view.group.visible ? view.headGroup.getObjectByName('Hat') : undefined;
        if (hat) { hat.position.y += 0.03 * size; hat.rotation.x -= 0.2 * size; }
      },
      hide() { lump.removeFromParent(); },
    };
  });
}

/** Benda lengket mendarat di muka `who` pada frame `t`: mekar, meleleh pelan, dan tinggal di sana sampai `last` frame. `at` di ruang kepala. */
export function stickOnFace(stage: AnyStage, who: string, t0: number, make: () => T.Object3D, at: V3, tilt: V3, last = 1e9) {
  stage.things.wear(who, make, (t) => {
    const a = t - t0;
    return a >= 0 && a < last ? { p: new T.Vector3(at[0], at[1] - 0.018 * smoothstep(0, 30, a), at[2]), e: tilt, s: [Math.min(1, 0.5 + a / 3), Math.min(1.15, 0.4 + a / 3), 1] } : null;
  });
}

export interface TitleLine {
  text: string;
  /** Warna hurufnya, bergiliran, dan warna sisi tebalnya. */
  colors: number[];
  side: number;
  /** Tinggi huruf dan letak barisnya di layar, meter pada jarak `far` dari lensa 24,5 mm. */
  size: number;
  y: number;
  far?: number;
  /** Huruf pertama jatuh di frame `t0`, tiap huruf berselang `step` frame, dan mulai pergi di frame `out`. */
  t0: number;
  step?: number;
  out: number;
}
/** Huruf jatuh, gepeng saat mendarat, lalu diam. */
const landing = (a: number) => (a < 0 ? null : a < 5 ? { y: 1.5 * (1 - a / 5) ** 1.4, s: 1.12 } : { y: 0.16 * Math.abs(Math.sin((a - 5) * 0.52)) * Math.exp(-(a - 5) / 5), s: 1 - 0.34 * Math.exp(-(a - 5) / 2.6) * Math.cos((a - 5) * 0.9) });
/** Judul di lensa: huruf demi huruf jatuh dan memantul, lalu melompat pergi. Besarnya di layar tetap walau lensanya mendekat. `heard` dipanggil di tiap huruf yang mendarat. */
export function bouncyTitle(stage: AnyStage, { text, colors, side, size, y, far = 2, t0, step = 1.6, out }: TitleLine, heard?: (t: number) => void) {
  const { at } = spread(text, 0.05);
  [...text].forEach((ch, i) => {
    if (ch === ' ') return;
    const start = t0 + i * step, leave = out + i * 0.8;
    heard?.(start + 5);
    stage.things.onLens(() => letter(ch, colors[i % colors.length], side, 0.16, 0xfff6e2), (t) => {
      const b = landing(t - start);
      if (!b || t > leave + 9) return null;
      const u = Math.max(0, t - leave), hop = -0.12 * Math.sin(Math.min(1, u / 3) * Math.PI) + 1.9 * smoothstep(3, 9, u) ** 1.5, k = 24.5 / stage.show.camera(t).mm;
      return { p: new T.Vector3(at[i] * size * k, (y + (b.y + hop) * size * 1.2) * k, -far), e: [0.06, 0, 0.05 * Math.sin(t * 0.22 + i * 1.3)], s: [size * (2 - b.s) ** 0.6 * k, size * b.s * k, size * k] };
    });
  });
}
