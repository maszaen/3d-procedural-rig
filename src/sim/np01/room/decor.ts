/**
 * np01/room/decor.ts — Chandelier kristal, jam kakek (pendulum berayun), gitar akustik di stand.
 */
import * as THREE from 'three';
import type { RoomMats } from './mats';
import { bevelBox, lathe, merge, type P2 } from './geo';
import { grainUV, ROOM } from './architecture';
import { woodPBR } from './tex';

function mk(g: THREE.BufferGeometry, m: THREE.Material, name: string, parent: THREE.Object3D, shadow = true) {
  const x = new THREE.Mesh(g, m);
  x.name = name;
  x.castShadow = shadow;
  x.receiveShadow = true;
  parent.add(x);
  return x;
}

export interface DecorBuild {
  group: THREE.Group;
  chandelierLight: THREE.PointLight;
  update: (t: number) => void;
  dispose: () => void;
}

export function buildDecor(M: RoomMats): DecorBuild {
  const group = new THREE.Group();
  group.name = 'NP01_Decor';
  const disposables: THREE.Material[] = [];

  /* ── chandelier ── */
  const ch = new THREE.Group();
  ch.name = 'Chandelier_Crystal';
  ch.position.set(0, ROOM.h, 0);
  group.add(ch);
  let chandelierLight: THREE.PointLight;
  {
    const brass: THREE.BufferGeometry[] = [];
    // kanopi + rantai
    const canopy = lathe([[0, 0], [0.11, 0], [0.1, -0.03], [0.06, -0.07], [0.02, -0.09], [0, -0.09]], 48);
    brass.push(canopy);
    for (let i = 0; i < 14; i++) {
      const link = new THREE.TorusGeometry(0.018, 0.004, 8, 20);
      if (i % 2) link.rotateY(Math.PI / 2);
      link.scale(1, 1.5, 1);
      link.translate(0, -0.11 - i * 0.042, 0);
      brass.push(link);
    }
    const yBody = -0.72;
    // batang & badan vas
    const stem = lathe([[0, 0.12], [0.03, 0.12], [0.02, 0.08], [0.045, 0.04], [0.03, 0.0], [0.07, -0.06], [0.085, -0.12], [0.06, -0.18], [0.025, -0.22], [0.04, -0.28], [0.06, -0.31], [0.03, -0.36], [0.012, -0.42], [0, -0.43]], 48);
    stem.translate(0, yBody, 0);
    brass.push(stem);
    const arms = 8;
    const cupPos: THREE.Vector3[] = [];
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(c * 0.06, yBody - 0.12, s * 0.06),
        new THREE.Vector3(c * 0.2, yBody - 0.24, s * 0.2),
        new THREE.Vector3(c * 0.36, yBody - 0.16, s * 0.36),
        new THREE.Vector3(c * 0.42, yBody - 0.02, s * 0.42),
        new THREE.Vector3(c * 0.4, yBody + 0.06, s * 0.4),
      ]);
      brass.push(new THREE.TubeGeometry(curve, 40, 0.011, 12, false));
      // gulungan hias (scroll) di bawah lengan
      const scroll = new THREE.TorusGeometry(0.03, 0.006, 8, 24, Math.PI * 1.5);
      scroll.rotateY(-a + Math.PI / 2);
      scroll.translate(c * 0.24, yBody - 0.27, s * 0.24);
      brass.push(scroll);
      const cupY = yBody + 0.06;
      const cup = lathe([[0, 0], [0.012, 0], [0.04, 0.02], [0.045, 0.035], [0.03, 0.03], [0.02, 0.04], [0, 0.04]], 32);
      cup.translate(c * 0.4, cupY, s * 0.4);
      brass.push(cup);
      cupPos.push(new THREE.Vector3(c * 0.4, cupY + 0.04, s * 0.4));
    }
    mk(merge(brass), M.brass, 'Chandelier_Brass', ch);
    brass.forEach((b) => b.dispose());
    // selongsong lilin + bohlam api
    const sleeves: THREE.BufferGeometry[] = [];
    const flames: THREE.BufferGeometry[] = [];
    for (const p of cupPos) {
      const sl = new THREE.CylinderGeometry(0.012, 0.012, 0.1, 20);
      sl.translate(p.x, p.y + 0.05, p.z);
      sleeves.push(sl);
      const fl = lathe([[0, 0], [0.012, 0.008], [0.016, 0.025], [0.012, 0.045], [0.004, 0.062], [0, 0.066]], 20);
      fl.translate(p.x, p.y + 0.1, p.z);
      flames.push(fl);
    }
    mk(merge(sleeves), M.paper, 'Chandelier_CandleSleeves', ch);
    mk(merge(flames), M.bulb, 'Chandelier_FlameBulbs', ch, false);
    sleeves.forEach((s) => s.dispose());
    flames.forEach((f) => f.dispose());
    // kristal: tetesan prisma (pendalogue) + rangkaian manik (swag) antarlengan
    const drop = new THREE.OctahedronGeometry(1, 0);
    drop.scale(0.014, 0.034, 0.008);
    const bead = new THREE.OctahedronGeometry(0.008, 0);
    const mats: THREE.Matrix4[] = [];
    const beadM: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion();
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2;
      const b = ((i + 1) / arms) * Math.PI * 2;
      const pA = new THREE.Vector3(Math.cos(a) * 0.36, yBody - 0.16, Math.sin(a) * 0.36);
      const pB = new THREE.Vector3(Math.cos(b) * 0.36, yBody - 0.16, Math.sin(b) * 0.36);
      for (let k = 1; k < 14; k++) {
        const u = k / 14;
        const p = pA.clone().lerp(pB, u);
        p.y -= Math.sin(u * Math.PI) * 0.09;
        q.setFromEuler(new THREE.Euler(0, a + u, 0));
        beadM.push(new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1)));
      }
      // tetesan di ujung lengan & tengah swag
      for (const [pp, len] of [[new THREE.Vector3(Math.cos(a) * 0.42, yBody - 0.06, Math.sin(a) * 0.42), 1.1], [pA.clone().lerp(pB, 0.5).add(new THREE.Vector3(0, -0.13, 0)), 1.3]] as const) {
        q.setFromEuler(new THREE.Euler(0, a, 0));
        mats.push(new THREE.Matrix4().compose(pp, q, new THREE.Vector3(len, len, len)));
      }
    }
    // tetesan pusat bawah
    for (let i = 0; i < 6; i++) {
      q.setFromEuler(new THREE.Euler(0, i, 0));
      mats.push(new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(i) * 0.03, yBody - 0.48 - i * 0.002, Math.sin(i) * 0.03), q, new THREE.Vector3(1.4, 1.4, 1.4)));
    }
    const di = new THREE.InstancedMesh(drop, M.crystal, mats.length);
    mats.forEach((m, i) => di.setMatrixAt(i, m));
    di.name = 'Chandelier_CrystalDrops';
    ch.add(di);
    const bi = new THREE.InstancedMesh(bead, M.crystal, beadM.length);
    beadM.forEach((m, i) => bi.setMatrixAt(i, m));
    bi.name = 'Chandelier_CrystalSwags';
    ch.add(bi);
    chandelierLight = new THREE.PointLight(0xffc98a, 6.5, 12, 1.6);
    chandelierLight.position.set(0, yBody + 0.12, 0);
    chandelierLight.castShadow = true;
    chandelierLight.shadow.mapSize.set(1024, 1024);
    chandelierLight.shadow.bias = -0.003;
    chandelierLight.shadow.radius = 6;
    ch.add(chandelierLight);
  }

  /* ── jam kakek ── */
  const clock = new THREE.Group();
  clock.name = 'GrandfatherClock';
  clock.position.set(3.55, 0, ROOM.z0 + 0.02);
  group.add(clock);
  let pendulum: THREE.Group;
  let hourHand: THREE.Mesh, minuteHand: THREE.Mesh;
  {
    const wood: THREE.BufferGeometry[] = [];
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, lane: number, r = 0.008) => {
      const b = bevelBox(w, h, d, r);
      b.translate(x, y, z);
      grainUV(b, 'y', lane, x + y, 1.6);
      wood.push(b);
    };
    box(0.58, 0.5, 0.36, 0, 0.27, 0.18, 1);           // plinth
    box(0.62, 0.05, 0.4, 0, 0.025, 0.2, 2);            // dasar
    box(0.64, 0.04, 0.4, 0, 0.53, 0.2, 3);             // lis plinth
    box(0.46, 1.05, 0.3, 0, 1.07, 0.15, 4);            // badan (waist)
    box(0.62, 0.05, 0.38, 0, 1.62, 0.19, 5);           // lis bawah hood
    box(0.56, 0.62, 0.34, 0, 1.96, 0.17, 6);           // hood
    // pediment patah (broken arch) — dua lengkung + finial
    for (const s of [-1, 1]) {
      const sh = new THREE.Shape();
      sh.moveTo(0, 0); sh.lineTo(0.26, 0); sh.quadraticCurveTo(0.26, 0.16, 0.08, 0.2); sh.lineTo(0.06, 0.15); sh.quadraticCurveTo(0.18, 0.12, 0.18, 0.05); sh.lineTo(0, 0.05); sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.36, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 16 });
      g.translate(-0.26, 0, 0);
      if (s > 0) g.scale(-1, 1, 1);
      g.translate(s * 0.02, 2.27, 0);
      wood.push(g);
    }
    const g = merge(wood);
    wood.forEach((w) => w.dispose());
    mk(g, M.mahogany, 'Clock_Case', clock);
    const fins: THREE.BufferGeometry[] = [];
    for (const x of [-0.27, 0, 0.27]) {
      const f = lathe([[0, 0], [0.025, 0], [0.03, 0.02], [0.012, 0.04], [0.022, 0.07], [0.006, 0.11], [0, 0.12]], 24);
      f.translate(x, x === 0 ? 2.47 : 2.27, 0.18);
      fins.push(f);
    }
    mk(merge(fins), M.brass, 'Clock_Finials', clock);
    fins.forEach((f) => f.dispose());
    // muka jam
    const dial = new THREE.CircleGeometry(0.2, 64);
    dial.translate(0, 1.97, 0.345);
    const dialMat = new THREE.MeshStandardMaterial({ map: clockDialTexture(), roughness: 0.45, metalness: 0.1 });
    disposables.push(dialMat);
    mk(dial, dialMat, 'Clock_Dial', clock, false);
    const bezel = new THREE.TorusGeometry(0.2, 0.012, 12, 64);
    bezel.translate(0, 1.97, 0.345);
    mk(bezel, M.brass, 'Clock_Bezel', clock);
    const handShape = (len: number, w: number) => {
      const s = new THREE.Shape();
      s.moveTo(-w, -0.02); s.lineTo(w, -0.02); s.lineTo(w * 0.5, len * 0.75); s.lineTo(w * 1.6, len * 0.82); s.lineTo(0, len); s.lineTo(-w * 1.6, len * 0.82); s.lineTo(-w * 0.5, len * 0.75); s.closePath();
      return new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: false });
    };
    const hp = new THREE.Group();
    hp.position.set(0, 1.97, 0.35);
    clock.add(hp);
    const handMat = new THREE.MeshStandardMaterial({ color: '#1a1410', metalness: 0.6, roughness: 0.35 });
    disposables.push(handMat);
    hourHand = mk(handShape(0.11, 0.006), handMat, 'Clock_HourHand', hp);
    minuteHand = mk(handShape(0.17, 0.004), handMat, 'Clock_MinuteHand', hp);
    minuteHand.position.z = 0.003;
    // pintu kaca badan + pendulum + pemberat
    const glassG = new THREE.PlaneGeometry(0.3, 0.8);
    glassG.translate(0, 1.08, 0.302);
    mk(glassG, M.glass, 'Clock_DoorGlass', clock, false);
    const doorFrame: THREE.BufferGeometry[] = [];
    for (const [w, h, x, y] of [[0.34, 0.03, 0, 1.495], [0.34, 0.03, 0, 0.665], [0.03, 0.86, -0.155, 1.08], [0.03, 0.86, 0.155, 1.08]] as const) {
      const b = bevelBox(w, h, 0.02, 0.004);
      b.translate(x, y, 0.305);
      doorFrame.push(b);
    }
    mk(merge(doorFrame), M.mahogany, 'Clock_DoorFrame', clock);
    doorFrame.forEach((d) => d.dispose());
    pendulum = new THREE.Group();
    pendulum.position.set(0, 1.55, 0.16);
    clock.add(pendulum);
    const rod = new THREE.CylinderGeometry(0.004, 0.004, 0.7, 10);
    rod.translate(0, -0.35, 0);
    const bob = lathe([[0, -0.012], [0.07, -0.01], [0.08, 0], [0.07, 0.01], [0, 0.012]], 48);
    bob.rotateX(Math.PI / 2);
    bob.translate(0, -0.72, 0);
    mk(merge([rod, bob]), M.brass, 'Clock_Pendulum', pendulum);
    rod.dispose(); bob.dispose();
    const weights: THREE.BufferGeometry[] = [];
    for (const [x, y] of [[-0.09, 1.25], [0, 1.18], [0.09, 1.3]]) {
      const w = lathe([[0, 0], [0.025, 0], [0.027, 0.01], [0.027, 0.17], [0.025, 0.18], [0, 0.18]], 32);
      w.translate(x, y, 0.1);
      const chain = new THREE.CylinderGeometry(0.002, 0.002, 1.5 - y - 0.18, 6);
      chain.translate(x, y + 0.18 + (1.5 - y - 0.18) / 2, 0.1);
      weights.push(w, chain);
    }
    mk(merge(weights), M.brass, 'Clock_Weights', clock);
    weights.forEach((w) => w.dispose());
  }

  /* ── gitar akustik di stand (sudut depan kanan) ── */
  const gtr = new THREE.Group();
  gtr.name = 'AcousticGuitar_Stand';
  gtr.position.set(3.75, 0, 2.9);
  gtr.rotation.y = -2.35;
  group.add(gtr);
  {
    // stand A-frame: dua kaki depan + kaki belakang + cradle + penyangga leher
    const metal = new THREE.MeshStandardMaterial({ color: '#1c1c1e', metalness: 0.8, roughness: 0.35 });
    const rubber = new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.9 });
    disposables.push(metal, rubber);
    const tubes: THREE.BufferGeometry[] = [];
    const tube = (a: THREE.Vector3, b: THREE.Vector3, r = 0.009) => {
      const c = new THREE.LineCurve3(a, b);
      tubes.push(new THREE.TubeGeometry(c, 2, r, 10, false));
    };
    const hub = new THREE.Vector3(0, 0.36, -0.06);
    tube(new THREE.Vector3(-0.17, 0.02, 0.12), hub);
    tube(new THREE.Vector3(0.17, 0.02, 0.12), hub);
    tube(new THREE.Vector3(0, 0.02, -0.28), hub);
    tube(hub, new THREE.Vector3(0, 0.92, -0.2), 0.008);
    tube(new THREE.Vector3(-0.15, 0.22, 0.1), new THREE.Vector3(0.15, 0.22, 0.1), 0.008);
    mk(merge(tubes), metal, 'GuitarStand_Frame', gtr);
    tubes.forEach((t) => t.dispose());
    const cradle: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const c = new THREE.CylinderGeometry(0.018, 0.018, 0.06, 16);
      c.rotateX(Math.PI / 2);
      c.translate(s * 0.13, 0.235, 0.12);
      cradle.push(c);
    }
    const yoke = new THREE.TorusGeometry(0.035, 0.008, 8, 24, Math.PI);
    yoke.rotateZ(Math.PI);
    yoke.translate(0, 0.93, -0.2);
    cradle.push(yoke);
    for (const p of [[-0.17, 0.02, 0.12], [0.17, 0.02, 0.12], [0, 0.02, -0.28]]) {
      const f = new THREE.SphereGeometry(0.016, 12, 8);
      f.scale(1, 0.6, 1);
      f.translate(p[0], p[1], p[2]);
      cradle.push(f);
    }
    mk(merge(cradle), rubber, 'GuitarStand_Rubber', gtr);
    cradle.forEach((c) => c.dispose());

    // gitar: lokal y = sepanjang leher, z = depan (top), bersandar ±14°
    const gg = new THREE.Group();
    gg.position.set(0, 0.25, 0.09);
    gg.rotation.x = -0.25;
    gtr.add(gg);
    const body = new THREE.Shape();
    body.moveTo(0, 0);
    body.bezierCurveTo(0.2, 0, 0.21, 0.2, 0.15, 0.27);
    body.bezierCurveTo(0.11, 0.32, 0.17, 0.4, 0.15, 0.46);
    body.bezierCurveTo(0.13, 0.52, 0.04, 0.53, 0, 0.5);
    body.bezierCurveTo(-0.04, 0.53, -0.13, 0.52, -0.15, 0.46);
    body.bezierCurveTo(-0.17, 0.4, -0.11, 0.32, -0.15, 0.27);
    body.bezierCurveTo(-0.21, 0.2, -0.2, 0, 0, 0);
    const sideG = new THREE.ExtrudeGeometry(body, { depth: 0.095, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 48 });
    sideG.translate(0, 0, -0.095);
    const mahogTex = woodPBR('mahogany');
    const sideMat = new THREE.MeshPhysicalMaterial({ map: mahogTex.map, normalMap: mahogTex.normalMap, color: '#c98a5a', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
    disposables.push(sideMat);
    grainUV(sideG, 'y', 3, 0, 0.6);
    mk(sideG, sideMat, 'Guitar_BodySides', gg);
    // top spruce dengan lubang suara
    const top = body.clone();
    const hole = new THREE.Path();
    hole.absarc(0, 0.33, 0.045, 0, Math.PI * 2, true);
    top.holes.push(hole);
    const topG = new THREE.ShapeGeometry(top, 48);
    topG.translate(0, 0, 0.0045);
    grainUV(topG, 'y', 0, 0.2, 0.5);
    const spruceT = woodPBR('oak');
    const topMat = new THREE.MeshPhysicalMaterial({ map: spruceT.map, color: '#f6e2b8', roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.05 });
    disposables.push(topMat);
    mk(topG, topMat, 'Guitar_SpruceTop', gg);
    const inside = new THREE.CircleGeometry(0.044, 32);
    inside.translate(0, 0.33, -0.08);
    mk(inside, M.section, 'Guitar_SoundholeDepth', gg, false);
    const rosette = new THREE.RingGeometry(0.049, 0.06, 64);
    rosette.translate(0, 0.33, 0.0055);
    const rosMat = new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: 0.4 });
    disposables.push(rosMat);
    mk(rosette, rosMat, 'Guitar_Rosette', gg, false);
    // bridge + saddle + pin
    const bridge = bevelBox(0.15, 0.028, 0.008, 0.003);
    bridge.translate(0, 0.12, 0.009);
    const fbMat = new THREE.MeshPhysicalMaterial({ color: '#2a1a12', roughness: 0.4, clearcoat: 0.4 });
    disposables.push(fbMat);
    mk(bridge, fbMat, 'Guitar_Bridge', gg);
    const saddle = bevelBox(0.075, 0.003, 0.004, 0.001);
    saddle.translate(0, 0.127, 0.0145);
    mk(saddle, M.ivoryKey, 'Guitar_Saddle', gg);
    // leher + papan fret + fret + inlay + kepala + pasak penyetem
    const neck = bevelBox(0.05, 0.42, 0.022, 0.008);
    neck.translate(0, 0.5 + 0.21, -0.006);
    grainUV(neck, 'y', 4, 0, 0.6);
    mk(neck, sideMat, 'Guitar_Neck', gg);
    const fb = bevelBox(0.052, 0.47, 0.006, 0.0015);
    fb.translate(0, 0.43 + 0.235, 0.008);
    mk(fb, fbMat, 'Guitar_Fretboard', gg);
    const frets: THREE.BufferGeometry[] = [];
    const scale = 0.645;
    const nutY = 0.9;
    for (let f = 1; f <= 19; f++) {
      const d = scale - scale / Math.pow(2, f / 12);
      const y = nutY - d;
      if (y < 0.44) break;
      const fr = new THREE.CylinderGeometry(0.0012, 0.0012, 0.052, 6);
      fr.rotateZ(Math.PI / 2);
      fr.translate(0, y, 0.0115);
      frets.push(fr);
    }
    mk(merge(frets), M.steel, 'Guitar_Frets', gg);
    frets.forEach((f) => f.dispose());
    const inl: THREE.BufferGeometry[] = [];
    for (const f of [3, 5, 7, 9, 12]) {
      const yA = nutY - (scale - scale / Math.pow(2, (f - 1) / 12)), yB = nutY - (scale - scale / Math.pow(2, f / 12));
      const c = new THREE.CircleGeometry(0.0035, 16);
      c.translate(0, (yA + yB) / 2, 0.0112);
      inl.push(c);
    }
    mk(merge(inl), M.ivoryKey, 'Guitar_Inlays', gg, false);
    inl.forEach((i) => i.dispose());
    const nut = bevelBox(0.052, 0.005, 0.009, 0.001);
    nut.translate(0, nutY + 0.0025, 0.009);
    mk(nut, M.ivoryKey, 'Guitar_Nut', gg);
    const head = new THREE.Shape();
    head.moveTo(-0.027, 0); head.lineTo(0.027, 0); head.lineTo(0.042, 0.17); head.quadraticCurveTo(0, 0.2, -0.042, 0.17); head.closePath();
    const hg = new THREE.ExtrudeGeometry(head, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 12 });
    hg.rotateX(0.24);
    hg.translate(0, nutY + 0.005, -0.008);
    mk(hg, fbMat, 'Guitar_Headstock', gg);
    const pegs: THREE.BufferGeometry[] = [];
    const pegPos: THREE.Vector3[] = [];
    for (let i = 0; i < 6; i++) {
      const s = i < 3 ? -1 : 1;
      const y = nutY + 0.05 + (i % 3) * 0.045;
      const zH = -0.0 + (y - nutY) * Math.sin(0.24);
      const post = new THREE.CylinderGeometry(0.003, 0.003, 0.02, 10);
      post.rotateX(Math.PI / 2);
      post.translate(s * 0.02, y, zH + 0.012);
      const shaft = new THREE.CylinderGeometry(0.0025, 0.0025, 0.03, 8);
      shaft.rotateZ(Math.PI / 2);
      shaft.translate(s * 0.055, y, zH);
      const button = new THREE.SphereGeometry(0.009, 12, 8);
      button.scale(1, 1.3, 0.5);
      button.translate(s * 0.074, y, zH);
      pegs.push(post, shaft, button);
      pegPos.push(new THREE.Vector3(s * 0.02, y, zH + 0.02));
    }
    mk(merge(pegs), M.steel, 'Guitar_TuningMachines', gg);
    pegs.forEach((p) => p.dispose());
    // 6 senar: dari saddle ke nut lalu ke pasak
    const strings: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      const x = -0.026 + i * 0.0104;
      const xn = -0.018 + i * 0.0072;
      const r = 0.0006 + (5 - i) * 0.00012;
      const a = new THREE.Vector3(x, 0.127, 0.0165), b = new THREE.Vector3(xn, nutY + 0.003, 0.0135);
      strings.push(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 2, r, 6, false));
      const peg = pegPos[i < 3 ? 2 - i : i];
      strings.push(new THREE.TubeGeometry(new THREE.LineCurve3(b, peg), 2, r, 6, false));
    }
    mk(merge(strings), M.stringMat, 'Guitar_Strings', gg, false);
    strings.forEach((s) => s.dispose());
  }

  const update = (t: number) => {
    // pendulum: periode 2 s (detik), ayun ±4°
    pendulum.rotation.z = Math.sin(t * Math.PI) * 0.07;
    const hours = 4 + 37 / 60 + t / 3600;
    minuteHand.rotation.z = -((hours % 1) * Math.PI * 2);
    hourHand.rotation.z = -(((hours % 12) / 12) * Math.PI * 2);
  };
  update(0);
  return { group, chandelierLight, update, dispose: () => disposables.forEach((m) => m.dispose()) };
}

function clockDialTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S / 2);
  grd.addColorStop(0, '#f4ead2');
  grd.addColorStop(1, '#d9c79e');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  // busur fase bulan di atas
  g.fillStyle = '#2a3c6a';
  g.beginPath();
  g.arc(S / 2, S * 0.38, S * 0.2, Math.PI, 0);
  g.fill();
  g.fillStyle = '#f2e6c4';
  g.beginPath();
  g.arc(S * 0.43, S * 0.33, S * 0.05, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e9d9a6';
  for (let i = 0; i < 18; i++) { g.beginPath(); g.arc(S * (0.32 + (Math.sin(i * 12.9898) * 0.5 + 0.5) * 0.36), S * (0.22 + (Math.sin(i * 78.233) * 0.5 + 0.5) * 0.14), 1.4, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = '#2b2018';
  g.fillStyle = '#2b2018';
  g.lineWidth = 2;
  g.beginPath(); g.arc(S / 2, S / 2, S * 0.46, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(S / 2, S / 2, S * 0.36, 0, Math.PI * 2); g.stroke();
  const roman = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  g.font = 'bold 38px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  roman.forEach((r, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    g.save();
    g.translate(S / 2 + Math.cos(a) * S * 0.41, S / 2 + Math.sin(a) * S * 0.41);
    g.rotate(a + Math.PI / 2);
    g.fillText(r, 0, 0);
    g.restore();
  });
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const r0 = S * (i % 5 ? 0.445 : 0.43);
    g.beginPath();
    g.moveTo(S / 2 + Math.cos(a) * r0, S / 2 + Math.sin(a) * r0);
    g.lineTo(S / 2 + Math.cos(a) * S * 0.46, S / 2 + Math.sin(a) * S * 0.46);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export type { P2 };
