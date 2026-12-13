/**
 * nucleonScene03Stage.ts — Panggung 3D & Simulasi Fisika 120 Hz Asli Scene 3 ("Perjalanan Pertama · 02:30–04:00").
 *
 * Fitur utama (100% Fisika `WheeledPhysics` 120 Hz + Aktor IK + Properti 3D Dunia Nyata — Nol Overlay 2D Layar):
 *   • Mobil utama `NucleonX1_S03-HERO` dipacu penuh oleh `WheeledPhysics` + `NUCLEON_X1_SPEC` pada 3 segmen nyata:
 *       1) Keberangkatan VIP Showroom (pintu tanpa bingkai menutup lembut, jari menekan tombol START berpendar,
 *          layar OLED dasbor 1024×256 booting menyingkirkan ikon bensin/baterai → `480.000 KM`, lalu akselerasi hening tanpa asap),
 *       2) Melaju kencang 112 km/jam di jalan tol menyalip lalu lintas melewati SPBU nyata (`z = 165`) & Rest Area EV
 *          Supercharger 350 kW baru (`z = 538`) dengan 4 mobil listrik tercolok + pengemudi duduk memainkan ponsel di kabin,
 *       3) Menanjak mulus di jalan pegunungan berkelok Crestwood (`y = 0 → +42 m`) berhutan pinus & kabut sore tipis,
 *          diakhiri perlambatan bullet-time + pass-through ke kapsul `Nucleon Core` & transisi studio grid teknis Act 2.
 *   • Seluruh posisi, suspensi, setir, putaran velg, OLED, pengemudi, & efek 100% deterministik terhadap waktu film `t`.
 */
import * as THREE from 'three';
import {
  buildNucleonX1,
  buildElectricFastback,
  NUCLEON_X1_SPEC,
} from './vehicles/nucleonVehicles';
import { WheeledPhysics, type StaticCollider } from './vehicles/vehiclePhysics';
import { VehicleRider } from './vehicles/riderAnim';
import { concreteTex, steelTex, paintTex, rubberTex, barkTex, leafTex, texMat } from './vehicles/textures';
import { evChargerScreenTex, evTotemTex, nwTexMat } from './nucleonTextures';
import { StickmanView } from './view';
import { FaceRig } from './face';
import type { Rig } from './rig';
import { solveTwoBone } from './mathx';
import { createWorldPose, rebuildDerivedJoints } from './worldPose';
import { CAST } from '../studio/cast';
import { Wardrobe } from '../studio/models';

export const NW_S03_ID = 'wi01_s03_first_drive';

/** Garis waktu bersama Scene 3 (tersinkron presisi dengan 8 kalimat narasi VO & 8 cut kamera). */
export const NW_S03_T = {
  duration: 94.0,
  // Segmen 1: Kabin Showroom → Start → Boot OLED → Akselerasi hening tanpa asap
  doorCloseStart: 0.5,
  doorCloseEnd: 2.8,
  fingerReachStart: 3.6,
  startPressAt: 5.2,
  fingerReturnEnd: 6.8,
  oledBootStart: 5.4,
  oledDismissEnd: 14.2,
  takeoffStart: 22.8,
  seg1End: 33.8,
  // Segmen 2: Jalan Tol Kencang melewati SPBU (z=165) → Rest Area EV Fast-Charger (z=538)
  seg2Start: 33.8,
  spbuPassAt: 41.2,
  evRestCutAt: 47.2,
  evPassAt: 53.2,
  seg2End: 58.0,
  // Segmen 3: Jalan Tol Pegunungan Crestwood (Aerial Drone → Low Wheel 18mm → Bullet-Time → Studio Grid Act 2)
  seg3Start: 58.0,
  lowWheelStart: 66.8,
  bulletStart: 74.2,
  studioMorphStart: 81.8,
  studioMorphEnd: 88.2,
} as const;

export interface S03RoadSample {
  x: number;
  z: number;
  y: number;
}

export interface Scene03StageDeps {
  groundAt: (x: number, z: number) => number;
  queryCols: (x: number, z: number) => StaticCollider[];
  mtnSamples: S03RoadSample[];
}

export interface Scene03Controller {
  group: THREE.Group;
  update: (t: number, isScene3: boolean) => void;
  dispose: () => void;
}

interface NxSnap {
  pos: [number, number, number];
  quat: [number, number, number, number];
  steer: number;
  speed: number;
  wheels: Array<{ len: number; steer: number; spin: number }>;
}

