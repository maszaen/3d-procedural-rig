/**
 * np01/lab/labWorld.ts — Perakitan laboratorium klasik (Scene 2) di peta np01, LAB_ORIGIN dunia.
 */
import * as THREE from 'three';
import { makeLabMats, disposeLabTextures, type LabMats } from './labMats';
import { buildLabArchitecture, LAB } from './labArch';
import { buildChamber, type ChamberBuild } from './chamber';
import { buildLabFurniture, type FurnitureLab } from './labFurniture';
import { buildLabInstruments, type InstrumentsBuild } from './labInstruments';
import { buildBrainInstance, type BrainData, type BrainInstance } from '../brainModel';

import { LAB_ORIGIN, SEAT_POS, TANK_BRAIN, SLIDE_LOCAL, SLIDE_UNIT } from './labSite';
import { buildScientist, type ScientistBuild } from './scientist';
import { buildSlideTissue, type SlideBuild } from './slideTissue';
import { buildNanoSynapse, type NanoBuild } from './nanoSynapse';
import { S02 } from '../timeline';
export { LAB_ORIGIN };

export interface LabBuild {
  group: THREE.Group;
  M: LabMats;
  chamber: ChamberBuild;
  furniture: FurnitureLab;
  instruments: InstrumentsBuild;
  lights: THREE.Light[];
  scientist: ScientistBuild;
  slide: SlideBuild;
  nano: NanoBuild;
  attachBrains: (data: BrainData) => void;
  /** `life` = jam ruangan, `t` = urutan selam ke irisan dan sinaps. */
  update: (life: number, t: number) => void;
  setActive: (on: boolean) => void;
  dispose: () => void;
}

