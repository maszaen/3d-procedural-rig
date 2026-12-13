/**
 * np01/lab/nanoSynapse.ts — Sinaps kimia skala nano (1 unit = 10 nm) di celah antara bouton A dan duri B.
 * Frame lokal: origin = tengah celah, +x = sisi presinaptik (bouton), −x = pascasinaptik (duri), kamera dari +z.
 *
 *  • Membran bouton dua lapis (lipid bilayer 5 nm) dipotong (cutaway) menghadap kamera; tepi potongan memperlihatkan
 *    kepala-kepala lipid berderet dua (bilayer).
 *  • Zona aktif: 8 kanal Ca²⁺ bergerbang tegangan (tetramer menembus membran).
 *  • ±70 vesikel sinaptik (Ø 40 nm) berkelompok di dekat zona aktif; 5 berlabuh lewat kompleks SNARE (berkas heliks).
 *  • Membran duri + PSD (lapisan padat) + 22 reseptor AMPA (tetramer berdomain ekstraseluler menjulur ke celah).
 *  • Urutan (detik relatif tArrive): Ca²⁺ masuk → fusi vesikel (eksositosis) → glutamat berdifusi melintasi celah 20 nm
 *    → menempel reseptor → kanal terbuka → Na⁺ mengalir masuk → depolarisasi pascasinaptik.
 */
import * as THREE from 'three';
import { mulberry32 } from '../brainShape';

export const NANO_UNIT = 0.001; // unit nano dalam unit irisan (10 nm)
const BOUTON_R = 60, SPINE_R = 50, HALF_CLEFT = 1;
const sm = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

export interface NanoBuild {
  group: THREE.Group;
  /** waktu potensial aksi tiba di bouton (s film) */
  setArrival: (t: number) => void;
  update: (t: number) => void;
  dispose: () => void;
}

