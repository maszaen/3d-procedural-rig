/**
 * np01/np01World.ts — Peta `np01_brain`: ruang keluarga klasik (satu ruang kontinu).
 *
 * Hierarki skala nyata (tanpa dunia terpisah): ruang → pianis di grand piano → kepala (sisi transparan)
 * → otak → korteks → neuron. Kamera menembus skala secara kontinu; clip near/far mengikuti skala.
 */
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import type { RigmoMapSpec } from '../customMap';
import type { World, SceneTheme } from '../world';
import { filmAnimators, filmCameraClip } from '../filmAnimators';
import { makeRoomMats, type RoomMats } from './room/mats';
import { buildArchitecture, ROOM, WINDOW } from './room/architecture';
import { disposeTextures } from './room/tex';
import { buildPiano, type PianoBuild } from './room/piano';
import { buildPianist, type PianistBuild } from './room/pianist';
import { buildFurniture, type FurnitureBuild } from './room/furniture';
import { buildDecor, type DecorBuild } from './room/decor';

import { PIANO_POS, PIANO_YAW, BRAIN_OFFSET, BRAIN_SCALE, SITE_POS, SITE_N, microLocalMatrix, brainToWorld } from './site';
import { loadBrainData, buildBrainInstance, type BrainInstance } from './brainModel';
import { makeXray, applyXray, updateXray, type XrayUniforms } from './headXray';
import { buildMicroWorld, type MicroBuild } from './neurons';
import { buildSynapses, type SynapseBuild } from './synapse';
import { S01, S02 } from './timeline';
import { buildLab, type LabBuild } from './lab/labWorld';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { NP01_MAP_ID } from './timeline';

/** Status muat untuk uji headless: `window.__np01` */
interface Np01Status { room: boolean; brain: boolean; micro: boolean; lab: boolean; error?: string }

