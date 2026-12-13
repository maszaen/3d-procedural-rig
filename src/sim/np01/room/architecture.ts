/**
 * np01/room/architecture.ts — Arsitektur ruang keluarga klasik (3 sisi tertutup, sisi depan +z terbuka ke kamera).
 * Interior x ∈ [−4.5, 4.5], z ∈ [−3.8, 3.8], lantai y=0, langit-langit y=3.7.
 */
import * as THREE from 'three';
import type { RoomMats } from './mats';
import { sweepProfile, PROFILES, rectPath, bevelBox, raisedPanel, lathe, merge, type P2 } from './geo';
import { noise2 } from './tex';

export const ROOM = { x0: -4.5, x1: 4.5, z0: -3.8, z1: 3.8, h: 3.7, wallT: 0.25 } as const;
/** jendela (dinding belakang) & pintu (dinding kiri) */
export const WINDOW = { x0: -1.75, x1: 0.55, y0: 0.8, y1: 3.0 } as const;
export const DOOR = { z0: -2.45, z1: -1.45, h: 2.3 } as const;

interface Wall { o: THREE.Vector3; dir: THREE.Vector3; n: THREE.Vector3; len: number }
const WALLS: Record<'left' | 'back' | 'right', Wall> = {
  left: { o: new THREE.Vector3(ROOM.x0, 0, ROOM.z1), dir: new THREE.Vector3(0, 0, -1), n: new THREE.Vector3(1, 0, 0), len: ROOM.z1 - ROOM.z0 },
  back: { o: new THREE.Vector3(ROOM.x0, 0, ROOM.z0), dir: new THREE.Vector3(1, 0, 0), n: new THREE.Vector3(0, 0, 1), len: ROOM.x1 - ROOM.x0 },
  right: { o: new THREE.Vector3(ROOM.x1, 0, ROOM.z0), dir: new THREE.Vector3(0, 0, 1), n: new THREE.Vector3(-1, 0, 0), len: ROOM.z1 - ROOM.z0 },
};
const UP = new THREE.Vector3(0, 1, 0);
const wp = (w: Wall, s: number, y: number, off = 0) => w.o.clone().addScaledVector(w.dir, s).addScaledVector(UP, y).addScaledVector(w.n, off);
const DOOR_S: [number, number] = [ROOM.z1 - DOOR.z1, ROOM.z1 - DOOR.z0];
const WIN_S: [number, number] = [WINDOW.x0 - ROOM.x0, WINDOW.x1 - ROOM.x0];
const CASE_W = 0.11;

