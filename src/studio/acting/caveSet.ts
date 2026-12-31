/**
 * Batu gua di dekat kamera film. Stalaktit dan runtuhan lorongnya digambar ulang lebih halus di bagian yang dipakai film, di tempat dan
 * dengan bentuk yang sama, hanya selama panggungnya terbuka. Batu yang menggantung rendah untuk satu adegan ditambahkan di sini juga.
 *
 *   fineCave(stage, { tube: deepFalls, near: [[30, 95], [655, 699]], rocks: [{ tip: [173, -38.1, 5], long: 5, thick: 0.36 }] });
 */
import * as T from 'three';
import type { V3 } from '../../sim/acting/human';
import { rockMaterial, sculptor } from '../../sim/caveRock';
import type { CaveTube } from '../../sim/caveTube';
import { climb } from '../../sim/karstLinks';
import { CALCITE, calcite } from '../../sim/karstLinksView';
import type { AnyStage } from './stage';

export interface HangingRock { /** ujungnya, ruang set */ tip: V3; long: number; thick: number }
export interface FineCaveOpts { tube: CaveTube; /** bagian yang dilihat dari dekat: [dari, sampai], meter dari mulut lorongnya */ near: Array<[number, number]>; fine?: number; rocks?: HangingRock[]; seed?: number }
export function fineCave(stage: AnyStage, o: FineCaveOpts) {
  stage.add((set, world) => {
    const coarse = world.scene.getObjectByName(CALCITE[o.tube === climb ? 'climb' : 'falls']), [ox, oy, oz] = stage.origin;
    // Mesh peta yang besar digambar per petak: bahannya ada di petaknya, bukan di induknya.
    let stone: T.Material | undefined; coarse?.traverse((q) => { const m = (q as T.Mesh).material as T.Material | undefined; if (m?.customProgramCacheKey?.() === 'cave-own-day') stone = m; }); const skin = rockMaterial((stone as T.MeshBasicMaterial | undefined)?.map ?? new T.Texture(), new T.Vector4(), true, true), round = (g: T.BufferGeometry) => { g.computeVertexNormals(); return g; };
    const close = new T.Mesh(round(calcite(o.tube, (s) => (o.near.some(([a, b]) => s >= a && s <= b) ? (o.fine ?? 4) : 1))), skin); close.name = 'Close cave stones'; set.add(close);
    if (o.rocks?.length) { const { formation, geometry } = sculptor(o.seed ?? 71, () => 0); for (const { tip, long, thick } of o.rocks) formation(tip[0] + ox, tip[1] + oy + long, tip[2] + oz, thick, -long, 'mound', true, 6); const extra = new T.Mesh(round(geometry()), skin); extra.name = 'Low hanging rocks'; set.add(extra); }
    return { update() { if (coarse) coarse.visible = false; }, hide() { if (coarse) coarse.visible = true; } };
  });
}
