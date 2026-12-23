/** Data suara The Last Bloom · Gold Run: jarak dan arah sumber terhadap kamera tiap bingkai, dan waktu tiap kuku menapak.
 *  Dari konsol browser di halaman Vite: JSON.stringify((await import('/scripts/gold-run-cues.ts')).cues)
 *  Simpan sebagai cues.json lalu jalankan scripts/gold-run-sound.py. */
import { buildGoldRun } from '../src/films/last_bloom/gold_run/scene';
import { evaluateActiveShot } from '../src/studio/cameraEval';
import { unpackRide } from '../src/films/last_bloom/gold_run/ride';
import { STUNT, stuntPose } from '../src/films/last_bloom/gold_run/stunt';
import { FPS, goldCar, service } from '../src/films/last_bloom/gold_run/marks';
import { CARS, carPose } from '../src/sim/train';
import rows from '../src/films/last_bloom/gold_run/ride.json';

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
const hoof: number[][] = [];
for (let i = 1; i < ride.length; i++) for (let leg = 0; leg < 4; leg++) {
  const a = ride[i - 1].horse, b = ride[i].horse;
  const was = a.hooves[leg].y - a.groundY, is = b.hooves[leg].y - b.groundY;
  if (was > 0.03 && is <= 0.03) hoof.push([round((i - 1 + (was - 0.03) / (was - is + 1e-6)) / FPS, 1e4), leg, round(ride[i].speed, 10), b.groundY > 1 ? 1 : 0]);
}
export const cues = { cuts: project.cinematography.cuts.map((c) => [c.frame, c.label]), f, hoof };
