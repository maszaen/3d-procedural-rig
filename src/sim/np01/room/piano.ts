/**
 * np01/room/piano.ts — Grand piano (baby grand ±1.75 m) + bangku, skala nyata.
 * Lokal: pemain duduk di −z menghadap +z; papan tuts sepanjang x (bass di +x = kiri pemain, treble di −x).
 * Lantai y = 0. Permukaan atas tuts putih y = 0.722.
 *
 * Tuts: 88 (A0–C8), dua InstancedMesh (putih/hitam) → tiap tuts dapat ditekan mandiri (`press(i, amount)`),
 * berputar di poros keseimbangan (z = +0.33) → ujung depan turun ±10 mm.
 */
import * as THREE from 'three';
import type { RoomMats } from './mats';
import { bevelBox, lathe, merge, type P2 } from './geo';
import { grainUV } from './architecture';

export const KEY = {
  whiteW: 0.0235,
  whiteL: 0.15,
  whiteH: 0.022,
  blackW: 0.0128,
  blackL: 0.095,
  blackH: 0.012,
  topY: 0.722,
  frontZ: -0.16,
  pivotZ: 0.33,
  travel: 0.010,
} as const;

const BLACK_PC = new Set([1, 3, 6, 8, 10]);
export interface KeyInfo { midi: number; black: boolean; x: number; inst: number }

export function keyLayout(): KeyInfo[] {
  const keys: KeyInfo[] = [];
  let whiteIdx = 0;
  const nWhite = 52;
  const x0 = (nWhite * KEY.whiteW) / 2; // bass di +x
  let wi = 0, bi = 0;
  for (let midi = 21; midi <= 108; midi++) {
    const pc = midi % 12;
    const black = BLACK_PC.has(pc);
    let x: number;
    if (!black) {
      x = x0 - (whiteIdx + 0.5) * KEY.whiteW;
      whiteIdx++;
      keys.push({ midi, black, x, inst: wi++ });
    } else {
      // di antara tuts putih sebelumnya & berikutnya, sedikit bergeser menurut posisi dalam grup (C#/D# vs F#/G#/A#)
      const shift = pc === 1 ? 0.18 : pc === 3 ? -0.18 : pc === 6 ? 0.22 : pc === 8 ? 0 : -0.22;
      x = x0 - whiteIdx * KEY.whiteW - shift * KEY.blackW * -1;
      keys.push({ midi, black, x, inst: bi++ });
    }
  }
  return keys;
}

export interface PianoBuild {
  group: THREE.Group;
  keys: KeyInfo[];
  /** set tekanan tuts (indeks 0..87) 0..1 */
  press: (i: number, amount: number) => void;
  commitKeys: () => void;
  /** titik kontak permukaan atas tuts (lokal piano) pada tekanan tertentu */
  keyContact: (i: number, amount?: number) => THREE.Vector3;
  /** titik tengah atas bangku (lokal) & tinggi dudukan */
  bench: { center: THREE.Vector3; seatY: number };
  /** pedal sustain (lokal) */
  sustainTop: THREE.Vector3;
  pressPedal: (amount: number) => void;
}

function caseShape(inset = 0) {
  const s = new THREE.Shape();
  const xB = 0.74 - inset, xT = -0.74 + inset;
  s.moveTo(xB, 0.0 + inset);
  s.lineTo(xB, 1.6 - inset * 0.5);
  s.bezierCurveTo(xB, 1.74 - inset, 0.52, 1.8 - inset, 0.3, 1.78 - inset);
  s.bezierCurveTo(0.12, 1.76 - inset, 0.0, 1.66 - inset, -0.16 + inset * 0.3, 1.5 - inset);
  s.bezierCurveTo(-0.4 + inset * 0.5, 1.22, -0.5 + inset, 1.0, -0.62 + inset, 0.82);
  s.bezierCurveTo(-0.7 + inset, 0.68, xT, 0.6, xT, 0.42);
  s.lineTo(xT, 0.0 + inset);
  s.closePath();
  return s;
}


