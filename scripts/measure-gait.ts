// Pengukuran sinkron tangan-kaki (headless). Jalankan: npx esbuild scripts/measure-gait.ts --bundle --platform=node --outfile=scripts/.out.cjs && node scripts/.out.cjs
import { Terrain } from '../src/sim/terrain';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';

const DT = 1 / 120;

function fundamental(sig: number[], phase: number[]) {
  // komponen Fourier dasar terhadap fase gait psi
  let re = 0;
  let im = 0;
  for (let k = 0; k < sig.length; k++) {
    re += sig[k] * Math.cos(2 * Math.PI * phase[k]);
    im += sig[k] * Math.sin(2 * Math.PI * phase[k]);
  }
  return { amp: (2 * Math.hypot(re, im)) / sig.length, ph: Math.atan2(im, re) };
}

for (const v of [1.4, 2.5, 3.5, 4.5, 6.0, 7.5]) {
  const L = new Locomotion(new Terrain());
  L.reset(0, 0, 0);
  const R = new Rig(L);
  L.setVelocity(0, v);
  for (let t = 0; t < 4; t += DT) {
    L.step(DT);
    R.update(DT);
  }
  const legL: number[] = [];
  const armR: number[] = [];
  const ph: number[] = [];
  for (let t = 0; t < 6; t += DT) {
    L.step(DT);
    R.update(DT);
    const P = R.pose;
    // ayunan paha kiri (sudut maju) dan lengan atas kanan (sudut maju), di bidang sagital badan
    legL.push(P.thighPitch[0]);
    const s = P.shoulder[1];
    const e = P.elbow[1];
    armR.push(Math.atan2(e.z - s.z, s.y - e.y));
    ph.push(L.psi);
  }
  const a = fundamental(legL, ph);
  const b = fundamental(armR, ph);
  let lag = ((a.ph - b.ph) * 180) / Math.PI;
  lag = ((lag + 540) % 360) - 180;
  console.log(
    `v=${v.toFixed(1)} f=${L.gp.f.toFixed(2)}Hz langkah/dtk=${(2 * L.gp.f).toFixed(2)} ` +
      `ampKaki=${((a.amp * 180) / Math.PI).toFixed(0)}° ampTangan=${((b.amp * 180) / Math.PI).toFixed(0)}° ` +
      `tanganTelat=${lag.toFixed(0)}°`
  );
}
