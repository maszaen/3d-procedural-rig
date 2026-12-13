/**
 * np01/synapse.ts — Tiga situs sinaps hero pada cabang oblique neuron H (Take B).
 *   Situs 0: duri BARU — filopodium menjulur dari dendrit, mencari, menyentuh bouton, lalu kepala menggembung
 *            menjadi duri jamur + PSD (postsynaptic density) muncul → sinaps baru terbentuk.
 *   Situs 1: duri MENGUAT (LTP-like) — tiap transmisi kepala & PSD membesar, respons makin terang.
 *   Situs 2: duri MELEMAH — kepala mengecil, leher menipis, bouton presinaptik mengecil & meredup, respons turun.
 * Transmisi: denyut listrik (cyan) tiba di bouton → semburan neurotransmiter (amber) melintasi celah →
 * kepala duri menyala (cyan, sebanding kekuatan) → sinyal merambat di dendrit ke soma (shader neuron).
 * Ukuran (unit = 10 µm): leher r ≈ 0.016, kepala r 0.026–0.062, bouton r ≈ 0.06, celah ≈ 0.004.
 */
import * as THREE from 'three';
import type { HeroSites } from './neurons';
import { heroEvents } from './neurons';
import { S01 } from './timeline';

const CLEFT = 0.0045;
const sm = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

