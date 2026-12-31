/** Pulang · kemah pemburu di tengah gua, 684 sampai 692 meter dari air terjun: api, periuk, tempat duduk, alas tidur, kulit yang dijemur. */
import * as T from 'three';
import { antlerLamp, firewood, furBed, hideFrame, meatLine, potTripod, whittledStick } from 'rigmo/assets/camp';
import { campfire, logSeat } from 'rigmo/assets/campProps';
import { beltKnife } from 'rigmo/assets/handProps';
import { waterBarrel } from 'rigmo/assets/westProps';
import { HandLamp } from 'rigmo/studio/acting/handLamp';
import { gua, prop, stage, v } from './panggung';

/** Satu lampu untuk seluruh scene: dari samping pemburu, ke tangan Jack, sampai ke lantai rumahnya. */
/** Di gambar yang sangat jauh lampunya cuma satu titik: pendarnya di lensa yang membuatnya terbaca. */
export const far: Array<{ from: number; to: number; k: number }> = [];
export const lampu = new HandLamp(stage, antlerLamp, { glare: (t) => far.find((q) => t >= q.from && t < q.to)?.k ?? 1 });
export const FIRE = gua.at(688.1, 1.0), SEAT = gua.at(689.35, 2.25);
const toward = gua.at(687.2, 0.2).sub(SEAT).setY(0).normalize();
/** Hadap orang yang duduk di situ: ke apinya dan ke arah orang datang. */
export const FACING = (Math.atan2(toward.x, toward.z) * 180) / Math.PI;
const right = v(-toward.z, 0, toward.x), near = (ahead: number, side: number) => { const p = SEAT.clone().addScaledVector(toward, ahead).addScaledVector(right, side); return p.setY(gua.floor(p.x, p.z)); };
export const FEET = near(0.44, 0), LAMP0 = near(0.42, -0.42);
/** Taruh sesuatu di lantai yang miring: alasnya ikut miring, `turn` derajat dari arah lorongnya. */
function lay<O extends T.Object3D>(o: O, s: number, side: number, turn = 0, tilt = 1, up = 0) {
  const p = gua.at(s, side), e = 0.3, h = (x: number, z: number) => gua.floor(p.x + x, p.z + z), n = v(h(-e, 0) - h(e, 0), 2 * e, h(0, -e) - h(0, e)).normalize().lerp(v(0, 1, 0), 1 - tilt).normalize();
  o.position.copy(p).y += up; o.quaternion.setFromUnitVectors(v(0, 1, 0), n).multiply(new T.Quaternion().setFromAxisAngle(v(0, 1, 0), ((gua.yaw(s) + turn) * Math.PI) / 180)); return o;
}
stage.add((set) => {
  const fire = campfire(9); set.add(lay(fire.group, 688.1, 1.0, 20, 0.8), lay(potTripod(), 688.1, 1.0, 40, 0));
  const seat = logSeat(); seat.position.copy(SEAT); seat.rotation.y = (FACING * Math.PI) / 180; set.add(seat);
  set.add(lay(furBed(), 691.6, 2.75, 180), lay(firewood(), 687.0, 3.1, 4), lay(hideFrame({ color: 0x9b6b42, seed: 3 }), 685.7, 3.35, -78, 0), lay(hideFrame({ color: 0x7d6a55, seed: 8, w: 0.9, h: 1.25, spots: 14 }), 686.9, 3.75, -96, 0), lay(hideFrame({ color: 0xa57a4a, seed: 12, w: 1.2, h: 1.5 }), 690.7, -3.3, 84, 0), lay(waterBarrel(), 692.9, 3.5, 30, 0));
  set.add(lay(meatLine({ long: 2.3, posts: 1.85 }), 690.1, 3.5, 90, 0, 1.85));
  set.traverse((o) => { if (o instanceof T.Mesh && !(o.material instanceof T.MeshBasicMaterial)) o.receiveShadow = true; });
  return (t) => fire.burn(1, t);
});
export const stick = whittledStick, knife = beltKnife;
/** Letak bendanya sesudah diletakkan di sampingnya, di atas batang kayunya. */
export const PUT = near(0.02, 0.3).setY(SEAT.y + 0.42);
void prop;