/** UV planar dari posisi dunia (skala m→uv) berdasar sumbu normal dominan. */
export function worldUV(g: THREE.BufferGeometry, scale = 0.5) {
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u: number, v: number;
    if (ax >= ay && ax >= az) { u = p.getZ(i); v = p.getY(i); } else if (ay >= az) { u = p.getX(i); v = p.getZ(i); } else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u * scale;
    uv[i * 2 + 1] = v * scale;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** UV serat kayu: u sepanjang sumbu serat, v melintang (dipilih lajur atlas). */
export function grainUV(g: THREE.BufferGeometry, axis: 'x' | 'y' | 'z', lane = 0, offset = 0, metersPerTex = 2.2) {
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const along = axis === 'x' ? x : axis === 'y' ? y : z;
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let across: number;
    if (axis === 'x') across = ay > az ? z : y;
    else if (axis === 'y') across = ax > az ? z : x;
    else across = ay > ax ? x : y;
    uv[i * 2] = along / metersPerTex + offset;
    uv[i * 2 + 1] = (lane + ((across * 4) % 1 + 1) % 1) / 8;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

function swap(p: P2[]): P2[] {
  return p.map(([x, y]) => [y, x]);
}
/** Bingkai molding di bidang dinding (path = tepi dalam), melebar keluar dari pusat. */
export function frameOnWall(path: THREE.Vector3[], normal: THREE.Vector3, profile: P2[], closed = true) {
  const c = path.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / path.length);
  const d = new THREE.Vector3().subVectors(path[1], path[0]);
  const out = new THREE.Vector3().crossVectors(normal, d).normalize();
  const mid = path[0].clone().lerp(path[1], 0.5);
  const toC = c.clone().sub(mid);
  const pts = out.dot(toC) > 0 ? path.slice().reverse() : path;
  return sweepProfile(pts, swap(profile), normal, closed);
}

function mesh(g: THREE.BufferGeometry, m: THREE.Material, name: string, shadow = true) {
  const x = new THREE.Mesh(g, m);
  x.name = name;
  x.castShadow = shadow;
  x.receiveShadow = true;
  return x;
}

export function buildArchitecture(M: RoomMats) {
  const group = new THREE.Group();
  group.name = 'NP01_Room_Architecture';

  /* ── lantai papan oak ── */
  {
    const W = 0.15, T = 0.022;
    const tpl = bevelBox(W - 0.0025, T, 1, 0.0022, 2);
    const parts: THREE.BufferGeometry[] = [];
    let row = 0;
    for (let x = ROOM.x0; x < ROOM.x1 - 1e-3; x += W, row++) {
      let z = ROOM.z0 - (noise2(row * 1.7, 3.1, 5) * 0.5 + 0.5) * 1.1;
      let k = 0;
      while (z < ROOM.z1) {
        const L0 = 1.2 + (noise2(row * 3.3, k * 2.1, 6) * 0.5 + 0.5) * 1.2;
        const za = Math.max(z, ROOM.z0), zb = Math.min(z + L0, ROOM.z1);
        const L = zb - za;
        if (L > 0.05) {
          const g = tpl.clone();
          g.scale(1, 1, L);
          const dy = noise2(row * 5.1, k * 4.7, 7) * 0.0006;
          g.translate(x + W / 2, -T / 2 + dy, (za + zb) / 2);
          const lane = Math.floor((noise2(row * 2.9, k * 1.3, 8) * 0.5 + 0.5) * 7.99);
          const off = noise2(row * 0.7, k * 9.1, 9) * 3;
          grainUV(g, 'z', lane, off, 2.2);
          const tint = 0.9 + 0.1 * (noise2(row * 8.3, k * 6.1, 10) * 0.5 + 0.5);
          const col = new Float32Array(g.getAttribute('position').count * 3).fill(tint);
          g.setAttribute('color', new THREE.BufferAttribute(col, 3));
          parts.push(g);
        }
        z += L0;
        k++;
      }
    }
    const merged = new THREE.BufferGeometry();
    {
      const nonIdx = parts.map((p) => p.toNonIndexed());
      const count = nonIdx.reduce((a, g) => a + g.getAttribute('position').count, 0);
      const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2), col = new Float32Array(count * 3);
      let o = 0;
      for (const g of nonIdx) {
        const c = g.getAttribute('position').count;
        pos.set(g.getAttribute('position').array as Float32Array, o * 3);
        nor.set(g.getAttribute('normal').array as Float32Array, o * 3);
        uv.set(g.getAttribute('uv').array as Float32Array, o * 2);
        col.set(g.getAttribute('color').array as Float32Array, o * 3);
        o += c;
        g.dispose();
      }
      merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    parts.forEach((p) => p.dispose());
    tpl.dispose();
    group.add(mesh(merged, M.oakFloor, 'Floor_OakPlanks', false));
    const sub = new THREE.BoxGeometry(ROOM.x1 - ROOM.x0 + ROOM.wallT * 2, 0.3, ROOM.z1 - ROOM.z0 + ROOM.wallT);
    sub.translate(0, -0.172, (ROOM.z0 + ROOM.z1) / 2 - ROOM.wallT / 2);
    group.add(mesh(sub, M.section, 'Floor_Structure', false));
  }

  /* ── dinding (dengan bukaan jendela & pintu) ── */
  {
    const T = ROOM.wallT, H = ROOM.h;
    const boxes: THREE.BufferGeometry[] = [];
    const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
      g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      boxes.push(g);
    };
    // belakang
    const bz0 = ROOM.z0 - T, bz1 = ROOM.z0;
    box(ROOM.x0 - T, WINDOW.x0, 0, H, bz0, bz1);
    box(WINDOW.x1, ROOM.x1 + T, 0, H, bz0, bz1);
    box(WINDOW.x0, WINDOW.x1, 0, WINDOW.y0, bz0, bz1);
    box(WINDOW.x0, WINDOW.x1, WINDOW.y1, H, bz0, bz1);
    // kiri
    const lx0 = ROOM.x0 - T, lx1 = ROOM.x0;
    box(lx0, lx1, 0, H, DOOR.z1, ROOM.z1);
    box(lx0, lx1, 0, H, ROOM.z0, DOOR.z0);
    box(lx0, lx1, DOOR.h, H, DOOR.z0, DOOR.z1);
    // kanan
    box(ROOM.x1, ROOM.x1 + T, 0, H, ROOM.z0, ROOM.z1);
    const g = merge(boxes.map((b) => worldUV(b, 0.45)));
    boxes.forEach((b) => b.dispose());
    group.add(mesh(g, M.plaster, 'Walls_Plaster', true));
    // langit-langit
    const c = new THREE.BoxGeometry(ROOM.x1 - ROOM.x0 + T * 2, 0.22, ROOM.z1 - ROOM.z0 + T);
    c.translate(0, H + 0.11, (ROOM.z0 + ROOM.z1) / 2 - T / 2);
    group.add(mesh(worldUV(c, 0.45), M.plaster, 'Ceiling_Plaster', false));
  }

  /* ── molding: crown, baseboard, chair rail, panel dinding ── */
  {
    const trimGeos: THREE.BufferGeometry[] = [];
    const U = (y: number, off = 0.0005) => [
      new THREE.Vector3(ROOM.x0 + off, y, ROOM.z1),
      new THREE.Vector3(ROOM.x0 + off, y, ROOM.z0 + off),
      new THREE.Vector3(ROOM.x1 - off, y, ROOM.z0 + off),
      new THREE.Vector3(ROOM.x1 - off, y, ROOM.z1),
    ];
    // jalur U mengalir kiri→belakang→kanan: outward (up × dir) harus menunjuk ke dalam ruang
    const runU = (pts: THREE.Vector3[], prof: P2[]) => {
      const d = new THREE.Vector3().subVectors(pts[1], pts[0]);
      const out = new THREE.Vector3().crossVectors(UP, d).normalize();
      const toRoom = new THREE.Vector3(0, pts[0].y, 0).sub(pts[0].clone().lerp(pts[1], 0.5));
      return sweepProfile(out.dot(toRoom) < 0 ? pts.slice().reverse() : pts, prof, UP, false);
    };
    trimGeos.push(runU(U(ROOM.h - 0.26), PROFILES.crown()));
    // baseboard: putus di pintu
    const bL = WALLS.left;
    const casingOut = CASE_W;
    trimGeos.push(runU([wp(bL, 0, 0, 0.0005), wp(bL, DOOR_S[0] - casingOut, 0, 0.0005)], PROFILES.baseboard()));
    trimGeos.push(runU([wp(bL, DOOR_S[1] + casingOut, 0, 0.0005), new THREE.Vector3(ROOM.x0 + 0.0005, 0, ROOM.z0 + 0.0005), new THREE.Vector3(ROOM.x1 - 0.0005, 0, ROOM.z0 + 0.0005), new THREE.Vector3(ROOM.x1 - 0.0005, 0, ROOM.z1)], PROFILES.baseboard()));
    // chair rail 0.92: putus di pintu & jendela
    const yr = 0.92;
    const bB = WALLS.back;
    trimGeos.push(runU([wp(bL, 0, yr, 0.0005), wp(bL, DOOR_S[0] - casingOut, yr, 0.0005)], PROFILES.chairRail()));
    trimGeos.push(runU([wp(bL, DOOR_S[1] + casingOut, yr, 0.0005), new THREE.Vector3(ROOM.x0 + 0.0005, yr, ROOM.z0 + 0.0005), wp(bB, WIN_S[0] - casingOut, yr, 0.0005)], PROFILES.chairRail()));
    trimGeos.push(runU([wp(bB, WIN_S[1] + casingOut, yr, 0.0005), new THREE.Vector3(ROOM.x1 - 0.0005, yr, ROOM.z0 + 0.0005), new THREE.Vector3(ROOM.x1 - 0.0005, yr, ROOM.z1)], PROFILES.chairRail()));

    // panel bingkai dinding (bawah: wainscot, atas: panel tinggi)
    const panelRow = (w: Wall, s0: number, s1: number, y0: number, y1: number, target: number) => {
      const span = s1 - s0;
      if (span < 0.5) return;
      const n = Math.max(1, Math.round(span / target));
      const gap = 0.16;
      const pw = (span - gap * (n + 1)) / n;
      for (let i = 0; i < n; i++) {
        const sa = s0 + gap + i * (pw + gap);
        const path = rectPath(wp(w, sa, y0, 0.0008), w.dir, UP, pw, y1 - y0);
        trimGeos.push(frameOnWall(path, w.n, PROFILES.panelFrame()));
      }
    };
    const segs: Array<[Wall, number, number]> = [
      [bL, 0.25, DOOR_S[0] - casingOut - 0.05],
      [bL, DOOR_S[1] + casingOut + 0.05, bL.len - 0.05],
      [bB, 0.05, WIN_S[0] - casingOut - 0.05],
      [bB, WIN_S[1] + casingOut + 0.05, bB.len - 0.05],
      [WALLS.right, 0.05, WALLS.right.len - 0.25],
    ];
    for (const [w, a, b] of segs) {
      panelRow(w, a, b, 0.3, 0.78, 0.95);
      panelRow(w, a, b, 1.2, 3.12, 1.25);
    }
    // bingkai tray langit-langit
    const tray = [
      new THREE.Vector3(-3.55, ROOM.h - 0.0005, -2.85), new THREE.Vector3(3.55, ROOM.h - 0.0005, -2.85),
      new THREE.Vector3(3.55, ROOM.h - 0.0005, 2.85), new THREE.Vector3(-3.55, ROOM.h - 0.0005, 2.85),
    ];
    trimGeos.push(frameOnWall(tray, new THREE.Vector3(0, -1, 0), PROFILES.panelFrame().map(([x, y]) => [x * 1.4, y * 1.6] as P2)));
    const tray2 = tray.map((p) => new THREE.Vector3(p.x * 0.96, p.y, p.z * 0.94));
    trimGeos.push(frameOnWall(tray2, new THREE.Vector3(0, -1, 0), PROFILES.panelFrame()));
    const g = merge(trimGeos);
    trimGeos.forEach((x) => x.dispose());
    group.add(mesh(g, M.trim, 'Moldings_Trim', true));
  }

  /* ── medallion langit-langit ── */
  {
    const prof: P2[] = [[0, -0.005], [0.06, -0.012], [0.09, -0.05], [0.12, -0.058], [0.15, -0.045], [0.2, -0.05], [0.24, -0.035], [0.3, -0.04], [0.36, -0.025], [0.42, -0.03], [0.47, -0.012], [0.5, -0.006], [0.5, 0]];
    const parts: THREE.BufferGeometry[] = [lathe(prof.map(([r, y]) => [r, y] as P2), 96)];
    // kelopak akantus
    const petal = new THREE.Shape();
    petal.moveTo(0, 0);
    petal.bezierCurveTo(0.035, 0.03, 0.03, 0.12, 0, 0.16);
    petal.bezierCurveTo(-0.03, 0.12, -0.035, 0.03, 0, 0);
    const pg = new THREE.ExtrudeGeometry(petal, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3, curveSegments: 10 });
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const c = pg.clone();
      c.rotateX(Math.PI / 2);
      c.translate(0, -0.04, 0.18);
      c.rotateY(a);
      parts.push(c);
    }
    const g = merge(parts);
    parts.forEach((p) => p.dispose());
    pg.dispose();
    g.translate(0, ROOM.h, 0);
    group.add(mesh(g, M.trim, 'Ceiling_Medallion', false));
  }

  /* ── jendela kasemen + kusen + tirai ── */
  group.add(buildWindow(M));
  /* ── pintu ── */
  group.add(buildDoor(M));
  return group;
}

