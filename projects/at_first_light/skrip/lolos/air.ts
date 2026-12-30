/** Lolos · air sungainya: riak, semburan, gelembung, dan garis peluru. Letaknya di dunia. */
import { WaterFx } from 'rigmo/assets/waterFx';
import { riverLevel, riverSpeed } from 'rigmo/sim/riverDepths';
import { LIP, ORIGIN, stage } from './panggung';

export const fx = new WaterFx({ level: riverLevel, flow: riverSpeed, end: LIP + ORIGIN[2], seed: 1887, most: 1400 });
stage.add((set) => { set.add(fx.group); return (t) => fx.update(t); });