const BAKE_HZ = 60;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => {
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/* ═══════════════════════ Pre-Bake Fisika 120 Hz Murni 3 Segmen ═══════════════════════ */

let cachedSeg1: NxSnap[] | null = null;
let cachedSeg2: NxSnap[] | null = null;
let cachedSeg3: NxSnap[] | null = null;

function captureSnap(phys: WheeledPhysics): NxSnap {
  return {
    pos: [phys.body.pos.x, phys.body.pos.y, phys.body.pos.z],
    quat: [phys.body.quat.x, phys.body.quat.y, phys.body.quat.z, phys.body.quat.w],
    steer: Number.isFinite(phys.steer) ? phys.steer : 0,
    speed: Number.isFinite(phys.speed) ? phys.speed : 0,
    wheels: phys.ws.map((w) => ({
      len: Number.isFinite(w.prevLen) ? w.prevLen : 0.08,
      steer: Number.isFinite(w.steerAngle) ? w.steerAngle : 0,
      spin: Number.isFinite(w.spin) ? w.spin : 0,
    })),
  };
}

/** Segmen 1: Parkir di Plaza Keberangkatan VIP Showroom (x=76, z=232, hadap -Z), lalu akselerasi hening ke Avenue 1. */
function bakeSeg1(deps: Scene03StageDeps): NxSnap[] {
  if (cachedSeg1) return cachedSeg1;
  const gq = { heightAt: deps.groundAt };
  const phys = new WheeledPhysics(NUCLEON_X1_SPEC, 65.0, 232.0, Math.PI, gq);
  const dt = 1 / 120;
  // Settle suspensi alami
  for (let i = 0; i < 90; i++) phys.step(dt, { throttle: 0, brake: 1, steer: 0, handbrake: true }, gq, []);

  const totalSec = NW_S03_T.seg1End + 0.5;
  const count = Math.ceil(totalSec * BAKE_HZ);
  const snaps: NxSnap[] = [];
  const parkedX = phys.body.pos.x;
  const parkedZ = phys.body.pos.z;
  for (let i = 0; i <= count; i++) {
    const t = i / BAKE_HZ;
    snaps.push(captureSnap(phys));
    for (let s = 0; s < 2; s++) {
      const ts = t + s * dt;
      if (ts < NW_S03_T.takeoffStart) {
        phys.body.vel.set(0, 0, 0);
        phys.body.angVel.set(0, 0, 0);
        phys.body.pos.x = parkedX;
        phys.body.pos.z = parkedZ;
        phys.step(dt, { throttle: 0, brake: 1, steer: 0, handbrake: true }, gq, []);
      } else {
        // Akselerasi halus dan mantap tanpa sentakan (0 → 18 m/s ≈ 65 km/jam menyusuri Avenue 1 kota ke arah utara)
        const p = phys.body.pos;
        const wantX = 65.0;
        const lookZ = p.z - Math.max(12, phys.speed * 0.9);
        const wantH = Math.atan2(wantX - p.x, lookZ - p.z);
        let hErr = wantH - phys.body.heading();
        while (hErr > Math.PI) hErr -= Math.PI * 2;
        while (hErr < -Math.PI) hErr += Math.PI * 2;
        const steer = Math.max(-0.35, Math.min(0.35, -hErr * 1.4));
        const ramp = smooth(NW_S03_T.takeoffStart, NW_S03_T.takeoffStart + 5.5, ts);
        const targetSpd = 17.5 * ramp;
        const throttle = phys.speed < targetSpd ? Math.min(0.72, (targetSpd - phys.speed) * 0.16) : 0;
        phys.step(dt, { throttle, brake: 0, steer, handbrake: false }, gq, []);
      }
    }
  }
  cachedSeg1 = snaps;
  return snaps;
}

/** Segmen 2: Jalan Tol Kencang Kontinu (x = +4.2, ~31 m/s = 112 km/jam) melewati SPBU (z=165) → Rest Area EV (z=538). */
function bakeSeg2(deps: Scene03StageDeps): NxSnap[] {
  if (cachedSeg2) return cachedSeg2;
  const gq = { heightAt: deps.groundAt };
  // Target: melintas SPBU (z = 165) pada local t ≈ 7.4 dtk (film t = 41.2), melintas EV Rest Area (z = 538) pada local t ≈ 19.4 dtk (film t = 53.2)!
  // Kecepatan stabil 31.1 m/s → 373 m / 31.1 = 12.0 dtk! Maka saat local t = 0, z0 ≈ 165 - 7.4*31.1 = -65.
  const phys = new WheeledPhysics(NUCLEON_X1_SPEC, 4.2, -162.0, 0, gq);
  const dt = 1 / 120;
  const stepHwy = () => {
    const p = phys.body.pos;
    const lookZ = p.z + Math.max(16, phys.speed * 0.85);
    const wantH = Math.atan2(4.2 - p.x, lookZ - p.z);
    let hErr = wantH - phys.body.heading();
    while (hErr > Math.PI) hErr -= Math.PI * 2;
    while (hErr < -Math.PI) hErr += Math.PI * 2;
    const steer = Math.max(-0.35, Math.min(0.35, -hErr * 1.6));
    const spdErr = 31.1 - phys.speed;
    const throttle = spdErr > 0.1 ? Math.min(1, spdErr * 0.24) : 0;
    const brake = spdErr < -0.5 ? Math.min(0.4, -spdErr * 0.12) : 0;
    phys.step(dt, { throttle, brake, steer, handbrake: false }, gq, deps.queryCols(p.x, p.z));
  };
  // Pre-warm fisik hingga melesat tepat melewati z = -65 pada kecepatan 31.1 m/s
  for (let w = 0; w < 900 && phys.body.pos.z < -65.0; w++) stepHwy();

  const dur = NW_S03_T.seg2End - NW_S03_T.seg2Start + 0.5;
  const count = Math.ceil(dur * BAKE_HZ);
  const snaps: NxSnap[] = [];
  for (let i = 0; i <= count; i++) {
    snaps.push(captureSnap(phys));
    for (let s = 0; s < 2; s++) stepHwy();
  }
  cachedSeg2 = snaps;
  return snaps;
}

/** Segmen 3: Menanjak Jalan Pegunungan Berkelok Crestwood (`MTN_WAYPOINTS`, y=0 → +42 m) 100% `WheeledPhysics` 120 Hz tepat di atas permukaan pita aspal! */
function bakeSeg3(deps: Scene03StageDeps): NxSnap[] {
  if (cachedSeg3) return cachedSeg3;
  const samples = deps.mtnSamples;

  // Permukaan fisik eksak pita aspal jalan pegunungan (cocok dengan puncak aspal visual `p.y + 0.085`, nol tenggelam -0.34 m & nol undakan di x=62!)
  const nearestRoadInfo = (x: number, z: number) => {
    let bestD2 = Infinity;
    let bestY = 0;
    let bestIdx = 0;
    let bestTx = 1;
    let bestTz = 0;
    for (let i = 0; i < samples.length - 1; i++) {
      const a = samples[i];
      const b = samples[i + 1];
      const bx = b.x - a.x;
      const bz = b.z - a.z;
      const L2 = bx * bx + bz * bz || 1;
      const u = Math.max(0, Math.min(1, ((x - a.x) * bx + (z - a.z) * bz) / L2));
      const dx = x - (a.x + bx * u);
      const dz = z - (a.z + bz * u);
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestY = lerp(a.y, b.y, u);
        bestIdx = i;
        const l = Math.sqrt(L2);
        bestTx = bx / l;
        bestTz = bz / l;
      }
    }
    return { dist: Math.sqrt(bestD2), y: bestY, idx: bestIdx, tx: bestTx, tz: bestTz };
  };

  const mtnSurfaceGround = {
    heightAt: (x: number, z: number) => {
      const nr = nearestRoadInfo(x, z);
      if (nr.dist < 7.2) {
        return Math.max(0, nr.y) + (nr.y < 0.05 ? 0.045 : 0.085);
      }
      if (nr.dist < 10.5) {
        const w = 1 - smooth(7.2, 10.5, nr.dist);
        const roadY = Math.max(0, nr.y) + (nr.y < 0.05 ? 0.045 : 0.085);
        return lerp(deps.groundAt(x, z), roadY, w);
      }
      return deps.groundAt(x, z);
    },
  };

  // Mulai mulus di awal tanjakan lereng pinus (sampel 12: x ≈ 78, z ≈ -620, y ≈ 3.4 m) & ikuti garis tengah lajur aspal hingga puncak +42 m!
  const s0 = samples[12];
  const s1 = samples[14];
  const h0 = Math.atan2(s1.x - s0.x, s1.z - s0.z);
  const phys = new WheeledPhysics(NUCLEON_X1_SPEC, s0.x, s0.z, h0, mtnSurfaceGround);
  const dt = 1 / 120;
  for (let w = 0; w < 60; w++) phys.step(dt, { throttle: 0, brake: 1, steer: 0, handbrake: true }, mtnSurfaceGround, []);

  let curIdx = 12;
  const stepMtn = () => {
    const p = phys.body.pos;
    // Cari indeks sampel terdekat secara ketat di sekitar `curIdx` (mencegah loncat ke cabang jalan lain!)
    let bestD2 = Infinity;
    let bestI = curIdx;
    const lo = Math.max(0, curIdx - 2);
    const hi = Math.min(samples.length - 2, curIdx + 8);
    for (let i = lo; i <= hi; i++) {
      const dx = samples[i].x - p.x;
      const dz = samples[i].z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestI = i;
      }
    }
    curIdx = bestI;

    // Pure-pursuit presisi (lookahead ~12 m = +3 sampel) dengan target lajur kanan-tengah jalan (+1.8 m dari garis kuning)
    const lookIdx = Math.min(samples.length - 1, curIdx + 3);
    const a = samples[lookIdx];
    const b = samples[Math.min(samples.length - 1, lookIdx + 1)];
    let tx = b.x - a.x;
    let tz = b.z - a.z;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;
    const nx = -tz;
    const nz = tx;
    const tgtX = a.x + nx * 1.4;
    const tgtZ = a.z + nz * 1.4;

    const wantH = Math.atan2(tgtX - p.x, tgtZ - p.z);
    let hErr = wantH - phys.body.heading();
    while (hErr > Math.PI) hErr -= Math.PI * 2;
    while (hErr < -Math.PI) hErr += Math.PI * 2;
    const steer = Math.max(-0.48, Math.min(0.48, -hErr * 2.15));

    // Kecepatan menanjak sporty terkontrol (17.5 m/s ≈ 63 km/jam) agar 4 ban mencengkeram 100% aspal di seluruh tikungan S gunung
    const curveSlow = Math.max(0.75, 1 - Math.abs(hErr) * 0.75);
    const wantSpd = 17.8 * curveSlow;
    const spdErr = wantSpd - phys.speed;
    const throttle = spdErr > 0.1 ? Math.min(0.95, spdErr * 0.28) : 0;
    const brake = spdErr < -1.0 ? Math.min(0.6, -spdErr * 0.18) : 0;
    phys.step(dt, { throttle, brake, steer, handbrake: false }, mtnSurfaceGround, []);
  };

  // Pre-warm 2.0 dtk sehingga saat Shot 3.5 dimulai mobil sudah melaju bertenaga mulus di atas aspal pegunungan
  for (let w = 0; w < 240; w++) stepMtn();

  const count = Math.ceil(24.0 * BAKE_HZ);
  const snaps: NxSnap[] = [];
  for (let i = 0; i <= count; i++) {
    snaps.push(captureSnap(phys));
    for (let s = 0; s < 2; s++) stepMtn();
  }
  cachedSeg3 = snaps;
  return snaps;
}

