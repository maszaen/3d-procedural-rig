/**
 * Before the Rope · Adegan 01 — set film Silver Cut.
 * Gerbong barang berharga, kantong upah di meja hitung, kotak makan Murphy, batu, peti lepas, dressing dek,
 * kerikil yang bergetar oleh rel, lampu minyak gerbong, cahaya siang dari pintu, tali tiga kuda di tangan Billy,
 * jam saku yang berpindah tangan, kancing kerah Thomas, dua kantong untuk Cole, sobekan baju Murphy.
 * Semua posisi dihitung tiap frame dari waktu film (aman di-scrub maju-mundur). Angka waktu di marks.ts.
 */
import * as THREE from 'three';
import { registerFilmSet, type FilmSet, type FilmSetActors, type FilmSetWorld } from '../../filmSets';
import { EXPRESS } from '../../../sim/train';
import { EXPRESS_LAMP } from '../../../sim/trainModel';
import type { StickmanView } from '../../../sim/view';
import { CREWS, crate, lunchPail, payBag, pocketWatch, stone, watchChain } from '../props';
import { BEAT, DECK, MARK, SILVER_CUT, car, railTime } from './marks';

const smooth = (a: number, b: number, t: number) => THREE.MathUtils.smoothstep(t, a, b);
const inside = (t: number, [a, b]: readonly [number, number]) => t >= a && t < b;

