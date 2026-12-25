/** Kunci · judul yang melompat masuk huruf demi huruf. */
import { bouncyTitle } from 'rigmo/studio/acting/gags';
import { cue, stage } from './panggung';

const T0 = 5, OUT = 56, pop = (t: number) => cue(t, 'pop huruf', 0.5);
bouncyTitle(stage, { text: 'JACK & BENNY', colors: [0xf2483d, 0xf9b934, 0x35a89a, 0x4a8fe0, 0xf58ba4], side: 0x5b2a1e, size: 0.262, y: 0.33, t0: T0, out: OUT }, pop);
bouncyTitle(stage, { text: 'KUNCINYA!', colors: [0xf9b934], side: 0x7a4a24, size: 0.18, y: 0.145, far: 1.98, t0: T0 + 23, step: 1.2, out: OUT + 6 }, pop);