/* ═══════════════════════ Canvas Hidup OLED Dasbor `Nucleon X-1` ═══════════════════════ */

function drawLiveNucleonOled(ctx: CanvasRenderingContext2D, t: number, speedKmh: number) {
  const W = 1024;
  const H = 256;
  ctx.fillStyle = '#040812';
  ctx.fillRect(0, 0, W, H);

  // Garis bingkai tipis OLED modern
  ctx.strokeStyle = 'rgba(56,189,248,0.38)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  if (t < NW_S03_T.oledBootStart) {
    // Mode Standby sebelum tombol START ditekan
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 28px "Segoe UI", Arial';
    ctx.textAlign = 'center';
    ctx.fillText('NUCLEON X-1 · SISTEM SIAGA', W / 2, 118);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 20px "Segoe UI", Arial';
    ctx.fillText('TEKAN TOMBOL START UNTUK MENGAKTIFKAN PENGENDALIAN', W / 2, 162);
    return;
  }

  const bootU = smooth(NW_S03_T.oledBootStart, NW_S03_T.oledBootStart + 2.4, t);
  const dismissU = smooth(NW_S03_T.oledBootStart + 2.8, NW_S03_T.oledDismissEnd, t);

  // Sapuan cahaya booting sian dari tengah ke tepi
  if (bootU < 0.99) {
    const bw = bootU * W;
    const grad = ctx.createLinearGradient(W / 2 - bw / 2, 0, W / 2 + bw / 2, 0);
    grad.addColorStop(0, 'rgba(14,165,233,0)');
    grad.addColorStop(0.5, 'rgba(56,189,248,0.35)');
    grad.addColorStop(1, 'rgba(14,165,233,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(W / 2 - bw / 2, 0, bw, H);
  }

  // Fase Dismiss Ikon Bensin & Baterai (`t = 7.5 → 14.5 dtk`): tampilkan kedua ikon lama dicoret lalu meluncur keluar!
  if (dismissU > 0.02 && dismissU < 0.98) {
    const alpha = dismissU < 0.65 ? clamp01(dismissU * 3) : clamp01((0.98 - dismissU) / 0.33);
    const slideOut = dismissU > 0.55 ? ((dismissU - 0.55) / 0.45) * 140 : 0;
    ctx.save();
    ctx.globalAlpha = alpha;

    // Kotak kiri: BENSIN — TIDAK ADA
    ctx.fillStyle = 'rgba(30,41,59,0.92)';
    ctx.fillRect(72 - slideOut, 44, 380, 168);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.strokeRect(72 - slideOut, 44, 380, 168);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 20px "Segoe UI", Arial';
    ctx.textAlign = 'left';
    ctx.fillText('INDIKATOR BENSIN / BBM', 102 - slideOut, 88);
    ctx.fillStyle = '#f87171';
    ctx.font = '900 34px "Arial Black", Arial';
    ctx.fillText('TIDAK DIPERLUKAN', 102 - slideOut, 146);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 18px "Segoe UI", Arial';
    ctx.fillText('NOL TANGKI · NOL KNALPOT', 102 - slideOut, 186);

    // Kotak kanan: BATERAI — TIDAK ADA
    ctx.fillStyle = 'rgba(30,41,59,0.92)';
    ctx.fillRect(572 + slideOut, 44, 380, 168);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.strokeRect(572 + slideOut, 44, 380, 168);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 20px "Segoe UI", Arial';
    ctx.fillText('PERSENTASE BATERAI EV', 602 + slideOut, 88);
    ctx.fillStyle = '#f87171';
    ctx.font = '900 34px "Arial Black", Arial';
    ctx.fillText('TIDAK DIPERLUKAN', 602 + slideOut, 146);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 18px "Segoe UI", Arial';
    ctx.fillText('NOL CHARGING · NOL ANXIETY', 602 + slideOut, 186);

    // Garis silang merah tipis menyingkirkan keduanya
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(82 - slideOut, 54);
    ctx.lineTo(442 - slideOut, 202);
    ctx.moveTo(582 + slideOut, 54);
    ctx.lineTo(942 + slideOut, 202);
    ctx.stroke();
    ctx.restore();
  }

  // Tampilan Bersih Utama: `JARAK TEMPUH: 480.000 KM` + `STATUS ENERGI: AKTIF` + Speedometer Real-Time!
  const mainAlpha = smooth(NW_S03_T.oledDismissEnd - 2.4, NW_S03_T.oledDismissEnd + 0.4, t);
  if (mainAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = mainAlpha;

    // Panel kiri: Speedometer real-time dari `WheeledPhysics`
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 18px "Segoe UI", Arial';
    ctx.textAlign = 'left';
    ctx.fillText('KECEPATAN', 42, 62);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 78px "Arial Black", Arial';
    ctx.fillText(String(Math.round(speedKmh)).padStart(2, '0'), 42, 152);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 22px "Segoe UI", Arial';
    ctx.fillText('KM / JAM', 44, 192);
    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 17px "Segoe UI", Arial';
    ctx.fillText('DRIVE · HENING TOTAL', 44, 224);

    // Pembatas vertikal tipis
    ctx.fillStyle = 'rgba(56,189,248,0.28)';
    ctx.fillRect(246, 34, 2, 190);
    ctx.fillRect(764, 34, 2, 190);

    // Panel tengah HERO: `JARAK TEMPUH: 480.000 KM` & `STATUS ENERGI: AKTIF`
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 20px "Segoe UI", Arial';
    ctx.textAlign = 'center';
    ctx.fillText('SISA JARAK TEMPUH · NUCLEON CORE', 505, 62);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 64px "Arial Black", Arial';
    ctx.fillText('480.000 KM', 505, 138);

    // Bilah energi datar stabil 100% (tidak turun walau digas penuh!)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(296, 162, 418, 18);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(298, 164, 414, 14);
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 21px "Segoe UI", Arial';
    ctx.fillText('● STATUS ENERGI: AKTIF · REAKTOR STABIL', 505, 218);

    // Panel kanan: Emisi 0 & Getaran 0
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 17px "Segoe UI", Arial';
    ctx.fillText('GETARAN MESIN', 792, 66);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '900 32px "Arial Black", Arial';
    ctx.fillText('0,00 Hz', 792, 106);

    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 17px "Segoe UI", Arial';
    ctx.fillText('EMISI KNALPOT', 792, 154);
    ctx.fillStyle = '#34d399';
    ctx.font = '900 32px "Arial Black", Arial';
    ctx.fillText('0 g/km', 792, 194);

    ctx.restore();
  }
}