function std(color: number, roughness = 0.7, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}
function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ── Dressing dek ──
function waterBarrel() {
  const g = new THREE.Group();
  const staves = std(0x8b5e34, 0.85), hoop = std(0x2d2f30, 0.5, 0.6), tin = std(0xa7a9a3, 0.35, 0.8);
  const profile = [[0.24, 0], [0.27, 0.15], [0.285, 0.36], [0.27, 0.57], [0.24, 0.72]].map(([r, y]) => new THREE.Vector2(r, y));
  add(g, new THREE.LatheGeometry(profile, 28), staves);
  for (const y of [0.06, 0.2, 0.52, 0.66]) add(g, new THREE.TorusGeometry(y < 0.36 ? 0.255 + y * 0.12 : 0.255 + (0.72 - y) * 0.12, 0.008, 6, 32).rotateX(Math.PI / 2), hoop, 0, y, 0);
  add(g, new THREE.CircleGeometry(0.235, 28).rotateX(-Math.PI / 2), std(0x3b2a1a, 0.9), 0, 0.68, 0);
  add(g, new THREE.CircleGeometry(0.22, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1d2a2c, roughness: 0.05, metalness: 0.2 }), 0, 0.64, 0);
  add(g, new THREE.CylinderGeometry(0.2, 0.2, 0.025, 28), std(0x7a5230, 0.85), 0.07, 0.735, 0.09).rotation.z = 0.04;
  const dipper = new THREE.Group();
  dipper.position.set(-0.16, 0.72, -0.05);
  dipper.rotation.z = 0.5;
  add(dipper, new THREE.CylinderGeometry(0.05, 0.045, 0.07, 18, 1, true), tin);
  add(dipper, new THREE.CylinderGeometry(0.006, 0.006, 0.32, 8).rotateZ(Math.PI / 2), tin, -0.19, 0.02, 0);
  g.add(dipper);
  return g;
}
function handTruck() {
  const g = new THREE.Group();
  const iron = std(0x30302d, 0.55, 0.5), wood = std(0x8a6038, 0.8);
  for (const s of [-1, 1]) {
    add(g, new THREE.BoxGeometry(0.035, 1.25, 0.045), wood, s * 0.2, 0.68, 0);
    add(g, new THREE.TorusGeometry(0.17, 0.025, 8, 24).rotateY(Math.PI / 2), iron, s * 0.27, 0.17, 0.05);
    for (let k = 0; k < 6; k++) add(g, new THREE.CylinderGeometry(0.01, 0.01, 0.32, 6), iron, s * 0.27, 0.17, 0.05).rotation.x = k * Math.PI / 6;
    add(g, new THREE.CylinderGeometry(0.018, 0.018, 0.1, 10).rotateZ(Math.PI / 2), iron, s * 0.25, 1.27, 0);
  }
  add(g, new THREE.CylinderGeometry(0.015, 0.015, 0.6, 10).rotateZ(Math.PI / 2), iron, 0, 0.17, 0.05);
  for (const y of [0.45, 0.8, 1.1]) add(g, new THREE.BoxGeometry(0.4, 0.03, 0.03), wood, 0, y, 0);
  add(g, new THREE.BoxGeometry(0.42, 0.02, 0.22), iron, 0, 0.06, 0.11);
  return g;
}
function ropeCoil() {
  const g = new THREE.Group();
  const rope = std(0x9a8059, 0.95);
  for (let i = 0; i < 7; i++) add(g, new THREE.TorusGeometry(0.2 - i * 0.012, 0.014, 8, 36).rotateX(Math.PI / 2), rope, (i % 2) * 0.006, 0.014 + i * 0.022, 0);
  const tail = new THREE.CatmullRomCurve3([new THREE.Vector3(0.19, 0.15, 0), new THREE.Vector3(0.3, 0.04, 0.1), new THREE.Vector3(0.52, 0.014, 0.16)]);
  add(g, new THREE.TubeGeometry(tail, 16, 0.014, 8), rope);
  return g;
}
function emptySacks() {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const s = add(g, new THREE.BoxGeometry(0.62, 0.035, 0.42, 6, 1, 4), std(i % 2 ? 0xb39a6d : 0xa38a5c, 0.95), (i % 2 - 0.5) * 0.04, 0.02 + i * 0.034, (i % 3 - 1) * 0.03);
    s.rotation.y = (i - 2) * 0.07;
    const p = s.geometry.attributes.position;
    for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) + 0.008 * Math.sin(p.getX(k) * 17 + i) * Math.cos(p.getZ(k) * 13));
    s.geometry.computeVertexNormals();
  }
  return g;
}
function pickaxe() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.018, 0.022, 0.9, 10), std(0x8d6a43, 0.8), 0, 0.45, 0);
  add(g, new THREE.CylinderGeometry(0.02, 0.008, 0.56, 10).rotateZ(Math.PI / 2), std(0x3a3c3d, 0.5, 0.6), 0, 0.88, 0).scale.set(1, 1, 0.7);
  return g;
}