export function buildLab(): LabBuild {
  const group = new THREE.Group();
  group.name = 'NP01_Laboratory';
  group.position.copy(LAB_ORIGIN);
  const M = makeLabMats();
  const arch = buildLabArchitecture(M);
  group.add(arch.group);
  const chamber = buildChamber(M);
  group.add(chamber.group);
  const furniture = buildLabFurniture(M);
  group.add(furniture.group);
  const instruments = buildLabInstruments(M, furniture.anchors);
  group.add(instruments.group);

  // ── ilmuwan di mikroskop utama ──
  const scope = instruments.group.userData.mainScope as THREE.Group;
  const seat = new THREE.Object3D();
  seat.position.copy(SEAT_POS);
  seat.rotation.y = -Math.PI / 2; // lokal +z → −x dunia (menghadap mikroskop)
  group.add(seat);
  const scientist = buildScientist(seat, scope, [S02.lookBack0, S02.lookBack1], TANK_BRAIN.clone().add(LAB_ORIGIN));
  // ── irisan Golgi di slide mikroskop (skala nyata) + rakitan nano di situs sinaps ──
  scope.traverse((o) => { if (o.name === 'Microscope_StainedSection') o.visible = false; });
  const slideGlass: THREE.Object3D[] = [];
  scope.traverse((o) => { if (o.name === 'Microscope_GlassSlide') slideGlass.push(o); });
  const slide = buildSlideTissue();
  slide.group.position.copy(SLIDE_LOCAL);
  slide.group.scale.setScalar(SLIDE_UNIT);
  scope.add(slide.group);
  const nano = buildNanoSynapse();
  slide.heroSite.add(nano.group);
  const microLight = new THREE.PointLight(0xdbe9ff, 0, 0, 2);
  microLight.position.set(10, 60, 10);
  slide.group.add(microLight);

  // ── pencahayaan lab ──
  const lights: THREE.Light[] = [];
  for (const x of [-2.25, 2.25]) {
    for (const z of [-1.3, 1.3]) {
      const a = new THREE.RectAreaLight(0xf2f6ff, 7, 2.6, 0.5);
      a.position.set(x, LAB.h - 0.05, z);
      a.lookAt(x, 0, z);
      group.add(a);
      lights.push(a);
    }
  }
  // task light di bawah lemari atas (meja kiri)
  for (const z of [1.85, -1.15]) {
    const t = new THREE.RectAreaLight(0xfff3e2, 6, 0.3, z > 0 ? 2.6 : 1.6);
    t.position.set(LAB.x0 + 0.35, 1.48, z);
    t.lookAt(LAB.x0 + 0.35, 0, z);
    group.add(t);
    lights.push(t);
  }
  // sorot utama berbayangan dari plafon (memberi kontak bayangan lantai & alat)
  const key = new THREE.SpotLight(0xf5f8ff, 22, 14, 0.95, 0.8, 1.4);
  key.position.set(0.6, LAB.h - 0.3, 1.2);
  key.target.position.set(0, 0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0006;
  key.shadow.radius = 6;
  group.add(key, key.target);
  lights.push(key);
  // RectAreaLight & lingkungan PMREM tidak menerangi material toon karakter → sorot lembut dari posisi
  // panel plafon di atas meja mikroskop agar kulit ilmuwan terbaca seperti di bawah matahari Scene 1
  const deskKey = new THREE.SpotLight(0xfff6ec, 16, 7, 0.75, 1, 1.4);
  deskKey.position.set(-2.4, LAB.h - 0.5, 1.9);
  deskKey.target.position.set(-3.4, 1.15, 1.15);
  group.add(deskKey, deskKey.target);
  lights.push(deskKey);
  const hemi = new THREE.HemisphereLight(0xeef3f8, 0x55575a, 0.32);
  group.add(hemi);
  lights.push(hemi);

  let tankBrain: BrainInstance | null = null;
  let modelBrain: BrainInstance | null = null;
  const attachBrains = (data: BrainData) => {
    if (tankBrain) return;
    tankBrain = buildBrainInstance(data, 'labTank', undefined, 'preserved');
    // spesimen diperbesar 2.4× (proporsi anatomi tetap) agar dominan & terbaca dari kamera depan
    tankBrain.group.scale.setScalar(0.0024);
    tankBrain.group.position.set(0, 0.03, 0.01);
    chamber.brainMount.add(tankBrain.group);
    modelBrain = buildBrainInstance(data, 'labModel', undefined, 'living');
    modelBrain.group.scale.setScalar(0.001);
    const at = instruments.group.userData.brainModelAt as THREE.Vector3;
    const stand = new THREE.Group();
    stand.position.copy(at);
    stand.rotation.y = -Math.PI / 2;
    group.add(stand);
    const base = new THREE.CylinderGeometry(0.07, 0.08, 0.02, 40);
    base.translate(0, -0.05, 0);
    const post = new THREE.CylinderGeometry(0.008, 0.008, 0.07, 16);
    post.translate(0, -0.02, 0);
    for (const [g, m] of [[base, M.walnut], [post, M.chrome]] as const) {
      const me = new THREE.Mesh(g, m);
      me.castShadow = true;
      stand.add(me);
    }
    modelBrain.group.position.set(0, 0.06, 0);
    stand.add(modelBrain.group);
  };

  const sm = (a: number, b: number, x: number) => {
    const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  // denyut tiba di terminal pada skala irisan (sesuai kalimat 4); kejadian sinaps diperlihatkan detail saat kamera di skala nano
  const nanoArrive = S02.nano0 + 1.8;
  nano.setArrival(nanoArrive);
  const bFire = 53.8;
  const update = (life: number, t: number) => {
    chamber.update(life);
    furniture.update(life);
    instruments.update(life);
    scientist.update(life);
    // irisan: tampil saat kamera di sekitar mikroskop
    const slideOn = t > S02.diveSlide - 4 && t < S02.outSection + 4;
    slide.group.visible = slideOn;
    const u = slide.uniforms;
    u.uTime.value = t;
    const stain = 1 - sm(S02.stain0, S02.stain1, t);
    u.uStain.value = stain;
    u.uRecv.value = S02.recv;
    u.uAP.value = t >= S02.ap2 - 0.5 ? S02.ap2 : S02.ap1;
    u.uBFire.value = bFire;
    // sorotan bagian saat label tampil
    const win = (a: number, b: number) => sm(a, a + 0.4, t) * (1 - sm(b - 0.4, b, t));
    u.uHi.value.set(win(22.4, 25.4), win(24.2, 27.0), win(26.0, 29.6), win(28.4, 31.4));
    slide.myelin.opacity = 1 - stain;
    slide.myelin.transparent = slide.myelin.opacity < 0.99;
    slide.medium.opacity = 0.35 * stain;
    slide.medium.visible = stain > 0.02;
    slide.medium.color.set('#d79a4a');
    slide.backlight.color.set('#f0b060').lerp(new THREE.Color('#02050d'), 1 - stain);
    // selubung jaringan aktif saat kamera di dalam irisan, warnanya = kabut
    const inSec = t > S02.inSection - 0.3 && t < S02.outSection + 0.2;
    slide.envelope.visible = inSec;
    slideGlass.forEach((o) => (o.visible = !inSec));
    (slide.envelope.material as THREE.MeshBasicMaterial).color.set('#c98a3e').lerp(new THREE.Color('#02050d'), 1 - stain);
    microLight.intensity = slideOn ? 1.2e-7 * (0.3 + 0.7 * (1 - stain)) : 0;
    // nano: tampil saat kamera menyelam ke celah sinaps; bouton/duri versi kasar disembunyikan
    const nanoOn = t > S02.nano0 && t < S02.nano1;
    nano.group.visible = nanoOn;
    slide.heroMeshes.forEach((m) => (m.visible = !nanoOn));
    if (nanoOn) nano.update(t);
  };
  const setActive = (on: boolean) => {
    for (const l of lights) l.visible = on;
    chamber.group.traverse((o) => { if ((o as THREE.Light).isLight) o.visible = on; });
  };
  setActive(false);

  return {
    group,
    M,
    chamber,
    furniture,
    instruments,
    lights,
    scientist,
    slide,
    nano,
    attachBrains,
    update,
    setActive,
    dispose: () => {
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
      M.all.forEach((m) => m.dispose());
      tankBrain?.materials.forEach((m) => m.dispose());
      modelBrain?.materials.forEach((m) => m.dispose());
      disposeLabTextures();
      slide.dispose();
      nano.dispose();
    },
  };
}
