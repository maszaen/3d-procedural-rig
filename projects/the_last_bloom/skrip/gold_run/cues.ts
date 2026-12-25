/** Data suara The Last Bloom · Gold Run: jarak dan arah sumber terhadap kamera tiap bingkai, dan waktu tiap kuku menapak.
 *  npm run ts -- projects/the_last_bloom/skrip/gold_run/cues.ts > cues.json, lalu jalankan sound.py di folder ini. */
import { buildGoldRun } from './scene';
import { evaluateActiveShot } from 'rigmo/studio/cameraEval';
import { hoofBeats, unpackRide } from 'rigmo/sim/rideTake';
import { STUNT, stuntPose } from './stunt';
import { FPS, goldCar, service } from './marks';
import { CARS, carPose } from 'rigmo/sim/train';
import rows from './ride.json';

const project = buildGoldRun(), ride = unpackRide(rows as number[][]);
const round = (n: number, k = 100) => Math.round(n * k) / k;

const f = Array.from({ length: project.duration }, (_, i) => {
  const t = i / FPS, { eye, target } = evaluateActiveShot(project.cinematography, i);
  const fx = target[0] - eye[0], fz = target[2] - eye[2], n = Math.hypot(fx, fz) || 1;
  /** [jarak meter, arah −1 kiri .. 1 kanan] */
  const from = (x: number, y: number, z: number): [number, number] => {
    const dx = x - eye[0], dy = y - eye[1], dz = z - eye[2];
    return [round(Math.hypot(dx, dy, dz)), round((dz * fx - dx * fz) / n / Math.max(0.5, Math.hypot(dx, dz)), 1000)];
  };
  const s = service(t).s, engine = carPose(CARS[0], s), gold = goldCar(t), { horse, speed } = ride[i];
  let wheels: [number, number] = [1e9, 0];
  for (const car of CARS) {
    const at = carPose(car, s);
    for (const v of [-0.33, 0, 0.33]) {
      const d = from(at.x + Math.sin(at.yaw) * v * car.length, 1.4, at.z + Math.cos(at.yaw) * v * car.length);
      if (d[0] < wheels[0]) wheels = d;
    }
  }
  const man = t > STUNT.from && t < STUNT.to ? stuntPose(t).pelvis : { x: horse.x, y: horse.groundY + 1.5, z: horse.z };
  return {
    h: from(horse.x, horse.groundY + 0.4, horse.z), e: from(engine.x, 3, engine.z), n: wheels,
    c: from(man.x, man.y, man.z), g: from(gold.x, 2, gold.z), v: speed,
  };
});
/** [detik, kaki, laju kuda, 1 = papan jembatan] */
const hoof = hoofBeats(ride).map((b) => [round(b.f / FPS, 1e4), b.leg, round(b.speed, 10), b.ground > 1 ? 1 : 0]);
console.log(JSON.stringify({ cuts: project.cinematography.cuts.map((c) => [c.frame, c.label]), f, hoof }));
