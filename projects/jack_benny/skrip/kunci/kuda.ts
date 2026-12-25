/** Kunci · Dusty, kuda penarik kereta: mengunyah, mengibas lalat, kaget kena gong, lalu jatuh cinta pada wig barunya. */
import { dusty, stage } from './panggung';
import { hair } from './c_karet';

const FOREVER = 9000, { neck, nod, look, tilt, ear } = dusty, on = hair.horse;
dusty.idle(10, FOREVER);
stage.heard(['gong', 'tabrakan', 'banting', 'jerit'], 45).forEach((t, i) => { if (t < on - 40 || i % 2) dusty.startle(t + 1.5); });
// Wig mendarat. Bingung, digoyang-goyang, lalu berpose paling cantik sepanjang sisa film.
neck.to(on, 12, 1.5, 'slam'); neck.to(on + 4, -10, 4, 'pop'); ear.to(on + 3, -30, 2, 'pop'); look.kick(on + 8, 24, 3.4, 9); tilt.kick(on + 8, 16, 3.4, 9);
ear.to(on + 30, 0, 5, 'soft'); neck.to(on + 26, -14, 7, 'pop'); nod.to(on + 26, 12, 7, 'pop'); look.to(on + 28, 34, 6, 'snap');
nod.kick(on + 25, 16, 5, 4); neck.kick(on + 25, -10, 4, 5); tilt.kick(on + 26, 10, 6, 5);
for (let t = on + 60, s = 1; t < FOREVER; t += 58, s = -s) { tilt.to(t, 9 * s, 9, 'soft'); look.to(t + 3, 24 * s, 10, 'soft'); nod.kick(t + 24, 7, 1.8, 10); }