export function createNp01World(scene: THREE.Scene, _spec: RigmoMapSpec): World {
  const group = new THREE.Group();
  group.name = 'NP01_ClassicRoom';
  scene.add(group);
  const status: Np01Status = { room: false, brain: false, micro: false, lab: false };
  (window as unknown as { __np01?: Np01Status }).__np01 = status;
  RectAreaLightUniformsLib.init();

  // ── cahaya ──
  const hemi = new THREE.HemisphereLight(0xfff1df, 0x3a2c22, 0.18);
  scene.add(hemi);
  // matahari sore masuk lewat jendela belakang (dari luar, −z), bayangan lembut di lantai
  const sun = new THREE.DirectionalLight(0xffe2b8, 3.2);
  sun.position.set(-3.2, 6.5, -12);
  sun.target.position.set(0.4, 0, 0.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  const sc = sun.shadow.camera;
  sc.left = -7; sc.right = 7; sc.top = 7; sc.bottom = -7; sc.near = 2; sc.far = 30;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  // langit lewat jendela: cahaya area lembut dari bidang jendela ke dalam ruang
  const winLight = new THREE.RectAreaLight(0xdfeaff, 4.5, WINDOW.x1 - WINDOW.x0, WINDOW.y1 - WINDOW.y0);
  winLight.position.set((WINDOW.x0 + WINDOW.x1) / 2, (WINDOW.y0 + WINDOW.y1) / 2, ROOM.z0 - 0.02);
  winLight.lookAt(winLight.position.x, winLight.position.y, 0);
  group.add(winLight);
  // rim (dipakai World interface) — isi hangat dari sisi terbuka, sangat lembut
  const rim = new THREE.DirectionalLight(0xffd9b0, 0.25);
  rim.position.set(2, 3, 9);
  rim.target.position.set(0, 1, 0);
  scene.add(rim, rim.target);

  // ── ruang ──
  let M: RoomMats | null = null;
  let piano: PianoBuild | null = null;
  let pianist: PianistBuild | null = null;
  let furniture: FurnitureBuild | null = null;
  let decor: DecorBuild | null = null;
  try {
    M = makeRoomMats();
    group.add(buildArchitecture(M));
    piano = buildPiano(M);
    piano.group.position.copy(PIANO_POS);
    piano.group.rotation.y = PIANO_YAW;
    group.add(piano.group);
    furniture = buildFurniture(M);
    group.add(furniture.group);
    decor = buildDecor(M);
    group.add(decor.group);
    pianist = buildPianist(piano, piano.group);
    group.add(pianist.view.group);
    status.room = true;
  } catch (e) {
    status.error = String(e);
    console.error('[np01] ruang gagal', e);
  }
  // ── laboratorium (Scene 2) ──
  let lab: LabBuild | null = null;
  try {
    lab = buildLab();
    group.add(lab.group);
    group.add(lab.scientist.view.group);
    status.lab = true;
  } catch (e) {
    status.error = String(e);
    console.error('[np01] ruang gagal', e);
  }

  // ── otak di kepala pianis + kolom neuron di girus presentral (satu hierarki kontinu) ──
  let brain: BrainInstance | null = null;
  let xray: XrayUniforms | null = null;
  let micro: MicroBuild | null = null;
  let syn: SynapseBuild | null = null;
  let disposed = false;
  const microLight = new THREE.PointLight(0xdbe9ff, 0, 0, 2);
  loadBrainData()
    .then((data) => {
      if (disposed || !pianist) return;
      brain = buildBrainInstance(data, 'pianist', { center: SITE_POS.clone(), radius: 16, levels: 3, innerRadius: 4, innerLevels: 2 });
      brain.group.position.copy(BRAIN_OFFSET);
      brain.group.scale.setScalar(BRAIN_SCALE);
      pianist.head.add(brain.group);
      xray = makeXray();
      applyXray(pianist.head, xray, [brain.group]);
      status.brain = true;
      lab?.attachBrains(data);
      try {
        micro = buildMicroWorld();
        microLocalMatrix().decompose(micro.group.position, micro.group.quaternion, micro.group.scale);
        brain.group.add(micro.group);
        syn = buildSynapses(micro.hero);
        micro.group.add(syn.group);
        microLight.position.set(12, 78, 26);
        micro.group.add(microLight);
        status.micro = true;
      } catch (e) {
        status.error = String(e);
        console.error('[np01] neuron gagal', e);
      }
      animate(lastT, lastProject);
    })
    .catch((e) => {
      status.error = String(e);
      console.error('[np01] data otak gagal', e);
    });

  // clip kamera dinamis: near/far mengikuti jarak mata ke situs korteks (zoom kontinu ruang → mikrometer)
  const siteW = new THREE.Vector3();
  const siteNW = new THREE.Vector3();
  const lastEye = new THREE.Vector3(0, 2, 9);
  const updateSite = (t: number) => {
    const m = brainToWorld(t);
    siteW.copy(SITE_POS).applyMatrix4(m);
    siteNW.copy(SITE_N).transformDirection(m);
  };
  const autoClip = (eye: THREE.Vector3) => {
    lastEye.copy(eye);
    const d = Math.max(1e-6, eye.distanceTo(siteW));
    return { near: Math.min(0.01, Math.max(2e-8, d * 0.004)), far: Math.min(250, d * 600 + 0.004) };
  };
  const microFog = new THREE.FogExp2(0x02050d, 0);
  const fog02 = new THREE.FogExp2(0xc98a3e, 0);
  const lab02Site = new THREE.Vector3();
  const autoClip02 = (eye: THREE.Vector3) => {
    const d = Math.max(1e-7, eye.distanceTo(lab02Site));
    return { near: Math.min(0.005, Math.max(2e-9, d * 0.004)), far: Math.min(250, d * 800 + 0.003) };
  };
  let sceneRef: THREE.Scene = scene;
  const sm = (a: number, b: number, x: number) => {
    const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };

  let lastT = 0;
  let lastProject: string | undefined;
  let skyTex: THREE.Texture | null = null;
  let envLab: THREE.Texture | null = null;
  let envRT: THREE.WebGLRenderTarget | null = null;
  const animate = (filmSec: number, projectId?: string) => {
    lastT = filmSec;
    lastProject = projectId;
    const isNp = !projectId || projectId.startsWith('np01');
    if (!isNp) {
      filmCameraClip.near = null;
      filmCameraClip.far = null;
      filmCameraClip.auto = null;
      return;
    }
    const t = filmSec;
    const isS02 = !!projectId && projectId.startsWith('np01_s02');
    // pencahayaan per scene: ruang klasik (S01) vs laboratorium (S02)
    sun.visible = !isS02;
    winLight.visible = !isS02;
    hemi.visible = !isS02;
    rim.visible = !isS02;
    lab?.setActive(isS02);
    if (lab) lab.scientist.view.group.visible = isS02;
    if (isS02) {
      lab?.update(t);
      lab02Site.set(0, 0, 0);
      if (lab) {
        lab.slide.heroSite.updateWorldMatrix(true, false);
        lab.slide.heroSite.getWorldPosition(lab02Site);
      }
      filmCameraClip.auto = autoClip02;
      // kabut jaringan saat kamera di dalam irisan: amber (Golgi) → biru gelap (visualisasi)
      const inSec = t > S02.inSection - 0.3 && t < S02.outSection + 0.2;
      const stainNow = lab ? lab.slide.uniforms.uStain.value : 1;
      fog02.color.set('#c98a3e').lerp(new THREE.Color('#02050d'), 1 - stainNow);
      fog02.density = inSec ? (t > S02.nano0 && t < S02.nano1 ? 90000 : 2600) : 0;
      sceneRef.fog = inSec ? fog02 : null;
      // di balik bidang jauh (far clip) jangan tampak langit: latar = warna jaringan
      sceneRef.background = inSec ? fog02.color : skyTex;
      if (envLab) sceneRef.environment = envLab;
      (sceneRef as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = 0.7;
      sceneRef.fog = null;
      return;
    }
    if (skyTex) sceneRef.environment = skyTex;
    if (skyTex && sceneRef.background !== skyTex) sceneRef.background = skyTex;
    (sceneRef as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = 0.35;
    pianist?.update(t);
    decor?.update(t);
    updateSite(t);
    filmCameraClip.auto = autoClip;
    if (pianist && xray) updateXray(xray, pianist.head, sm(S01.xray0, S01.xray1, t) * (1 - sm(S01.xrayOff0, S01.xrayOff1, t)));
    if (brain && pianist) {
      const a = brain.act;
      a.uTime.value = t;
      // korteks motorik: tangan kiri → hemisfer kanan (−x lokal kepala), tangan kanan → hemisfer kiri
      const gate = sm(S01.motor0, S01.motor0 + 0.8, t) * (1 - sm(S01.diveStart - 0.2, S01.diveStart + 0.4, t) + sm(S01.headOut, S01.headOut + 0.8, t));
      const env = (h: 0 | 1) => {
        let last = -1e9;
        for (const n of pianist!.notes) { if (n.hand !== h) continue; if (n.t <= t) last = n.t; else break; }
        return 0.3 + 0.7 * Math.exp(-(t - last) * 4.5);
      };
      a.uMotor.value.set(env(0) * gate, env(1) * gate);
      // aktivitas jaringan umum: saat "learn / practice / unfamiliar" & saat jaringan menata ulang
      a.uAct.value = 0.55 * sm(9.6, 10.4, t) * (1 - sm(12.6, 13.4, t)) + 0.75 * sm(S01.cortexOut - 0.6, S01.cortexOut + 0.6, t) * (1 - sm(29, 31, t));
      const pk = (t - 25.0) / 1.8;
      a.uPulseR.value = pk > 0 && pk < 1.4 ? pk * 150 : -1;
      a.uPulseC.value.copy(SITE_POS);
    }
    const microOn = t >= S01.diveStart && t < S01.headOut;
    if (micro) {
      micro.group.visible = microOn;
      if (microOn) {
        micro.update(t);
        syn?.update(t);
      }
    }
    // kabut jaringan hanya saat mata di bawah permukaan korteks
    const depth = -lastEye.clone().sub(siteW).dot(siteNW);
    const inside = microOn && depth > 0;
    microFog.density = inside ? 1700 * sm(0, 0.00012, depth) : 0;
    sceneRef.fog = inside ? microFog : null;
    microLight.intensity = microOn ? 1.6e-6 : 0;
  };
  filmAnimators.add(animate);
  animate(0);

  const setTheme = (scn: THREE.Scene, renderer: THREE.WebGLRenderer, _theme: SceneTheme) => {
    sceneRef = scn;
    renderer.setClearColor(0xcfd8e2);
    if (!skyTex) {
      skyTex = new THREE.TextureLoader().load('/sky/sky_day_4k.jpg');
      skyTex.mapping = THREE.EquirectangularReflectionMapping;
      skyTex.colorSpace = THREE.SRGBColorSpace;
    }
    scn.background = skyTex;
    scn.environment = skyTex;
    (scn as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = 0.35;
    (scn as THREE.Scene & { backgroundIntensity?: number }).backgroundIntensity = 1;
    scn.backgroundRotation.set(0, 2.2, 0);
    scn.environmentRotation.set(0, 2.2, 0);
    scn.fog = null;
    if (!envRT) {
      const pm = new THREE.PMREMGenerator(renderer);
      envRT = pm.fromScene(new RoomEnvironment(), 0.03);
      envLab = envRT.texture;
      pm.dispose();
    }
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    animate(lastT, lastProject);
  };

  const targetMarker = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.24, 24), new THREE.MeshBasicMaterial({ color: 0xff5500 }));
  targetMarker.visible = false;
  group.add(targetMarker);

  const dispose = (scn: THREE.Scene) => {
    disposed = true;
    filmAnimators.delete(animate);
    filmCameraClip.near = null;
    filmCameraClip.far = null;
    filmCameraClip.auto = null;
    micro?.dispose();
    syn?.dispose();
    brain?.materials.forEach((m) => m.dispose());
    brain?.group.removeFromParent();
    if (skyTex) {
      if (scn.background === skyTex) scn.background = null;
      if (scn.environment === skyTex) scn.environment = null;
      skyTex.dispose();
    }
    (scn as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = 1;
    scn.remove(group, hemi, sun, sun.target, rim, rim.target);
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
    furniture?.dispose();
    decor?.dispose();
    lab?.dispose();
    envRT?.dispose();
    M?.all.forEach((m) => m.dispose());
    disposeTextures();
    sun.shadow.map?.dispose();
  };

  return { group, walkables: [], hemi, sun, rim, targetMarker, setTheme, dispose };
}

export { NP01_MAP_ID };