function membraneMat(color: string, opacity: number) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.6, transparent: opacity < 1, opacity, side: THREE.DoubleSide, depthWrite: opacity >= 1 });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float fr = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.4); totalEmissiveRadiance += vec3(0.35, 0.58, 1.0) * fr * 0.35; }`);
  };
  m.customProgramCacheKey = () => `np01nanoMem${opacity}`;
  return m;
}

export function buildNanoSynapse(): NanoBuild {
  const group = new THREE.Group();
  group.name = 'NP01_NanoSynapse';
  group.scale.setScalar(NANO_UNIT);
  const rnd = mulberry32(4242);
  const disposables: Array<THREE.Material | THREE.BufferGeometry> = [];
  const add = (g: THREE.BufferGeometry, m: THREE.Material, name: string, parent: THREE.Object3D = group) => {
    const x = new THREE.Mesh(g, m);
    x.name = name;
    parent.add(x);
    disposables.push(g);
    return x;
  };

  const memOuter = membraneMat('#24467f', 1);
  const memInner = membraneMat('#16305e', 1);
  const vesMat = membraneMat('#4a7cc4', 0.55);
  const protein = new THREE.MeshPhysicalMaterial({ color: '#6f9bb8', roughness: 0.5, clearcoat: 0.3, emissive: '#000000' });
  const chan = new THREE.MeshPhysicalMaterial({ color: '#5aa0a8', roughness: 0.45, clearcoat: 0.4, emissive: '#000000' });
  const psdMat = new THREE.MeshStandardMaterial({ color: '#0f1d3d', roughness: 0.8 });
  const nt = new THREE.MeshStandardMaterial({ color: '#d8ecff', emissive: '#bfe3ff', emissiveIntensity: 1.6, roughness: 0.3 });
  const ca = new THREE.MeshStandardMaterial({ color: '#fff7d6', emissive: '#fff1b8', emissiveIntensity: 2.0 });
  const na = new THREE.MeshStandardMaterial({ color: '#e6f4ff', emissive: '#cfeaff', emissiveIntensity: 2.0 });
  const lipid = new THREE.MeshStandardMaterial({ color: '#7fa8e0', roughness: 0.4 });
  disposables.push(memOuter, memInner, vesMat, protein, chan, psdMat, nt, ca, na, lipid);

  /* ── membran bouton (cutaway: setengah bola yang menghadap kamera dibuang) ── */
  const bC = new THREE.Vector3(HALF_CLEFT + BOUTON_R, 0, 0);
  const shell = (r: number) => {
    // phi = sudut di bidang xz; hilangkan sektor yang menghadap +z (kamera)
    // setengah bola belakang saja (z ≤ 0): sisi yang menghadap kamera dipotong penuh
    const g = new THREE.SphereGeometry(r, 96, 64, Math.PI, Math.PI);
    // ratakan zona aktif (sisi −x) menjadi bidang di x = HALF_CLEFT
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + bC.x;
      if (x < HALF_CLEFT + (BOUTON_R - r) + 6) {
        const k = sm(HALF_CLEFT + (BOUTON_R - r) + 6, HALF_CLEFT + (BOUTON_R - r), x);
        p.setX(i, p.getX(i) + ((HALF_CLEFT + (BOUTON_R - r)) - x) * k * 0.0 + Math.max(0, HALF_CLEFT + (BOUTON_R - r) - x));
      }
    }
    g.computeVertexNormals();
    g.translate(bC.x, 0, 0);
    return g;
  };
  add(shell(BOUTON_R), memOuter, 'Bouton_MembraneOuter');
  add(shell(BOUTON_R - 0.5), memInner, 'Bouton_MembraneInner');
  // tepi potongan: kepala lipid berderet (dua lapis)
  {
    const heads: THREE.Matrix4[] = [];
    for (const phi of [Math.PI, Math.PI * 2]) {
      for (let k = 0; k < 160; k++) {
        const th = (k / 159) * Math.PI;
        for (const r of [BOUTON_R + 0.08, BOUTON_R - 0.58]) {
          const v = new THREE.Vector3(-r * Math.cos(phi) * Math.sin(th), r * Math.cos(th), r * Math.sin(phi) * Math.sin(th));
          // SphereGeometry: x = −r cos(phi) sin(theta), z = r sin(phi) sin(theta)
          v.add(bC);
          if (v.x < HALF_CLEFT) v.x = HALF_CLEFT;
          heads.push(new THREE.Matrix4().makeTranslation(v.x, v.y, v.z));
        }
      }
    }
    const hm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), lipid, heads.length);
    heads.forEach((m, i) => hm.setMatrixAt(i, m));
    hm.name = 'Bouton_LipidHeads_CutEdge';
    group.add(hm);
  }

  /* ── membran duri (pascasinaptik) + PSD + reseptor AMPA ── */
  const sC = new THREE.Vector3(-HALF_CLEFT - SPINE_R, 0, 0);
  {
    const g = new THREE.SphereGeometry(SPINE_R, 96, 64, Math.PI, Math.PI);
    g.translate(sC.x, 0, 0);
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) if (p.getX(i) > -HALF_CLEFT) p.setX(i, -HALF_CLEFT);
    g.computeVertexNormals();
    add(g, memOuter, 'Spine_Membrane');
    // PSD ikut dipotong setengah (z ≤ 0) seperti membran — bidang potong menghadap kamera
    const psd = new THREE.CylinderGeometry(16, 17, 3.2, 64, 1, false, Math.PI / 2, Math.PI);
    psd.rotateZ(Math.PI / 2);
    psd.translate(-HALF_CLEFT - 2.3, 0, 0);
    add(psd, psdMat, 'Spine_PSD');
  }
  // reseptor AMPA: 4 subunit, domain ekstraseluler berbentuk Y menjulur ke celah
  const receptors: THREE.Group[] = [];
  const recMats: THREE.MeshPhysicalMaterial[] = [];
  {
    const sub = new THREE.CapsuleGeometry(0.35, 0.9, 4, 10).rotateZ(Math.PI / 2);
    const lobe = new THREE.SphereGeometry(0.45, 14, 10);
    disposables.push(sub, lobe);
    for (let i = 0; i < 22; i++) {
      const a = i * 2.39996, r = 2.5 + Math.sqrt(i / 22) * 12;
      if (Math.sin(a) * r > 1.2) continue; // di depan bidang potong → terbuang bersama membran
      const g = new THREE.Group();
      g.position.set(-HALF_CLEFT - 0.6, Math.cos(a) * r, Math.sin(a) * r);
      const m = protein.clone();
      recMats.push(m);
      disposables.push(m);
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2;
        const s = new THREE.Mesh(sub, m);
        s.position.set(0, Math.cos(ang) * 0.38, Math.sin(ang) * 0.38);
        g.add(s);
        const l = new THREE.Mesh(lobe, m);
        l.position.set(0.95, Math.cos(ang) * 0.55, Math.sin(ang) * 0.55);
        g.add(l);
      }
      group.add(g);
      receptors.push(g);
    }
  }

  /* ── kanal Ca²⁺ di zona aktif ── */
  const channels: THREE.MeshPhysicalMaterial[] = [];
  const chanAngles: number[] = [];
  {
    const sub = new THREE.CylinderGeometry(0.45, 0.5, 1.6, 12).rotateZ(Math.PI / 2);
    disposables.push(sub);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      if (Math.sin(a) * 9 > 1.2) continue;
      chanAngles.push(a);
      const g = new THREE.Group();
      g.position.set(HALF_CLEFT + 0.25, Math.cos(a) * 9, Math.sin(a) * 9);
      const m = chan.clone();
      channels.push(m);
      disposables.push(m);
      for (let k = 0; k < 4; k++) {
        const s = new THREE.Mesh(sub, m);
        const ang = (k / 4) * Math.PI * 2;
        s.position.set(0, Math.cos(ang) * 0.5, Math.sin(ang) * 0.5);
        g.add(s);
      }
      group.add(g);
    }
  }

  /* ── vesikel: berkelompok di zona aktif; 5 berlabuh (SNARE) ── */
  interface Ves { c: THREE.Vector3; docked: boolean; fuseAt: number; mesh: THREE.Mesh; mols: THREE.Vector3[]; snare?: THREE.Group }
  const vesicles: Ves[] = [];
  const vesGeo = new THREE.SphereGeometry(2, 28, 20);
  disposables.push(vesGeo);
  const dockedPos: THREE.Vector3[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    dockedPos.push(new THREE.Vector3(HALF_CLEFT + 0.5 + 2.15, Math.cos(a) * 5, Math.sin(a) * 5 - 1));
  }
  const pool: THREE.Vector3[] = [...dockedPos];
  let guard = 0;
  while (pool.length < 72 && guard++ < 6000) {
    const c = new THREE.Vector3(HALF_CLEFT + 5 + Math.pow(rnd(), 1.6) * 34, (rnd() - 0.5) * 50, (rnd() - 0.5) * 50 - 6);
    if (c.distanceTo(bC) > BOUTON_R - 4) continue;
    if (c.z > 1.5) continue; // jangan menghalangi pandangan kamera di bidang potong
    if (pool.some((q) => q.distanceTo(c) < 4.3)) continue;
    pool.push(c);
  }
  pool.forEach((c, i) => {
    const docked = i < 5;
    const mesh = new THREE.Mesh(vesGeo, vesMat);
    mesh.position.copy(c);
    mesh.name = docked ? 'Vesicle_Docked' : 'Vesicle';
    group.add(mesh);
    const mols: THREE.Vector3[] = [];
    for (let k = 0; k < 14; k++) mols.push(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(rnd() * 1.4));
    const v: Ves = { c, docked, fuseAt: docked ? [0.5, 0.62, 0.78, 0.9, 1.05][i] : 99, mesh, mols };
    if (docked) {
      const sg = new THREE.Group();
      for (let h = 0; h < 4; h++) {
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 12; k++) {
          const t = k / 12, ang = t * Math.PI * 3 + (h / 4) * Math.PI * 2;
          pts.push(new THREE.Vector3(HALF_CLEFT + 0.5 + t * 0.4, c.y + Math.cos(ang) * 0.35, c.z + Math.sin(ang) * 0.35 + (t - 0.5) * 0.2));
        }
        const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.12, 6, false);
        disposables.push(tg);
        sg.add(new THREE.Mesh(tg, protein));
      }
      sg.name = 'SNARE_Complex';
      group.add(sg);
      v.snare = sg;
    }
    vesicles.push(v);
  });

  /* ── molekul glutamat (dalam vesikel berlabuh, lalu dilepas), Ca²⁺, Na⁺ ── */
  const MOL_PER = 14;
  const molGeo = new THREE.IcosahedronGeometry(0.22, 1);
  const molecules = new THREE.InstancedMesh(molGeo, nt, 5 * MOL_PER);
  molecules.name = 'Glutamate_Molecules';
  molecules.frustumCulled = false;
  group.add(molecules);
  const caIons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 10, 8), ca, 40);
  caIons.name = 'Ca2_Ions';
  caIons.frustumCulled = false;
  group.add(caIons);
  const naIons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 10, 8), na, 60);
  naIons.name = 'Na_Ions';
  naIons.frustumCulled = false;
  group.add(naIons);
  disposables.push(molGeo);
  // target reseptor per molekul
  const molTarget = Array.from({ length: 5 * MOL_PER }, (_, i) => receptors[(i * 7) % receptors.length].position.clone().add(new THREE.Vector3(1.1, (rnd() - 0.5) * 0.6, (rnd() - 0.5) * 0.6)));

  let tA = -100;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pv = new THREE.Vector3(), sv = new THREE.Vector3();
  const update = (t: number) => {
    const d = t - tA;
    // kanal Ca²⁺ terbuka & menyala saat denyut tiba
    const caOpen = sm(-0.05, 0.15, d) * (1 - sm(0.9, 1.4, d));
    channels.forEach((m) => m.emissive.setRGB(0.25 * caOpen, 0.55 * caOpen, 0.6 * caOpen));
    // ion Ca²⁺ masuk (dari celah/ekstrasel → ke dalam bouton melalui kanal)
    for (let i = 0; i < 40; i++) {
      const a = chanAngles[i % chanAngles.length];
      const u = (d - 0.05 - (i >> 3) * 0.08) / 0.7;
      const vis = u > 0 && u < 1;
      pv.set(HALF_CLEFT - 1.2 + u * 6, Math.cos(a) * 9 + Math.sin(i) * 0.6 * u, Math.sin(a) * 9 + Math.cos(i * 1.7) * 0.6 * u);
      m4.compose(pv, q, sv.setScalar(vis ? 1 : 0));
      caIons.setMatrixAt(i, m4);
    }
    caIons.instanceMatrix.needsUpdate = true;
    // vesikel berlabuh: melebur ke membran (bergerak ke membran & mengempis) lalu menghilang
    vesicles.forEach((v, vi) => {
      if (!v.docked) return;
      const f = sm(v.fuseAt, v.fuseAt + 0.45, d);
      v.mesh.position.set(v.c.x - f * 1.6, v.c.y, v.c.z);
      v.mesh.scale.set(1 - 0.75 * f, 1 - 0.35 * f, 1 - 0.35 * f);
      v.mesh.visible = f < 0.98;
      if (v.snare) v.snare.scale.set(1 - 0.6 * f, 1, 1);
      // molekul: di dalam vesikel → keluar lewat pori fusi → berdifusi melintasi celah → menempel reseptor
      for (let k = 0; k < MOL_PER; k++) {
        const idx = vi * MOL_PER + k;
        const rel = sm(v.fuseAt + 0.25, v.fuseAt + 0.55 + k * 0.03, d);
        const cross = sm(v.fuseAt + 0.5 + k * 0.02, v.fuseAt + 1.2 + k * 0.04, d);
        const inside = v.mesh.position.clone().add(v.mols[k].clone().multiplyScalar(v.mesh.scale.x));
        const pore = new THREE.Vector3(HALF_CLEFT - 0.2, v.c.y + v.mols[k].y * 2, v.c.z + v.mols[k].z * 2);
        const tgt = molTarget[idx];
        pv.copy(inside).lerp(pore, rel).lerp(tgt, cross);
        // gerak Brown kecil
        pv.y += Math.sin(t * 9 + idx) * 0.12 * rel * (1 - cross * 0.8);
        pv.z += Math.cos(t * 7 + idx * 1.3) * 0.12 * rel * (1 - cross * 0.8);
        q.setFromEuler(new THREE.Euler(t * 3 + idx, t * 2, 0));
        m4.compose(pv, q, sv.setScalar(1));
        molecules.setMatrixAt(idx, m4);
      }
    });
    molecules.instanceMatrix.needsUpdate = true;
    // reseptor menyala saat glutamat menempel, lalu Na⁺ mengalir masuk
    const bind = sm(1.3, 1.8, d) * (1 - sm(3.6, 4.6, d));
    recMats.forEach((m, i) => m.emissive.setRGB(0.3 * bind * (0.6 + 0.4 * Math.sin(i)), 0.6 * bind, 0.75 * bind));
    for (let i = 0; i < 60; i++) {
      const r = receptors[i % receptors.length];
      const u = (d - 1.7 - (i / receptors.length | 0) * 0.25 - (i % 5) * 0.04) / 0.8;
      const vis = u > 0 && u < 1;
      pv.set(-HALF_CLEFT + 1.8 - u * 5.5, r.position.y + Math.sin(i * 3.1) * 0.25, r.position.z + Math.cos(i * 2.3) * 0.25);
      m4.compose(pv, q.identity(), sv.setScalar(vis ? 1 : 0));
      naIons.setMatrixAt(i, m4);
    }
    naIons.instanceMatrix.needsUpdate = true;
    psdMat.emissive?.setRGB(0.2 * bind, 0.35 * bind, 0.55 * bind);
  };
  update(0);
  return {
    group,
    setArrival: (t: number) => { tA = t; },
    update,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
