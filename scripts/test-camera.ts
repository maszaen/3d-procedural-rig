// Uji kamera (headless): npx esbuild scripts/test-camera.ts --bundle --platform=node --outfile=scripts/.cam.cjs && node scripts/.cam.cjs
import * as THREE from 'three';
import { buildTerrain } from '../src/sim/world';
import { CameraRig } from '../src/sim/cameraRig';

const T = buildTerrain('town');
let fails = 0;
const occ = (o: THREE.Vector3, d: THREE.Vector3, maxT: number) => T.raycastSolids(o.x, o.y, o.z, d.x, d.y, d.z, maxT);

function wallSlide(name: string, x0: number, x1: number, z: number, y: number, yaw: number, pitch: number) {
  const cam = new CameraRig();
  cam.smoothing = 0.25;
  cam.occluder = occ;
  cam.setAngles(yaw, pitch, 11.5, true);
  const dt = 1 / 60;
  const focus = new THREE.Vector3(x0, y + 0.9, z);
  cam.sTarget.copy(focus);
  for (let i = 0; i < 60; i++) cam.update(dt, i * dt, focus); // diam dulu
  let behind = 0;
  let maxJump = 0;
  let minDist = Infinity;
  const prev = new THREE.Vector3().copy(cam.camera.position);
  const steps = Math.round(Math.abs(x1 - x0) / 1.5 / dt);
  for (let i = 0; i < steps; i++) {
    focus.x = x0 + ((x1 - x0) * i) / steps;
    cam.update(dt, i * dt, focus);
    const p = cam.camera.position;
    const d = p.distanceTo(cam.sTarget);
    minDist = Math.min(minDist, d);
    // kamera tidak boleh berada di balik dinding (garis fokus→kamera harus bebas)
    const dir = new THREE.Vector3().subVectors(p, cam.sTarget).normalize();
    if (T.raycastSolids(cam.sTarget.x, cam.sTarget.y, cam.sTarget.z, dir.x, dir.y, dir.z, d) < d - 0.05) behind++;
    maxJump = Math.max(maxJump, p.distanceTo(prev));
    prev.copy(p);
  }
  // pergerakan wajar per frame: fokus 1.5 m/s → 0.025 m/frame; ayunan orbit boleh beberapa kali lipat, lonjakan > 0.5 m = patah
  // Kamera tidak pernah berputar sendiri (test-actions 13), jadi di sisi dinding ia mendekat, bukan menembus.
  const ok = behind === 0 && maxJump < 0.5 && minDist > 0.2;
  if (!ok) fails++;
  console.log(
    `${ok ? 'OK  ' : 'FAIL'} ${name.padEnd(40)} frame di balik dinding: ${behind}, lonjakan maks/frame ${maxJump.toFixed(3)} m, jarak min ${minDist.toFixed(2)} m`
  );
}

// karakter menempel fasad Bank (z ≈ −8.0), kamera di sisi DALAM bangunan (utara, yaw = π)
wallSlide('menyusur fasad bank, kamera di balik dinding', -10.5, -14.5, -7.98, 0.3, Math.PI, 0.45);
wallSlide('menyusur fasad bank, kamera serong', -10.5, -14.5, -7.98, 0.3, Math.PI - 0.7, 0.3);
// karakter menempel dinding samping lumbung (z ≈ 3.55), kamera di balik dinding (utara)
wallSlide('menyusur dinding samping lumbung', -128, -138, 3.95, 0, Math.PI, 0.35);

// spectator: terbang lurus menembus Grand Hotel
{
  const cam = new CameraRig();
  cam.occluder = occ;
  cam.smoothing = 0.25;
  cam.setAngles(Math.PI, 0.0, 11.5, true); // memandang ke −z... arah pandang = −off
  cam.setFollow(false);
  cam.flyPos.set(12.5, 3, 4);
  cam.setAngles(Math.PI, 0.0, 11.5, true);
  // pandang = −off(yaw=π) = (0,0,+1)? → pakai yaw = 0 agar pandang ke −z (menuju hotel di z < −8.4)
  cam.setAngles(0, 0, 11.5, true);
  const dt = 1 / 60;
  const speeds: number[] = [];
  let last = cam.flyPos.clone();
  cam.flyInput = { f: 1, r: 0, u: 0 };
  for (let i = 0; i < 180; i++) {
    cam.update(dt, i * dt, new THREE.Vector3());
    speeds.push(cam.flyPos.distanceTo(last) / dt);
    last = cam.flyPos.clone();
  }
  const travelled = 4 - cam.flyPos.z;
  const smoothStart = speeds[1] < speeds[20] && speeds[1] < cam.flySpeed * 0.5;
  cam.flyInput = { f: 0, r: 0, u: 0 };
  const stopSpeeds: number[] = [];
  for (let i = 0; i < 60; i++) {
    cam.update(dt, i * dt, new THREE.Vector3());
    stopSpeeds.push(cam.flyPos.distanceTo(last) / dt);
    last = cam.flyPos.clone();
  }
  const smoothStop = stopSpeeds[1] > 1 && stopSpeeds[59] < 0.05;
  const passed = cam.flyPos.z < -19.5; // fasad di z −8.4, belakang hotel z −19.4
  const ok = passed && smoothStart && smoothStop;
  if (!ok) fails++;
  console.log(
    `${ok ? 'OK  ' : 'FAIL'} spectator terbang tembus Grand Hotel              tempuh ${travelled.toFixed(1)} m (z akhir ${cam.flyPos.z.toFixed(1)}), ` +
      `kecepatan awal ${speeds[1].toFixed(2)} → ${speeds[40].toFixed(2)} m/s, setelah lepas ${stopSpeeds[1].toFixed(2)} → ${stopSpeeds[59].toFixed(3)} m/s`
  );
  // Shift = cepat
  cam.flyFast = true;
  cam.flyInput = { f: 1, r: 0, u: 0 };
  for (let i = 0; i < 120; i++) cam.update(dt, i * dt, new THREE.Vector3());
  const z0 = cam.flyPos.z;
  cam.update(dt, 0, new THREE.Vector3());
  const fast = (z0 - cam.flyPos.z) / dt;
  const okF = Math.abs(fast - cam.flyShiftSpeed) < 0.5;
  if (!okF) fails++;
  console.log(`${okF ? 'OK  ' : 'FAIL'} spectator Shift = kecepatan cepat                 ${fast.toFixed(1)} m/s (dasar ${cam.flySpeed} m/s)`);
}
console.log(fails === 0 ? 'SEMUA LULUS' : `${fails} GAGAL`);
