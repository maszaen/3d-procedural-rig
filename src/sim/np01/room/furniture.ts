/**
 * np01/room/furniture.ts — Furnitur & dekorasi ruang klasik (geometri nyata, tepi bevel, material PBR).
 * Karpet bundar · meja kopi · kursi berlengan + bantal · meja samping + lampu · konsol + cermin berukir ·
 * rak buku + buku & dekorasi · tanaman pot keramik · lukisan berbingkai emas.
 */
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { RoomMats } from './mats';
import { bevelBox, lathe, merge, sweepProfile, PROFILES, rectPath, type P2 } from './geo';
import { grainUV, ROOM } from './architecture';
import { rugTextures, paintingTexture, noise2 } from './tex';

function mk(g: THREE.BufferGeometry, m: THREE.Material, name: string, parent: THREE.Object3D, shadow = true) {
  const x = new THREE.Mesh(g, m);
  x.name = name;
  x.castShadow = shadow;
  x.receiveShadow = true;
  parent.add(x);
  return x;
}
const swapP = (p: P2[]): P2[] => p.map(([x, y]) => [y, x]);

/** Kaki cabriole: tabung meruncing sepanjang kurva S (lutut menonjol, pergelangan ramping, kaki "pad"). */
function cabrioleLeg(h: number, out: number, r0: number) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, h, 0),
    new THREE.Vector3(out * 0.9, h * 0.82, out * 0.9),
    new THREE.Vector3(out * 0.25, h * 0.45, out * 0.25),
    new THREE.Vector3(-out * 0.05, h * 0.12, -out * 0.05),
    new THREE.Vector3(out * 0.35, 0.02, out * 0.35),
  ]);
  const n = 48, radial = 14;
  const pts = curve.getSpacedPoints(n);
  const pos: number[] = [], idx: number[] = [];
  const frames = curve.computeFrenetFrames(n, false);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const r = r0 * (1.15 - 0.55 * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.5) + 0.35 * Math.exp(-((t - 0.97) ** 2) / 0.002) + 0.25 * Math.exp(-((t - 0.12) ** 2) / 0.01));
    for (let k = 0; k < radial; k++) {
      const a = (k / radial) * Math.PI * 2;
      const v = frames.normals[i].clone().multiplyScalar(Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r);
      pos.push(pts[i].x + v.x, pts[i].y + v.y, pts[i].z + v.z);
    }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < radial; k++) {
    const a = i * radial + k, b = i * radial + ((k + 1) % radial), c = (i + 1) * radial + k, d = (i + 1) * radial + ((k + 1) % radial);
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // tutup bawah (pad)
  const pad = new THREE.SphereGeometry(r0 * 1.35, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  pad.scale(1, 0.45, 1);
  pad.rotateX(Math.PI);
  pad.translate(out * 0.35, 0.025, out * 0.35);
  return merge([g, pad]);
}

/** Bantal/jok mengembung: kotak bevel yang muka-mukanya didorong keluar. */
function puffy(w: number, h: number, d: number, puff: number, seg = 8) {
  const g = new THREE.BoxGeometry(w, h, d, seg, Math.max(2, Math.round(seg * h / w)), seg);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const nx = x / (w / 2), ny = y / (h / 2), nz = z / (d / 2);
    const bx = Math.cos(nx * Math.PI * 0.5), by = Math.cos(ny * Math.PI * 0.5), bz = Math.cos(nz * Math.PI * 0.5);
    y += Math.sign(ny) * puff * bx * bz * (Math.abs(ny) > 0.99 ? 1 : 0.3);
    x += Math.sign(nx) * puff * 0.5 * by * bz * (Math.abs(nx) > 0.99 ? 1 : 0.2);
    z += Math.sign(nz) * puff * 0.5 * bx * by * (Math.abs(nz) > 0.99 ? 1 : 0.2);
    // sudut membulat
    const r = Math.min(w, h, d) * 0.35;
    const cx = Math.max(0, Math.abs(x) - (w / 2 - r)), cy = Math.max(0, Math.abs(y) - (h / 2 - r)), cz = Math.max(0, Math.abs(z) - (d / 2 - r));
    const cl = Math.hypot(cx, cy, cz);
    if (cl > r) {
      const k = r / cl;
      x = Math.sign(x) * (w / 2 - r + cx * k);
      y = Math.sign(y) * (h / 2 - r + cy * k);
      z = Math.sign(z) * (d / 2 - r + cz * k);
    }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

export interface FurnitureBuild {
  group: THREE.Group;
  lampLight: THREE.PointLight;
  lampShadeMat: THREE.Material;
  update: (t: number) => void;
  dispose: () => void;
}

export function buildFurniture(M: RoomMats): FurnitureBuild {
  const group = new THREE.Group();
  group.name = 'NP01_Furniture';
  const disposables: THREE.Material[] = [];

  /* ── karpet bundar tebal bertepi ── */
  {
    const rt = rugTextures();
    const rugMat = new THREE.MeshPhysicalMaterial({ map: rt.map, normalMap: rt.normalMap, roughnessMap: rt.roughnessMap, normalScale: new THREE.Vector2(1.2, 1.2), sheen: 0.9, sheenRoughness: 0.6, sheenColor: new THREE.Color('#fff3da') });
    disposables.push(rugMat);
    const R = 1.75;
    const top = new THREE.CircleGeometry(R, 128, 0, Math.PI * 2);
    top.rotateX(-Math.PI / 2);
    // relief tumpukan bulu & tepi sedikit lebih tinggi
    const subdiv = new THREE.RingGeometry(0, R, 160, 60);
    subdiv.rotateX(-Math.PI / 2);
    const p = subdiv.getAttribute('position') as THREE.BufferAttribute;
    const uv = subdiv.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const r = Math.hypot(x, z) / R;
      const y = 0.011 + 0.003 * Math.exp(-((r - 0.965) ** 2) / 0.0004) + 0.0006 * noise2(x * 30, z * 30, 71);
      p.setY(i, y);
      uv.setXY(i, x / (2 * R) + 0.5, -z / (2 * R) + 0.5);
    }
    subdiv.computeVertexNormals();
    top.dispose();
    const side = new THREE.CylinderGeometry(R, R, 0.012, 160, 1, true);
    side.translate(0, 0.006, 0);
    const bind = new THREE.TorusGeometry(R - 0.004, 0.007, 10, 200);
    bind.rotateX(Math.PI / 2);
    bind.translate(0, 0.009, 0);
    const rg = new THREE.Group();
    rg.name = 'Rug_Round';
    rg.position.set(-0.7, 0, 0.7);
    group.add(rg);
    mk(subdiv, rugMat, 'Rug_Pile', rg, false);
    const edgeMat = new THREE.MeshPhysicalMaterial({ color: '#cdb98f', roughness: 0.95, sheen: 0.8, sheenColor: new THREE.Color('#fff0d0') });
    disposables.push(edgeMat);
    mk(merge([side, bind]), edgeMat, 'Rug_Binding', rg, false);
    side.dispose();
    bind.dispose();
  }

  /* ── meja kopi oval ── */
  const coffee = new THREE.Group();
  coffee.name = 'CoffeeTable';
  coffee.position.set(-0.7, 0, 0.7);
  coffee.rotation.y = 0.12;
  group.add(coffee);
  {
    const H = 0.46;
    const oval = new THREE.Shape();
    oval.absellipse(0, 0, 0.56, 0.32, 0, Math.PI * 2, false, 0);
    const topG = new THREE.ExtrudeGeometry(oval, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.012, bevelSegments: 5, curveSegments: 96 });
    topG.rotateX(Math.PI / 2);
    topG.translate(0, H, 0);
    grainUV(topG, 'x', 2, 0.1, 1.2);
    mk(topG, M.walnut, 'CoffeeTable_Top', coffee);
    const apron = new THREE.Shape();
    apron.absellipse(0, 0, 0.5, 0.27, 0, Math.PI * 2, false, 0);
    const hole = new THREE.Path();
    hole.absellipse(0, 0, 0.48, 0.25, 0, Math.PI * 2, true, 0);
    apron.holes.push(hole);
    const ap = new THREE.ExtrudeGeometry(apron, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 96 });
    ap.rotateX(Math.PI / 2);
    ap.translate(0, H - 0.03, 0);
    grainUV(ap, 'x', 3, 0, 1.2);
    mk(ap, M.walnut, 'CoffeeTable_Apron', coffee);
    const legs: THREE.BufferGeometry[] = [];
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const l = cabrioleLeg(H - 0.03, 0.05, 0.022);
      l.rotateY(Math.atan2(sx, sz));
      l.translate(sx * 0.36, 0, sz * 0.18);
      legs.push(l);
    }
    const lg = merge(legs);
    legs.forEach((l) => l.dispose());
    grainUV(lg, 'y', 4, 0, 0.8);
    mk(lg, M.walnut, 'CoffeeTable_Legs', coffee);
    const shelf = new THREE.Shape();
    shelf.absellipse(0, 0, 0.38, 0.17, 0, Math.PI * 2, false, 0);
    const sg = new THREE.ExtrudeGeometry(shelf, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.006, bevelSegments: 3, curveSegments: 64 });
    sg.rotateX(Math.PI / 2);
    sg.translate(0, 0.13, 0);
    grainUV(sg, 'x', 5, 0.4, 1.2);
    mk(sg, M.walnut, 'CoffeeTable_Shelf', coffee);
    // isi: tumpukan buku, vas keramik + tangkai kering, mangkuk kuningan
    addBookStack(coffee, M, new THREE.Vector3(0.2, H + 0.03, 0.04), 0.3, [['#5d2a2a', 0.034], ['#2e3f52', 0.028], ['#6b5a3a', 0.022]], disposables);
    const vase = lathe([[0, 0], [0.04, 0], [0.05, 0.02], [0.062, 0.07], [0.058, 0.12], [0.03, 0.17], [0.024, 0.2], [0.03, 0.215], [0.026, 0.22], [0, 0.22]], 48);
    vase.translate(-0.18, H + 0.03, -0.05);
    const vaseMat = new THREE.MeshPhysicalMaterial({ color: '#e8e2d4', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 });
    disposables.push(vaseMat);
    mk(vase, vaseMat, 'CoffeeTable_Vase', coffee);
    const stems: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, lean = 0.05 + (i % 3) * 0.03;
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.18, H + 0.2, -0.05),
        new THREE.Vector3(-0.18 + Math.cos(a) * lean * 0.5, H + 0.34, -0.05 + Math.sin(a) * lean * 0.5),
        new THREE.Vector3(-0.18 + Math.cos(a) * lean, H + 0.45 + (i % 4) * 0.03, -0.05 + Math.sin(a) * lean),
      ]);
      stems.push(new THREE.TubeGeometry(c, 16, 0.0018, 5, false));
      const head = new THREE.SphereGeometry(0.012 + (i % 3) * 0.003, 10, 8);
      const e = c.getPoint(1);
      head.scale(1, 1.6, 1);
      head.translate(e.x, e.y + 0.01, e.z);
      stems.push(head);
    }
    const stemMat = new THREE.MeshStandardMaterial({ color: '#b39a6c', roughness: 0.9 });
    disposables.push(stemMat);
    mk(merge(stems), stemMat, 'CoffeeTable_DriedFlowers', coffee);
    stems.forEach((s) => s.dispose());
    const bowl = lathe([[0, 0], [0.03, 0], [0.07, 0.02], [0.085, 0.045], [0.08, 0.046], [0.065, 0.022], [0, 0.008]], 48);
    bowl.translate(0.05, H + 0.03, 0.15);
    mk(bowl, M.brass, 'CoffeeTable_BrassBowl', coffee);
  }

  /* ── kursi berlengan berjok ── */
  const chair = new THREE.Group();
  chair.name = 'Armchair';
  chair.position.set(-2.45, 0, 1.55);
  chair.rotation.y = Math.atan2(1.75, -0.85);
  group.add(chair);
  {
    const seatH = 0.44;
    const frame = bevelBox(0.74, 0.12, 0.66, 0.02, 3);
    frame.translate(0, seatH - 0.1, 0);
    mk(frame, M.upholstery, 'Armchair_Base', chair);
    const seat = puffy(0.56, 0.12, 0.56, 0.02, 10);
    seat.translate(0, seatH + 0.02, 0.03);
    mk(seat, M.upholstery, 'Armchair_SeatCushion', chair);
    // sandaran melengkung (atas membulat)
    const back = puffy(0.68, 0.62, 0.14, 0.03, 12);
    {
      const p = back.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        p.setZ(i, z - 0.06 * (x / 0.34) ** 2);
        if (y > 0.2) p.setY(i, y + 0.06 * Math.cos((x / 0.34) * Math.PI * 0.5) - 0.06);
      }
      back.computeVertexNormals();
    }
    back.rotateX(-0.16);
    back.translate(0, seatH + 0.36, -0.27);
    mk(back, M.upholstery, 'Armchair_Back', chair);
    // lengan bergulung (rolled arms)
    for (const s of [-1, 1]) {
      const armPath = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.33, seatH + 0.2, -0.26), new THREE.Vector3(s * 0.345, seatH + 0.23, 0.0), new THREE.Vector3(s * 0.35, seatH + 0.22, 0.3)]);
      const arm = new THREE.TubeGeometry(armPath, 32, 0.065, 20, false);
      const panel = bevelBox(0.07, 0.24, 0.6, 0.02, 3);
      panel.translate(s * 0.33, seatH + 0.07, 0.02);
      const scroll = new THREE.CylinderGeometry(0.068, 0.068, 0.02, 28);
      scroll.rotateX(Math.PI / 2);
      scroll.translate(s * 0.35, seatH + 0.22, 0.31);
      mk(merge([arm, panel, scroll]), M.upholstery, 'Armchair_Arm', chair);
      arm.dispose(); panel.dispose(); scroll.dispose();
      // kancing paku hias (nailhead trim) di depan lengan
      const nails: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        const n = new THREE.SphereGeometry(0.0045, 8, 6);
        n.translate(s * 0.35 + Math.cos(a) * 0.055, seatH + 0.22 + Math.sin(a) * 0.055, 0.322);
        nails.push(n);
      }
      mk(merge(nails), M.brassDark, 'Armchair_Nailheads', chair);
      nails.forEach((n) => n.dispose());
    }
    // rel kayu berukir depan + kaki cabriole
    const rail = bevelBox(0.7, 0.05, 0.03, 0.008);
    rail.translate(0, seatH - 0.17, 0.32);
    grainUV(rail, 'x', 1, 0, 1);
    mk(rail, M.walnut, 'Armchair_Rail', chair);
    const legs: THREE.BufferGeometry[] = [];
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const l = cabrioleLeg(seatH - 0.16, sz > 0 ? 0.04 : -0.02, 0.022);
      l.rotateY(Math.atan2(sx, sz));
      l.translate(sx * 0.32, 0, sz * 0.28);
      legs.push(l);
    }
    const lg = merge(legs);
    legs.forEach((l) => l.dispose());
    grainUV(lg, 'y', 2, 0, 0.8);
    mk(lg, M.walnut, 'Armchair_Legs', chair);
    // bantal hias
    const pillow = puffy(0.4, 0.4, 0.1, 0.05, 14);
    pillow.rotateX(-0.35);
    pillow.rotateZ(0.12);
    pillow.translate(0.08, seatH + 0.28, -0.12);
    mk(pillow, M.velvetRed, 'Armchair_Pillow', chair);
  }

  /* ── meja samping + lampu ── */
  const side = new THREE.Group();
  side.name = 'SideTable';
  side.position.set(-3.35, 0, 0.6);
  group.add(side);
  let lampLight: THREE.PointLight;
  {
    const H = 0.62;
    const top = new THREE.CylinderGeometry(0.27, 0.27, 0.025, 64);
    top.translate(0, H, 0);
    const lip = new THREE.TorusGeometry(0.27, 0.012, 10, 64);
    lip.rotateX(Math.PI / 2);
    lip.translate(0, H, 0);
    const tg = merge([top, lip]);
    top.dispose(); lip.dispose();
    grainUV(tg, 'x', 6, 0, 1);
    mk(tg, M.walnut, 'SideTable_Top', side);
    const ped = lathe([[0, 0.0], [0.14, 0.0], [0.15, 0.02], [0.05, 0.06], [0.04, 0.12], [0.06, 0.18], [0.035, 0.3], [0.05, 0.42], [0.03, 0.52], [0.06, 0.58], [0.08, 0.61], [0, 0.61]], 48);
    grainUV(ped, 'y', 7, 0, 0.8);
    mk(ped, M.walnut, 'SideTable_Pedestal', side);
    // lampu: badan keramik, leher kuningan, harp, kap kain, finial
    const lampBase = lathe([[0, 0], [0.07, 0], [0.075, 0.015], [0.06, 0.025], [0.085, 0.09], [0.1, 0.16], [0.085, 0.24], [0.04, 0.28], [0.03, 0.3], [0, 0.3]], 48);
    lampBase.translate(0.04, H + 0.0125, -0.05);
    const lampCer = new THREE.MeshPhysicalMaterial({ color: '#2d4a5c', roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 });
    disposables.push(lampCer);
    mk(lampBase, lampCer, 'Lamp_CeramicBase', side);
    const neck = lathe([[0, 0], [0.025, 0], [0.02, 0.02], [0.008, 0.03], [0.008, 0.12], [0.014, 0.13], [0.012, 0.15], [0, 0.15]], 24);
    neck.translate(0.04, H + 0.31, -0.05);
    const harp: THREE.BufferGeometry[] = [neck];
    for (const s of [-1, 1]) {
      const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0.04 + s * 0.02, H + 0.38, -0.05), new THREE.Vector3(0.04 + s * 0.09, H + 0.5, -0.05), new THREE.Vector3(0.04, H + 0.62, -0.05)]);
      harp.push(new THREE.TubeGeometry(c, 20, 0.003, 8, false));
    }
    const fin = lathe([[0, 0], [0.008, 0], [0.012, 0.012], [0.006, 0.024], [0, 0.03]], 16);
    fin.translate(0.04, H + 0.62, -0.05);
    harp.push(fin);
    mk(merge(harp), M.brass, 'Lamp_Brass', side);
    harp.forEach((h) => h.dispose());
    const shade = lathe([[0.17, 0], [0.165, 0.01], [0.12, 0.2], [0.115, 0.21]], 64);
    shade.translate(0.04, H + 0.4, -0.05);
    mk(shade, M.shadeFabric, 'Lamp_Shade', side, true);
    const bulb = new THREE.SphereGeometry(0.03, 20, 14);
    bulb.scale(1, 1.25, 1);
    bulb.translate(0.04, H + 0.5, -0.05);
    mk(bulb, M.bulb, 'Lamp_Bulb', side, false);
    lampLight = new THREE.PointLight(0xffc77d, 1.6, 6, 2);
    lampLight.position.set(0.04, H + 0.5, -0.05);
    lampLight.castShadow = true;
    lampLight.shadow.mapSize.set(512, 512);
    lampLight.shadow.bias = -0.002;
    side.add(lampLight);
    addBookStack(side, M, new THREE.Vector3(-0.12, H + 0.0125, 0.1), -0.5, [['#3b4d3a', 0.03], ['#7a2e2a', 0.026]], disposables);
    const glasses = new THREE.TorusGeometry(0.022, 0.0016, 8, 32);
    glasses.rotateX(Math.PI / 2);
    glasses.translate(-0.12, H + 0.07, 0.09);
    const glasses2 = glasses.clone();
    glasses2.translate(0.05, 0, 0);
    mk(merge([glasses, glasses2]), M.gold, 'SideTable_ReadingGlasses', side);
    glasses.dispose(); glasses2.dispose();
  }

  /* ── konsol berlaci + cermin berbingkai emas (dinding kiri) ── */
  const consoleG = new THREE.Group();
  consoleG.name = 'Console_Mirror';
  consoleG.position.set(ROOM.x0, 0, 1.95);
  consoleG.rotation.y = Math.PI / 2; // lokal +z → dunia +x (menghadap ruang)
  group.add(consoleG);
  {
    const W = 1.3, D = 0.45, H = 0.84;
    const carcass = bevelBox(W, H - 0.12, D - 0.03, 0.01);
    carcass.translate(0, (H - 0.12) / 2 + 0.1, D / 2);
    grainUV(carcass, 'x', 1, 0.2, 1.4);
    mk(carcass, M.mahogany, 'Console_Carcass', consoleG);
    const top = bevelBox(W + 0.06, 0.035, D + 0.02, 0.012, 3);
    top.translate(0, H, (D + 0.02) / 2);
    grainUV(top, 'x', 2, 0.6, 1.4);
    mk(top, M.mahogany, 'Console_Top', consoleG);
    const pulls: THREE.BufferGeometry[] = [];
    for (let r = 0; r < 3; r++) {
      const dh = (H - 0.2) / 3;
      const y = 0.14 + dh * (r + 0.5);
      const front = bevelBox(W - 0.06, dh - 0.02, 0.022, 0.006);
      front.translate(0, y, D - 0.005);
      grainUV(front, 'x', 3 + r, r * 0.3, 1.4);
      mk(front, M.mahogany, 'Console_Drawer', consoleG);
      for (const s of [-1, 1]) {
        const plate = new THREE.CylinderGeometry(0.018, 0.018, 0.004, 24);
        plate.rotateX(Math.PI / 2);
        plate.translate(s * 0.3, y + 0.01, D + 0.008);
        const bail = new THREE.TorusGeometry(0.035, 0.0035, 8, 24, Math.PI);
        bail.rotateZ(Math.PI);
        bail.translate(s * 0.3, y + 0.0, D + 0.014);
        pulls.push(plate, bail);
      }
    }
    mk(merge(pulls), M.brass, 'Console_Pulls', consoleG);
    pulls.forEach((p) => p.dispose());
    const feet: THREE.BufferGeometry[] = [];
    for (const [x, z] of [[0.6, 0.38], [-0.6, 0.38], [0.6, 0.05], [-0.6, 0.05]]) {
      const f = lathe([[0, 0], [0.04, 0], [0.05, 0.03], [0.04, 0.07], [0.045, 0.09], [0.035, 0.1], [0, 0.1]], 24);
      f.translate(x, 0, z);
      feet.push(f);
    }
    mk(merge(feet), M.mahogany, 'Console_BunFeet', consoleG);
    feet.forEach((f) => f.dispose());
    // dekor di atas konsol: lilin kuningan berpasangan + kotak perhiasan
    for (const s of [-1, 1]) {
      const cs = lathe([[0, 0], [0.05, 0], [0.05, 0.01], [0.02, 0.03], [0.012, 0.08], [0.022, 0.12], [0.01, 0.2], [0.018, 0.22], [0.016, 0.235], [0, 0.235]], 32);
      cs.translate(s * 0.5, H + 0.018, 0.25);
      mk(cs, M.brass, 'Console_Candlestick', consoleG);
      const candle = new THREE.CylinderGeometry(0.011, 0.011, 0.16, 20);
      candle.translate(s * 0.5, H + 0.018 + 0.235 + 0.08, 0.25);
      mk(candle, M.paper, 'Console_Candle', consoleG);
    }
    const box = bevelBox(0.22, 0.09, 0.14, 0.01);
    box.translate(0.1, H + 0.063, 0.28);
    grainUV(box, 'x', 6, 0, 0.6);
    mk(box, M.walnut, 'Console_JewelBox', consoleG);
    // cermin: kaca reflektif + bingkai emas berukir (atas melengkung) + mahkota
    const mw = 0.95, mh = 1.25, my = 1.18;
    const mirrorShape = new THREE.Shape();
    mirrorShape.moveTo(-mw / 2, 0);
    mirrorShape.lineTo(mw / 2, 0);
    mirrorShape.lineTo(mw / 2, mh - 0.25);
    mirrorShape.quadraticCurveTo(mw / 2, mh, 0, mh);
    mirrorShape.quadraticCurveTo(-mw / 2, mh, -mw / 2, mh - 0.25);
    mirrorShape.closePath();
    const refl = new Reflector(new THREE.ShapeGeometry(mirrorShape, 32), { textureWidth: 1024, textureHeight: 1024, color: 0xb9bcbf, clipBias: 0.003 });
    refl.position.set(0, my, 0.03);
    refl.name = 'Mirror_Glass';
    consoleG.add(refl);
    const pts = mirrorShape.getPoints(64).map((p) => new THREE.Vector3(p.x, p.y + my, 0.028));
    pts.pop();
    const fr = sweepProfile(pts.slice().reverse(), swapP(PROFILES.gildedFrame()), new THREE.Vector3(0, 0, 1), true);
    mk(fr, M.gold, 'Mirror_GildedFrame', consoleG);
    const crest = new THREE.Shape();
    crest.moveTo(-0.18, 0); crest.bezierCurveTo(-0.15, 0.1, -0.05, 0.08, 0, 0.18); crest.bezierCurveTo(0.05, 0.08, 0.15, 0.1, 0.18, 0); crest.closePath();
    const cg = new THREE.ExtrudeGeometry(crest, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 3, curveSegments: 16 });
    cg.translate(0, my + mh + 0.06, 0.02);
    mk(cg, M.gold, 'Mirror_Crest', consoleG);
  }

  /* ── rak buku (dinding belakang kiri) ── */
  const shelf = new THREE.Group();
  shelf.name = 'Bookshelf';
  shelf.position.set(-3.35, 0, ROOM.z0);
  group.add(shelf);
  {
    const W = 1.6, H = 2.35, D = 0.4, T = 0.032;
    const parts: THREE.BufferGeometry[] = [];
    const add = (w: number, h: number, d: number, x: number, y: number, z: number, axis: 'x' | 'y', lane: number) => {
      const b = bevelBox(w, h, d, 0.004);
      b.translate(x, y, z);
      grainUV(b, axis, lane, x + y);
      parts.push(b);
    };
    add(T, H, D, -W / 2 + T / 2, H / 2, D / 2, 'y', 1);
    add(T, H, D, W / 2 - T / 2, H / 2, D / 2, 'y', 2);
    add(W, 0.1, D, 0, 0.05, D / 2, 'x', 3);
    add(W + 0.04, T, D + 0.02, 0, H - T / 2, D / 2 + 0.01, 'x', 4);
    const back = new THREE.BoxGeometry(W - 2 * T, H - 0.1, 0.012);
    back.translate(0, H / 2 + 0.05, 0.006);
    grainUV(back, 'y', 5, 0, 1.4);
    parts.push(back);
    const shelfYs = [0.1, 0.55, 0.98, 1.4, 1.82];
    for (const y of shelfYs.slice(1)) add(W - 2 * T, T * 0.9, D - 0.02, 0, y, D / 2, 'x', 6);
    const g = merge(parts);
    parts.forEach((p) => p.dispose());
    mk(g, M.mahogany, 'Bookshelf_Carcass', shelf);
    // mahkota molding
    const crown = sweepProfile(
      [new THREE.Vector3(-W / 2 - 0.02, H, 0), new THREE.Vector3(-W / 2 - 0.02, H, D + 0.02), new THREE.Vector3(W / 2 + 0.02, H, D + 0.02), new THREE.Vector3(W / 2 + 0.02, H, 0)],
      PROFILES.crown().map(([x, y]) => [x * 0.35, y * 0.35] as P2),
      new THREE.Vector3(0, 1, 0),
      false
    );
    mk(crown, M.mahogany, 'Bookshelf_Crown', shelf);
    // buku individual (instanced): sampul berwarna + blok halaman
    const rnd = (k: number) => noise2(k * 1.37, 0.71, 81) * 0.5 + 0.5;
    const palette = ['#5d2a2a', '#2e3f52', '#3b4d3a', '#6b5a3a', '#7a2e2a', '#1f2a36', '#8a6a3a', '#4a3a52', '#2a4a4a', '#6a4a2a'];
    const covers: Array<{ m: THREE.Matrix4; c: THREE.Color }> = [];
    const pages: THREE.Matrix4[] = [];
    let k = 0;
    const deco: THREE.BufferGeometry[] = [];
    shelfYs.forEach((y0, si) => {
      const yBase = y0 + (si === 0 ? 0.05 : T * 0.45);
      const room = (si < shelfYs.length - 1 ? shelfYs[si + 1] - T * 0.45 : H - T) - yBase;
      let x = -W / 2 + T + 0.01;
      const xEnd = W / 2 - T - 0.01;
      const decoAt = si === 1 ? 0.35 : si === 3 ? -0.2 : 99;
      while (x < xEnd - 0.03) {
        if (Math.abs(x - decoAt) < 0.12) { x += 0.24; continue; }
        const th = 0.022 + rnd(k) * 0.03;
        const h = Math.min(room - 0.02, 0.2 + rnd(k + 50) * 0.13);
        const d = 0.17 + rnd(k + 90) * 0.08;
        const lean = rnd(k + 130) > 0.93 ? 0.18 : 0;
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -lean);
        const pos = new THREE.Vector3(x + th / 2 + lean * h * 0.5, yBase + h / 2, D - d / 2 - 0.02);
        covers.push({ m: new THREE.Matrix4().compose(pos, q, new THREE.Vector3(th, h, d)), c: new THREE.Color(palette[Math.floor(rnd(k + 170) * palette.length)]) });
        pages.push(new THREE.Matrix4().compose(pos.clone().add(new THREE.Vector3(0, 0, 0.004)), q, new THREE.Vector3(th * 0.82, h * 0.94, d * 0.97)));
        x += th + 0.002 + lean * h;
        k++;
      }
      if (decoAt < 90) {
        if (si === 1) {
          const globe = new THREE.SphereGeometry(0.075, 32, 20);
          globe.translate(decoAt, yBase + 0.12, D / 2 + 0.02);
          deco.push(globe);
        } else {
          const urn = lathe([[0, 0], [0.04, 0], [0.05, 0.02], [0.04, 0.05], [0.07, 0.12], [0.06, 0.17], [0.03, 0.2], [0.04, 0.22], [0, 0.22]], 32);
          urn.translate(decoAt, yBase, D / 2 + 0.02);
          deco.push(urn);
        }
      }
    });
    const coverGeo = bevelBox(1, 1, 1, 0.06, 2);
    const coverMat = new THREE.MeshPhysicalMaterial({ roughness: 0.62, sheen: 0.3, map: spineTexture() });
    disposables.push(coverMat);
    const ci = new THREE.InstancedMesh(coverGeo, coverMat, covers.length);
    covers.forEach((b, i) => { ci.setMatrixAt(i, b.m); ci.setColorAt(i, b.c); });
    ci.name = 'Books_Covers';
    ci.castShadow = true;
    ci.receiveShadow = true;
    shelf.add(ci);
    const pi = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.paper, pages.length);
    pages.forEach((m, i) => pi.setMatrixAt(i, m));
    pi.name = 'Books_Pages';
    pi.receiveShadow = true;
    shelf.add(pi);
    if (deco.length) {
      const globeMat = new THREE.MeshPhysicalMaterial({ color: '#8a7350', roughness: 0.4, clearcoat: 0.8 });
      disposables.push(globeMat);
      mk(deco[0], globeMat, 'Bookshelf_Globe', shelf);
      if (deco[1]) mk(deco[1], M.ceramic, 'Bookshelf_Urn', shelf);
    }
  }

  /* ── tanaman (fiddle-leaf fig) dalam pot keramik ── */
  const plant = new THREE.Group();
  plant.name = 'Plant_FiddleLeafFig';
  plant.position.set(1.15, 0, ROOM.z0 + 0.45);
  group.add(plant);
  {
    const pot = lathe([[0, 0], [0.16, 0], [0.17, 0.02], [0.19, 0.08], [0.22, 0.3], [0.235, 0.36], [0.245, 0.38], [0.23, 0.385], [0.21, 0.37], [0, 0.37]], 64);
    const potMat = new THREE.MeshPhysicalMaterial({ color: '#efe9de', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
    disposables.push(potMat);
    mk(pot, potMat, 'Plant_Pot', plant);
    const soil = new THREE.CircleGeometry(0.21, 48);
    soil.rotateX(-Math.PI / 2);
    soil.translate(0, 0.35, 0);
    mk(soil, M.soil, 'Plant_Soil', plant, false);
    const trunkC = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.34, 0), new THREE.Vector3(0.02, 0.8, 0.01), new THREE.Vector3(-0.01, 1.25, 0.02), new THREE.Vector3(0.03, 1.55, -0.01)]);
    const trunk = new THREE.TubeGeometry(trunkC, 40, 0.018, 10, false);
    const barkMat = new THREE.MeshStandardMaterial({ color: '#6a5a46', roughness: 0.95 });
    disposables.push(barkMat);
    mk(trunk, barkMat, 'Plant_Trunk', plant);
    // daun biola: bentuk + lengkung + tulang daun
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.bezierCurveTo(0.08, 0.03, 0.13, 0.16, 0.11, 0.26);
    leafShape.bezierCurveTo(0.1, 0.32, 0.03, 0.34, 0, 0.3);
    leafShape.bezierCurveTo(-0.03, 0.34, -0.1, 0.32, -0.11, 0.26);
    leafShape.bezierCurveTo(-0.13, 0.16, -0.08, 0.03, 0, 0);
    const leafBase = new THREE.ShapeGeometry(leafShape, 16);
    // subdivisi kasar lewat pelengkungan per-vertex (cekung sepanjang tulang daun)
    const leaves: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 34; i++) {
      const t = 0.25 + (i / 34) * 0.75;
      const p = trunkC.getPoint(Math.min(1, t));
      const a = i * 2.39996;
      const g = leafBase.clone();
      const pa = g.getAttribute('position') as THREE.BufferAttribute;
      for (let v = 0; v < pa.count; v++) {
        const x = pa.getX(v), y = pa.getY(v);
        pa.setZ(v, 0.25 * x * x * 6 - 0.15 * y * y + 0.01 * Math.sin(y * 40));
      }
      g.computeVertexNormals();
      const s = 0.75 + 0.5 * (1 - Math.abs(t - 0.7));
      g.scale(s, s, s);
      g.rotateX(-0.9 + (i % 3) * 0.2);
      g.rotateY(a);
      g.translate(p.x + Math.cos(a) * 0.03, p.y, p.z - Math.sin(a) * 0.03);
      leaves.push(g);
    }
    const lg = merge(leaves);
    leaves.forEach((l) => l.dispose());
    leafBase.dispose();
    mk(lg, M.leaf, 'Plant_Leaves', plant);
  }

  /* ── lukisan berbingkai emas ── */
  const paintings: Array<{ pos: THREE.Vector3; rotY: number; w: number; h: number; seed: number }> = [
    { pos: new THREE.Vector3(ROOM.x1 - 0.02, 2.05, -0.95), rotY: -Math.PI / 2, w: 1.3, h: 0.95, seed: 3 },
    { pos: new THREE.Vector3(ROOM.x1 - 0.02, 1.95, 2.25), rotY: -Math.PI / 2, w: 0.7, h: 0.9, seed: 8 },
    { pos: new THREE.Vector3(ROOM.x0 + 0.02, 2.0, -0.2), rotY: Math.PI / 2, w: 1.0, h: 0.75, seed: 12 },
    { pos: new THREE.Vector3(2.35, 2.0, ROOM.z0 + 0.02), rotY: 0, w: 0.9, h: 0.7, seed: 21 },
  ];
  paintings.forEach((P, i) => {
    const g = new THREE.Group();
    g.name = `Painting_${i}`;
    g.position.copy(P.pos);
    g.rotation.y = P.rotY;
    group.add(g);
    const canvasMat = new THREE.MeshStandardMaterial({ map: paintingTexture(P.seed), roughness: 0.55 });
    disposables.push(canvasMat);
    const cv = new THREE.PlaneGeometry(P.w, P.h);
    cv.translate(0, 0, 0.012);
    mk(cv, canvasMat, 'Painting_Canvas', g, false);
    const path = rectPath(new THREE.Vector3(-P.w / 2, -P.h / 2, 0.01), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), P.w, P.h);
    const fr = sweepProfile(path, swapP(PROFILES.gildedFrame()), new THREE.Vector3(0, 0, 1), true);
    // pastikan bingkai melebar keluar dari kanvas
    fr.computeBoundingBox();
    if (fr.boundingBox!.max.x < P.w / 2 + 0.02) {
      fr.dispose();
      mk(sweepProfile(path.slice().reverse(), swapP(PROFILES.gildedFrame()), new THREE.Vector3(0, 0, 1), true), M.gold, 'Painting_Frame', g);
    } else mk(fr, M.gold, 'Painting_Frame', g);
    const backing = new THREE.BoxGeometry(P.w + 0.1, P.h + 0.1, 0.012);
    backing.translate(0, 0, 0.004);
    mk(backing, M.section, 'Painting_Backing', g, false);
  });

  return {
    group,
    lampLight,
    lampShadeMat: M.shadeFabric,
    update: () => {},
    dispose: () => disposables.forEach((m) => m.dispose()),
  };
}

