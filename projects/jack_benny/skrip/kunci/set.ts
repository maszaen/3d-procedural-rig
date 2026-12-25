/** Kunci · benda dan gambar tiap frame. */
import * as T from 'three';
import { crate } from 'rigmo/assets/handProps';
import { henModel } from 'rigmo/assets/hen';
import { JAIL, jailWagon } from 'rigmo/assets/jailWagon';
import { splat, wig } from 'rigmo/assets/slapstick';
import { Toy, toon } from 'rigmo/assets/toy';
import { registerStage } from 'rigmo/sim/acting/show';
import { registerFilmSet, type FilmSet, type FilmSetActors, type FilmSetWorld } from 'rigmo/studio/filmSets';
import './a_buka';
import { snore } from './a_buka';
import './b_tangan';
import { hair } from './c_karet';
import { keyLife, keyToss } from './d_jagung';
import { eggLife, eggSpot, lastEgg } from './e_telur';
import { door, lock, shade } from './f_bebas';
import { keyThrow, muck } from './g_kejar';
import { iris } from './h_tutup';
import './sela';
import { GLINTS, glint } from './judul';
import { actHorse } from './kuda';
import { buildPasar } from './pasar';
import { NEST, ORIGIN, bursts, hen, jack, keyHang, lens, onWagon, people, props, ropes, show, v, worn, type Place } from './panggung';

export const ID = 'jb_01_kunci';
const FPS = 24;
snore(6, show.length + 40);
for (const h of [...Object.values(people), hen]) h.prepare(-24, show.length + 2);

function bigKey() {
  const gold = toon(0xf2b632), t = new Toy(0.0045);
  t.ring(gold, [0, 0, 0], 0.052, 0.009).ring(gold, [0, -0.098, 0], 0.036, 0.013, [0, Math.PI / 2, 0]).rod(gold, [0, -0.13, 0], [0, -0.3, 0], 0.013);
  t.box(gold, [0, -0.268, 0.03], [0.018, 0.022, 0.05], 0.003).box(gold, [0, -0.293, 0.026], [0.018, 0.018, 0.042], 0.003);
  return t.done();
}
function nestBox() {
  const g = new T.Group(), c = crate(3).group, straw = toon(0xe3b95a), t = new Toy(0.003);
  c.scale.set(0.78, 1, 0.92); g.add(c);
  for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 0.13 + 0.06 * ((i * 7) % 5) / 5; t.rod(straw, [Math.cos(a) * r, 0.45 + 0.02 * (i % 3), Math.sin(a) * r], [Math.cos(a + 0.9) * (r + 0.05), 0.465 + 0.018 * ((i * 3) % 4), Math.sin(a + 0.9) * (r + 0.05)], 0.006, 0.004, 6); }
  g.add(t.done());
  return g;
}

