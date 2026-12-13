/**
 * np01/room/pianist.ts — Pianis (karakter cast `nw_civ_b`) duduk di grand piano dan memainkan komposisi orisinal.
 *
 * Tangan karakter berupa bola (tanpa jari): ujung bawah bola tangan MENEMPEL permukaan atas tuts lalu menekannya
 * (tuts turun 10 mm di poros keseimbangan), terangkat, berpindah melengkung ke tuts berikutnya.
 * Semua deterministik terhadap waktu film (aman di-scrub).
 */
import * as THREE from 'three';
import { StickmanView } from '../../view';
import { FaceRig } from '../../face';
import type { Rig } from '../../rig';
import { createWorldPose, type WorldPose } from '../../worldPose';
import { buildPose } from '../../vehicles/riderAnim';
import { CAST } from '../../../studio/cast';
import { Wardrobe } from '../../../studio/models';
import type { PianoBuild } from './piano';
import { pianistSample, PIANIST_LOOK, PIANIST_SCALE } from '../site';

/** radius visual bola tangan (view.ts HAND_VIS_R) */
const HAND_R = 0.03;

export interface Note { midi: number; t: number; dur: number; hand: 0 | 1 }

/** Komposisi orisinal (A minor, 80 bpm): tangan kiri broken chord, tangan kanan melodi. */
export function score(): Note[] {
  const q = 0.75, e = q / 2, bar = q * 4;
  const notes: Note[] = [];
  const lh: Record<string, number[]> = { Am: [45, 52, 57, 52], F: [41, 48, 53, 48], C: [48, 55, 60, 55], G: [43, 50, 55, 50] };
  const prog = ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G'];
  prog.forEach((ch, b) => {
    for (let k = 0; k < 8; k++) notes.push({ midi: lh[ch][k % 4], t: b * bar + k * e, dur: e * 0.92, hand: 0 });
  });
  const rh: Array<Array<[number, number]>> = [
    [[76, 2], [72, 1], [74, 1]],
    [[72, 1], [69, 1], [72, 1], [77, 1]],
    [[76, 3], [74, 1]],
    [[74, 1], [71, 1], [67, 2]],
    [[76, 1], [79, 1], [81, 2]],
    [[77, 1], [76, 1], [74, 2]],
    [[72, 1], [74, 1], [76, 1], [79, 1]],
    [[74, 3], [71, 1]],
  ];
  const bars = [...rh, ...rh.slice(0, 4)];
  bars.forEach((b, i) => {
    let t = i * bar;
    for (const [m, beats] of b) {
      notes.push({ midi: m, t, dur: beats * q * 0.94, hand: 1 });
      t += beats * q;
    }
  });
  return notes.sort((a, b) => a.t - b.t);
}

export interface PianistBuild {
  view: StickmanView;
  /** grup kepala (headGroup) untuk menempelkan otak */
  head: THREE.Object3D;
  update: (t: number) => void;
  /** not yang sedang berbunyi pada waktu t (untuk aktivitas korteks motorik) */
  activeNotes: (t: number) => Note[];
  notes: Note[];
}

const sm = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

