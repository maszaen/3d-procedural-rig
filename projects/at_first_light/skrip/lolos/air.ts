/** Lolos · air sungainya: riak, semburan, gelembung, dan garis peluru. Letaknya di dunia. */
import { WaterFx } from 'rigmo/assets/waterFx';
import { streamAt } from 'rigmo/sim/gorge';
import { riverLevel, riverSpeed } from 'rigmo/sim/riverDepths';
import { EAST } from 'rigmo/sim/watershed';
import { openAt } from './bibir';
import { LIP, ORIGIN, stage } from './panggung';

/** Muka air sesudah bibirnya: melengkung turun, makin jauh makin curam. */
const bend = streamAt(EAST, 58, true).y - streamAt(EAST, 59, true).y;
export const fx = new WaterFx({ level: riverLevel, flow: riverSpeed, open: (x, z) => openAt(x - ORIGIN[0], z - ORIGIN[2]), end: LIP + ORIGIN[2], brink: { z: 58, bend }, seed: 1887, most: 1400 });
stage.add((set) => { set.add(fx.group); return (t) => fx.update(t); });
