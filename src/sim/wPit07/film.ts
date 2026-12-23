import * as T from 'three';
import { createWP07 } from './world';
import { pacAction } from './pacAction';
import { waterColumn } from './waterColumn';
import { ground } from './ground';
import { waterMotion } from './water';

/** W.Pit 07 siap pakai: instalasi, air yang mengalir, operator PAC yang siaga, langit dan bayangan film. */
export function createWP07Site(scene: T.Scene) {
  const site = createWP07(scene);
  const flow = waterMotion(site.group), operator = pacAction(site.group);
  const column = waterColumn(scene, site.group);
  const dispose = site.dispose;
  site.dispose = (s) => {
    column.dispose();
    dispose(s);
  };
  site.floor = ground;
  site.closeUp = 26;
  site.bindLook = column.bind;
  site.updateDynamic = (time, renderTime) => {
    flow(renderTime ?? time);
    column.animate(renderTime ?? time);
  };
  site.acts = {
    /** Frame adegan: 280 berjalan ke drum, 395 menuang PAC, 576 selesai. 0 = tidak ada orang. */
    operator,
    /** 0 = partikel masih menyebar, 1 = flok sudah mengendap. Terlihat dari dalam kolam pertama. */
    flok: column.settle,
  };
  operator(0);
  site.updateDynamic(0);
  return site;
}