const DEG = Math.PI / 180, UP = new T.Vector3(0, 1, 0);
function put(o: T.Object3D, at: Place | null) {
  o.visible = !!at;
  if (!at) return;
  o.position.copy(at.p);
  if (at.q) o.quaternion.copy(at.q); else if (at.e) o.rotation.set(...at.e); else o.rotation.set(0, 0, 0);
  if (Array.isArray(at.s)) o.scale.set(...at.s); else o.scale.setScalar(at.s ?? 1);
}
/** Karet: tabung yang dibentuk ulang tiap frame, menipis saat diregang. */
function band() {
  const N = 26, M = 8, g = new T.BufferGeometry(), pos = new Float32Array((N + 1) * (M + 1) * 3), nor = new Float32Array(pos.length), idx: number[] = [];
  for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const a = i * (M + 1) + k; idx.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setIndex(idx);
  const mesh = new T.Mesh(g, toon(0xc23b2c, { side: T.DoubleSide })); mesh.frustumCulled = false; mesh.castShadow = true;
  const shape = (a: T.Vector3, b: T.Vector3, sag: number, wave: number, t: number, thick: number) => {
    const dir = b.clone().sub(a), len = dir.length(), side = dir.clone().cross(UP).normalize(); if (side.lengthSq() < 0.5) side.set(1, 0, 0);
    const r = thick / Math.sqrt(Math.max(0.6, len * 0.8)), p: T.Vector3[] = [];
    for (let i = 0; i <= N; i++) { const u = i / N; p.push(a.clone().addScaledVector(dir, u).addScaledVector(UP, -sag * 4 * u * (1 - u) + wave * Math.sin(u * 15 + t * 1.7) * Math.sin(Math.PI * u)).addScaledVector(side, wave * 0.7 * Math.cos(u * 11 + t * 1.3) * Math.sin(Math.PI * u))); }
    for (let i = 0; i <= N; i++) {
      const d = p[Math.min(N, i + 1)].clone().sub(p[Math.max(0, i - 1)]).normalize(), n1 = d.clone().cross(Math.abs(d.y) > 0.95 ? new T.Vector3(1, 0, 0) : UP).normalize(), n2 = d.clone().cross(n1);
      for (let k = 0; k <= M; k++) { const c = Math.cos((k / M) * Math.PI * 2), q = Math.sin((k / M) * Math.PI * 2), o = (i * (M + 1) + k) * 3, nx = n1.x * c + n2.x * q, ny = n1.y * c + n2.y * q, nz = n1.z * c + n2.z * q; pos[o] = p[i].x + nx * r; pos[o + 1] = p[i].y + ny * r; pos[o + 2] = p[i].z + nz * r; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; }
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  };
  return { mesh, shape };
}
/** Suspender yang masih terpasang di badan Benny. */
function straps() {
  const t = new Toy(0.003), m = toon(0xc23b2c), b = toon(0xf2b632);
  for (const s of [-1, 1]) t.box(m, [s * 0.06, 0.02, 0.127], [0.028, 0.39, 0.012], 0.004, [0, 0, s * 0.06]).box(b, [s * 0.071, -0.14, 0.134], [0.034, 0.03, 0.01], 0.004).tube(m, [[s * 0.05, 0.2, 0.12], [s * 0.055, 0.225, 0.03], [s * 0.04, 0.2, -0.09], [-s * 0.05, -0.12, -0.118]], 0.0105);
  return t.done();
}

/** Sinar di belakang benda ajaib, selalu menghadap kamera. */
function rays() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d')!; g.translate(256, 256);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, w = 0.11, r = i % 2 ? 252 : 200, q = g.createRadialGradient(0, 0, 20, 0, 0, r); q.addColorStop(0, 'rgba(255,240,170,0.95)'); q.addColorStop(1, 'rgba(255,214,90,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - w) * r, Math.sin(a - w) * r); g.lineTo(Math.cos(a + w) * r, Math.sin(a + w) * r); g.fill(); }
  const q = g.createRadialGradient(0, 0, 0, 0, 0, 130); q.addColorStop(0, 'rgba(255,236,170,0.42)'); q.addColorStop(0.4, 'rgba(255,226,130,0.3)'); q.addColorStop(1, 'rgba(255,220,110,0)'); g.fillStyle = q; g.fillRect(-256, -256, 512, 512);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  return new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
}

/** Benda di depan lensa: letaknya dihitung ulang tepat sebelum digambar, dari kamera mana pun yang sedang dipakai. */
function lensThing(o: T.Object3D) {
  const at = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s = new T.Vector3();
  o.visible = false; o.updateMatrixWorld(true);
  o.traverse((c) => {
    if (!(c instanceof T.Mesh)) return;
    const rel = c.matrixWorld.clone();
    c.frustumCulled = c.castShadow = c.receiveShadow = false; c.renderOrder = 900; c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false;
    c.onBeforeRender = (_r, _s, cam) => { c.matrixWorld.multiplyMatrices(cam.matrixWorld, at).multiply(rel); };
  });
  return { o, put(p: Place | null) { o.visible = !!p; if (p) at.compose(p.p, q.setFromEuler(e.set(...(p.e ?? [0, 0, 0]))), Array.isArray(p.s) ? s.set(...p.s) : s.setScalar(p.s ?? 1)); } };
}
/** Lingkaran penutup film bisu: layar hitam dengan lubang yang mengecil ke kunci. Digambar sejauh kuncinya, supaya tepinya setajam
 *  kunci itu dan kabut di kejauhan tidak membayang di hitamnya. */
function irisOut(focus: T.Vector3) {
  const D = 0.2, m = new T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>(new T.RingGeometry(1, 4000, 72, 1), new T.MeshBasicMaterial({ color: 0x000000, toneMapped: false, side: T.DoubleSide, depthFunc: T.AlwaysDepth, depthWrite: true, transparent: true, fog: false })), p = new T.Vector3(), at = new T.Matrix4(), s = new T.Vector3(), q = new T.Quaternion();
  const open: T.BufferGeometry = m.geometry, shut: T.BufferGeometry = new T.CircleGeometry(3, 24);
  let r = 1;
  m.visible = false; m.frustumCulled = false; m.renderOrder = 999; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
  m.onBeforeRender = (_r, _s, cam) => { p.copy(focus).applyMatrix4(cam.matrixWorldInverse); const k = (r * -p.z) / D; m.matrixWorld.multiplyMatrices(cam.matrixWorld, at.compose(p, q, s.set(k, k, 1))); };
  return { m, set(radius: number) { m.visible = radius < 0.4; const closed = radius < 8e-4; m.geometry = closed ? shut : open; r = closed ? 1 : radius; } };
}

