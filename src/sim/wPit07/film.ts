import * as T from 'three';
import { createWP07 } from './world';
import { pacAction } from './pacAction';
import { waterColumn } from './waterColumn';
import { filmDaylight } from './daylight';
import { waterMotion } from './water';

/** W.Pit 07 siap pakai: instalasi, air yang mengalir, operator PAC yang siaga, langit dan bayangan film. */
export function createWP07Site(scene: T.Scene) {
  const site = createWP07(scene);
  const flow = waterMotion(site.group);
  pacAction(site.group)(0);
  const column = waterColumn(scene, site.group);
  site.ready = column.ready;
  const releaseDaylight = filmDaylight(scene, site.sun);
  const dispose = site.dispose;
  site.dispose = (s) => {
    releaseDaylight();
    column.dispose();
    dispose(s);
  };
  site.setTheme = (s) => {
    s.background = new T.Color(0xcde2e8);
    s.fog = null;
  };
  site.updateDynamic = (time, renderTime) => {
    flow(renderTime ?? time);
    column.animate(renderTime ?? time, 0);
  };
  site.updateDynamic(0);
  return site;
}