function membraneMat(color: string) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0, emissive: '#000000' });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
  { float fr = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.6); totalEmissiveRadiance += vec3(0.32, 0.55, 1.0) * fr * 0.28; }`
    );
  };
  m.customProgramCacheKey = () => 'np01membrane';
  return m;
}

interface SpineRig {
  root: THREE.Group;
  neck: THREE.Mesh;
  head: THREE.Mesh;
  psd: THREE.Mesh;
  headMat: THREE.MeshStandardMaterial;
  neckMat: THREE.MeshStandardMaterial;
  psdMat: THREE.MeshBasicMaterial;
  bouton: THREE.Mesh;
  boutonMat: THREE.MeshStandardMaterial;
  burst: THREE.InstancedMesh;
  base: THREE.Vector3;
  dir: THREE.Vector3;
  boutonC: THREE.Vector3;
  boutonR: number;
}

export interface SynapseBuild {
  group: THREE.Group;
  update: (t: number) => void;
  /** pusat situs (lokal mikro) untuk bidikan kamera */
  center: THREE.Vector3;
  sitePoint: (k: number) => THREE.Vector3;
  dispose: () => void;
}

export function buildSynapses(hero: HeroSites): SynapseBuild {
  const group = new THREE.Group();
  group.name = 'NP01_HeroSynapses';
  const neckGeo = new THREE.CylinderGeometry(1, 1.15, 1, 14, 6, true);
  neckGeo.translate(0, 0.5, 0);
  const headGeo = new THREE.SphereGeometry(1, 36, 26);
  const psdGeo = new THREE.CircleGeometry(1, 32);
  const boutonGeo = new THREE.SphereGeometry(1, 40, 30);
  const burstGeo = new THREE.IcosahedronGeometry(1, 1);
  const yAxis = new THREE.Vector3(0, 1, 0);

  const rigs: SpineRig[] = hero.sites.map((s, k) => {
    const root = new THREE.Group();
    root.position.copy(s.base);
    root.quaternion.setFromUnitVectors(yAxis, s.dir);
    group.add(root);
    const neckMat = membraneMat('#1d3a73');
    const headMat = membraneMat('#22427e');
    const neck = new THREE.Mesh(neckGeo, neckMat);
    const head = new THREE.Mesh(headGeo, headMat);
    const psdMat = new THREE.MeshBasicMaterial({ color: '#0d1a3a', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
    const psd = new THREE.Mesh(psdGeo, psdMat);
    psd.rotation.x = -Math.PI / 2;
    root.add(neck, head, psd);
    const boutonMat = membraneMat('#1b3870');
    const bouton = new THREE.Mesh(boutonGeo, boutonMat);
    bouton.position.copy(s.bouton);
    bouton.quaternion.setFromUnitVectors(yAxis, s.dir);
    const boutonR = 0.06;
    bouton.scale.set(boutonR * 1.25, boutonR, boutonR * 1.1);
    group.add(bouton);
    const burstMat = new THREE.MeshBasicMaterial({ color: '#e6f3ff', transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
    const burst = new THREE.InstancedMesh(burstGeo, burstMat, 46);
    burst.frustumCulled = false;
    root.add(burst);
    const dist = s.bouton.distanceTo(s.base);
    void k;
    return { root, neck, head, psd, headMat, neckMat, psdMat, bouton, boutonMat, burst, base: s.base, dir: s.dir, boutonC: s.bouton, boutonR: dist };
  });

  const events = heroEvents();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pv = new THREE.Vector3(), sv = new THREE.Vector3();
  const cyan = new THREE.Color(0.74, 0.9, 1.0);
  const amber = new THREE.Color(0.9, 0.96, 1.0);
  const tmpC = new THREE.Color();

  /** pose duri: panjang dari pangkal ke permukaan kepala atas = reach (bouton − celah) */
  const pose = (r: SpineRig, headR: number, neckR: number, reach: number, visible: boolean, lean = 0) => {
    r.root.visible = visible;
    const headC = reach - headR;
    const neckLen = Math.max(0.0, headC - headR * 0.55);
    r.neck.scale.set(neckR, neckLen, neckR);
    r.neck.rotation.z = lean;
    r.head.position.set(Math.sin(-lean) * headC * 0.5, headC, 0);
    r.head.scale.set(headR * 1.08, headR * 0.9, headR * 1.08);
    r.psd.position.set(r.head.position.x, headC + headR * 0.9 + 0.0006, 0);
  };

  const respond = (site: number, t: number) => {
    let g = 0, burstT = -1, burstAmp = 0, pre = 0;
    for (const e of events) {
      if (e.site !== site) continue;
      const dt = t - e.t;
      if (dt > -0.12 && dt < 0) pre = Math.max(pre, 1 - Math.abs(dt + 0.04) / 0.08);
      if (dt >= 0 && dt < 1.2) {
        g += e.amp * Math.exp(-Math.max(0, dt - 0.06) * 4.2) * sm(0.02, 0.08, dt);
        if (dt < 0.22) { burstT = dt; burstAmp = e.amp; }
      }
    }
    return { g, burstT, burstAmp, pre };
  };

  const drawBurst = (r: SpineRig, k: number, dt: number, amp: number, headTop: number) => {
    const n = r.burst.count;
    if (dt < 0) {
      r.burst.count = 0;
      return;
    }
    r.burst.count = n;
    const gap = r.boutonR - 0.06 - headTop; // celah sepanjang sumbu duri
    const f = Math.min(1, dt / 0.16);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + k;
      const rr = 0.032 * Math.sqrt((i + 0.5) / n);
      const y = headTop + gap * (1 - f * (0.6 + 0.4 * ((i * 7) % 10) / 10)) + 0.002;
      pv.set(Math.cos(a) * rr * (0.6 + 0.6 * f), y, Math.sin(a) * rr * (0.6 + 0.6 * f));
      const s = 0.0024 * (0.7 + 0.6 * ((i * 13) % 10) / 10) * (dt < 0.18 ? 1 : 0);
      m4.compose(pv, q.identity(), sv.set(s, s, s));
      r.burst.setMatrixAt(i, m4);
    }
    r.burst.instanceMatrix.needsUpdate = true;
    (r.burst.material as THREE.MeshBasicMaterial).opacity = 0.95 * Math.min(1, amp + 0.25) * (1 - sm(0.12, 0.2, dt));
  };

  const update = (t: number) => {
    // ── situs 0: duri baru ──
    {
      const r = rigs[0];
      const reach = r.boutonR - 0.06 - CLEFT;
      const grow = sm(S01.spineGrow0, S01.spineGrow0 + 1.0, t);
      const swell = sm(S01.spineGrow0 + 1.0, S01.spineGrow1, t);
      const visible = t >= S01.spineGrow0 - 0.05;
      // filopodium: ujung mencari (bergoyang) lalu lurus ke bouton
      const wob = (1 - swell) * (1 - grow * 0.6) * 0.35 * Math.sin(t * 7.3);
      const headR = 0.014 + 0.034 * swell;
      const len = (reach - (1 - swell) * 0.02) * grow;
      pose(r, headR, 0.011 + 0.006 * swell, Math.max(headR * 2.1, len), visible && grow > 0.01, wob);
      r.psd.visible = swell > 0.75;
      r.psd.scale.setScalar(0.026 * sm(0.75, 1, swell));
    }
    // ── situs 1: menguat bertahap per transmisi ──
    {
      const r = rigs[1];
      const steps = [17.22, 17.84, 18.36].reduce((a, te) => a + sm(te + 0.05, te + 0.45, t), 0) + sm(S01.firstTransmit + 0.05, S01.firstTransmit + 0.45, t) * 0.4;
      const headR = 0.04 + 0.0062 * steps;
      pose(r, headR, 0.016 + 0.0016 * steps, r.boutonR - 0.06 - CLEFT, true);
      r.psd.visible = true;
      r.psd.scale.setScalar(0.022 + 0.0055 * steps);
    }
    // ── situs 2: melemah ──
    {
      const r = rigs[2];
      const w = sm(S01.weaken0, S01.weaken1, t);
      const headR = 0.044 - 0.018 * w;
      const reach = r.boutonR - 0.06 * (1 - 0.22 * w) - CLEFT - 0.012 * w;
      pose(r, headR, 0.016 - 0.006 * w, reach, true);
      r.psd.visible = true;
      r.psd.scale.setScalar(0.024 * (1 - 0.55 * w));
      r.bouton.scale.set(0.06 * 1.25 * (1 - 0.22 * w), 0.06 * (1 - 0.22 * w), 0.06 * 1.1 * (1 - 0.22 * w));
      tmpC.set('#1b3870').lerp(new THREE.Color('#2a2e38'), w * 0.7);
      r.boutonMat.color.copy(tmpC);
    }
    // ── respons & semburan ──
    rigs.forEach((r, k) => {
      const { g, burstT, burstAmp, pre } = respond(k, t);
      const headR = r.head.scale.y / 0.9;
      const headTop = r.head.position.y + headR * 0.9;
      r.headMat.emissive.copy(cyan).multiplyScalar(g * 2.6);
      r.neckMat.emissive.copy(cyan).multiplyScalar(g * 1.2);
      r.psdMat.color.set('#0d1a3a').lerp(cyan, Math.min(1, g * 1.2));
      r.boutonMat.emissive.copy(cyan).multiplyScalar(pre * 1.6).add(tmpC.copy(amber).multiplyScalar(burstT >= 0 ? 0.9 * (1 - burstT / 0.22) * burstAmp : 0));
      drawBurst(r, k, r.root.visible ? burstT : -1, burstAmp, headTop);
    });
  };

  const center = hero.sites[1].base.clone().lerp(hero.sites[1].bouton, 0.5);
  return {
    group,
    update,
    center,
    sitePoint: (k: number) => hero.sites[k].base.clone().lerp(hero.sites[k].bouton, 0.5),
    dispose: () => {
      for (const g of [neckGeo, headGeo, psdGeo, boutonGeo, burstGeo]) g.dispose();
      rigs.forEach((r) => {
        r.headMat.dispose();
        r.neckMat.dispose();
        r.psdMat.dispose();
        r.boutonMat.dispose();
        (r.burst.material as THREE.Material).dispose();
      });
    },
  };
}