export function build(world: FilmSetWorld): FilmSet {
  const set = new T.Group();
  set.name = 'Jack & Benny · Kunci';
  world.scene.add(set);
  const wagon = jailWagon(), key = bigKey(), bird = henModel(), nest = nestBox(), bump = new T.Group();
  wagon.group.matrixAutoUpdate = false;
  set.add(wagon.group, bird.root, bursts.group);
  nest.position.set(NEST[0], NEST[1] - 0.46, NEST[2]);
  wagon.group.add(nest);
  set.add(key);
  // Benjol: gundukan sewarna kulit yang memerah ke ujungnya. Yang kedua muncul setelah kepalanya kena atap.
  const lump = (r: number) => { const t = new Toy(0.0035); t.ball(toon(0xdca681), [0, 0, 0], [r, r * 0.62, r], undefined, 28).ball(toon(0xe19072), [0, r * 0.4, 0], [r * 0.72, r * 0.6, r * 0.72], undefined, 26).ball(toon(0xe4705c), [0, r * 0.82, 0], [r * 0.4, r * 0.34, r * 0.4], undefined, 22).ball(toon(0xffd9cc), [r * 0.16, r * 1.02, r * 0.16], [r * 0.1, r * 0.07, r * 0.1], undefined, 12); return t.done(); };
  const bump2 = lump(0.036); bump.add(lump(0.046));
  const loose = props.map((q) => { const o = q.make(); o.visible = false; set.add(o); return { o, at: q.at }; });
  const onHead = worn.map((q) => ({ ...q, o: null as T.Object3D | null }));
  const bands = ropes.map((r) => { const b = band(); set.add(b.mesh); return { ...b, r }; });
  const stains = muck.filter((m) => m.r > 0).map((m, i) => { const o = splat(m.color, m.r, i + 11), y = m.at[1] + JAIL.floor; o.position.set(m.at[0], y, m.at[2]); o.visible = false; wagon.group.add(o); return { o, t: m.t, y }; });
  const cloak = new T.Mesh(new T.BoxGeometry(9, 0.1, 6), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); cloak.castShadow = true; cloak.visible = false; set.add(cloak);
  const mane = wig(); mane.visible = false;
  const bigEgg = lastEgg(), shine = rays(), glow = new T.PointLight(0xffd884, 0, 4, 1.4);
  set.add(bigEgg.group, shine, glow);
  const kq = new T.Quaternion(), ke = new T.Euler();
  const onCam = lens.map((q) => { const l = lensThing(q.make()); set.add(l.o); return { l, at: q.at }; }), ring = irisOut(key.position); set.add(ring.m);
  const spark = glint(), flash = glint(); spark.visible = flash.visible = false; set.add(spark, flash);
  /** Menghadap kamera film, sedikit di depan bendanya. */
  const twinkle = (o: T.Object3D, p: T.Vector3, a: number, size: number, t: number) => { o.visible = a >= 0 && a < 11; if (!o.visible) return; const c = show.camera(t), eye = v(...c.eye).add(v(...ORIGIN)), d = eye.sub(p).normalize(); o.position.copy(p).addScaledVector(d, 0.09); o.lookAt(o.position.clone().add(d)); o.rotateZ(a * 0.14); o.scale.setScalar(Math.max(1e-3, size * Math.sin((a / 11) * Math.PI))); };
  const pasar = buildPasar(set);
  const strap = straps(), off = show.marks.get('karet lepas') ?? 1e9;
  return {
    update(sec: number, cast: FilmSetActors) {
      const t = Math.min(show.script(sec * FPS), show.length - 0.001), shot = show.shotAt(t);
      wagon.group.matrix.copy(onWagon(t));
      wagon.group.matrixWorldNeedsUpdate = true;
      wagon.near.visible = !!shot.near;
      for (const [id, h] of Object.entries(people)) { const a = cast.actors.get(id); if (!a) continue; const away = h.body.ch.x.goal(t) > 30; a.view.group.visible = !away; if (!away) h.draw(t, a.view, a.wardrobe); }
      hen.draw(t, bird);
      bird.root.visible = hen.body.ch.x.goal(t) < 30;
      pasar(t);
      // Kunci: di pinggang, di paruh, di perut, di telur, lalu di tangan Jack.
      key.visible = !(t >= keyLife.gone && t < eggLife.open);
      key.scale.setScalar(1);
      if (t < keyLife.beak) {
        const k = keyHang(t), m = onWagon(t);
        key.position.copy(k.at).applyMatrix4(m);
        key.quaternion.setFromRotationMatrix(m).multiply(kq.setFromEuler(ke.set(k.turn * DEG, 0, k.pull * DEG)));
      } else if (t < keyLife.gone) {
        const toss = keyToss(t);
        bird.root.updateMatrixWorld(true);
        bird.head.localToWorld(key.position.set(0, -0.004, 0.1));
        if (toss) {
          // Melayang di atas paruh, berputar di titik tengahnya, lalu masuk dengan gigi kunci lebih dulu.
          key.quaternion.setFromEuler(ke.set(0, 0.5, toss.turn)); key.scale.setScalar(toss.size);
          key.position.add(v(0, toss.up, 0)).add(v(0, 0.15 * toss.size, 0).applyQuaternion(key.quaternion));
        } else key.quaternion.setFromEuler(ke.set(0.2 * Math.sin(t * 0.5), 0.5, 0));
      } else if (t < eggLife.take) {
        key.position.copy(eggSpot(t)).add(v(0, 0.2 + 0.05 * Math.min(1, (t - eggLife.open) / 8), 0));
        key.quaternion.setFromEuler(ke.set(0, t * 0.12, 0));
      } else if (keyThrow.path && t >= keyThrow.land) {
        const k = keyHang(t), m = onWagon(t);
        key.position.copy(k.at).applyMatrix4(m);
        key.quaternion.setFromRotationMatrix(m).multiply(kq.setFromEuler(ke.set(k.turn * DEG, 0, k.pull * DEG)));
      } else if (keyThrow.path && t >= keyThrow.from) {
        key.position.copy(keyThrow.path(t)); key.scale.setScalar(1 + 1.5 * Math.sin(Math.PI * Math.min(1, (t - keyThrow.from) / (keyThrow.land - keyThrow.from))));
        key.quaternion.setFromEuler(ke.set((t - keyThrow.from) * 0.55, 0.4, (t - keyThrow.from) * 0.2));
      } else if ((t >= lock.insert - 9 && t < lock.drop) || (t >= lock.back && t < keyThrow.from - 8)) {
        // Di lubang gembok: menempel, lalu diputar.
        const again = t >= lock.back, turnAt = again ? lock.back + 8 : lock.open - 3, u = Math.min(1, Math.max(0, (t - turnAt) / 3));
        key.position.set(JAIL.lock[0] - 0.33 + 0.06 * Math.min(1, Math.max(0, (t - (again ? lock.back : lock.insert - 3)) / 3)), JAIL.lock[1] - 0.01, JAIL.lock[2] - 0.02).applyMatrix4(onWagon(t));
        key.quaternion.setFromEuler(ke.set(u * 1.6, 0, Math.PI / 2)).premultiply(kq.setFromEuler(new T.Euler(0, 0, 0)));
      } else {
        key.position.copy(jack.part('R', t)).add(v(0, 0.05, 0));
        key.quaternion.setFromEuler(ke.set(0, 0.6 + 0.2 * Math.sin(t * 0.2), Math.PI));
      }
      wagon.door.rotation.y = -door.at(t) * DEG;
      for (const m of stains) { m.o.visible = t >= m.t && !!shot.near; if (m.o.visible) { const a = t - m.t; m.o.scale.set(Math.min(1, 0.45 + a / 3), Math.min(1.25, 0.4 + a / 3 + a * 0.002), 1); m.o.position.y = m.y - 0.0016 * Math.min(a, 160); } }
      // Bayangan gerombolan merayap dari kaki ke muka: penghalang matahari yang tidak terlihat.
      const cover = Math.min(1, Math.max(0, (t - shade.from) / (shade.full - shade.from)));
      cloak.visible = t >= shade.from && t < shade.to;
      cloak.position.set(ORIGIN[0] - 1.2 - 0.0, 3.0, ORIGIN[2] + 9.2 - 6.4 * cover);
      // Wig Rosa pindah ke Dusty.
      const dusty = cast.horses?.get('dusty')?.model;
      if (dusty) { if (mane.parent !== dusty.headGroup) { dusty.headGroup.add(mane); mane.position.set(0, 0.3, -0.02); mane.scale.setScalar(1.05); mane.rotation.set(0.5, 0, 0); } mane.visible = t >= hair.horse; actHorse(dusty, t); }
      twinkle(spark, key.position.clone().add(v(0, -0.02, 0)), t - (GLINTS.filter((g) => g <= t).pop() ?? 1e9), 0.17, t);
      twinkle(flash, jack.part('head', t, [-0.06, 0.06, 0.2]), t - (show.marks.get('kilau') ?? 1e9), 0.2, t);
      bigEgg.set(t);
      const lit = Math.min(1, Math.max(0, (t - eggLife.open) / 5)) * (1 - Math.min(1, Math.max(0, (t - eggLife.take - 26) / 8)));
      shine.visible = lit > 0.01; shine.position.copy(key.position).add(v(0, -0.12, -0.06)); shine.scale.setScalar(1.15 * lit * (1 + 0.06 * Math.sin(t * 0.6))); shine.material.rotation = t * 0.03;
      glow.position.copy(key.position).add(v(0.05, 0, 0.25)); glow.intensity = 0.7 * lit;
      // Benjol di kening Jack, mengangkat topinya.
      const jv = cast.actors.get('jack')?.view, b0 = show.marks.get('benjol') ?? 1e9, grow = t < b0 ? 0 : Math.min(1.25, (t - b0) / 3) * (t < b0 + 5 ? 1 : 0.8);
      if (jv) {
        if (bump.parent !== jv.headGroup) { jv.headGroup.add(bump); bump.position.set(-0.055, 0.085, 0.148); bump.rotation.set(1.0, 0, 0.3); }
        bump.visible = grow > 0; bump.scale.setScalar(Math.max(0.01, grow));
        const b1 = show.marks.get('benjol 2') ?? 1e9, more = t < b1 ? 0 : Math.min(1.3, (t - b1) / 3) * (t < b1 + 5 ? 1 : 0.77);
        if (bump2.parent !== jv.headGroup) { jv.headGroup.add(bump2); bump2.position.set(0.052, 0.094, 0.14); bump2.rotation.set(0.95, 0, -0.34); }
        bump2.visible = more > 0; bump2.scale.setScalar(Math.max(0.01, more));
        const hat = jv.headGroup.getObjectByName('Hat');
        // Hanya saat Jack digambar: letak topinya baru dikembalikan oleh gambarnya sendiri, kalau tidak topinya naik terus.
        if (hat && grow > 0 && jv.group.visible) { hat.position.y += 0.03 * grow; hat.rotation.x -= 0.2 * grow; }
        if (hat) hat.visible = !(t >= hair.land && t < hair.off);
      }
      for (const p of loose) put(p.o, p.at(t));
      for (const c of onCam) c.l.put(c.at(t));
      { const u = (a: number, b: number) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); }; ring.set(t < iris.from ? 1 : t < iris.shut ? 0.15 + (0.03 - 0.15) * u(iris.from, iris.hold) + 0.0012 * Math.sin((t - iris.hold) * 0.8) : 0.03 * (1 - u(iris.shut, iris.black))); }
      for (const w of onHead) {
        const head = cast.actors.get(w.who)?.view.headGroup;
        if (!head) continue;
        if (!w.o || w.o.parent !== head) { w.o ??= w.make(); head.add(w.o); }
        put(w.o, w.at(t));
      }
      for (const b of bands) { b.mesh.visible = t >= b.r.t0 && t < b.r.t1; if (b.mesh.visible) b.shape(b.r.a(t), b.r.b(t), b.r.sag?.(t) ?? 0, b.r.wave?.(t) ?? 0, t, b.r.r ?? 0.0125); }
      const bj = (cast.actors.get('benny')?.wardrobe as unknown as { jacket?: T.Group } | undefined)?.jacket;
      if (bj) { if (strap.parent !== bj) bj.add(strap); strap.visible = t < off; }
      const rh = cast.actors.get('rosa')?.view.headGroup.getObjectByName('Hair');
      if (rh) rh.visible = false;
      bursts.update(t);
    },
    hide() {
      world.scene.remove(set);
      // Yang menempel di badan tokoh dan kuda ikut dilepas, kalau tidak tertinggal saat skripnya dimuat ulang.
      for (const o of [bump, bump2, mane, strap, ...onHead.map((w) => w.o)]) o?.removeFromParent();
    },
  };
}
registerFilmSet(ID, { build });
registerStage(ID, { show, origin: ORIGIN, cast: { jack: 'jb_jack', benny: 'jb_benny', walt: 'jb_walt', moe: 'moe', rosa: 'jb_rosa', billy: 'billy', clara: 'clara', hank: 'hank', doc: 'doc' }, horses: [{ id: 'dusty', coat: 'buckskin', x: 4.75, z: 0, yaw: 90 }] });
