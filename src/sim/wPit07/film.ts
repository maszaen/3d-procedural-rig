import * as T from 'three';
import { createWP07 } from './world';
import { pacAction } from './pacAction';
import { waterColumn } from './waterColumn';
import { ground } from './ground';
import { waterMotion } from './water';

/** W.Pit 07 siap pakai: instalasi, air yang mengalir, operator PAC yang siaga, langit dan bayangan film. */
export function createWP07Site(scene: T.Scene) {
  const site = createWP07(scene);
  const flow = waterMotion(site.group);
  pacAction(site.group)(0);
  const column = waterColumn(scene, site.group);
  const dispose = site.dispose;
  site.dispose = (s) => {
    column.dispose();
    dispose(s);
  };
  site.floor = ground;
  site.bindLook = column.bind;
  site.updateDynamic = (time, renderTime) => {
    flow(renderTime ?? time);
    column.animate(renderTime ?? time, 0);
  };
  site.updateDynamic(0);
  return site;
}