function buildWindow(M: RoomMats) {
  const g = new THREE.Group();
  g.name = 'Window_Casement';
  const T = ROOM.wallT;
  const { x0, x1, y0, y1 } = WINDOW;
  const zIn = ROOM.z0, zOut = ROOM.z0 - T;
  const trimParts: THREE.BufferGeometry[] = [];
  // pelapis kusen di ketebalan dinding
  const liner = (gx0: number, gx1: number, gy0: number, gy1: number) => {
    const b = new THREE.BoxGeometry(gx1 - gx0, gy1 - gy0, T);
    b.translate((gx0 + gx1) / 2, (gy0 + gy1) / 2, (zIn + zOut) / 2);
    trimParts.push(b);
  };
  liner(x0 - 0.02, x0, y0, y1);
  liner(x1, x1 + 0.02, y0, y1);
  liner(x0, x1, y1, y1 + 0.02);
  // ambang dalam (stool) & apron
  const stool = bevelBox(x1 - x0 + 0.34, 0.035, T * 0.6 + 0.07, 0.008);
  stool.translate((x0 + x1) / 2, y0 - 0.0175 + 0.002, zIn + 0.035 - T * 0.3);
  trimParts.push(stool);
  const apron = sweepProfile(
    [new THREE.Vector3(x1 + 0.12, y0 - 0.035, zIn + 0.0005), new THREE.Vector3(x0 - 0.12, y0 - 0.035, zIn + 0.0005)],
    swap(PROFILES.casing()).map(([x, y]) => [-x, y] as P2),
    new THREE.Vector3(0, 0, 1),
    false
  );
  trimParts.push(apron);
  // arsitraf (casing) kiri-atas-kanan
  const cpath = [new THREE.Vector3(x0, y0, zIn + 0.0005), new THREE.Vector3(x0, y1, zIn + 0.0005), new THREE.Vector3(x1, y1, zIn + 0.0005), new THREE.Vector3(x1, y0, zIn + 0.0005)];
  trimParts.push(frameOnWall(cpath, new THREE.Vector3(0, 0, 1), PROFILES.casing(), false));
  // daun jendela: rangka
  const zs = zIn - T * 0.45;
  const fw = 0.06;
  const add = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const b = bevelBox(w, h, d, 0.004);
    b.translate(x, y, z);
    trimParts.push(b);
  };
  add(x1 - x0, fw, 0.07, (x0 + x1) / 2, y0 + fw / 2, zs);
  add(x1 - x0, fw, 0.07, (x0 + x1) / 2, y1 - fw / 2, zs);
  add(fw, y1 - y0, 0.07, x0 + fw / 2, (y0 + y1) / 2, zs);
  add(fw, y1 - y0, 0.07, x1 - fw / 2, (y0 + y1) / 2, zs);
  const yT = 2.42;
  add(x1 - x0, 0.07, 0.08, (x0 + x1) / 2, yT, zs);
  const xm = (x0 + x1) / 2;
  add(0.07, yT - y0, 0.08, xm, (y0 + yT) / 2, zs + 0.005);
  // muntin & kaca
  const glassParts: THREE.BufferGeometry[] = [];
  const pane = (ax: number, bx: number, ay: number, by: number, cols: number, rows: number) => {
    const mw = 0.024;
    for (let i = 1; i < cols; i++) add(mw, by - ay, 0.035, ax + ((bx - ax) * i) / cols, (ay + by) / 2, zs);
    for (let j = 1; j < rows; j++) add(bx - ax, mw, 0.035, (ax + bx) / 2, ay + ((by - ay) * j) / rows, zs);
    const gl = new THREE.BoxGeometry(bx - ax, by - ay, 0.005);
    gl.translate((ax + bx) / 2, (ay + by) / 2, zs - 0.004);
    glassParts.push(gl);
  };
  pane(x0 + fw, xm - 0.035, y0 + fw, yT - 0.035, 2, 3);
  pane(xm + 0.035, x1 - fw, y0 + fw, yT - 0.035, 2, 3);
  pane(x0 + fw, x1 - fw, yT + 0.035, y1 - fw, 4, 1);
  const tg = merge(trimParts);
  trimParts.forEach((p) => p.dispose());
  g.add(mesh(tg, M.trim, 'Window_Frame', true));
  const gg = merge(glassParts);
  glassParts.forEach((p) => p.dispose());
  const glassMesh = mesh(gg, M.glass, 'Window_Glass', false);
  glassMesh.receiveShadow = false;
  g.add(glassMesh);
  // gagang espagnolette kuningan
  const handle = new THREE.Group();
  const plate = bevelBox(0.03, 0.14, 0.008, 0.003);
  handle.add(mesh(plate, M.brass, 'Window_HandlePlate'));
  const lever = lathe([[0, 0], [0.008, 0.002], [0.007, 0.09], [0.011, 0.1], [0, 0.112]], 20);
  lever.rotateX(Math.PI / 2);
  lever.rotateY(0);
  const lv = mesh(lever, M.brass, 'Window_Lever');
  lv.rotation.z = -Math.PI / 2;
  lv.position.set(0, 0.02, 0.01);
  handle.add(lv);
  handle.position.set(xm, 1.45, zs + 0.045);
  g.add(handle);

  // ── tirai: rel + finial + cincin ──
  const rodY = 3.27, rodZ = ROOM.z0 + 0.13;
  const rx0 = x0 - 0.62, rx1 = x1 + 0.62;
  const rod = new THREE.CylinderGeometry(0.016, 0.016, rx1 - rx0, 24);
  rod.rotateZ(Math.PI / 2);
  rod.translate((rx0 + rx1) / 2, rodY, rodZ);
  const brassParts: THREE.BufferGeometry[] = [rod];
  const finial = lathe([[0, 0], [0.026, 0.004], [0.03, 0.02], [0.02, 0.03], [0.034, 0.055], [0.04, 0.075], [0.032, 0.1], [0.012, 0.12], [0.016, 0.13], [0, 0.145]], 32);
  for (const [x, s] of [[rx0, -1], [rx1, 1]] as const) {
    const f = finial.clone();
    f.rotateZ(-s * Math.PI / 2);
    f.translate(x, rodY, rodZ);
    brassParts.push(f);
  }
  for (const x of [rx0 + 0.18, (rx0 + rx1) / 2, rx1 - 0.18]) {
    const br = lathe([[0, 0], [0.035, 0], [0.035, 0.008], [0.01, 0.012], [0.008, 0.11], [0.014, 0.12], [0, 0.125]], 24);
    br.rotateX(Math.PI / 2);
    br.translate(x, rodY, ROOM.z0);
    brassParts.push(br);
  }
  const rings: number[] = [];
  for (let x = rx0 + 0.08; x < rx1 - 0.06; x += 0.1) rings.push(x);
  for (const x of rings) {
    const r = new THREE.TorusGeometry(0.026, 0.004, 8, 24);
    r.rotateY(Math.PI / 2);
    r.translate(x, rodY - 0.004, rodZ);
    brassParts.push(r);
  }
  const bg = merge(brassParts);
  brassParts.forEach((p) => p.dispose());
  finial.dispose();
  g.add(mesh(bg, M.brass, 'Curtain_Rod_Finials_Rings', true));

  // tirai sheer (dalam) & drape (luar, diikat)
  g.add(mesh(curtain({ x0: x0 - 0.15, x1: x1 + 0.15, top: rodY - 0.03, z: rodZ - 0.05, folds: 0.1, amp: 0.022, tie: null }), M.sheer, 'Curtain_Sheer', false));
  g.add(mesh(curtain({ x0: rx0 + 0.04, x1: x0 + 0.28, top: rodY - 0.03, z: rodZ + 0.045, folds: 0.15, amp: 0.05, tie: { x: rx0 + 0.16, y: 1.05 } }), M.drape, 'Curtain_Drape_L', true));
  g.add(mesh(curtain({ x0: x1 - 0.28, x1: rx1 - 0.04, top: rodY - 0.03, z: rodZ + 0.045, folds: 0.15, amp: 0.05, tie: { x: rx1 - 0.16, y: 1.05 } }), M.drape, 'Curtain_Drape_R', true));
  // tieback: tali melingkar + rumbai
  for (const x of [rx0 + 0.16, rx1 - 0.16]) {
    const loop = new THREE.TorusGeometry(0.1, 0.012, 10, 40);
    loop.scale(1, 0.32, 0.9);
    loop.rotateX(Math.PI / 2);
    loop.translate(x, 1.05, rodZ + 0.02);
    const tassel = lathe([[0, 0], [0.012, 0.004], [0.016, 0.02], [0.012, 0.03], [0.024, 0.06], [0.03, 0.12], [0.026, 0.135], [0, 0.14]], 24);
    tassel.rotateX(Math.PI);
    tassel.translate(x + (x < 0 ? 0.09 : -0.09), 1.03, rodZ + 0.07);
    const tg2 = merge([loop, tassel]);
    loop.dispose();
    tassel.dispose();
    g.add(mesh(tg2, M.gold, 'Curtain_Tieback', true));
  }
  return g;
}