/** Papan callout data 3D tipis menempel di dunia nyata (SPBU & EV Fast-Charger — bukan overlay 2D layar). */
function buildWorldCallout(title: string, line1: string, line2: string, accentHex: string, stemH = 2.4): THREE.Group {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 200;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(7,13,24,0.92)';
  ctx.fillRect(0, 0, 768, 200);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 756, 188);
  ctx.fillStyle = accentHex;
  ctx.fillRect(18, 22, 12, 156);
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 28px "Segoe UI", Arial';
  ctx.textAlign = 'left';
  ctx.fillText(title, 52, 60);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 40px "Arial Black", Arial';
  ctx.fillText(line1, 52, 118, 690);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 28px "Segoe UI", Arial';
  ctx.fillText(line2, 52, 166, 690);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(8.8, 2.3),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
  );
  board.position.y = stemH + 1.15;
  g.add(board);

  const stemMat = new THREE.MeshBasicMaterial({ color: accentHex });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, stemH, 8), stemMat);
  stem.position.y = stemH * 0.5;
  g.add(stem);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), stemMat);
  g.add(dot);
  g.userData.calloutTex = tex;
  return g;
}

/** Tambahkan selang / kabel melengkung katener 3D solid. */
function addCatCable(
  parent: THREE.Group,
  mat: THREE.Material,
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  sagY: number,
  radius: number
) {
  const mid = p0.clone().lerp(p1, 0.5);
  mid.y = Math.min(mid.y, sagY);
  const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, radius, 8, false), mat);
  mesh.castShadow = true;
  parent.add(mesh);
}

/** Pengemudi EV duduk di dalam kabin memegang ponsel berpendar sambil menunggu 30–45 menit (IK deterministik). */
function createWaitingPhoneDriver(
  parent: THREE.Group,
  charId: string,
  ev: ReturnType<typeof buildElectricFastback>,
  phase: number
) {
  const look = CAST.find((c) => c.id === charId) ?? CAST[0];
  const view = new StickmanView();
  const wardrobe = new Wardrobe(look, view);
  const rider = new VehicleRider();
  const wp = createWorldPose();
  const rig = {
    face: new FaceRig(),
    pose: {
      pelvis: new THREE.Vector3(),
      neckBase: new THREE.Vector3(),
      torsoQ: new THREE.Quaternion(),
      soleAnkle: [new THREE.Vector3(), new THREE.Vector3()] as [THREE.Vector3, THREE.Vector3],
      soleToe: [new THREE.Vector3(), new THREE.Vector3()] as [THREE.Vector3, THREE.Vector3],
    },
  } as unknown as Rig;
  parent.add(view.group);
  ev.root.updateMatrixWorld(true);
  rider.seatNow(`ev_wait_${charId}_${phase}`, ev.access);

  // Ponsel pintar kecil berpendar biru di tangan kanan pengemudi EV di balik kaca
  const phone = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.145, 0.012),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.4, roughness: 0.2 })
  );
  parent.add(phone);

  const _pLoc = new THREE.Vector3();
  const _pole = new THREE.Vector3();

  const update = (t: number) => {
    rider.steer = 0;
    rider.pose(wp);
    ev.body.updateWorldMatrix(true, false);
    // Tangan kanan mengangkat ponsel di depan dada sedikit menunduk + sesekali menggulir
    const nod = Math.sin(t * 1.4 + phase) * 0.03;
    _pLoc.set(-0.32, 0.88 + nod, 0.24).applyMatrix4(ev.body.matrixWorld);
    _pole.set(-0.4, -0.5, -0.45).applyQuaternion(wp.torsoQ).normalize();
    solveTwoBone(wp.shoulder[1], _pLoc, 0.28, 0.26, _pole, wp.elbow[1], wp.hand[1]);
    rebuildDerivedJoints(wp);

    phone.position.copy(wp.hand[1]).add(new THREE.Vector3(0, 0.07, 0.02).applyQuaternion(wp.torsoQ));
    phone.quaternion.copy(wp.torsoQ);
    phone.rotateX(-0.42);
    phone.rotateY(-0.22);

    view.applyWorldPose(wp, rig);
    (rig.pose.pelvis as THREE.Vector3).copy(wp.pelvis);
    (rig.pose.neckBase as THREE.Vector3).copy(wp.neckBase);
    (rig.pose.torsoQ as THREE.Quaternion).copy(wp.torsoQ);
    for (let i = 0; i < 2; i++) {
      rig.pose.soleAnkle[i].copy(wp.soleAnkle[i]);
      rig.pose.soleToe[i].copy(wp.soleToe[i]);
    }
    wardrobe.update(rig);
  };
  update(0);
  return { update };
}