export function buildPianist(piano: PianoBuild, parentFrame: THREE.Object3D): PianistBuild {
  const look = CAST.find((c) => c.id === PIANIST_LOOK) ?? CAST[0];
  const view = new StickmanView();
  const wardrobe = new Wardrobe(look, view);
  const wp: WorldPose = createWorldPose();
  const rig = {
    face: new FaceRig(),
    pose: {
      pelvis: new THREE.Vector3(),
      neckBase: new THREE.Vector3(),
      torsoQ: new THREE.Quaternion(),
      soleAnkle: [new THREE.Vector3(), new THREE.Vector3()],
      soleToe: [new THREE.Vector3(), new THREE.Vector3()],
    },
  } as unknown as Rig;
  view.group.name = 'NP01_Pianist';
  // view diletakkan di ruang dunia (WorldPose dunia) → tambahkan ke scene root lewat parentFrame.parent
  const notes = score();
  const keyIndex = new Map(piano.keys.map((k, i) => [k.midi, i] as const));
  const byHand: [Note[], Note[]] = [notes.filter((n) => n.hand === 0), notes.filter((n) => n.hand === 1)];

  /** status tangan: posisi target (lokal piano) + tekanan tuts aktif */
  const handState = (h: 0 | 1, t: number) => {
    const list = byHand[h];
    // not aktif terakhir dengan start ≤ t + lead
    let k = -1;
    for (let i = 0; i < list.length; i++) if (list[i].t - 0.11 <= t) k = i; else break;
    const lift = 0.024;
    if (k < 0) {
      const n0 = list[0];
      const c = piano.keyContact(keyIndex.get(n0.midi)!, 0);
      return { pos: c.add(new THREE.Vector3(0, HAND_R + lift, 0)), key: -1, amt: 0 };
    }
    const n = list[k];
    const ki = keyIndex.get(n.midi)!;
    const next = list[k + 1];
    const tDown = n.t, tUp = n.t + n.dur;
    const amt = sm(tDown - 0.012, tDown + 0.035, t) * (1 - sm(tUp, tUp + 0.06, t));
    const contact = piano.keyContact(ki, amt).add(new THREE.Vector3(0, HAND_R + 0.0004, 0));
    // turun dari atas sebelum not
    if (t < tDown) {
      const a = sm(tDown - 0.11, tDown, t);
      const above = piano.keyContact(ki, 0).add(new THREE.Vector3(0, HAND_R + lift, 0));
      // datang dari not sebelumnya (bila ada) — posisi "above" sudah merupakan akhir perpindahan
      return { pos: above.lerp(contact, a), key: ki, amt };
    }
    if (!next || t < tUp + 0.06) return { pos: contact, key: ki, amt };
    // pindah melengkung ke not berikutnya (berakhir di atas tuts berikutnya pada next.t − 0.11)
    const nk = keyIndex.get(next.midi)!;
    const t0 = tUp + 0.06, t1 = Math.max(t0 + 0.02, next.t - 0.11);
    const u = sm(t0, t1, t);
    const from = piano.keyContact(ki, 0).add(new THREE.Vector3(0, HAND_R + 0.0004, 0));
    const to = piano.keyContact(nk, 0).add(new THREE.Vector3(0, HAND_R + lift, 0));
    const dist = from.distanceTo(to);
    const p = from.clone().lerp(to, u);
    p.y += Math.sin(u * Math.PI) * Math.min(0.05, 0.012 + dist * 0.25);
    return { pos: p, key: ki, amt };
  };

  const frame = new THREE.Object3D();
  parentFrame.add(frame); // frame = ruang lokal piano

  const update = (t: number) => {
    // tuts: reset lalu tekan yang aktif (tangan kiri & kanan)
    for (let i = 0; i < piano.keys.length; i++) piano.press(i, 0);
    const hs = [handState(0, t), handState(1, t)];
    for (const h of hs) if (h.key >= 0) piano.press(h.key, h.amt);
    piano.commitKeys();
    // pedal sustain: ditekan tiap awal bar, diangkat singkat saat ganti akor
    const barPos = (t % 3) / 3;
    const ped = 1 - sm(0.94, 0.985, barPos) + sm(0.985, 1.0, barPos);
    piano.pressPedal(Math.min(1, ped));

    // grup karakter diskala Wardrobe (look.scale) di sekitar pelvis → target IK dibagi skala terhadap pelvis
    // agar bola tangan & telapak benar-benar menempel tuts/pedal di ruang dunia.
    const base = pianistSample(t);
    const pel = new THREE.Vector3(...base.pelvis);
    const unscale = (v: THREE.Vector3) => pel.clone().add(v.clone().sub(pel).divideScalar(PIANIST_SCALE)).toArray() as [number, number, number];
    const sample = {
      ...base,
      hands: [unscale(hs[0].pos), unscale(hs[1].pos)] as [[number, number, number], [number, number, number]],
      handW: [1, 1] as [number, number],
      feet: [unscale(new THREE.Vector3(0.11, 0, -0.02)), unscale(new THREE.Vector3(-0.06, 0.083 - 0.012 * ped, 0.085))] as [[number, number, number], [number, number, number]],
    };
    frame.updateWorldMatrix(true, false);
    buildPose(frame, sample as unknown as Parameters<typeof buildPose>[1], wp);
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

  return {
    view,
    head: view.headGroup,
    update,
    activeNotes: (t: number) => notes.filter((n) => t >= n.t && t < n.t + n.dur),
    notes,
  };
}