/** Tirai berlipat dengan ketebalan & kelim. tie = titik ikat (sisi luar) atau null (tergerai). */
function curtain(o: { x0: number; x1: number; top: number; z: number; folds: number; amp: number; tie: { x: number; y: number } | null }) {
  const nx = 120, ny = 140;
  const bottom = 0.012;
  const width = o.x1 - o.x0;
  const nF = Math.max(2, Math.round(width / o.folds));
  const T = 0.004;
  const front: THREE.Vector3[] = [];
  const span = (y: number): [number, number] => {
    if (!o.tie) return [o.x0, o.x1];
    const tw = 0.2;
    const outerLeft = o.tie.x < (o.x0 + o.x1) / 2;
    const tieSpan: [number, number] = outerLeft ? [o.tie.x - 0.05, o.tie.x - 0.05 + tw] : [o.tie.x + 0.05 - tw, o.tie.x + 0.05];
    const botSpan: [number, number] = outerLeft ? [o.x0 - 0.02, o.x0 + width * 0.62] : [o.x1 - width * 0.62, o.x1 + 0.02];
    if (y >= o.tie.y) {
      const s = Math.pow(Math.min(1, (o.top - y) / (o.top - o.tie.y)), 1.6);
      const k = s * s * (3 - 2 * s);
      return [o.x0 + (tieSpan[0] - o.x0) * k, o.x1 + (tieSpan[1] - o.x1) * k];
    }
    const s = Math.min(1, (o.tie.y - y) / (o.tie.y - bottom));
    const k = Math.sin((s * Math.PI) / 2);
    return [tieSpan[0] + (botSpan[0] - tieSpan[0]) * k, tieSpan[1] + (botSpan[1] - tieSpan[1]) * k];
  };
  for (let j = 0; j <= ny; j++) {
    const y = o.top + (bottom - o.top) * (j / ny);
    const [a, b] = span(y);
    const comp = Math.min(3.2, width / Math.max(0.05, b - a));
    for (let i = 0; i <= nx; i++) {
      const u = i / nx;
      const x = a + (b - a) * u;
      const phase = u * nF * Math.PI * 2 + noise2(u * 6, 0.3, 61) * 0.6;
      const amp = o.amp * Math.sqrt(comp) * (0.85 + 0.15 * noise2(u * 9, y * 2, 62));
      const sway = noise2(u * 2 + 4, y * 0.8, 63) * 0.01;
      // lipatan "pinch pleat" di atas: lebih tajam
      const pleat = j < 3 ? 0.6 : 1;
      const z = o.z + Math.sin(phase) * amp * pleat + sway;
      front.push(new THREE.Vector3(x, y, z));
    }
  }
  // normal kasar per titik (untuk offset ketebalan)
  const idx = (i: number, j: number) => j * (nx + 1) + i;
  const nrm = front.map((_, k) => {
    const i = k % (nx + 1), j = Math.floor(k / (nx + 1));
    const a = front[idx(Math.min(nx, i + 1), j)].clone().sub(front[idx(Math.max(0, i - 1), j)]);
    const b = front[idx(i, Math.min(ny, j + 1))].clone().sub(front[idx(i, Math.max(0, j - 1))]);
    return new THREE.Vector3().crossVectors(b, a).normalize();
  });
  const pos: number[] = [], uv: number[] = [], ind: number[] = [];
  const pushSurf = (off: number, flip: boolean) => {
    const base = pos.length / 3;
    front.forEach((p, k) => {
      const j = Math.floor(k / (nx + 1));
      const hem = j > ny - 6 ? 2.2 : 1; // kelim bawah lebih tebal
      const q = p.clone().addScaledVector(nrm[k], off * hem);
      pos.push(q.x, q.y, q.z);
      uv.push(((k % (nx + 1)) / nx) * width * 2.2, (q.y) * 2.2);
    });
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = base + idx(i, j), b = base + idx(i + 1, j), c = base + idx(i + 1, j + 1), d = base + idx(i, j + 1);
      if (flip) ind.push(a, b, d, b, c, d);
      else ind.push(a, d, b, b, d, c);
    }
    return base;
  };
  const fBase = pushSurf(T / 2, false);
  const bBase = pushSurf(-T / 2, true);
  // tepi kiri, kanan, bawah
  const edge = (ks: number[]) => {
    for (let q = 0; q < ks.length - 1; q++) {
      const a = fBase + ks[q], b = fBase + ks[q + 1], c = bBase + ks[q + 1], d = bBase + ks[q];
      ind.push(a, b, d, b, c, d);
    }
  };
  edge(Array.from({ length: ny + 1 }, (_, j) => idx(0, j)));
  edge(Array.from({ length: ny + 1 }, (_, j) => idx(nx, ny - j)));
  edge(Array.from({ length: nx + 1 }, (_, i) => idx(i, ny)));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ind);
  g.computeVertexNormals();
  return g;
}