/** Ekstrusi bentuk (x, y_shape→z) tegak ke atas mulai y0 — rotasi murni (tanpa cermin). */
function xzExtrude(shape: THREE.Shape, opts: THREE.ExtrudeGeometryOptions, y0: number) {
  const g = new THREE.ExtrudeGeometry(shape, opts);
  g.rotateX(Math.PI / 2);
  g.computeBoundingBox();
  g.translate(0, y0 - g.boundingBox!.min.y, 0);
  return g;
}
/** Bentuk datar di bidang XZ pada ketinggian y; up = normal ke atas. */
function xzFlat(shape: THREE.Shape, y: number, up: boolean, seg = 48) {
  const g = new THREE.ShapeGeometry(shape, seg);
  g.rotateX(Math.PI / 2);
  if (up) {
    const idx = g.index!;
    for (let i = 0; i < idx.count; i += 3) { const t = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, t); }
  }
  g.computeVertexNormals();
  g.translate(0, y, 0);
  return g;
}

export function buildPiano(M: RoomMats): PianoBuild {
  const group = new THREE.Group();
  group.name = 'GrandPiano';
  const lac = M.ebonyLacquer;
  const add = (g: THREE.BufferGeometry, m: THREE.Material, name: string, parent: THREE.Object3D = group, shadow = true) => {
    const x = new THREE.Mesh(g, m);
    x.name = name;
    x.castShadow = shadow;
    x.receiveShadow = true;
    parent.add(x);
    return x;
  };

  const RIM_Y0 = 0.62, RIM_Y1 = 0.985, RIM_T = 0.045;
  // ── rim (dinding casing) berketebalan: ekstrusi bentuk luar dengan lubang bentuk dalam ──
  {
    const outer = caseShape(0);
    const inner = caseShape(RIM_T);
    outer.holes.push(new THREE.Path(inner.getPoints(64)));
    const rim = xzExtrude(outer, { depth: RIM_Y1 - RIM_Y0 - 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 64 }, RIM_Y0);
    add(rim, lac, 'Piano_Rim');
    // lis bawah (molding dasar casing)
    const base = xzExtrude(caseShape(-0.008), { depth: 0.03, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3, curveSegments: 64 }, RIM_Y0 - 0.012);
    add(base, lac, 'Piano_RimBase');
    // dasar (bottom board) gelap
    const bottom = xzFlat(caseShape(0.01), RIM_Y0 - 0.013, false);
    add(bottom, M.section, 'Piano_Bottom');
  }
  // ── interior: soundboard, pelat besi cor, senar, damper, pin ──
  {
    const sbShape = caseShape(RIM_T + 0.002);
    const sb = xzFlat(sbShape, 0.83, true, 64);
    grainUV(sb, 'z', 0, 0.3, 1.4);
    const spruce = new THREE.MeshStandardMaterial({ map: (M.oakFloor.map as THREE.Texture), color: '#f3dcb0', roughness: 0.55 });
    add(sb, spruce, 'Piano_Soundboard', group, false);
    // pelat (harp) emas dengan lubang-lubang khas
    const plate = caseShape(RIM_T + 0.03);
    const holes: Array<[number, number, number]> = [[0.42, 0.55, 0.07], [0.18, 0.62, 0.065], [-0.08, 0.68, 0.06], [0.42, 1.0, 0.075], [0.15, 1.12, 0.07], [-0.15, 0.95, 0.055], [0.45, 1.38, 0.065]];
    for (const [x, z, r] of holes) {
      const h = new THREE.Path();
      h.absellipse(x, z, r, r * 1.35, 0, Math.PI * 2, true, 0);
      plate.holes.push(h);
    }
    const strut = new THREE.Path();
    strut.moveTo(-0.5, 0.22); strut.lineTo(0.62, 0.22); strut.lineTo(0.62, 0.34); strut.lineTo(-0.5, 0.34); strut.closePath();
    plate.holes.push(strut);
    const pg = xzExtrude(plate, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3, curveSegments: 48 }, 0.84);
    const plateMat = new THREE.MeshStandardMaterial({ color: '#c9a24e', metalness: 0.85, roughness: 0.38 });
    add(pg, plateMat, 'Piano_IronPlate');
    // senar: dari pin penyetem (z≈0.27) ke pin kait di bentside, di atas pelat
    const strings: THREE.BufferGeometry[] = [];
    const pins: THREE.BufferGeometry[] = [];
    const bend = (x: number) => {
      // panjang senar bertambah ke arah bass (+x) mengikuti bentside
      const t = (x + 0.68) / 1.36;
      return 0.75 + 0.95 * Math.pow(t, 0.9);
    };
    for (let i = 0; i < 230; i++) {
      const x = -0.66 + (i / 229) * 1.34;
      const zEnd = Math.min(bend(x), 1.7);
      const len = zEnd - 0.27;
      const r = x > 0.35 ? 0.0011 : 0.00045;
      const s = new THREE.CylinderGeometry(r, r, len, 5, 1, true);
      s.rotateX(Math.PI / 2);
      s.translate(x + (x > 0.35 ? (zEnd - 0.27) * 0.06 : 0), 0.888, 0.27 + len / 2);
      strings.push(s);
      if (i % 2 === 0) {
        const p = new THREE.CylinderGeometry(0.0028, 0.0028, 0.02, 8);
        p.translate(x, 0.885, 0.235 + (i % 4 === 0 ? 0 : 0.018));
        pins.push(p);
      }
    }
    add(merge(strings), M.stringMat, 'Piano_Strings', group, false);
    add(merge(pins), M.steel, 'Piano_TuningPins', group, false);
    strings.forEach((s) => s.dispose());
    pins.forEach((p) => p.dispose());
    // damper (blok felt + kepala kayu) di atas senar treble–tengah
    const dampers: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 64; i++) {
      const x = -0.62 + i * 0.0165;
      const d = bevelBox(0.013, 0.03, 0.03, 0.002);
      d.translate(x, 0.91, 0.39);
      dampers.push(d);
    }
    add(merge(dampers), M.walnut, 'Piano_Dampers', group);
    dampers.forEach((d) => d.dispose());
    const feltG = new THREE.BoxGeometry(1.06, 0.006, 0.026);
    feltG.translate(-0.1, 0.892, 0.39);
    add(feltG, M.felt, 'Piano_DamperFelt', group, false);
  }
  // ── keybed, slip, cheek block, fallboard, papan nama ──
  {
    const kb = bevelBox(1.52, 0.04, 0.72, 0.005);
    kb.translate(0, 0.66, 0.2);
    add(kb, lac, 'Piano_Keybed');
    const slip = bevelBox(1.36, 0.06, 0.022, 0.004);
    slip.translate(0, 0.69, KEY.frontZ - 0.008);
    add(slip, lac, 'Piano_KeySlip');
    for (const s of [-1, 1]) {
      const ch = new THREE.Shape();
      ch.moveTo(0, 0); ch.lineTo(0.2, 0); ch.lineTo(0.2, 0.17); ch.quadraticCurveTo(0.12, 0.17, 0.06, 0.1); ch.quadraticCurveTo(0.02, 0.06, 0, 0.06); ch.closePath();
      const cg = new THREE.ExtrudeGeometry(ch, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 16 });
      cg.rotateY(-Math.PI / 2);
      cg.translate(s * 0.7 + (s > 0 ? 0.07 : 0), 0.68, KEY.frontZ - 0.02);
      add(cg, lac, 'Piano_CheekBlock');
    }
    // fallboard terbuka (terlipat tegak di belakang tuts)
    const fb = bevelBox(1.36, 0.11, 0.018, 0.004);
    fb.rotateX(-0.12);
    fb.translate(0, 0.79, 0.035);
    add(fb, lac, 'Piano_Fallboard');
    // papan nama kuningan kecil
    const np = bevelBox(0.12, 0.012, 0.002, 0.0008);
    np.rotateX(-0.12);
    np.translate(0, 0.8, 0.025);
    add(np, M.gold, 'Piano_Nameplate');
    // ── music desk bertiang dengan ukiran berlubang ──
    const desk = new THREE.Shape();
    desk.moveTo(-0.38, 0); desk.lineTo(0.38, 0); desk.lineTo(0.38, 0.24); desk.quadraticCurveTo(0, 0.3, -0.38, 0.24); desk.closePath();
    for (let i = 0; i < 9; i++) {
      const h = new THREE.Path();
      const x = -0.3 + i * 0.075;
      h.moveTo(x - 0.022, 0.05); h.lineTo(x + 0.022, 0.05); h.quadraticCurveTo(x + 0.03, 0.12, x, 0.2); h.quadraticCurveTo(x - 0.03, 0.12, x - 0.022, 0.05);
      desk.holes.push(h);
    }
    const dg = new THREE.ExtrudeGeometry(desk, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 12 });
    dg.rotateX(-0.26);
    dg.translate(0, 0.995, 0.17);
    add(dg, lac, 'Piano_MusicDesk');
    const ledge = bevelBox(0.78, 0.012, 0.04, 0.003);
    ledge.translate(0, 0.998, 0.165);
    add(ledge, lac, 'Piano_MusicLedge');
    // partitur di atas desk
    const sheet = new THREE.PlaneGeometry(0.42, 0.29);
    sheet.rotateX(-0.26);
    sheet.translate(0, 1.15, 0.163);
    const sheetMat = new THREE.MeshStandardMaterial({ color: '#f1e9d6', roughness: 0.9, side: THREE.DoubleSide, map: sheetMusicTexture() });
    add(sheet, sheetMat, 'Piano_SheetMusic', group, false);
  }
  // ── tutup (lid) + flap + tongkat penyangga ──
  {
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0.74, RIM_Y1 + 0.004, 0);
    lidPivot.rotation.z = -0.68; // sisi treble terangkat ±39°
    group.add(lidPivot);
    const lid = caseShape(-0.006);
    const lg = xzExtrude(lid, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 64 }, 0);
    lg.translate(-0.74, 0, 0);
    // potong bagian flap depan (z < 0.36): gunakan dua mesh — utama dari 0.36
    add(lg, lac, 'Piano_Lid', lidPivot);
    // engsel kuningan sepanjang sisi bass
    for (const z of [0.5, 1.0, 1.45]) {
      const hg = new THREE.CylinderGeometry(0.006, 0.006, 0.07, 12);
      hg.rotateX(Math.PI / 2);
      hg.translate(0, 0.002, z);
      add(hg, M.brass, 'Piano_LidHinge', lidPivot);
    }
    // tongkat penyangga dari rim treble ke bawah tutup
    const propBase = new THREE.Vector3(-0.66, RIM_Y1, 0.95);
    const lidPt = new THREE.Vector3(-1.32, 0, 0.95).applyAxisAngle(new THREE.Vector3(0, 0, 1), -0.68).add(lidPivot.position);
    const stick = new THREE.CylinderGeometry(0.009, 0.011, propBase.distanceTo(lidPt), 16);
    stick.translate(0, propBase.distanceTo(lidPt) / 2, 0);
    const sm = add(stick, lac, 'Piano_PropStick');
    sm.position.copy(propBase);
    sm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), lidPt.clone().sub(propBase).normalize());
    const cup = lathe([[0, 0], [0.018, 0], [0.018, 0.006], [0.012, 0.012], [0, 0.012]], 16);
    cup.translate(propBase.x, propBase.y, propBase.z);
    add(cup, M.brass, 'Piano_PropCup');
  }
  // ── kaki bubut + roda kuningan, lyre & pedal ──
  {
    const legProf: P2[] = [[0, 0.0], [0.038, 0.0], [0.04, 0.02], [0.034, 0.04], [0.03, 0.12], [0.036, 0.2], [0.03, 0.24], [0.035, 0.36], [0.04, 0.44], [0.034, 0.47], [0.05, 0.5], [0.055, 0.56], [0.05, 0.585], [0, 0.585]];
    const legs: THREE.BufferGeometry[] = [];
    const casters: THREE.BufferGeometry[] = [];
    for (const [x, z] of [[0.64, 0.18], [-0.64, 0.18], [0.36, 1.48]]) {
      const l = lathe(legProf, 32);
      l.translate(x, 0.038, z);
      legs.push(l);
      const wheel = new THREE.CylinderGeometry(0.022, 0.022, 0.018, 24);
      wheel.rotateZ(Math.PI / 2);
      wheel.translate(x, 0.022, z + 0.01);
      const fork = bevelBox(0.03, 0.03, 0.03, 0.004);
      fork.translate(x, 0.04, z);
      casters.push(wheel, fork);
    }
    add(merge(legs), lac, 'Piano_Legs');
    add(merge(casters), M.brass, 'Piano_Casters');
    legs.forEach((l) => l.dispose());
    casters.forEach((c) => c.dispose());
    // lyre: dua lengkung + papan dasar
    const lyre: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.09, 0.62, 0.3), new THREE.Vector3(s * 0.14, 0.45, 0.3), new THREE.Vector3(s * 0.07, 0.25, 0.3), new THREE.Vector3(s * 0.1, 0.1, 0.3),
      ]);
      lyre.push(new THREE.TubeGeometry(c, 32, 0.016, 12, false));
    }
    const lyreBox = bevelBox(0.28, 0.06, 0.1, 0.008);
    lyreBox.translate(0, 0.07, 0.3);
    lyre.push(lyreBox);
    for (const s of [-1, 1]) {
      const brace = new THREE.CylinderGeometry(0.008, 0.008, 0.3, 10);
      brace.rotateX(0.55);
      brace.translate(s * 0.06, 0.36, 0.42);
      lyre.push(brace);
    }
    add(merge(lyre), lac, 'Piano_Lyre');
    lyre.forEach((l) => l.dispose());
  }
  const pedals: THREE.Mesh[] = [];
  for (const [i, x] of [[0, 0.045], [1, 0], [2, -0.045]] as const) {
    const pp = new THREE.Group();
    pp.position.set(x, 0.075, 0.26);
    group.add(pp);
    const shape = lathe([[0, 0], [0.012, 0], [0.013, 0.08], [0.017, 0.11], [0.012, 0.14], [0, 0.145]], 20);
    shape.rotateX(-Math.PI / 2);
    shape.scale(1, 0.4, 1);
    const pm = add(shape, M.brass, `Piano_Pedal_${i}`, pp);
    pedals.push(pm);
  }

  // ── tuts ──
  const keys = keyLayout();
  const whiteGeo = bevelBox(KEY.whiteW - 0.0011, KEY.whiteH, KEY.whiteL, 0.0016, 2);
  whiteGeo.translate(0, -KEY.whiteH / 2, KEY.whiteL / 2);
  const blackGeo = bevelBox(KEY.blackW, KEY.blackH + 0.008, KEY.blackL, 0.0018, 2);
  // runcing ke atas (puncak lebih sempit) & miring depan
  {
    const p = blackGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y > 0) p.setX(i, p.getX(i) * 0.78);
      if (y > 0 && p.getZ(i) < -KEY.blackL / 2 + 0.006) p.setZ(i, p.getZ(i) + 0.004);
    }
    blackGeo.computeVertexNormals();
  }
  blackGeo.translate(0, (KEY.blackH + 0.008) / 2 - 0.008, KEY.blackL / 2);
  const nW = keys.filter((k) => !k.black).length, nB = keys.length - nW;
  const whites = new THREE.InstancedMesh(whiteGeo, M.ivoryKey, nW);
  const blacks = new THREE.InstancedMesh(blackGeo, M.blackKey, nB);
  whites.name = 'Piano_WhiteKeys';
  blacks.name = 'Piano_BlackKeys';
  for (const im of [whites, blacks]) { im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; group.add(im); }
  const pressAmt = new Float32Array(keys.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pv = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const xAxis = new THREE.Vector3(1, 0, 0);
  const keyMatrix = (k: KeyInfo, amt: number, out: THREE.Matrix4) => {
    // poros di (x, topY, pivotZ); ujung depan turun travel
    const frontZ = k.black ? KEY.frontZ + 0.055 : KEY.frontZ;
    const arm = KEY.pivotZ - frontZ;
    const ang = Math.atan2(KEY.travel * amt, arm);
    q.setFromAxisAngle(xAxis, -ang);
    const yTop = k.black ? KEY.topY + KEY.blackH : KEY.topY;
    // posisi asal tuts (depan) relatif poros, diputar
    pv.set(0, 0, frontZ - KEY.pivotZ).applyQuaternion(q).add(new THREE.Vector3(k.x, yTop, KEY.pivotZ));
    out.compose(pv, q, one);
    return out;
  };
  const commitKeys = () => {
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      keyMatrix(k, pressAmt[i], m4);
      (k.black ? blacks : whites).setMatrixAt(k.inst, m4);
    }
    whites.instanceMatrix.needsUpdate = true;
    blacks.instanceMatrix.needsUpdate = true;
  };
  commitKeys();
  const keyContact = (i: number, amount = 0) => {
    const k = keys[i];
    keyMatrix(k, amount, m4);
    // titik kontak: putih 4.5 cm dari depan, hitam 3 cm dari depan
    return new THREE.Vector3(0, 0, k.black ? 0.03 : 0.045).applyMatrix4(m4);
  };

  // ── bangku piano berjok ──
  const benchC = new THREE.Vector3(0.0, 0, -0.57);
  const seatY = 0.5;
  {
    const bg = new THREE.Group();
    bg.name = 'Piano_Bench';
    bg.position.copy(benchC);
    group.add(bg);
    const apronB = bevelBox(0.84, 0.07, 0.36, 0.008);
    apronB.translate(0, seatY - 0.085, 0);
    add(apronB, lac, 'Bench_Apron', bg);
    // jok berkancing (tufted): kotak membulat + lekukan kancing
    const cushion = bevelBox(0.86, 0.06, 0.38, 0.025, 4);
    {
      const p = cushion.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        if (y > 0.02) {
          const crown = Math.cos((x / 0.43) * Math.PI * 0.5) * Math.cos((z / 0.19) * Math.PI * 0.5);
          let dy = 0.012 * Math.max(0, crown);
          for (const bx of [-0.28, 0, 0.28]) for (const bz of [-0.08, 0.08]) {
            const d = Math.hypot(x - bx, z - bz);
            dy -= 0.008 * Math.exp(-(d * d) / 0.0006);
          }
          p.setY(i, y + dy);
        }
      }
      cushion.computeVertexNormals();
    }
    cushion.translate(0, seatY - 0.03, 0);
    add(cushion, M.velvetRed, 'Bench_Cushion', bg);
    const buttons: THREE.BufferGeometry[] = [];
    for (const bx of [-0.28, 0, 0.28]) for (const bz of [-0.08, 0.08]) {
      const b = new THREE.SphereGeometry(0.006, 12, 8);
      b.scale(1, 0.5, 1);
      b.translate(bx, seatY - 0.007, bz);
      buttons.push(b);
    }
    add(merge(buttons), M.brass, 'Bench_Buttons', bg);
    buttons.forEach((b) => b.dispose());
    const legProf: P2[] = [[0, 0], [0.02, 0], [0.024, 0.03], [0.018, 0.1], [0.024, 0.2], [0.02, 0.28], [0.028, 0.33], [0.03, 0.36], [0, 0.36]];
    const legs: THREE.BufferGeometry[] = [];
    for (const [x, z] of [[0.38, 0.15], [-0.38, 0.15], [0.38, -0.15], [-0.38, -0.15]]) {
      const l = lathe(legProf, 24);
      l.translate(x, 0, z);
      legs.push(l);
    }
    add(merge(legs), lac, 'Bench_Legs', bg);
    legs.forEach((l) => l.dispose());
  }

  return {
    group,
    keys,
    press: (i, a) => { pressAmt[i] = Math.max(0, Math.min(1, a)); },
    commitKeys,
    keyContact,
    bench: { center: benchC, seatY },
    sustainTop: new THREE.Vector3(-0.045, 0.09, 0.2),
    pressPedal: (a) => { pedals[2].parent!.rotation.x = 0.12 * a; },
  };
}

/** Partitur (paranada + not) prosedural. */
function sheetMusicTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 360;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f3ecda';
  g.fillRect(0, 0, 512, 360);
  g.strokeStyle = '#2b2622';
  g.fillStyle = '#2b2622';
  for (let sys = 0; sys < 5; sys++) {
    const y0 = 40 + sys * 64;
    g.lineWidth = 1;
    for (let l = 0; l < 5; l++) { g.beginPath(); g.moveTo(30, y0 + l * 6); g.lineTo(482, y0 + l * 6); g.stroke(); }
    for (let bar = 0; bar <= 4; bar++) { g.beginPath(); g.moveTo(30 + bar * 113, y0); g.lineTo(30 + bar * 113, y0 + 24); g.stroke(); }
    for (let n = 0; n < 22; n++) {
      const x = 48 + n * 20 + (n % 4) * 2, y = y0 + 3 + ((n * 7 + sys * 3) % 8) * 3;
      g.beginPath();
      g.ellipse(x, y, 3.6, 2.6, -0.4, 0, Math.PI * 2);
      g.fill();
      g.beginPath(); g.moveTo(x + 3.2, y); g.lineTo(x + 3.2, y - 17); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