function addBookStack(parent: THREE.Object3D, M: RoomMats, base: THREE.Vector3, rot: number, books: Array<[string, number]>, disp: THREE.Material[]) {
  let y = base.y;
  books.forEach(([col, th], i) => {
    const w = 0.22 - i * 0.02, d = 0.16 - i * 0.012;
    const cover = bevelBox(w, th, d, 0.003, 2);
    const m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.6, sheen: 0.3 });
    disp.push(m);
    const c = mk(cover, m, 'Book_Cover', parent);
    c.position.set(base.x, y + th / 2, base.z);
    c.rotation.y = rot + i * 0.12;
    const pg = new THREE.BoxGeometry(w - 0.01, th * 0.82, d - 0.006);
    const p = mk(pg, M.paper, 'Book_Pages', parent);
    p.position.copy(c.position).add(new THREE.Vector3(0.003, 0, 0));
    p.rotation.y = c.rotation.y;
    y += th;
  });
}

/** Tekstur punggung buku: pita emas & label judul (diwarnai per instans lewat instanceColor). */
function spineTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 64, 256);
  g.fillStyle = 'rgba(212,173,92,0.9)';
  for (const y of [18, 26, 220, 228]) g.fillRect(0, y, 64, 3);
  g.fillStyle = 'rgba(30,20,10,0.25)';
  g.fillRect(8, 70, 48, 60);
  g.fillStyle = 'rgba(212,173,92,0.85)';
  for (let i = 0; i < 4; i++) g.fillRect(14, 80 + i * 11, 36 - i * 5, 3);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