/** Tali tuntun: silinder kecil berderet sepanjang kurva melengkung (instanced, satu draw per tali). */
function leadRope(parent: THREE.Object3D, segments = 26, geo: THREE.BufferGeometry = new THREE.CylinderGeometry(0.0065, 0.0065, 1, 6), mat: THREE.Material = std(0x6e5233, 0.9)) {
  const mesh = new THREE.InstancedMesh(geo, mat, segments);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  parent.add(mesh);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
  return {
    mesh,
    lay(from: THREE.Vector3, to: THREE.Vector3, sag: number) {
      const mid = from.clone().lerp(to, 0.5);
      mid.y -= sag;
      const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
      for (let i = 0; i < segments; i++) {
        curve.getPoint(i / segments, a);
        curve.getPoint((i + 1) / segments, b);
        d.copy(b).sub(a);
        const len = d.length();
        q.setFromUnitVectors(up, d.normalize());
        p.copy(a).lerp(b, 0.5);
        s.set(1, len + 0.002, 1);
        m.compose(p, q, s);
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

function buildSet(world: FilmSetWorld): FilmSet {
  const { root, train } = world;
  const set = new THREE.Group();
  set.name = 'Before the Rope · S01 set';
  root.add(set);
  train?.setExpress(true);
  const D = DECK.y;
  const v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion();

  // ── Properti dek ──
  const pail = lunchPail();
  set.add(pail.group);
  const rock = stone(31);
  rock.position.set(MARK.stone.x, 0, MARK.stone.z);
  rock.rotation.y = 0.6;
  set.add(rock);
  const loose = crate(9);
  const cratePivot = new THREE.Group(); // engsel di tepi bawah sisi barat (untuk terguling)
  set.add(cratePivot);
  cratePivot.add(loose.group);
  for (const [o, x, z, r] of [[waterBarrel(), 79.95, -138.35, 0], [handTruck(), 81.45, -126.95, Math.PI], [ropeCoil(), 81.7, -129.6, 0], [emptySacks(), 82.35, -131.9, 0.3], [pickaxe(), 79.13, -134.12, 0.4]] as const) {
    o.position.set(x, D, z);
    o.rotation.y = r;
    if (o.children.length && x === 81.45) o.rotation.x = -0.22;
    if (x === 79.13) o.rotation.z = -0.2;
    set.add(o);
  }
  const gravel: Array<{ m: THREE.Mesh; base: THREE.Vector3; phase: number }> = [];
  const pebble = std(0x8f877a, 0.9);
  for (let i = 0; i < 14; i++) {
    const r = 0.006 + ((i * 37) % 11) / 1100;
    const m = add(set, new THREE.IcosahedronGeometry(r, 1), pebble, 79.75 + ((i * 53) % 50) / 100, 1.34 + r * 0.7, -122.3 + ((i * 29) % 60) / 100);
    m.scale.y = 0.7;
    gravel.push({ m, base: m.position.clone(), phase: i * 1.7 });
  }

  // ── Jam saku Billy + rantai, kilau ──
  const watch = pocketWatch();
  const holder = new THREE.Group(); // +Z menghadap mata pemegang; muka jam (+Y lokal jam) diputar ke +Z
  holder.name = 'Billy · pocket watch';
  watch.group.name = 'Billy · pocket watch (body)';
  watch.group.rotation.x = Math.PI / 2;
  holder.add(watch.group);
  set.add(holder);
  const chain = watchChain();
  set.add(chain.group);
  const flareTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!, gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(255,245,215,0.75)'); gr.addColorStop(0.4, 'rgba(255,225,160,0.14)'); gr.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(255,250,230,0.55)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, 64); g.lineTo(128, 64); g.moveTo(64, 0); g.lineTo(64, 128); g.stroke();
    return new THREE.CanvasTexture(c);
  })();
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  flare.scale.setScalar(0.22);
  set.add(flare);

  // ── Tali tiga kuda ──
  const ropes = ['bay', 'paint', 'spare'].map(() => leadRope(set));

  // ── Sobekan baju Murphy dan kancing kerah Thomas ──
  const shirt = std(0xb88a52, 0.9);
  shirt.side = THREE.DoubleSide;
  const hem = leadRope(set, 14, new THREE.BoxGeometry(0.075, 1, 0.006), shirt);
  const scrap = add(set, new THREE.BoxGeometry(0.09, 0.006, 0.07), shirt);
  const button = add(set, new THREE.CylinderGeometry(0.006, 0.006, 0.004, 12), std(0xc39545, 0.3, 0.9));

  // ── Gerbong: kantong upah, lampu minyak, cahaya siang lewat pintu ──
  const body = root.getObjectByName('Copper Valley No. 27 · express');
  const car4 = new THREE.Group();
  car4.name = 'Express car · payroll';
  (body ?? set).add(car4);
  const { table } = EXPRESS;
  const bags = CREWS.map((crew, i) => {
    const bag = payBag(crew, i + 1);
    bag.position.set(table.u + table.w / 2 - 0.105, table.top, -0.25 + i * 0.3);
    bag.rotation.y = Math.PI / 2 + (i % 2 ? 0.08 : -0.06);
    car4.add(bag);
    return bag;
  });
  const lamp = new THREE.PointLight(0xffb565, 3.2, 6.5, 1.6);
  lamp.position.set(EXPRESS_LAMP.x, EXPRESS_LAMP.y - 0.05, EXPRESS_LAMP.z);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(512, 512);
  lamp.shadow.bias = -0.002;
  car4.add(lamp);
  // Pintu menghadap barat: siang memantul dari papan dek yang tersinari masuk ke gerbong.
  const day = new THREE.SpotLight(0xfff0d8, 0, 9, 0.62, 0.55, 1.4);
  const [ox, oz] = car(3.2, 0.0), [ix, iz] = car(-1.2, 0.4);
  day.position.set(ox, 2.35, oz);
  day.target.position.set(ix, 2.7, iz);
  day.castShadow = true;
  day.shadow.mapSize.set(1024, 1024);
  day.shadow.bias = -0.0015;
  set.add(day, day.target);
  // Dua kantong yang dibawa Cole kabur.
  const stolen = [payBag('MILL', 21), payBag('TRACK', 22)];
  stolen.forEach(s => { s.scale.setScalar(0.92); set.add(s); });

  const hand = (view: StickmanView, i: 0 | 1, out: THREE.Vector3) => view.hands[i].getWorldPosition(out);
  const head = (view: StickmanView, out: THREE.Vector3) => view.headGroup.getWorldPosition(out);
  const chest = (view: StickmanView, out: THREE.Vector3) => view.torsoCyl.getWorldPosition(out);

  function placeWatch(t: number, cast: FilmSetActors) {
    const billy = cast.actors.get('billy')?.view, murphy = cast.actors.get('murphy')?.view;
    if (!billy) return;
    const tick = Math.floor(12 + t);
    watch.setTime(10, 40, tick % 60);
    let where: 'hand' | 'vest' | 'pocket' | 'murphyCollar' | 'murphyHand' = 'pocket';
    let open = 0;
    if (inside(t, BEAT.watch1)) { where = 'hand'; open = smooth(BEAT.watch1[0] + 0.25, BEAT.watch1[0] + 0.55, t) * (1 - smooth(BEAT.watch1[1] - 0.45, BEAT.watch1[1] - 0.2, t)); }
    else if (inside(t, BEAT.watch2)) { where = 'hand'; open = smooth(BEAT.watch2[0] + 0.25, BEAT.watch2[0] + 0.55, t) * (1 - smooth(BEAT.watch2[1] - 0.4, BEAT.watch2[1] - 0.15, t)); }
    else if (inside(t, BEAT.watchGlint)) { where = 'hand'; open = smooth(BEAT.watchGlint[0] + 0.2, BEAT.watchGlint[0] + 0.5, t) * (1 - smooth(BEAT.watchGlint[1] - 0.4, BEAT.watchGlint[1] - 0.15, t)); }
    else if (inside(t, BEAT.watch3)) { where = 'hand'; open = smooth(BEAT.watch3[0] + 0.2, BEAT.watch3[0] + 0.5, t); }
    else if (t >= BEAT.watch3[1] && t < BEAT.watchSlide) { where = 'vest'; open = 1; }
    else if (t >= BEAT.watchSlide && t < BEAT.watchOut + 0.35) { where = murphy ? 'murphyCollar' : 'pocket'; open = 1; }
    else if (t >= BEAT.watchOut + 0.35 && t < BEAT.watchBack + 0.25) { where = murphy ? 'murphyHand' : 'pocket'; open = 1; }
    else if (t >= BEAT.watchBack + 0.25 && t < BEAT.watchClosed + 0.9) { where = 'hand'; open = 1 - smooth(BEAT.watchClosed - 0.2, BEAT.watchClosed + 0.1, t); }
    watch.open(open);
    holder.visible = where !== 'pocket';
    chain.group.visible = where === 'hand' || where === 'vest';
    if (where === 'hand') {
      hand(billy, 1, v);
      head(billy, w);
      holder.position.copy(v).add(w.clone().sub(v).multiplyScalar(0.06));
      holder.position.y += 0.02;
      holder.lookAt(w);
    } else if (where === 'vest') {
      // Disumpal ke kantong rompi kiri dalam keadaan terbuka: separuh tutup menyembul.
      billy.torsoCyl.getWorldQuaternion(q);
      chest(billy, v);
      holder.position.copy(v).add(new THREE.Vector3(0.07, -0.02, 0.13).applyQuaternion(q));
      holder.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, 0, 0.5)));
    } else if (where === 'murphyCollar' && murphy) {
      // Meluncur dari rompi Billy saat ia membungkuk, masuk ke kerah Murphy.
      murphy.headGroup.getWorldQuaternion(q);
      head(murphy, w);
      chest(billy, v);
      v.add(new THREE.Vector3(0.07, -0.02, 0.13).applyQuaternion(billy.torsoCyl.getWorldQuaternion(new THREE.Quaternion())));
      const target = w.clone().add(new THREE.Vector3(0, -0.2, 0.05).applyQuaternion(q));
      holder.position.copy(v).lerp(target, smooth(BEAT.watchSlide, BEAT.watchSlide + 0.45, t));
      holder.quaternion.copy(q);
    } else if (where === 'murphyHand' && murphy) {
      hand(murphy, 1, v);
      head(murphy, w);
      holder.position.copy(v).add(w.clone().sub(v).multiplyScalar(0.06));
      holder.lookAt(w);
    }
    holder.updateMatrixWorld(true);
    if (chain.group.visible) {
      watch.bow.getWorldPosition(v);
      billy.torsoCyl.getWorldQuaternion(q);
      chest(billy, w).add(new THREE.Vector3(-0.02, 0.06, 0.13).applyQuaternion(q));
      chain.lay(v, w, where === 'vest' ? 0.02 : 0.06);
    }
    // Kilau: sesaat ketika tutup dimiringkan ke arah timur (mata kuda, lalu Murphy).
    const glint = Math.max(
      smooth(54.35, 54.6, t) * (1 - smooth(54.7, 55.0, t)),
      smooth(82.35, 82.6, t) * (1 - smooth(82.75, 83.15, t)) * 0.8,
      smooth(83.4, 83.6, t) * (1 - smooth(83.7, 84.0, t)) * 0.45);
    flare.visible = glint > 0.01 && holder.visible;
    if (flare.visible) {
      watch.glint.getWorldPosition(flare.position);
      flare.material.opacity = glint;
      flare.scale.setScalar(0.12 + 0.2 * glint);
    }
  }

  function placePail(t: number, cast: FilmSetActors) {
    const murphy = cast.actors.get('murphy')?.view;
    const edge = new THREE.Vector3(MARK.pail.x, D, MARK.pail.z);
    let damage = 0;
    pail.group.rotation.set(0, -Math.PI / 2, 0);
    const carried = (t < BEAT.pailDown) || (t >= BEAT.greet[0] - 0.45 && t < BEAT.pailEdge);
    if (carried && murphy) {
      hand(murphy, 1, v);
      // Gagang di genggaman: kotak tergantung di bawah kepalan.
      pail.group.position.set(v.x, v.y - 0.14, v.z);
      pail.group.rotation.set(0, -Math.PI / 2 + 0.15 * Math.sin(t * 2.1), 0.05 * Math.sin(t * 3.3));
    } else if (t < BEAT.bump + 0.65) {
      pail.group.position.copy(edge);
    } else {
      // Tersenggol tubuh Murphy, jatuh dari tepi dek, menghantam batu, terguling sekali.
      const k = smooth(BEAT.bump + 0.65, BEAT.pailHit, t);
      const land = new THREE.Vector3(MARK.stone.x - 0.05, 0.12, MARK.stone.z + 0.1);
      pail.group.position.lerpVectors(edge, land, k);
      pail.group.position.y += Math.sin(k * Math.PI) * 0.06 - (k > 0.99 ? 0 : 0);
      const roll = smooth(BEAT.pailHit, BEAT.pailHit + 0.5, t);
      pail.group.rotation.set(0.15 + 0.5 * k, -Math.PI / 2 + 0.6 * roll, -1.25 * k + 0.25 * roll);
      if (t >= BEAT.pailHit) {
        pail.group.position.y = 0.11 - 0.06 * roll;
        pail.group.position.x -= 0.25 * roll;
        damage = 1;
      }
    }
    pail.damage(damage);
    pail.open(0);
  }

  function placeCrate(t: number, cast: FilmSetActors) {
    const ellis = cast.actors.get('ellis')?.view;
    loose.group.position.set(0, 0, 0);
    loose.group.rotation.set(0, 0, 0);
    // Pivot di tepi bawah sisi barat peti; peti ditaruh menghadap timur-barat.
    const rest = new THREE.Vector3(MARK.looseCrate.x - loose.D / 2, D, MARK.looseCrate.z);
    loose.group.position.set(loose.D / 2, 0, 0);
    loose.group.rotation.y = Math.PI / 2;
    cratePivot.rotation.set(0, 0, 0);
    if (t < 53.1) {
      // Belum diangkat: bertumpuk di samping deret peti selatan.
      cratePivot.position.set(79.1 - loose.D / 2, D, -127.35);
    } else if (t < BEAT.crateDown && ellis) {
      hand(ellis, 0, v);
      hand(ellis, 1, w);
      v.add(w).multiplyScalar(0.5);
      cratePivot.position.set(v.x - loose.D / 2, v.y - loose.H * 0.55, v.z);
      cratePivot.rotation.y = 0.05 * Math.sin(t * 2);
    } else if (t < BEAT.bump) {
      cratePivot.position.copy(rest);
    } else {
      // Disenggol Don: terguling ke barat, menjepit ujung baju Murphy di tepi dek.
      const tip = smooth(BEAT.bump, BEAT.fall + 0.45, t);
      const lift = smooth(BEAT.lift[0], BEAT.lift[1], t) * (1 - smooth(BEAT.lift[1] + 0.3, BEAT.lift[1] + 1.0, t));
      cratePivot.position.copy(rest);
      cratePivot.position.x -= 0.5 * tip;
      cratePivot.rotation.z = (Math.PI / 2) * tip - 0.6 * lift;
      cratePivot.position.y = D + 0.08 * lift;
    }
  }

  function placeLeads(t: number, cast: FilmSetActors) {
    const billy = cast.actors.get('billy')?.view;
    const held = t < BEAT.shot + 0.55;
    ropes.forEach(r => (r.mesh.visible = !!billy && held));
    if (!billy || !held) return;
    hand(billy, 0, v);
    ['bay', 'paint', 'spare'].forEach((id, i) => {
      const horse = cast.horses.get(id)?.model;
      if (!horse) { ropes[i].mesh.visible = false; return; }
      const ring = horse.headGroup.localToWorld(new THREE.Vector3(0.05, -0.06, 0.25));
      const span = v.distanceTo(ring);
      ropes[i].lay(v.clone(), ring, Math.max(0.03, 0.42 - span * 0.12));
    });
  }

  function placeHem(t: number, cast: FilmSetActors) {
    const murphy = cast.actors.get('murphy')?.view;
    const pinned = t >= BEAT.fall + 0.4 && t < BEAT.tear;
    hem.mesh.visible = !!murphy && pinned;
    scrap.visible = t >= BEAT.tear;
    // Ujung baju terjepit di bawah peti yang rebah di tepi dek.
    const anchor = new THREE.Vector3(cratePivot.position.x - 0.12, D + 0.004, cratePivot.position.z + 0.05);
    scrap.position.copy(anchor);
    if (!hem.mesh.visible || !murphy) return;
    murphy.pelvisCap.getWorldPosition(v);
    v.y -= 0.06;
    hem.lay(v.clone(), anchor, 0.05);
  }

  function placeButton(t: number, cast: FilmSetActors) {
    const thomas = cast.actors.get('thomas')?.view;
    button.visible = !!thomas && t >= 71.9 && t < 73.9;
    if (!button.visible || !thomas) return;
    head(thomas, w);
    const fallen = new THREE.Vector3(w.x + 0.15, 2.4 + 0.004, w.z + 0.05); // jatuh ke daun meja
    const from = w.clone().add(new THREE.Vector3(0.08, -0.22, 0));
    if (t < 72.9) {
      const k = smooth(71.9, 72.25, t);
      button.position.lerpVectors(from, fallen, k);
      button.position.y += Math.sin(k * Math.PI) * 0.04;
    } else {
      hand(thomas, 1, v);
      button.position.lerpVectors(fallen, v, smooth(72.9, 73.3, t));
    }
  }

  function placeStolen(t: number, cast: FilmSetActors) {
    const cole = cast.actors.get('cole')?.view;
    stolen.forEach((s, i) => {
      s.visible = !!cole && t >= 88.0;
      if (!s.visible || !cole) return;
      hand(cole, i as 0 | 1, v);
      s.position.set(v.x, v.y - 0.27, v.z);
    });
    // Kantong yang dibawa Cole hilang dari meja.
    bags[2].visible = bags[5].visible = t < 88.0;
  }

  function horses(t: number, cast: FilmSetActors) {
    // Telinga berputar ke arah dengung rel, lalu ke arah peluit.
    ['bay', 'paint', 'spare'].forEach((id, i) => {
      const m = cast.horses.get(id)?.model;
      if (!m) return;
      const turn = smooth(9.4 + i * 0.2, 9.9 + i * 0.2, t) * (1 - smooth(12.5, 13.5, t)) + smooth(BEAT.whistle, BEAT.whistle + 0.3, t) * (1 - smooth(47, 48, t));
      m.earLeftGroup.rotation.z += turn * 0.5;
      m.earRightGroup.rotation.z -= turn * 0.32;
    });
  }

  return {
    update(t, cast) {
      set.visible = car4.visible = true;
      train?.setExpress(true);
      const frame = train?.expressFrame;
      if (frame) frame.door = smooth(BEAT.doorOpen, BEAT.doorOpen + 0.7, t) * (1 - 0.5 * smooth(BEAT.doorHalf, BEAT.doorHalf + 0.6, t));
      day.intensity = 9 * (frame?.door ?? 0);
      const hum = t < BEAT.trainStop ? 0.25 + 0.75 * smooth(18, BEAT.trainStop - 2, t) : 0;
      for (const g of gravel) {
        g.m.position.set(g.base.x + hum * 0.0012 * Math.sin(t * 71 + g.phase), g.base.y + hum * 0.0009 * Math.abs(Math.sin(t * 53 + g.phase * 1.3)), g.base.z + hum * 0.0012 * Math.cos(t * 67 + g.phase));
      }
      lamp.intensity = 3.2 * (0.96 + 0.03 * Math.sin(t * 9.1) + 0.015 * Math.sin(t * 23.7));
      placeWatch(t, cast);
      placePail(t, cast);
      placeCrate(t, cast);
      placeLeads(t, cast);
      placeHem(t, cast);
      placeButton(t, cast);
      placeStolen(t, cast);
      horses(t, cast);
    },
    hide() {
      set.visible = car4.visible = false;
      train?.setExpress(false);
      set.removeFromParent();
      car4.removeFromParent();
    },
  };
}

registerFilmSet(SILVER_CUT, { worldTime: railTime, build: buildSet });