/** Bangun Rest Area EV Fast-Charger 350 kW baru di tepi barat tol (`x = -46, z = 538`) — 4 EV + pengemudi berponsel! */
function buildHighwayEvRestArea(
  parent: THREE.Group,
  groundAt: (x: number, z: number) => number
): { updateDrivers: (t: number) => void } {
  const cx = -46;
  const cz = 538;
  const gy = groundAt(cx, cz);
  const y0 = gy + 0.14;
  const g = new THREE.Group();
  g.name = 'HighwayRestArea_EV350kW';
  g.userData.noMerge = true;
  parent.add(g);

  const concrete = texMat(concreteTex(), { color: 0xcbd5e1, rough: 0.72, metal: 0.04, repeat: [6, 8] });
  const darkSteel = texMat(steelTex(true), { color: 0x334155, rough: 0.36, metal: 0.8 });
  const brightSteel = texMat(steelTex(false), { color: 0xe2e8f0, rough: 0.24, metal: 0.85 });
  const solarMat = texMat(paintTex(0x132644, 0.06, 's03_solar'), { rough: 0.22, metal: 0.65 });
  const whiteMat = texMat(paintTex(0xf1f5f9, 0.04, 's03_evw'), { rough: 0.4, metal: 0.1 });
  const cableMat = texMat(rubberTex(), { rough: 0.82, metal: 0.06 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.08, metalness: 0.14, transparent: true, opacity: 0.34 });
  const cyanLed = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.5, roughness: 0.15 });
  const evScrMat = nwTexMat(evChargerScreenTex(), { rough: 0.18, metal: 0.1, emissive: 0x0ea5e9, emissiveIntensity: 0.65 });
  const evTotemMat = nwTexMat(evTotemTex(), { rough: 0.26, metal: 0.2, emissive: 0x0c3455, emissiveIntensity: 0.45 });

  // Pelataran beton & jalur apron masuk/keluar menyambung mulus ke sisi barat jalan tol (x = -20)
  const slab = new THREE.Mesh(new THREE.BoxGeometry(52, 0.22, 54), concrete);
  slab.position.set(cx + 2, gy + 0.04, cz);
  slab.receiveShadow = true;
  g.add(slab);

  // Kanopi Panel Surya Ber-sayap Miring + Lampu Strip Cyan + 4 Bay Pengisian 350 kW menghadap jalan tol (+X)
  for (const bz of [-15, -5, 5, 15]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.6, 0.45), darkSteel);
    col.position.set(cx - 2, y0 + 2.3, cz + bz);
    col.castShadow = true;
    g.add(col);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.24, 0.28), brightSteel);
    beam.position.set(cx - 2, y0 + 4.45, cz + bz);
    g.add(beam);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.2, 8.8), solarMat);
    roof.position.set(cx - 2, y0 + 4.7, cz + bz);
    roof.rotation.z = 0.12;
    roof.castShadow = true;
    g.add(roof);
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.06, 0.18), cyanLed);
    ledStrip.position.set(cx + 4.9, y0 + 4.15, cz + bz);
    g.add(ledStrip);

    // Marka bay parkir cyan + wheel-stop
    for (const mz of [-2.4, 2.4]) {
      const mark = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.025, 0.14), cyanLed);
      mark.position.set(cx - 1.5, y0 + 0.02, cz + bz + mz);
      g.add(mark);
    }

    // Tower Supercharger 350 kW di sisi utara setiap bay
    const chX = cx + 2.2;
    const chZ = cz + bz - 2.1;
    const chBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.72), darkSteel);
    chBase.position.set(chX, y0 + 0.12, chZ);
    g.add(chBase);
    const chCol = new THREE.Mesh(new THREE.BoxGeometry(0.82, 2.4, 0.54), whiteMat);
    chCol.position.set(chX, y0 + 1.35, chZ);
    chCol.castShadow = true;
    g.add(chCol);
    const chCore = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.0, 0.58), darkSteel);
    chCore.position.set(chX, y0 + 1.35, chZ);
    g.add(chCore);
    for (const sx of [-0.36, 0.36]) {
      const chLed = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.15, 0.6), cyanLed);
      chLed.position.set(chX + sx, y0 + 1.36, chZ);
      g.add(chLed);
    }
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.68), evScrMat);
    scr.position.set(chX + 0.0, y0 + 1.55, chZ + 0.3);
    g.add(scr);
  }

  // Ruang Tunggu Kaca Pengemudi EV di sisi belakang barat
  const lounge = new THREE.Mesh(new THREE.BoxGeometry(9.0, 3.9, 28.0), whiteMat);
  lounge.position.set(cx - 14.5, y0 + 1.95, cz);
  lounge.castShadow = true;
  g.add(lounge);
  const loungeBand = new THREE.Mesh(new THREE.BoxGeometry(9.3, 0.45, 28.4), cyanLed);
  loungeBand.position.set(cx - 14.5, y0 + 3.8, cz);
  g.add(loungeBand);
  const loungeGlass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.9, 22.0), glassMat);
  loungeGlass.position.set(cx - 9.9, y0 + 1.6, cz);
  g.add(loungeGlass);

  // Tugu papan tinggi EV Supercharger 350 kW di pintu masuk utara rest area
  const totemPole = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.2, 0.45), darkSteel);
  totemPole.position.set(cx + 14.0, y0 + 3.1, cz - 20.0);
  g.add(totemPole);
  const totemBox = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.0, 0.46), evTotemMat);
  totemBox.position.set(cx + 14.0, y0 + 4.2, cz - 20.0);
  totemBox.rotation.y = Math.PI * 0.5;
  totemBox.castShadow = true;
  g.add(totemBox);

  // 4 Mobil Listrik terparkir mengisi daya dengan kabel CCS tebal tercolok + 4 pengemudi duduk memainkan ponsel!
  const drivers: Array<{ update: (t: number) => void }> = [];
  const evList: Array<[number, number, string, string, number]> = [
    [0x0ea5e9, -15, 'REST-EV-1', 'nw_civ_a', 0.3],
    [0xe2e8f0, -5, 'REST-EV-2', 'nw_civ_b', 1.4],
    [0x10b981, 5, 'REST-EV-3', 'clara', 2.6],
    [0x3b82f6, 15, 'REST-EV-4', 'eli', 3.9],
  ];
  for (const [col, bz, tag, charId, ph] of evList) {
    const ev = buildElectricFastback(col, tag);
    ev.root.position.set(cx - 1.2, y0, cz + bz + 0.2);
    ev.root.rotation.y = Math.PI * 0.5;
    g.add(ev.root);
    addCatCable(
      g,
      cableMat,
      new THREE.Vector3(cx + 2.2, y0 + 2.35, cz + bz - 1.75),
      new THREE.Vector3(cx + 0.3, y0 + 0.88, cz + bz - 0.72),
      y0 + 0.46,
      0.038
    );
    drivers.push(createWaitingPhoneDriver(g, charId, ev, ph));
  }

  return {
    updateDrivers: (t: number) => {
      for (const d of drivers) d.update(t);
    },
  };
}

/* ═══════════════════════ Builder Panggung Utama Scene 3 ═══════════════════════ */

