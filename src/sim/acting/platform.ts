/** Tempat berdiri yang bergoyang bersama semua yang ada di atasnya: gerobak, perahu, panggung kayu. */
import * as T from 'three';
import { Channel } from './curve';
import type { V3 } from './human';

const DEG = Math.PI / 180;

export class Platform {
  private tilt = new Channel(0);
  private sway = new Channel(0);
  private lift = new Channel(0);
  constructor(readonly origin: V3) {}
  /** Hentakan: `x` ke depan-belakang, `z` ke samping. */
  rock = (t: number, x: number, z = 0) => {
    this.tilt.kick(t, -1.5 * x, 2.7, 9);
    if (z) this.sway.kick(t, 1.6 * z, 2.9, 8);
    this.lift.kick(t, 0.03 * Math.max(Math.abs(x), Math.abs(z)), 4.4, 6);
  };
  /** Ruang panggung → dunia pada frame `t`. Dipakai sebagai `space` pemain yang berdiri di atasnya. */
  at = (t: number) => {
    const [x, y, z] = this.origin, turn = new T.Matrix4().makeRotationFromEuler(new T.Euler(this.sway.at(t) * DEG, 0, this.tilt.at(t) * DEG));
    return new T.Matrix4().makeTranslation(x, y + this.lift.at(t), z).multiply(turn);
  };
  /** Titik di panggung → dunia. */
  world = (p: T.Vector3 | V3, t: number) => (Array.isArray(p) ? new T.Vector3(...p) : p.clone()).applyMatrix4(this.at(t));
  /** Titik dunia → panggung. */
  local = (p: T.Vector3, t: number) => p.clone().applyMatrix4(this.at(t).invert());
}