function buildDoor(M: RoomMats) {
  const g = new THREE.Group();
  g.name = 'Door_SixPanel';
  const T = ROOM.wallT;
  const zc = (DOOR.z0 + DOOR.z1) / 2, W = DOOR.z1 - DOOR.z0, H = DOOR.h;
  // grup lokal: x = tebal (masuk ruang +), y naik, z sepanjang lebar pintu
  const local = new THREE.Group();
  local.position.set(ROOM.x0, 0, zc);
  g.add(local);
  const trim: THREE.BufferGeometry[] = [];
  const wood: THREE.BufferGeometry[] = [];
  // kusen (jamb) dalam ketebalan dinding
  const jamb = (a: number, b: number, c: number, d: number, e: number, f: number) => {
    const bx = new THREE.BoxGeometry(b - a, d - c, f - e);
    bx.translate((a + b) / 2, (c + d) / 2, (e + f) / 2);
    trim.push(bx);
  };
  jamb(-T, 0, 0, H, -W / 2 - 0.02, -W / 2);
  jamb(-T, 0, 0, H, W / 2, W / 2 + 0.02);
  jamb(-T, 0, H, H + 0.02, -W / 2, W / 2);
  // stop
  jamb(-0.07, -0.05, 0, H, -W / 2, -W / 2 + 0.015);
  jamb(-0.07, -0.05, 0, H, W / 2 - 0.015, W / 2);
  jamb(-0.07, -0.05, H - 0.015, H, -W / 2, W / 2);
  // arsitraf
  const cpath = [new THREE.Vector3(0.0005, 0, W / 2), new THREE.Vector3(0.0005, H, W / 2), new THREE.Vector3(0.0005, H, -W / 2), new THREE.Vector3(0.0005, 0, -W / 2)];
  trim.push(frameOnWall(cpath, new THREE.Vector3(1, 0, 0), PROFILES.casing(), false));
  // plinth block
  for (const s of [-1, 1]) {
    const pb = bevelBox(0.032, 0.24, 0.13, 0.004);
    pb.translate(0.016, 0.12, s * (W / 2 + 0.055));
    trim.push(pb);
  }
  // daun pintu (rata dalam stop)
  const dT = 0.045, dx = -0.05 + dT / 2 + 0.001;
  const st = 0.12, railT = 0.12, lockR = 0.2, railB = 0.24;
  const dW = W - 0.006, dH = H - 0.008;
  const piece = (w: number, h: number, y: number, z: number, axis: 'y' | 'z', lane: number) => {
    const b = bevelBox(dT, h, w, 0.003);
    b.translate(dx, y, z);
    grainUV(b, axis, lane, z * 3.1 + y);
    wood.push(b);
  };
  piece(st, dH, dH / 2 + 0.004, -dW / 2 + st / 2, 'y', 1);
  piece(st, dH, dH / 2 + 0.004, dW / 2 - st / 2, 'y', 2);
  piece(0.1, dH - railT - railB, (railB + dH - railT) / 2 + 0.004, 0, 'y', 3); // mullion tengah
  piece(dW - 2 * st, railT, dH - railT / 2 + 0.004, 0, 'z', 4);
  piece(dW - 2 * st, railB, railB / 2 + 0.004, 0, 'z', 5);
  const yLock = 1.0;
  piece(dW - 2 * st, lockR, yLock, 0, 'z', 6);
  const yUpper = 1.72;
  piece(dW - 2 * st, 0.09, yUpper, 0, 'z', 7);
  // 6 panel tinggi
  const colW = (dW - 2 * st - 0.1) / 2;
  const rows: Array<[number, number]> = [
    [railB, yLock - lockR / 2],
    [yLock + lockR / 2, yUpper - 0.045],
    [yUpper + 0.045, dH - railT],
  ];
  for (const [ya, yb] of rows) {
    for (const s of [-1, 1]) {
      const p = raisedPanel(colW + 0.02, yb - ya + 0.02, 0.05, 0.012, 0.012);
      p.rotateY(Math.PI / 2);
      p.translate(dx - 0.012, (ya + yb) / 2 + 0.004, s * (colW / 2 + 0.05));
      grainUV(p, 'y', 2 + (s > 0 ? 1 : 0), ya);
      wood.push(p);
    }
  }
  const tg = merge(trim);
  trim.forEach((p) => p.dispose());
  local.add(mesh(tg, M.trim, 'Door_Frame_Casing', true));
  const wg = merge(wood);
  wood.forEach((p) => p.dispose());
  local.add(mesh(wg, M.mahogany, 'Door_Leaf_Mahogany', true));
  // engsel (sisi z negatif), gagang & lubang kunci (sisi z positif)
  const hw: THREE.BufferGeometry[] = [];
  for (const y of [0.25, 1.15, dH - 0.25]) {
    const knuckle = new THREE.CylinderGeometry(0.008, 0.008, 0.1, 16);
    knuckle.translate(dx + dT / 2 + 0.004, y, -dW / 2 - 0.002);
    const tip1 = lathe([[0, 0], [0.008, 0], [0.006, 0.008], [0, 0.012]], 12);
    tip1.translate(dx + dT / 2 + 0.004, y + 0.05, -dW / 2 - 0.002);
    const tip2 = tip1.clone();
    tip2.rotateX(Math.PI);
    tip2.translate(0, 2 * y, 0);
    const leaf = bevelBox(0.002, 0.09, 0.03, 0.0008);
    leaf.translate(dx + dT / 2 + 0.002, y, -dW / 2 + 0.014);
    hw.push(knuckle, tip1, tip2, leaf);
  }
  // pelat escutcheon dengan lubang kunci
  const esc = new THREE.Shape();
  esc.moveTo(-0.022, -0.1);
  esc.lineTo(0.022, -0.1);
  esc.quadraticCurveTo(0.028, -0.1, 0.028, -0.09);
  esc.lineTo(0.028, 0.09);
  esc.quadraticCurveTo(0.028, 0.1, 0.022, 0.1);
  esc.lineTo(-0.022, 0.1);
  esc.quadraticCurveTo(-0.028, 0.1, -0.028, 0.09);
  esc.lineTo(-0.028, -0.09);
  esc.quadraticCurveTo(-0.028, -0.1, -0.022, -0.1);
  const key = new THREE.Path();
  key.absarc(0, -0.05, 0.006, 0, Math.PI * 2, true);
  const slot = new THREE.Path();
  slot.moveTo(-0.0025, -0.054);
  slot.lineTo(-0.004, -0.072);
  slot.lineTo(0.004, -0.072);
  slot.lineTo(0.0025, -0.054);
  slot.closePath();
  esc.holes.push(key, slot);
  const escG = new THREE.ExtrudeGeometry(esc, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 2, curveSegments: 16 });
  escG.rotateY(Math.PI / 2);
  escG.translate(dx + dT / 2, yLock, dW / 2 - 0.065);
  hw.push(escG);
  // gagang lever: rosette + lengan melengkung
  const ros = lathe([[0, 0], [0.026, 0], [0.024, 0.006], [0.012, 0.012], [0.01, 0.02], [0, 0.022]], 32);
  ros.rotateZ(-Math.PI / 2);
  ros.translate(dx + dT / 2, yLock + 0.02, dW / 2 - 0.065);
  hw.push(ros);
  const leverCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(dx + dT / 2 + 0.02, yLock + 0.02, dW / 2 - 0.065),
    new THREE.Vector3(dx + dT / 2 + 0.05, yLock + 0.02, dW / 2 - 0.075),
    new THREE.Vector3(dx + dT / 2 + 0.058, yLock + 0.018, dW / 2 - 0.13),
    new THREE.Vector3(dx + dT / 2 + 0.052, yLock + 0.01, dW / 2 - 0.18),
  ]);
  hw.push(new THREE.TubeGeometry(leverCurve, 32, 0.008, 14, false));
  const capEnd = new THREE.SphereGeometry(0.0095, 16, 12);
  capEnd.translate(dx + dT / 2 + 0.052, yLock + 0.01, dW / 2 - 0.18);
  hw.push(capEnd);
  const hg = merge(hw);
  hw.forEach((p) => p.dispose());
  local.add(mesh(hg, M.brass, 'Door_Hardware_Brass', true));
  return g;
}