export function buildNucleonScene03Stage(
  parent: THREE.Group,
  deps: Scene03StageDeps
): Scene03Controller {
  const root = new THREE.Group();
  root.name = 'NucleonScene03Stage';
  root.userData.noMerge = true;
  parent.add(root);

  // 1. Bangun Rest Area EV Supercharger 350 kW permanen di sisi barat tol (`x = -46, z = 538`)
  const evRestArea = buildHighwayEvRestArea(root, deps.groundAt);

  // 2. Bangun Hutan Pinus Tambahan & Pita Kabut Sore Tipis di Pegunungan Crestwood (khusus atmosfer sinematik Scene 3)
  const mtnAtmo = new THREE.Group();
  mtnAtmo.name = 'S03_MountainAtmosphere';
  root.add(mtnAtmo);

  const pineBark = texMat(barkTex(), { rough: 0.9, metal: 0.02 });
  const pineLeaf = texMat(leafTex(), { color: 0x1f4b2c, rough: 0.86, metal: 0.02 });
  for (let i = 6; i < deps.mtnSamples.length - 12; i += 4) {
    const s = deps.mtnSamples[i];
    const next = deps.mtnSamples[Math.min(deps.mtnSamples.length - 1, i + 2)];
    const tx = next.x - s.x;
    const tz = next.z - s.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;
    for (const side of [-1, 1]) {
      const dist = 12.5 + ((i * 7 + (side > 0 ? 5 : 1)) % 14);
      const px = s.x + nx * side * dist;
      const pz = s.z + nz * side * dist;
      const py = deps.groundAt(px, pz);
      const sc = 1.0 + ((i * 3) % 5) * 0.16;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * sc, 0.32 * sc, 4.2 * sc, 7), pineBark);
      trunk.position.set(px, py + 2.0 * sc, pz);
      trunk.castShadow = true;
      mtnAtmo.add(trunk);
      for (const [cy, cr, ch] of [[4.2, 2.3, 4.2], [6.4, 1.75, 3.8], [8.3, 1.15, 3.2]] as const) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(cr * sc, ch * sc, 7), pineLeaf);
        cone.position.set(px, py + cy * sc, pz);
        cone.castShadow = true;
        mtnAtmo.add(cone);
      }
    }
  }

  // Lapisan kabut sore tipis melayang lembut di lembah gunung
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xe6effa,
    transparent: true,
    opacity: 0.17,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mistPlanes: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number }> = [];
  for (const [mx, my, mz, mw, md] of [
    [125, 11, -525, 120, 75],
    [165, 22, -445, 130, 85],
    [145, 16, -340, 140, 90],
    [250, 28, -410, 150, 100],
  ] as const) {
    const mp = new THREE.Mesh(new THREE.PlaneGeometry(mw, md), mistMat);
    mp.rotation.x = -Math.PI / 2;
    mp.position.set(mx, my, mz);
    mtnAtmo.add(mp);
    mistPlanes.push({ mesh: mp, baseX: mx, baseZ: mz });
  }

  // 3. Callout Data 3D Dunia Nyata untuk SPBU & EV Fast-Charger (tinggi optimal 100% masuk bingkai kamera!)
  const spbuCallout = buildWorldCallout(
    'SPBU BENSIN · ANTREAN REGULER',
    'Isi ~3–5 menit · Jarak ~600 km',
    'Menuang puluhan liter BBM setiap minggu',
    '#ef4444',
    0.9
  );
  spbuCallout.scale.setScalar(0.74);
  spbuCallout.position.set(-49.2, deps.groundAt(-49.2, 156.5) + 2.45, 156.5);
  spbuCallout.rotation.y = Math.PI * 0.5;
  spbuCallout.visible = false;
  root.add(spbuCallout);

  const evCallout = buildWorldCallout(
    'REST AREA · EV FAST CHARGER 350 kW',
    'Isi ~30–45 menit (80%) · Jarak ~450 km',
    'Pengemudi menunggu di kabin saat baterai diisi',
    '#38bdf8',
    0.9
  );
  evCallout.scale.setScalar(0.74);
  evCallout.position.set(-41.5, deps.groundAt(-41.5, 537.5) + 3.05, 537.5);
  evCallout.rotation.y = Math.PI * 0.5;
  evCallout.visible = false;
  root.add(evCallout);

  // 4. Mobil Utama `NucleonX1_S03-HERO` + Interior Upgrade (Tombol START Pahatan + Layar OLED Hidup 1024×256 + Kapsul Core Detail + Studio Grid Act 2)
  const heroGroup = new THREE.Group();
  heroGroup.name = 'NucleonS03HeroGroup';
  heroGroup.visible = false;
  root.add(heroGroup);

  const heroNx = buildNucleonX1(0xe2e8f0, 'S03-HERO');
  heroGroup.add(heroNx.root);

  // Kumpulkan material bodi luar `heroNx` agar dapat memudar halus menjadi siluet cetak biru X-Ray pada transisi Studio Act 2 (Shot 3.7!)
  const bodyShellMats = new Set<THREE.MeshStandardMaterial>();
  heroNx.body.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    if (m instanceof THREE.MeshStandardMaterial && !m.transparent) bodyShellMats.add(m);
  });

  // A. Tombol START Pahatan Aluminium + Cincin Cyan di Konsol Tengah (terlihat penuh di kabin berongga!)
  const tiRingMat = texMat(steelTex(false), { color: 0xe2e8f0, rough: 0.2, metal: 0.9 });
  const startGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.8,
    roughness: 0.14,
  });
  const startCanvas = document.createElement('canvas');
  startCanvas.width = 256;
  startCanvas.height = 256;
  const stCtx = startCanvas.getContext('2d')!;
  stCtx.fillStyle = '#0f172a';
  stCtx.fillRect(0, 0, 256, 256);
  stCtx.strokeStyle = '#38bdf8';
  stCtx.lineWidth = 14;
  stCtx.beginPath();
  stCtx.arc(128, 128, 108, 0, Math.PI * 2);
  stCtx.stroke();
  stCtx.fillStyle = '#f8fafc';
  stCtx.font = '900 44px "Arial Black", Arial';
  stCtx.textAlign = 'center';
  stCtx.fillText('START', 128, 124);
  stCtx.fillStyle = '#38bdf8';
  stCtx.font = 'bold 20px "Segoe UI", Arial';
  stCtx.fillText('NUCLEON', 128, 162);
  const startTex = new THREE.CanvasTexture(startCanvas);
  startTex.colorSpace = THREE.SRGBColorSpace;

  const startMount = new THREE.Group();
  startMount.position.set(0.0, 0.695, 0.25);
  startMount.rotation.x = -0.18;
  heroNx.body.add(startMount);

  const startBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.062, 0.026, 28), tiRingMat);
  startMount.add(startBezel);
  const startHalo = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 10, 28), startGlowMat);
  startHalo.rotation.x = Math.PI / 2;
  startHalo.position.y = 0.013;
  startMount.add(startHalo);

  const startCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.045, 0.018, 28),
    new THREE.MeshStandardMaterial({
      map: startTex,
      emissiveMap: startTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.78,
      roughness: 0.22,
      metalness: 0.35,
    })
  );
  startCap.position.y = 0.014;
  startCap.rotation.y = Math.PI;
  startMount.add(startCap);

  // B. Layar OLED Panoramik Dasbor Hidup 1024×256 di sisi tengah-kanan dasbor (100% BEBAS halangan setir & lengan pengemudi!)
  const oledCanvas = document.createElement('canvas');
  oledCanvas.width = 1024;
  oledCanvas.height = 256;
  const oledCtx = oledCanvas.getContext('2d')!;
  drawLiveNucleonOled(oledCtx, 0, 0);
  const oledTex = new THREE.CanvasTexture(oledCanvas);
  oledTex.colorSpace = THREE.SRGBColorSpace;
  oledTex.anisotropy = 4;

  const oledHousing = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.215, 0.03), texMat(steelTex(true), { color: 0x1e293b, rough: 0.28, metal: 0.85 }));
  oledHousing.position.set(0.18, 0.915, 0.625);
  heroNx.body.add(oledHousing);

  const oledScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 0.195),
    new THREE.MeshBasicMaterial({ map: oledTex })
  );
  oledScreen.position.set(0.18, 0.915, 0.606);
  oledScreen.rotation.y = Math.PI;
  heroNx.body.add(oledScreen);

  // C. Kapsul `Nucleon Core` Pahatan Ber-Sirip Detail di Ruang Mesin Belakang (terlihat tajam saat Shot 3.7 menembus kap belakang!)
  const rearCoreGroup = new THREE.Group();
  rearCoreGroup.position.set(0, 0.78, -1.65);
  heroNx.body.add(rearCoreGroup);
  const coreDarkMat = texMat(steelTex(true), { color: 0x475569, rough: 0.3, metal: 0.86 });
  const coreFinGeo = new THREE.BoxGeometry(0.025, 0.08, 0.64);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const fin = new THREE.Mesh(coreFinGeo, coreDarkMat);
    fin.position.set(Math.sin(a) * 0.26, Math.cos(a) * 0.26, 0);
    fin.rotation.z = -a;
    rearCoreGroup.add(fin);
  }
  const copperMat = texMat(paintTex(0xc27848, 0.08, 's03_cu'), { rough: 0.28, metal: 0.85 });
  for (const sx of [-0.34, 0.34]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.72, 12), copperMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(sx, -0.05, 0.04);
    rearCoreGroup.add(pipe);
  }
  const corePulseRings: THREE.MeshStandardMaterial[] = [];
  for (const oz of [-0.24, 0, 0.24]) {
    const rm = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.0, roughness: 0.12 });
    const tr = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.022, 12, 32), rm);
    tr.position.z = oz;
    rearCoreGroup.add(tr);
    corePulseRings.push(rm);
  }

  // D. Ruang Studio Gelap Ber-Grid Teknis Act 2 (terpasang di sekitar mobil, pudar masuk mulus pada t = 81.8 → 88.2 dtk!)
  const studioGroup = new THREE.Group();
  studioGroup.name = 'S03_Act2TechnicalStudioMorph';
  studioGroup.visible = false;
  heroNx.root.add(studioGroup);

  const domeMat = new THREE.MeshBasicMaterial({
    color: 0x050a14,
    side: THREE.BackSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const studioDome = new THREE.Mesh(new THREE.SphereGeometry(18, 32, 20), domeMat);
  studioDome.position.y = 1.0;
  studioGroup.add(studioDome);

  const gridCanvas = document.createElement('canvas');
  gridCanvas.width = 512;
  gridCanvas.height = 512;
  const gCtx = gridCanvas.getContext('2d')!;
  gCtx.fillStyle = '#070e1c';
  gCtx.fillRect(0, 0, 512, 512);
  gCtx.strokeStyle = 'rgba(56,189,248,0.22)';
  gCtx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    gCtx.beginPath();
    gCtx.moveTo(i, 0);
    gCtx.lineTo(i, 512);
    gCtx.stroke();
    gCtx.beginPath();
    gCtx.moveTo(0, i);
    gCtx.lineTo(512, i);
    gCtx.stroke();
  }
  gCtx.strokeStyle = 'rgba(56,189,248,0.65)';
  gCtx.lineWidth = 4;
  gCtx.strokeRect(2, 2, 508, 508);
  const gridTex = new THREE.CanvasTexture(gridCanvas);
  gridTex.wrapS = THREE.RepeatWrapping;
  gridTex.wrapT = THREE.RepeatWrapping;
  gridTex.repeat.set(16, 16);
  gridTex.colorSpace = THREE.SRGBColorSpace;

  const gridFloorMat = new THREE.MeshBasicMaterial({
    map: gridTex,
    transparent: true,
    opacity: 0,
  });
  const gridFloor = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), gridFloorMat);
  gridFloor.rotation.x = -Math.PI / 2;
  gridFloor.position.y = 0.04;
  studioGroup.add(gridFloor);

  // 3 Cincin Analisis Holoprojection Act 2 di sekitar kapsul belakang
  const holoRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, side: THREE.DoubleSide });
  const holoRingA = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.455, 48), holoRingMat);
  holoRingA.position.set(0, 0.78, -1.65);
  studioGroup.add(holoRingA);
  const holoRingB = new THREE.Mesh(new THREE.RingGeometry(0.64, 0.665, 48), holoRingMat);
  holoRingB.position.set(0, 0.78, -1.65);
  studioGroup.add(holoRingB);

  // Label tipis 3D Act 2 di studio teknis belakang kapsul (miring halus ke sudut rear-3/4 kamera Act 2)
  const act2Badge = buildWorldCallout(
    'ACT 2 · ANALISIS KEPADATAN ENERGI',
    'BATERAI vs BENSIN vs URANIUM-235',
    'Seberapa jauh selisih energi di balik kursimu?',
    '#38bdf8',
    0.01
  );
  act2Badge.scale.setScalar(0.14);
  act2Badge.position.set(0, 1.32, -1.65);
  act2Badge.rotation.y = Math.PI - 0.34;
  studioGroup.add(act2Badge);

  // 5. Pengemudi Triliuner (`nw_billionaire`) Duduk Aktif di dalam Kabin `NucleonX1_S03-HERO` (IK Tangan Menutup Pintu & Menekan START!)
  const driverLook = CAST.find((c) => c.id === 'nw_billionaire') ?? CAST[0];
  const driverView = new StickmanView();
  const driverWardrobe = new Wardrobe(driverLook, driverView);
  const driverRider = new VehicleRider();
  const driverWp = createWorldPose();
  const driverRig = {
    face: new FaceRig(),
    pose: {
      pelvis: new THREE.Vector3(),
      neckBase: new THREE.Vector3(),
      torsoQ: new THREE.Quaternion(),
      soleAnkle: [new THREE.Vector3(), new THREE.Vector3()] as [THREE.Vector3, THREE.Vector3],
      soleToe: [new THREE.Vector3(), new THREE.Vector3()] as [THREE.Vector3, THREE.Vector3],
    },
  } as unknown as Rig;
  heroGroup.add(driverView.group);
  driverRider.seatNow('s03_nx_driver', heroNx.access);

  // Pre-bake seluruh 3 segmen 120 Hz `WheeledPhysics`
  const seg1 = bakeSeg1(deps);
  const seg2 = bakeSeg2(deps);
  const seg3 = bakeSeg3(deps);

  const _qa = new THREE.Quaternion();
  const _qb = new THREE.Quaternion();
  const _btnWorld = new THREE.Vector3();
  const _doorGrip = new THREE.Vector3();
  const _pole = new THREE.Vector3();
  let lastOledKey = '';

  const sampleTrack = (snaps: NxSnap[], localSec: number) => {
    const f = Math.max(0, Math.min(snaps.length - 1, localSec * BAKE_HZ));
    const i0 = Math.floor(f);
    const i1 = Math.min(snaps.length - 1, i0 + 1);
    const u = f - i0;
    const a = snaps[i0];
    const b = snaps[i1];
    return { a, b, u };
  };

  /** Evaluasi waktu fisika terkompresi untuk segmen pegunungan (normal 1.0× hingga t=74.2, lalu bullet-time mulus → 0.06×!). */
  const mountainPhysTime = (t: number) => {
    const local = Math.max(0, t - NW_S03_T.seg3Start);
    const bLocal = NW_S03_T.bulletStart - NW_S03_T.seg3Start; // 16.2 dtk
    if (local <= bLocal) return local;
    // Perlambatan eksponensial halus: kecepatan waktu turun dari 1.0 → 0.06 dalam 5 detik
    const dtB = local - bLocal;
    return bLocal + 0.06 * dtB + 0.94 * 2.4 * (1 - Math.exp(-dtB / 2.4));
  };

  const update = (t: number, isScene3: boolean) => {
    evRestArea.updateDrivers(t);
    heroGroup.visible = isScene3;
    spbuCallout.visible = isScene3 && t >= NW_S03_T.seg2Start && t <= NW_S03_T.evRestCutAt + 0.5;
    evCallout.visible = isScene3 && t >= NW_S03_T.evRestCutAt - 0.5 && t <= NW_S03_T.seg2End + 0.5;

    // Gerak kabut sore pegunungan halus
    for (let i = 0; i < mistPlanes.length; i++) {
      mistPlanes[i].mesh.position.x = mistPlanes[i].baseX + Math.sin(t * 0.14 + i * 1.5) * 8;
      mistPlanes[i].mesh.position.z = mistPlanes[i].baseZ + Math.cos(t * 0.11 + i) * 6;
    }

    if (!isScene3) {
      studioGroup.visible = false;
      return;
    }

    // 1. Pilih & terapkan snapshot `WheeledPhysics` 120 Hz sesuai segmen film
    const sampled =
      t < NW_S03_T.seg2Start
        ? sampleTrack(seg1, t)
        : t < NW_S03_T.seg3Start
          ? sampleTrack(seg2, t - NW_S03_T.seg2Start)
          : sampleTrack(seg3, mountainPhysTime(t));

    const { a, b, u } = sampled;
    heroNx.root.position.set(lerp(a.pos[0], b.pos[0], u), lerp(a.pos[1], b.pos[1], u), lerp(a.pos[2], b.pos[2], u));
    _qa.set(...a.quat);
    _qb.set(...b.quat);
    heroNx.root.quaternion.slerpQuaternions(_qa, _qb, u);
    heroNx.root.updateMatrixWorld(true);

    heroNx.wheels.forEach((w, wi) => {
      const wa = a.wheels[wi];
      const wb = b.wheels[wi] ?? wa;
      const len = Math.max(0, Math.min(NUCLEON_X1_SPEC.travel, lerp(wa.len, wb.len, u)));
      w.steer.position.y = NUCLEON_X1_SPEC.wheels[wi].pos[1] - len;
      w.steer.rotation.y = -lerp(wa.steer, wb.steer, u);
      w.spin.rotation.x = lerp(wa.spin, wb.spin, u);
    });

    // 2. Animasi Pintu Tanpa Bingkai Soft-Close (`t = 0.5 → 2.8 s`)
    const doorOpenFrac = 1 - smooth(NW_S03_T.doorCloseStart, NW_S03_T.doorCloseEnd, t);
    if (heroNx.access.door) {
      heroNx.access.door.rotation.y = doorOpenFrac * -0.78;
    }

    // 3. Animasi Tombol `START` Tertekan Fisik & Denyut LED Cyan
    const pressPulse =
      smooth(NW_S03_T.startPressAt - 0.35, NW_S03_T.startPressAt, t) *
      (1 - smooth(NW_S03_T.startPressAt + 0.15, NW_S03_T.startPressAt + 0.55, t));
    startCap.position.y = 0.012 - pressPulse * 0.0055;
    startGlowMat.emissiveIntensity =
      t >= NW_S03_T.oledBootStart ? 2.2 + 0.45 * Math.sin(t * 4.2) : 1.1 + 0.45 * Math.sin(t * 3.0);

    // 4. Perbarui Layar OLED Dasbor Hidup (`1024 × 256`) sesuai waktu & kecepatan fisika nyata
    const speedKmh = lerp(a.speed, b.speed, u) * 3.6;
    const oledKey = `${Math.round(t * 8)}_${Math.round(speedKmh)}`;
    if (oledKey !== lastOledKey) {
      drawLiveNucleonOled(oledCtx, t, speedKmh);
      oledTex.needsUpdate = true;
      lastOledKey = oledKey;
    }

    // 5. Pose Pengemudi Triliuner + IK Tangan Kiri Menutup Pintu & Tangan Kanan Menekan Tombol START!
    driverRider.steer = lerp(a.steer, b.steer, u);
    driverRider.pose(driverWp);
    heroNx.body.updateWorldMatrix(true, false);

    // IK Tangan Kiri menggenggam pegangan pintu selama soft-close
    if (doorOpenFrac > 0.02) {
      const pullW = clamp01(doorOpenFrac * 1.4);
      _doorGrip.set(-0.92 - doorOpenFrac * 0.25, 0.86, 0.28).applyMatrix4(heroNx.body.matrixWorld);
      const tgtL = driverWp.hand[0].clone().lerp(_doorGrip, pullW);
      _pole.set(0.35, -0.55, -0.35).applyQuaternion(driverWp.torsoQ).normalize();
      solveTwoBone(driverWp.shoulder[0], tgtL, 0.28, 0.26, _pole, driverWp.elbow[0], driverWp.hand[0]);
    }

    // IK Tangan Kanan menjangkau & menekan tombol START di konsol tengah (`t = 3.6 → 6.8 s`)
    const reachIn = smooth(NW_S03_T.fingerReachStart, NW_S03_T.startPressAt - 0.15, t);
    const reachOut = smooth(NW_S03_T.startPressAt + 0.35, NW_S03_T.fingerReturnEnd, t);
    const reachW = clamp01(reachIn * (1 - reachOut));
    if (reachW > 0.01) {
      _btnWorld.set(0.0, 0.74 - pressPulse * 0.014, 0.25).applyMatrix4(heroNx.body.matrixWorld);
      const tgtR = driverWp.hand[1].clone().lerp(_btnWorld, reachW);
      _pole.set(-0.25, -0.5, -0.5).applyQuaternion(driverWp.torsoQ).normalize();
      solveTwoBone(driverWp.shoulder[1], tgtR, 0.28, 0.26, _pole, driverWp.elbow[1], driverWp.hand[1]);
    }
    if (doorOpenFrac > 0.02 || reachW > 0.01) rebuildDerivedJoints(driverWp);

    driverView.applyWorldPose(driverWp, driverRig);
    (driverRig.pose.pelvis as THREE.Vector3).copy(driverWp.pelvis);
    (driverRig.pose.neckBase as THREE.Vector3).copy(driverWp.neckBase);
    (driverRig.pose.torsoQ as THREE.Quaternion).copy(driverWp.torsoQ);
    for (let i = 0; i < 2; i++) {
      driverRig.pose.soleAnkle[i].copy(driverWp.soleAnkle[i]);
      driverRig.pose.soleToe[i].copy(driverWp.soleToe[i]);
    }
    driverWardrobe.update(driverRig);

    // 6. Denyut Kapsul Core Belakang & Transisi Studio Gelap Ber-Grid Teknis + Cetak Biru X-Ray Act 2 (Shot 3.7: t = 81.8 → 94.0 dtk)
    const coreGlow = 1.9 + 0.55 * Math.sin(t * 5.0);
    for (const rm of corePulseRings) rm.emissiveIntensity = coreGlow;

    const morphU = smooth(NW_S03_T.studioMorphStart, NW_S03_T.studioMorphEnd, t);
    studioGroup.visible = morphU > 0.01;
    // Pudar halus bodi luar mobil menjadi cetak biru X-Ray transparan agar Nucleon Core & Grid CAD bersinar penuh!
    const xrayActive = morphU > 0.05;
    for (const m of bodyShellMats) {
      m.transparent = xrayActive;
      m.opacity = xrayActive ? lerp(1.0, 0.16, morphU) : 1.0;
      m.depthWrite = !xrayActive;
    }
    driverView.group.visible = morphU < 0.75;
    if (studioGroup.visible) {
      domeMat.opacity = morphU * 0.97;
      gridFloorMat.opacity = morphU * 0.94;
      holoRingMat.opacity = morphU * 0.88;
      holoRingA.rotation.z = t * 0.75;
      holoRingB.rotation.z = -t * 0.52;
      act2Badge.visible = morphU > 0.42;
      act2Badge.scale.setScalar(0.14 * smooth(0.42, 0.86, morphU));
    }
  };

  const dispose = () => {
    startTex.dispose();
    oledTex.dispose();
    gridTex.dispose();
    (spbuCallout.userData.calloutTex as THREE.Texture | undefined)?.dispose();
    (evCallout.userData.calloutTex as THREE.Texture | undefined)?.dispose();
    (act2Badge.userData.calloutTex as THREE.Texture | undefined)?.dispose();
  };

  return { group: root, update, dispose };
}
