/**
 * Hutan yang lebih rapat di sepanjang jalur film, hanya selama panggungnya terbuka: pohon, semak, dan alang-alang ditanam di kedua sisinya,
 * jalurnya sendiri tetap lapang. Memakai tumbuhan yang sama dengan peta (`src/assets/plants.ts`), jadi anginnya dan cahayanya sama.
 *
 *   thicket(stage, { path: setapak, from: 40, to: 120, gap: 1.7, deep: 16, trees: 70, seed: 4 });
 */
import type { WayPath } from '../../sim/acting/wayPath';
import { mulberry32 } from '../../sim/mathx';
import { PLANTS, plantForest, type Plant, type PlantKind } from '../../assets/plants';
import type { AnyStage } from './stage';

export interface ThicketOpts {
  path: WayPath; from: number; to: number;
  /** Batangnya paling dekat sejauh ini dari jalurnya, dan hutannya sedalam ini ke samping, meter. */
  gap?: number; deep?: number;
  trees?: number; bushes?: number; kinds?: PlantKind[]; seed?: number;
  /** Tempat yang harus tetap kosong: letak kamera, misalnya. */
  keep?: (x: number, z: number) => boolean;
}
export function thicket(stage: AnyStage, o: ThicketOpts) {
  const { path, from, to, gap = 1.6, deep = 15 } = o, rnd = mulberry32(o.seed ?? 11), kinds = o.kinds ?? ['fir', 'pine', 'fir', 'aspen'], plants: Plant[] = [], [ox, oy, oz] = stage.origin, taken: Array<[number, number, number]> = [];
  const put = (n: number, make: (i: number) => { kind: PlantKind; tall: number; room: number; near: number }) => {
    for (let i = 0, tries = 0; i < n && tries < n * 14; tries++) {
      const p = make(i), s = from + (to - from) * rnd(), side = (rnd() < 0.5 ? -1 : 1) * (gap + p.near + (deep - gap) * rnd() ** 1.5), [x, z] = path.spot(s, side), back = path.where(x, z);
      if (Math.abs(back.side) < gap * 0.92 + p.near || taken.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + p.room) || o.keep?.(x, z)) continue;
      taken.push([x, z, p.room]); plants.push({ kind: p.kind, x: x + ox, y: path.floor(x, z) - 0.05 + oy, z: z + oz, tall: p.tall, seed: (o.seed ?? 11) * 31 + tries * 1.7 }); i++;
    }
  };
  put(o.trees ?? 60, (i) => { const kind = kinds[i % kinds.length]; return { kind, tall: PLANTS[kind].tall * (0.75 + 0.55 * rnd()), room: 0.75, near: 0 }; });
  put(o.bushes ?? 50, (i) => { const kind: PlantKind = i % 5 === 0 ? 'reed' : 'bush'; return { kind, tall: PLANTS[kind].tall * (0.6 + 0.6 * rnd()), room: 0.35, near: 0.3 }; });
  stage.add((set) => { const grown = plantForest(set, plants); return { update() {}, hide() { grown?.dispose(); } }; });
  return plants;
}
