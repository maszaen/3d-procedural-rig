/**
 * test-rigmo.ts — Pengujian terotomatisasi untuk format `.rigmo` v2, Declarative Custom Map,
 *                 Multi-Channel Camera Evaluator, Cubic-Bezier Curves, Smoothness, & Shake Envelope!
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as THREE from 'three';
import { CameraRig } from '../src/sim/cameraRig';
import { buildSpecTerrain } from '../src/sim/customMap';
import { projectRayOntoAxisLine } from '../src/studio/cameraEntity';
import { evaluateActiveShot, evaluateSingleCamera } from '../src/studio/cameraEval';
import {
  buildArenaRigmoPack,
  buildMinimarketRigmoPack,
  buildTownRigmoPack,
  evalCubicBezier,
  evalCurve,
  makeCurve,
  parseRigmoJson,
  serializeRigmoFile,
} from '../src/studio/rigmoFormat';

let passed = 0;
let failed = 0;

function assert(cond: boolean, msg: string) {
  if (cond) {
    passed++;
    console.log(`  PASS: ${msg}`);
  } else {
    failed++;
    console.error(`  FAIL: ${msg}`);
  }
}

console.log('=== RIGMO MAX (.rigmo v2 + Camera Engine + Declarative Map) TEST SUITE ===');

// 1. Uji round-trip serialisasi & validasi ke-3 paket .rigmo (Custom Minimarket, Frontier Town, Stunt Arena)
const martPack = buildMinimarketRigmoPack();
const rawMart = serializeRigmoFile(martPack);
const parsedMart = parseRigmoJson(rawMart);

assert(parsedMart.format === 'rigmo-max' && parsedMart.version === 2, 'Header format .rigmo v2 valid');
assert(parsedMart.map.base === 'empty' && (parsedMart.map.elements?.length ?? 0) >= 8, 'Map deklaratif mandiri tersimpan utuh di dalam .rigmo');
assert(rawMart.length < 120_000, `Ukuran file .rigmo sangat ringan (${(rawMart.length / 1024).toFixed(1)} KB < 120 KB)`);
assert(parsedMart.projects.length === 2, 'Satu file .rigmo memuat daftar multi-project (2 scenes di Rigmo Mart)');

const townPack = parseRigmoJson(serializeRigmoFile(buildTownRigmoPack()));
assert(townPack.projects.length === 4, 'Paket Frontier Town memuat 4 project lengkap');

// Pastikan posisi Spectator awal berada tepat di belakang kamera pembuka (< 1.5m, BUKAN 120m jauhnya di origin peta!)
for (const tp of townPack.projects) {
  const wcEye = tp.cinematography.workCamera.eye!;
  const c0Eye = tp.cinematography.cameras[0].eye;
  const distToCam0 = Math.hypot(wcEye[0] - c0Eye[0], wcEye[1] - c0Eye[1], wcEye[2] - c0Eye[2]);
  assert(
    distToCam0 > 0.5 && distToCam0 < 1.6,
    `Spectator "${tp.title}" berada tepat di belakang kamera aktif (jarak=${distToCam0.toFixed(2)}m)`
  );
}

// Uji matematika garis-ke-sinar 3D XYZ Gizmo
const testRay = new THREE.Ray(new THREE.Vector3(0, 2, 10), new THREE.Vector3(0.3, 0, -1).normalize());
const hitX = projectRayOntoAxisLine(testRay, new THREE.Vector3(0, 2, 0), new THREE.Vector3(1, 0, 0));
assert(Math.abs(hitX - 3.0) < 1e-4, `Proyeksi sumbu X Gizmo 3D akurat (x=${hitX.toFixed(3)} == 3.000)`);

const arenaPack = parseRigmoJson(serializeRigmoFile(buildArenaRigmoPack()));
assert(arenaPack.projects.length === 2, 'Paket Stunt Arena memuat 2 project lengkap dengan Baked Ragdoll');

// 2. Uji pembangun Terrain deklaratif dari blok `map` di dalam `.rigmo`
const martTerrain = buildSpecTerrain(parsedMart.map);
const insideY = martTerrain.heightAt(0, -3.6, 0);
const roofY = martTerrain.heightAt(14.5, -5.5, 2.5);
const roomId = martTerrain.roomAt(0, -3.6, insideY);
assert(Math.abs(insideY - 0.18) < 0.03, `Lantai dalam gedung Rigmo Mart terbangun akurat (y=${insideY.toFixed(2)}m)`);
assert(roomId === 'rigmo_mart', `Ruangan interior bangunan terdaftar untuk kamera & pintu terbuka (room=${roomId})`);
assert(Math.abs(roofY - 2.16) < 0.03, `Dek atap samping +2.16m terbangun akurat (y=${roofY.toFixed(2)}m)`);

// 3. Uji Kurva Transisi (Hold, Linear, Preset Easing, & Custom Cubic-Bezier Overshoot)
assert(evalCurve(0.99, makeCurve('hold')) === 0 && evalCurve(1.0, makeCurve('hold')) === 1, 'Kurva Hold menahan posisi hingga frame tujuan');
assert(Math.abs(evalCubicBezier(0.5, [0, 0, 1, 1]) - 0.5) < 1e-4, 'Solver Cubic-Bezier Linear akurat pada t=0.5');
const expoMid = evalCurve(0.3, makeCurve('expoOut'));
assert(expoMid > 0.7, `Kurva Expo Out berakselerasi cepat di awal (t=0.3 -> ${expoMid.toFixed(3)})`);
const overshootMid = evalCurve(0.55, makeCurve('backOut'));
assert(overshootMid > 1.01, `Kurva Overshoot/Back mendukung nilai > 1.0 (${overshootMid.toFixed(3)})`);

// 4. Uji Multi-Cam Switcher, Evaluasi Lensa, & Amplop Camera Shake Deterministik
const sc1 = arenaPack.projects[0];
const shotStart = evaluateActiveShot(sc1.cinematography, 10, () => ({ x: 4, y: 0, z: -4.77, headingRad: 0, scale: 1 }));
const shotImpact = evaluateActiveShot(sc1.cinematography, 114, () => ({ x: 12, y: 0, z: -3.45, headingRad: 0, scale: 1 }));
const shotImpactRepeat = evaluateActiveShot(sc1.cinematography, 114, () => ({ x: 12, y: 0, z: -3.45, headingRad: 0, scale: 1 }));
const shotAfterShake = evaluateActiveShot(sc1.cinematography, 150, () => ({ x: 12, y: 0, z: -3.45, headingRad: 0, scale: 1 }));

assert(shotStart.cameraId === 'cam_1', 'Camera Switcher memilih Cam 01 pada awal scene');
assert(shotImpact.cameraId === 'cam_2', 'Camera Switcher berpindah ke Cam 02 setelah cut frame 96');
assert(shotImpact.shake > 0.7 && shotAfterShake.shake === 0, `Amplop Camera Shake naik saat impak (${shotImpact.shake.toFixed(2)}) lalu berhenti tepat waktu (0.00)`);
assert(
  shotImpact.eye[0] === shotImpactRepeat.eye[0] && shotImpact.roll === shotImpactRepeat.roll,
  'Evaluasi Camera Shake & Smoothness 100% deterministik pada frame yang sama'
);

// 5. Uji Steadicam Smoothness Lag pada Follow Actor Camera
const chaseCam = arenaPack.projects[1].cinematography.cameras[0];
const movingLocator = (_id: string, f: number) => ({ x: -8 + f * 0.1, y: 0, z: 14.5, headingRad: Math.PI / 2, scale: 1 });
const smoothPose = evaluateSingleCamera(chaseCam, 60, '2.39:1', movingLocator, 0);
const rigidCam = { ...chaseCam, smoothness: 0 };
const rigidPose = evaluateSingleCamera(rigidCam, 60, '2.39:1', movingLocator, 0);
assert(
  smoothPose.rawEye[0] < rigidPose.rawEye[0] - 0.05,
  `Steadicam Smoothness menghasilkan inersia kamera mulus di belakang gerak aktor (smoothX=${smoothPose.rawEye[0].toFixed(2)} < rigidX=${rigidPose.rawEye[0].toFixed(2)})`
);

// 6. Uji Kamera Playtest GTA 5 Third-Person Default & Larangan Panning Global
const gtaCam = new CameraRig();
gtaCam.groundHeightAt = () => 0;
assert(
  Math.abs(gtaCam.dist - 2.85) < 0.05 && gtaCam.fov > 55 && Math.abs(gtaCam.pitch - 0.15) < 0.05,
  `Default Playtest Camera memakai gaya GTA 5 Third-Person dekat & lebar (dist=${gtaCam.dist.toFixed(2)}m, fov=${gtaCam.fov.toFixed(1)}°)`
);
gtaCam.pan(250, -180, 720);
assert(
  gtaCam.panOffset.lengthSq() === 0,
  'Panning dinonaktifkan total pada mode Follow (panOffset tetap 0,0,0)'
);
gtaCam.setFollow(false);
gtaCam.placeSpectator([4, 2, 6], [4, 2, 0]);
gtaCam.pan(250, -180, 720);
assert(
  Math.abs(gtaCam.flyPos.x - 4) < 1e-6 && Math.abs(gtaCam.flyPos.y - 2) < 1e-6 && Math.abs(gtaCam.flyPos.z - 6) < 1e-6,
  'Panning dinonaktifkan total pada mode Spectator (flyPos tidak bergeser)'
);
gtaCam.setFollow(true);
gtaCam.setAngles(Math.PI, -0.62, 2.85, true);
gtaCam.sTarget.set(0, 1.52, 0);
gtaCam.update(1 / 60, 0, new THREE.Vector3(0, 1.52, 0));
assert(
  gtaCam.camera.position.y >= 0.219,
  `Kamera GTA mendongak ke atas tidak menembus lantai tanah (camY=${gtaCam.camera.position.y.toFixed(2)}m >= 0.22m)`
);

// Ekspor contoh file fisik `samples/ep01-rigmo-mart.rigmo` ke folder project agar siap dibuka langsung oleh user!
const samplesDir = path.resolve(process.cwd(), 'samples');
fs.mkdirSync(samplesDir, { recursive: true });
const samplePath = path.join(samplesDir, 'ep01-rigmo-mart.rigmo');
fs.writeFileSync(samplePath, rawMart, 'utf8');
console.log(`  Saved sample .rigmo pack -> ${samplePath} (${(rawMart.length / 1024).toFixed(1)} KB)`);

console.log(`\nDONE: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
