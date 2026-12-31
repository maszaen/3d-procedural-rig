/**
 * wardrobeParts.ts: pustaka garmen karakter Rigmo.
 *
 * Dulu setiap kostum ditulis per karakter (switch per id), jadi topi Walt tidak bisa dipakai Eli. Sekarang setiap
 * potongan (topi, rompi, mantel, celemek, sabuk & sarung pistol, bandana, aksesoris, rambut tambahan) adalah
 * PIECE yang berdiri sendiri, dan kostum = `Outfit` (dasar badan + daftar potongan). Karakter lama memakai preset
 * `LEGACY_OUTFITS` yang dibangun dari kode aslinya angka demi angka, jadi tampilannya tidak berubah.
 *
 * Warna: potongan kain mengikuti palet karakter (`shirt`, `trim`, `pants`, `hair`, `skin`), barang kulit / logam /
 * topi memakai warna aslinya. Jadi rompi Walt yang dipakai Eli berwarna rompi Eli, topi krem Walt tetap krem.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../sim/mathx';
import { characterMaterial } from '../sim/toon';
import type { StickmanView } from '../sim/view';
import type { Look } from './cast';

/* ═══════════════════════ 1. PEMBANGUN BENTUK ═══════════════════════ */

export class Shapes {
  private palette = new Map<string, THREE.MeshStandardMaterial>();
  /** semua mesh kostum yang dibuat (statis relatif induknya), digabung di akhir oleh `mergeStatic` */
  readonly made: THREE.Mesh[] = [];
  /** segmen tambahan agar badan bisa dibentuk halus (hanya dipakai bila bentuk badan bukan bawaan) */
  constructor(readonly seg = false) {}
  material(hex: string) {
    let m = this.palette.get(hex);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.88 });
      this.palette.set(hex, m);
    }
    return m;
  }
  /** Kulit memakai bahan yang sama dengan kepala, jadi muka, tangan, dan lengan satu warna di terang maupun di bayangan. */
  skin(hex: string) {
    const m = characterMaterial({ color: hex, keep: 0.08 });
    this.palette.set(hex, m);
    return m;
  }
  mesh(parent: THREE.Object3D, g: THREE.BufferGeometry, c: string, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(g, this.material(c));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    this.made.push(mesh);
    return mesh;
  }
  box(p: THREE.Object3D, c: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    return this.mesh(p, this.seg ? new THREE.BoxGeometry(w, h, d, 1, 8, 1) : new THREE.BoxGeometry(w, h, d), c, x, y, z);
  }
  oval(p: THREE.Object3D, c: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    const m = this.mesh(p, new THREE.SphereGeometry(1, 24, 16), c, x, y, z);
    m.scale.set(w, h, d);
    return m;
  }
  tube(p: THREE.Object3D, c: string, x: number, y: number, z: number, top: number, bottom: number, h: number, depth = 1) {
    // mode segmen: sambungan silinder di belakang (mulai π) agar normal yang dihitung ulang tidak membentuk garis di depan
    const m = this.mesh(p, this.seg ? new THREE.CylinderGeometry(top, bottom, h, 32, 10, false, Math.PI) : new THREE.CylinderGeometry(top, bottom, h, 32), c, x, y, z);
    m.scale.z = depth;
    return m;
  }
}

export const BOOT = '#5a3a26', SOLE = '#2f2522', BRASS = '#d9a441', LEATHER = '#7a4b2a';

export function starShape(r: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.45 : r;
    if (i) s.lineTo(Math.cos(a) * k, Math.sin(a) * k);
    else s.moveTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  return new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false });
}

/* ═══════════════════════ 2. TIPE KOSTUM ═══════════════════════ */

/** Dasar badan: lengan, manset, kaki, alas kaki, kerah. */
export interface OutfitBase {
  sleeves: 'long' | 'rolled';
  cuff: 'none' | 'shirt' | 'trim' | 'lace';
  legs: 'long' | 'shorts' | 'bare' | 'rolled';
  /** `cavalry` = bot tinggi berhak, telapaknya tertutup penuh, untuk gambar dekat */
  shoes: 'boots' | 'low' | 'modern' | 'cavalry';
  shoeColor?: string;
  heel?: boolean;
  collar: 'trim' | 'shirt';
  /** tutup pinggul ikut warna celana (bukan baju) */
  pelvisPants?: boolean;
  /** warna sarung tangan; kosong = tangan telanjang */
  gloves?: string;
  /** rambut memakai warnanya apa adanya, tanpa pendar tembaga bawaan (rambut uban, pirang, hitam pekat) */
  plainHair?: boolean;
  /** gaya render wol Blackwood (shader kain, tangan detail, rambut abu) */
  fx?: 'blackwood';
}
export interface Outfit {
  base: OutfitBase;
  /** id potongan dari `PIECES`, urutan bebas */
  pieces: string[];
}

export type PieceCat = 'hat' | 'hair' | 'outer' | 'neck' | 'belt' | 'acc';
export const PIECE_CATS: Array<{ id: PieceCat; label: string; single: boolean }> = [
  { id: 'hat', label: 'Hat', single: true },
  { id: 'hair', label: 'Extra Hair', single: true },
  { id: 'outer', label: 'Outerwear', single: false },
  { id: 'neck', label: 'Neck', single: true },
  { id: 'belt', label: 'Belts & Weapons', single: false },
  { id: 'acc', label: 'Accessories', single: false },
];

type HatOpts = { brim?: number; crown?: number; y?: number; tilt?: number; roll?: number; dent?: boolean };
export interface PieceCtx {
  b: Shapes;
  /** badan (jaket mengikuti torso) */
  j: THREE.Group;
  /** kepala */
  h: THREE.Group;
  v: StickmanView;
  look: Look;
  front: number;
  hat(color: string, band: string, o?: HatOpts): THREE.Group;
  vest(color: string): void;
  belt(color: string, buckle?: string): void;
  holster(side: number): void;
  star(x: number, y: number, r: number): THREE.Mesh;
  bandana(color: string, mask?: boolean): void;
  addTail(m: THREE.Mesh<THREE.CylinderGeometry>): void;
  setHem(skirt: THREE.Mesh): void;
  /** Rok panjang yang mengikuti kedua kaki (src/studio/drape.ts). */
  drape(cloth: string, o?: { apron?: string; long?: number; hem?: number; pleats?: number }): void;
}
export interface Piece {
  cat: PieceCat;
  label: string;
  build(c: PieceCtx): void;
}

/* ═══════════════════════ 3. PUSTAKA POTONGAN ═══════════════════════ */

const hatP = (label: string, color: string, band: string, o: HatOpts = {}): Piece => ({ cat: 'hat', label, build: (c) => void c.hat(color, band, o) });
const beltP = (label: string, color: string, buckle?: string): Piece => ({ cat: 'belt', label, build: (c) => c.belt(color, buckle) });
const bandanaP = (label: string, color: string | null): Piece => ({ cat: 'neck', label, build: (c) => c.bandana(color ?? c.look.trim) });

function duster(c: PieceCtx) {
  const { b, j, look } = c;
  // Open, curved duster. Split below the belt so each half can follow its thigh.
  const wool = b.material(look.shirt).clone();
  wool.side = THREE.DoubleSide;
  for (const side of [1, -1]) {
    const arc = side === 1 ? 0.55 : -Math.PI;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.157, .17, .4, 22, 3, true, arc, Math.PI - .55), wool);
    body.scale.z = .88;
    body.castShadow = body.receiveShadow = true;
    j.add(body);
    const skirt = new THREE.CylinderGeometry(.17, .205, .285, 22, 5, true, arc, Math.PI - .55);
    skirt.translate(0, -.1425, 0);
    const tail = new THREE.Mesh(skirt, wool);
    tail.position.y = -.192;
    tail.scale.z = .88;
    tail.castShadow = tail.receiveShadow = true;
    j.add(tail);
    c.addTail(tail);
    b.box(j, look.shirt, side * .085, .087, .13, .042, .19, .012).rotation.z = -side * .28;
  }
}

/** Bulu binatang: jumbai-jumbai kecil yang saling menutupi. `spots` = pangkalnya, arahnya, panjangnya, dan tebalnya. */
function fur(b: Shapes, p: THREE.Object3D, color: string, spots: Array<{ at: THREE.Vector3; to: THREE.Vector3; long: number; wide: number }>) {
  const tuft = new THREE.ConeGeometry(1, 1, 6, 1).translate(0, 0.5, 0), up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4();
  const g = mergeGeometries(spots.map(({ at, to, long, wide }) => tuft.clone().applyMatrix4(m.compose(at, new THREE.Quaternion().setFromUnitVectors(up, to.clone().normalize()), new THREE.Vector3(wide, long, wide)))), false)!;
  return b.mesh(p, g, color);
}
/**
 * Bulu melingkar, `rows` lapis: di lapis ke-k tingginya `y(k)` dan jari-jarinya `r(k)`. Jumbainya rebah ke bawah di permukaannya, `lift`
 * = seberapa berdiri. `dome` = kubah [jari-jari, tinggi] yang ditutupinya, tanpa itu permukaannya tegak.
 */
function furBand(b: Shapes, p: THREE.Object3D, colors: string[], o: { rows: number; y: (k: number) => number; r: (k: number) => number; deep?: number; n: number; long: number; wide?: number; lift?: number; dome?: [number, number]; seed: number }) {
  const rnd = mulberry32(o.seed), lists: Parameters<typeof fur>[3][] = colors.map(() => []), up = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < o.rows; k++) for (let i = 0; i < o.n; i++) {
    const a = ((i + 0.5 * (k % 2) + 0.7 * (rnd() - 0.5)) / o.n) * Math.PI * 2, r = o.r(k), y = o.y(k) + 0.008 * (rnd() - 0.5), at = new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r * (o.deep ?? 1));
    const n = new THREE.Vector3(at.x, o.dome ? (y * o.dome[0] ** 2) / o.dome[1] ** 2 : 0, at.z).normalize(), down = up.clone().multiplyScalar(-1).addScaledVector(n, n.y).normalize(), side = new THREE.Vector3().crossVectors(n, down);
    lists[Math.floor(rnd() * colors.length)].push({ at: at.addScaledVector(n, -0.004), to: down.addScaledVector(n, (o.lift ?? 0.3) * (0.6 + 0.8 * rnd())).addScaledVector(side, 0.7 * (rnd() - 0.5)), long: o.long * (0.7 + 0.6 * rnd()), wide: o.wide ?? 0.011 });
  }
  lists.forEach((l, i) => { if (l.length) fur(b, p, colors[i], l); });
}

function bandolier(c: PieceCtx, color: string, dir: 1 | -1) {
  const { b, j, front } = c;
  const a = 0.62 * dir;
  const bando = b.box(j, color, 0, 0.02, front + 0.006, 0.034, 0.42, 0.012);
  bando.rotation.z = a;
  for (let k = -3; k <= 3; k++) {
    // urutan rumus persis seperti kostum asli Jack (dir 1) dan Cole (dir -1)
    const m = b.box(j, BRASS, Math.sin(a) * k * -0.042, 0.02 + Math.cos(0.62) * k * 0.042, front + 0.014, 0.008, 0.022, 0.008);
    m.rotation.z = a;
  }
}

export const PIECES: Record<string, Piece> = {
  /* ── Topi ── */
  'hat.walt': hatP('Cream Cowboy Hat (Walt)', '#d8c49a', '#5b3b25', { brim: 0.32, crown: 0.14 }),
  'hat.eli': hatP('Brown Cowboy Hat (Eli)', '#7a5234', '#3b2a20', { brim: 0.29, crown: 0.12, tilt: 0.04 }),
  'hat.jack': hatP('Tilted Black Cowboy Hat (Jack)', '#1f1d21', '#8f2b27', { brim: 0.33, crown: 0.15, tilt: 0.2, roll: -0.06 }),
  'hat.cole': hatP('Dark Wide Hat (Cole)', '#3b2f27', '#1e1814', { brim: 0.36, crown: 0.14, tilt: -0.08, roll: 0.05 }),
  'hat.clara': hatP('Brown Hat with Cream Band (Clara)', '#8a5a34', '#e8d9b5', { brim: 0.29, crown: 0.12, tilt: -0.05, roll: 0.05 }),
  'hat.caleb': hatP('Dark Brown Wide Hat (Caleb)', '#492d20', '#211811', { brim: 0.333, crown: 0.15, tilt: -0.055, roll: -0.036 }),
  'hat.btr_billy': hatP('Tilted Worn Hat (Billy Hale)', '#8a6236', '#3c2a1c', { brim: 0.3, crown: 0.14, tilt: 0.08, roll: -0.04 }),
  'hat.btr_cole': hatP('Dark Wide Hat (Cole Baker)', '#2f2620', '#16110e', { brim: 0.36, crown: 0.15, tilt: -0.03, roll: 0.03 }),
  'hat.murphy': hatP('Low Worker Hat (Murphy)', '#5f5040', '#2e2219', { brim: 0.24, crown: 0.11, tilt: 0.12, dent: false }),
  'hat.don': hatP('Light Low Worker Hat (Don)', '#6e5a44', '#2e2219', { brim: 0.24, crown: 0.11, tilt: 0.12, dent: false }),
  'hat.ellis': hatP('Worn Hat (Ellis)', '#7a6650', '#3a2a1c', { brim: 0.27, crown: 0.12, tilt: 0.1 }),
  'hat.lee': hatP('Light Worn Hat (Lee)', '#8a7458', '#3a2a1c', { brim: 0.27, crown: 0.12, tilt: 0.1 }),
  'hat.de_cole': hatP('Dark Brown Hat (Cole, Dead Eye)', '#3b2f27', '#1e1814', { brim: 0.34, crown: 0.14, tilt: -0.04, roll: 0.03 }),
  'hat.benny': hatP('Hat Pushed Back (Benny)', '#b89a6a', '#6b4a2c', { brim: 0.3, crown: 0.12, tilt: -0.32, y: 0.118 }),
  'hat.de_abe': hatP('Flat Hat (Abe, Dead Eye)', '#2e2a26', '#5a4a3a', { brim: 0.31, crown: 0.1, tilt: 0.12, dent: false }),
  'hat.de_walt': hatP('Wide Cream Hat (Walt, Dead Eye)', '#d6c7a2', '#6b4a2c', { brim: 0.36, crown: 0.15, tilt: 0.06 }),
  'hat.guard': {
    cat: 'hat',
    label: 'Guard Cap (Thomas)',
    build: (c) => {
      const cap = c.hat(c.look.trim, '#8f7a4a', { brim: 0.2, crown: 0.1, tilt: 0.02, dent: false });
      c.b.box(cap, BRASS, 0, 0.05, 0.155, 0.03, 0.022, 0.006);
    },
  },
  'hat.guardChief': {
    cat: 'hat',
    label: 'Head Guard Cap (Jack Morgan)',
    build: (c) => {
      const cap = c.hat(c.look.trim, '#b8954a', { brim: 0.2, crown: 0.1, tilt: 0.02, dent: false });
      c.b.box(cap, BRASS, 0, 0.05, 0.155, 0.03, 0.022, 0.006);
    },
  },
  'hat.kepi': {
    cat: 'hat',
    label: 'Kepi with Leather Visor',
    build: ({ b, h, look }) => {
      const g = new THREE.Group(); h.add(g); g.name = 'Hat'; g.position.set(0, 0.088, -0.006); g.rotation.x = 0.045;
      b.tube(g, '#2a231e', 0, 0.018, 0, 0.194, 0.198, 0.04, 0.95);
      b.tube(g, look.shirt, 0, 0.078, -0.002, 0.158, 0.192, 0.088, 0.95);
      const top = b.oval(g, look.shirt, 0, 0.122, 0, 0.158, 0.014, 0.15); top.rotation.x = 0.03;
      b.tube(g, look.trim, 0, 0.121, -0.001, 0.1605, 0.1625, 0.009, 0.95);
      // Lidah topi: sabit kulit yang turun ke depan.
      const s = new THREE.Shape(); s.absarc(0, 0, 0.185, Math.PI * 1.16, Math.PI * 1.84, false); s.quadraticCurveTo(0.12, -0.262, 0, -0.268); s.quadraticCurveTo(-0.12, -0.262, Math.cos(Math.PI * 1.16) * 0.185, Math.sin(Math.PI * 1.16) * 0.185);
      const v = b.mesh(g, new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 20 }), '#2a231e', 0, 0.037, -0.004); v.rotation.x = -Math.PI / 2 + 0.17;
      b.tube(g, BRASS, 0, 0.012, 0.0, 0.1965, 0.1985, 0.006, 0.95);
      b.mesh(g, starShape(0.019), BRASS, 0, 0.064, 0.176).rotation.x = -0.3;
    },
  },
  'hat.officer': {
    cat: 'hat',
    label: 'Officer Hat, Gold Cord & Badge',
    build: ({ b, h }) => {
      const g = new THREE.Group(), felt = '#414b45'; h.add(g); g.name = 'Hat'; g.position.set(0, 0.096, -0.004); g.rotation.x = -0.02;
      // Pinggiran satu lembar, kedua sisinya naik halus dan depannya turun sedikit.
      const rim = new THREE.SphereGeometry(1, 48, 14), at = rim.attributes.position;
      for (let i = 0; i < at.count; i++) { const x = at.getX(i), z = at.getZ(i); at.setXYZ(i, x * 0.3, at.getY(i) * 0.0115 + 0.05 * x ** 4 + 0.012 * x * x - 0.012 * Math.max(0, z) ** 2, z * 0.288); }
      rim.computeVertexNormals();
      b.mesh(g, rim, felt);
      b.tube(g, felt, 0, 0.076, 0, 0.158, 0.198, 0.152, 0.94);
      b.oval(g, felt, 0, 0.15, 0, 0.158, 0.03, 0.148);
      b.oval(g, '#2e3630', 0, 0.164, 0.005, 0.05, 0.024, 0.115);
      b.tube(g, '#c99a3c', 0, 0.022, 0, 0.1965, 0.2005, 0.026, 0.945);
      for (const s of [-1, 1]) b.oval(g, '#c99a3c', s * 0.018, 0.018, 0.19, 0.007, 0.012, 0.007);
      b.mesh(g, starShape(0.022), BRASS, 0, 0.074, 0.176).rotation.x = -0.24;
    },
  },
  'hat.fur': {
    cat: 'hat',
    label: 'Fur Cap with a Ringed Tail',
    build: ({ b, h }) => {
      const g = new THREE.Group(), tones = ['#5a4331', '#6b523c', '#4a3628']; h.add(g); g.name = 'Hat'; g.position.set(0, 0.062, -0.01); g.rotation.x = -0.06;
      b.oval(g, tones[0], 0, 0.02, 0, 0.2, 0.142, 0.198);
      furBand(b, g, tones, { rows: 13, n: 54, y: (k) => 0.012 + 0.0115 * k, r: (k) => 0.2 * Math.sqrt(Math.max(0.02, 1 - ((0.012 + 0.0115 * k - 0.0) / 0.162) ** 2)), dome: [0.2, 0.162], long: 0.034, wide: 0.0095, lift: 0.24, seed: 31 });
      // Pinggirnya digulung: bulu yang lebih terang dan lebih tebal, memeluk dahinya.
      const roll = b.mesh(g, new THREE.TorusGeometry(0.196, 0.022, 10, 40), '#8a7050', 0, 0.0, 0); roll.rotation.x = Math.PI / 2; roll.scale.z = 1.5;
      furBand(b, g, ['#8a7050', '#a08661', '#77603f'], { rows: 5, n: 62, y: (k) => 0.034 - 0.0135 * k, r: (k) => 0.211 + 0.007 * Math.sin((k / 4) * Math.PI), long: 0.03, wide: 0.0088, lift: 0.42, seed: 32 });
      // Ekornya bergelang, tergantung di belakang telinga kirinya.
      const spine = new THREE.CatmullRomCurve3([[0.12, 0.0, -0.17], [0.15, -0.05, -0.19], [0.155, -0.13, -0.19], [0.148, -0.22, -0.18], [0.145, -0.3, -0.185]].map((q) => new THREE.Vector3(...(q as [number, number, number]))));
      const rnd = mulberry32(33), rings: [Parameters<typeof fur>[3], Parameters<typeof fur>[3]] = [[], []];
      for (let i = 0; i < 40; i++) { const u = i / 39, at = spine.getPoint(u), dir = spine.getTangent(u), fat = 0.03 * Math.sin(Math.PI * Math.min(1, 0.22 + u * 0.78)) ** 0.6; for (let k = 0; k < 11; k++) { const a = (k / 11) * 6.283 + i * 1.7, side = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); side.addScaledVector(dir, -dir.dot(side)).normalize(); rings[Math.floor(u * 7) % 2].push({ at: at.clone().addScaledVector(side, fat * 0.7), to: dir.clone().addScaledVector(side, 0.35 + 0.3 * rnd()), long: 0.028 + 0.014 * rnd(), wide: 0.0088 }); } }
      fur(b, g, '#35271d', rings[0]); fur(b, g, '#a58d69', rings[1]);
    },
  },
  'hat.abe': {
    cat: 'hat',
    label: 'Crushed Hat (Abe)',
    build: (c) => {
      const g = c.hat('#7d7262', '#5b4f42', { brim: 0.27, crown: 0.11, tilt: 0.25, roll: 0.12, dent: false });
      g.children[0].scale.y = 0.02;
    },
  },
  'hat.newsboy': {
    cat: 'hat',
    label: 'Newsboy Cap (Billy)',
    build: ({ b, h }) => {
      const cap = new THREE.Group();
      cap.name = 'Hat';
      h.add(cap);
      cap.position.set(0, 0.12, 0);
      cap.rotation.x = -0.12;
      b.oval(cap, '#6c625a', 0, 0.02, -0.01, 0.19, 0.075, 0.2);
      b.oval(cap, '#5b524b', 0, -0.005, 0.17, 0.12, 0.012, 0.08);
      b.oval(cap, '#5b524b', 0, 0.085, 0, 0.02, 0.015, 0.02);
    },
  },
  'hat.bowler': {
    cat: 'hat',
    label: 'Bowler Hat (Doc)',
    build: ({ b, h }) => {
      const g = new THREE.Group();
      g.name = 'Hat';
      h.add(g);
      g.position.set(0, 0.12, -0.004);
      g.rotation.x = -0.06;
      b.oval(g, '#26262b', 0, 0, 0, 0.25, 0.012, 0.235);
      b.mesh(g, new THREE.SphereGeometry(0.168, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), '#26262b', 0, 0, 0).scale.y = 0.85;
      b.tube(g, '#55555c', 0, 0.016, 0, 0.17, 0.17, 0.026);
    },
  },
  'hat.undertaker': {
    cat: 'hat',
    label: 'Wide Flat Hat with Silver Band (Silas)',
    build: ({ b, h }) => {
      const g = new THREE.Group();
      g.name = 'Hat';
      h.add(g);
      g.position.set(0, 0.114, -0.004);
      g.rotation.set(-0.18, 0, -0.04);
      b.oval(g, '#15161b', 0, 0, 0, 0.35, 0.01, 0.33);
      b.tube(g, '#15161b', 0, 0.068, 0, 0.158, 0.168, 0.135, 0.92);
      b.oval(g, '#15161b', 0, 0.135, 0, 0.158, 0.018, 0.145);
      b.tube(g, '#9aa2b0', 0, 0.018, 0, 0.171, 0.172, 0.024, 0.92);
    },
  },
  'hat.tophat': {
    cat: 'hat',
    label: 'Silk Top Hat (Vance)',
    build: ({ b, h }) => {
      const g = new THREE.Group();
      g.name = 'Hat';
      h.add(g);
      g.position.set(0, 0.118, -0.004);
      g.rotation.x = -0.05;
      b.oval(g, '#1d1e24', 0, 0, 0, 0.265, 0.013, 0.25);
      b.tube(g, '#1d1e24', 0, 0.115, 0, 0.168, 0.156, 0.23, 0.92);
      b.oval(g, '#1d1e24', 0, 0.23, 0, 0.168, 0.018, 0.154);
      b.tube(g, BRASS, 0, 0.02, 0, 0.161, 0.16, 0.028, 0.92);
    },
  },
  'hat.hardhatWhite': { cat: 'hat', label: 'White Hard Hat with Headlamp (Ir. Raka)', build: (c) => hardHat(c, '#f2f5f8') },
  'hat.hardhatYellow': { cat: 'hat', label: 'Yellow Hard Hat with Headlamp (Budi)', build: (c) => hardHat(c, '#f4b41a') },

  /* ── Rambut tambahan ── */
  'hair.ruthBun': { cat: 'hair', label: 'Low Bun (Ruth)', build: ({ b, h, look }) => void b.oval(h, look.hair, 0, .07, -.18, .123, .113, .091) },
  'hair.braid': {
    cat: 'hair',
    label: 'Back Braid (Clara)',
    build: ({ b, h, look }) => {
      for (let k = 0; k < 4; k++) b.oval(h, look.hair, 0.0, -0.08 - k * 0.06, -0.19 + k * 0.005, 0.038 - k * 0.003, 0.036, 0.034);
      b.tube(h, '#e8d9b5', 0, -0.31, -0.175, 0.02, 0.02, 0.02);
    },
  },
  'hair.slick': { cat: 'hair', label: 'Slick Center-Parted Hair (Moe)', build: ({ b, h, look }) => void b.oval(h, look.hair, 0, 0.075, -0.015, 0.196, 0.13, 0.2) },
  'hair.rosaBun': {
    cat: 'hair',
    label: 'Bun with Flower & Feather (Rosa)',
    build: ({ b, h, look }) => {
      b.oval(h, look.hair, 0, 0.14, -0.11, 0.11, 0.09, 0.09);
      b.oval(h, look.hair, 0, 0.035, -0.05, 0.198, 0.17, 0.19);
      b.oval(h, '#d63b4e', 0.13, 0.12, 0.06, 0.04, 0.04, 0.03);
      const f = b.oval(h, look.trim, 0.15, 0.22, -0.02, 0.022, 0.11, 0.01);
      f.rotation.set(0.2, 0, -0.45);
      for (const s of [-1, 1]) b.oval(h, look.trim, s * 0.185, -0.06, 0.02, 0.012, 0.012, 0.012);
    },
  },
  'hair.sideburns': {
    cat: 'hair',
    label: 'Sideburns (Samuel)',
    build: ({ b, h, look }) => {
      for (const sign of [-1, 1]) b.oval(h, look.hair, sign * .163, .016, -.03, .023, .054, .041);
    },
  },
  'hair.whitmore': {
    cat: 'hair',
    label: 'Long Loose Hair (Elizabeth)',
    build: ({ b, h, look }) => {
      const locks = new THREE.Group();
      locks.name = 'Whitmore hair';
      h.add(locks);
      for (let k = -5; k <= 5; k++) {
        const x = k * .031;
        const path = new THREE.CatmullRomCurve3([
          new THREE.Vector3(x, .075, -.128 + x * x * 2), new THREE.Vector3(x, -.07, -.168 + x * x * 2),
          new THREE.Vector3(x * .85, -.19, -.155), new THREE.Vector3(x + .015 * Math.cos(k), -.338 + .04 * Math.sin(k), -.181)]);
        b.mesh(locks, new THREE.TubeGeometry(path, 12, .029, 8), k % 2 ? look.hair : '#502b29', 0, 0, 0);
      }
    },
  },
  'hair.homeBun': {
    cat: 'hair',
    label: 'Low Bun with Loose Strands (Farmer\'s Wife)',
    build: ({ b, h, look }) => {
      b.oval(h, look.hair, 0, -.075, -.168, .084, .078, .062);
      for (let k = 0; k < 5; k++) { const a = k * 1.26 + .4; b.oval(h, look.hair, Math.cos(a) * .042, -.075 + Math.sin(a) * .04, -.206, .036, .021, .022).rotation.z = a + 1.57; }
      b.tube(h, '#b9a27a', 0, -.04, -.13, .062, .066, .016).rotation.x = -.7;
      // Beberapa helai lepas di pelipis dan tengkuk.
      for (const s of [-1, 1]) {
        const strand = (pts: number[][], r: number) => b.mesh(h, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x * s, y, z))), 14, r, 7), look.hair, 0, 0, 0);
        strand([[.142, .09, .098], [.166, .02, .082], [.168, -.05, .073], [.156, -.108, .082]], .0095);
        strand([[.16, .06, .04], [.176, -.01, .034], [.171, -.07, .02]], .0115);
        strand([[.06, -.13, -.13], [.074, -.18, -.126], [.066, -.215, -.134]], .0075);
      }
    },
  },
  'hair.braids': {
    cat: 'hair',
    label: 'Two Braids with Ribbons (Bunga)',
    build: ({ b, h, look }) => {
      for (const s of [-1, 1]) {
        b.oval(h, look.hair, s * .128, -.03, -.088, .068, .084, .072);
        for (let k = 0; k < 7; k++) {
          const u = k / 6, r = .036 - .012 * u;
          for (const q of [-1, 1]) b.oval(h, look.hair, s * (.166 + .014 * Math.sin(u * 3)) + q * r * .36, -.088 - k * .037 - (q > 0 ? .012 : 0), -.052 + .085 * u, r * .8, r * .92, r * .86).rotation.z = q * .5;
        }
        const x = s * .172, y = -.352, z = .04;
        b.oval(h, look.trim, x, y, z, .015, .013, .015);
        for (const q of [-1, 1]) { b.oval(h, look.trim, x + q * .026, y + .004, z + .004, .024, .015, .009).rotation.z = q * .45; b.oval(h, look.trim, x + q * .013, y - .034, z + .003, .0085, .029, .005).rotation.z = q * .32; }
        b.oval(h, look.hair, x, y - .036, z, .017, .034, .017);
      }
      // Belahan tengah: dua sisir rambut di dahi.
      for (const s of [-1, 1]) b.oval(h, look.hair, s * .072, .128, .092, .082, .05, .062).rotation.z = -s * .42;
    },
  },
  'hair.executive': {
    cat: 'hair',
    label: 'Slick Executive Hair (Billionaire)',
    build: ({ b, h, look }) => {
      b.oval(h, look.hair, 0, 0.082, -0.01, 0.195, 0.126, 0.198);
      b.oval(h, look.hair, 0.04, 0.135, 0.03, 0.13, 0.048, 0.14);
    },
  },
  'hair.casual': { cat: 'hair', label: 'Modern Casual Hair', build: ({ b, h, look }) => void b.oval(h, look.hair, 0, 0.08, -0.01, 0.196, 0.124, 0.198) },

  /* ── Baju luar ── */
  vest: { cat: 'outer', label: 'Vest (Trim Color)', build: (c) => c.vest(c.look.trim) },
  'vest.velvet': {
    cat: 'outer',
    label: 'Velvet Vest & White Shirt with Tie (Vance)',
    build: (c) => {
      const { b, j, front } = c;
      c.vest(c.look.shirt);
      b.box(j, '#f4efe4', 0, 0.09, front + 0.004, 0.056, 0.22, 0.006);
      b.box(j, '#23242b', 0, 0.12, front + 0.009, 0.032, 0.09, 0.008);
    },
  },
  duster: { cat: 'outer', label: 'Open Long Dust Coat (Cole Baker)', build: duster },
  'suspenders.work': {
    cat: 'outer',
    label: 'Leather Suspenders Front & Back (Murphy)',
    build: ({ b, j, look, front }) => {
      for (const s of [-1, 1]) {
        b.box(j, look.trim, s * 0.072, 0.02, front, 0.024, 0.38, 0.012).rotation.z = -s * 0.08;
        b.box(j, look.trim, s * 0.072, 0.02, -0.125, 0.024, 0.38, 0.012).rotation.z = s * 0.08;
        b.box(j, BRASS, s * 0.072, -0.15, front + 0.004, 0.026, 0.018, 0.006);
      }
    },
  },
  'suspenders.lee': {
    cat: 'outer',
    label: 'Suspender tipis (Lee)',
    build: ({ b, j, look, front }) => {
      for (const s of [-1, 1]) b.box(j, look.trim, s * 0.07, 0.02, front, 0.022, 0.38, 0.012).rotation.z = -s * 0.07;
    },
  },
  'suspenders.benny': {
    cat: 'outer',
    label: 'Suspenders & Buckles (Benny)',
    build: ({ b, j, look, front }) => {
      for (const s of [-1, 1]) {
        const m = b.box(j, look.trim, s * 0.06, 0.02, front + 0.004, 0.024, 0.39, 0.01);
        m.rotation.z = s * 0.06;
      }
      b.box(j, look.trim, 0, -0.17, 0.128, 0.03, 0.03, 0.01);
    },
  },
  'suspenders.abe': {
    cat: 'outer',
    label: 'Worn Suspenders & Pocket (Abe)',
    build: ({ b, j, front }) => {
      for (const s of [-1, 1]) {
        const m = b.box(j, '#5a3d25', s * 0.06, 0.02, front + 0.004, 0.024, 0.39, 0.01);
        m.rotation.z = s * 0.06;
      }
      b.box(j, '#8d8673', 0.05, -0.03, front + 0.006, 0.05, 0.04, 0.008);
    },
  },
  'suspenders.samuel': {
    cat: 'outer',
    label: 'Brass-Button Suspenders & Cuffs (Samuel)',
    build: ({ b, j, v, look }) => {
      for (const sign of [-1, 1]) {
        b.box(j, look.trim, sign * .075, -.01, .101, .032, .394, .02).rotation.z = -sign * .082;
        b.box(j, BRASS, sign * .083, .043, .114, .038, .032, .01);
        b.box(j, look.trim, sign * .083, .043, .12, .024, .016, .005);
        b.tube(v.fore[sign > 0 ? 0 : 1], '#d7c2a4', 0, .31, 0, 1.51, 1.46, .21);
      }
      for (let i = 0; i < 6; i++) b.oval(j, BRASS, 0, .145 - i * .051, .122, .006, .006, .004);
    },
  },
  'apron.ellis': {
    cat: 'outer',
    label: 'Work Apron (Ellis)',
    build: ({ b, j, look, front }) => {
      b.box(j, look.trim, 0, -0.12, front + 0.006, 0.2, 0.4, 0.01);
      b.box(j, look.trim, 0, 0.1, front + 0.006, 0.1, 0.1, 0.008);
    },
  },
  'apron.leather': {
    cat: 'outer',
    label: 'Saddler\'s Leather Apron (Hank)',
    build: ({ b, j, front }) => {
      b.box(j, LEATHER, 0, -0.07, front + 0.004, 0.2, 0.34, 0.012);
      for (const s of [-1, 1]) b.box(j, LEATHER, s * 0.07, 0.13, front - 0.004, 0.022, 0.12, 0.02);
      b.box(j, '#5a361d', 0, -0.1, front + 0.012, 0.11, 0.06, 0.008);
    },
  },
  'apron.bar': { cat: 'outer', label: 'White Bartender Apron (Moe)', build: ({ b, j, front }) => void b.box(j, '#efe9e0', 0, -0.15, front + 0.004, 0.22, 0.2, 0.01) },
  'arms.bare': {
    cat: 'outer',
    label: 'Bare Forearms, Rolled Cuffs',
    build: ({ b, v, look }) => {
      for (let i = 0; i < 2; i++) {
        b.tube(v.fore[i], look.skin, 0, 0, 0, 1.1, 1.34, 1.0);
        b.oval(v.elbows[i], look.skin, 0, 0, 0, 1.2, 1.2, 1.2);
        b.tube(v.upper[i], look.skin, 0, 0.36, 0, 1.24, 1.26, 0.3);
        b.tube(v.upper[i], look.shirt, 0, 0.2, 0, 1.8, 1.72, 0.26);
        b.tube(v.upper[i], look.shirt, 0, 0.31, 0, 1.92, 1.9, 0.09);
      }
    },
  },
  'suspenders.brown': {
    cat: 'outer',
    label: 'Brown Suspenders, Crossed at the Back',
    build: ({ b, j, front }) => {
      for (const s of [-1, 1]) {
        b.box(j, '#7a4c2e', s * 0.074, 0.02, front - 0.001, 0.024, 0.4, 0.01).rotation.z = s * 0.05;
        b.box(j, '#7a4c2e', s * 0.046, 0.035, -front + 0.001, 0.024, 0.39, 0.01).rotation.z = s * 0.3;
        b.box(j, BRASS, s * 0.082, -0.13, front + 0.004, 0.028, 0.02, 0.006);
      }
      b.box(j, '#7a4c2e', 0, -0.045, -front - 0.004, 0.034, 0.036, 0.008);
    },
  },
  'crossbelt.white': {
    cat: 'outer',
    label: 'White Cross Belts & Cartridge Box',
    build: ({ b, j, front }) => {
      for (const side of [1, -1]) for (const s of [-1, 1]) b.box(j, '#e9e2cf', 0, 0.005, side * (front + 0.004), 0.027, 0.43, 0.009).rotation.z = s * 0.52;
      b.box(j, BRASS, 0, 0.005, front + 0.011, 0.034, 0.03, 0.006);
      b.box(j, '#1d1a18', 0.13, -0.17, -0.07, 0.05, 0.075, 0.09);
    },
  },
  'epaulettes.gold': {
    cat: 'outer',
    label: 'Gold Shoulder Boards',
    build: ({ b, j }) => {
      for (const s of [-1, 1]) {
        const g = new THREE.Group(); j.add(g); g.position.set(s * 0.098, 0.207, 0); g.rotation.z = -s * 0.16;
        b.box(g, '#c99a3c', 0, 0, 0, 0.082, 0.013, 0.074); b.box(g, '#24332d', 0, 0.004, 0, 0.062, 0.012, 0.054); b.oval(g, BRASS, s * -0.022, 0.011, 0, 0.008, 0.005, 0.008);
      }
    },
  },
  'stripes.sergeant': {
    cat: 'outer',
    label: 'Sergeant Stripes on the Sleeves',
    build: ({ b, v }) => {
      for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) b.tube(v.upper[i], '#d8a63f', 0, 0.06 - k * 0.085, 0, 1.68, 1.7, 0.042);
    },
  },
  'uniform.guard': { cat: 'outer', label: 'Brass-Button Uniform Coat (Thomas)', build: (c) => guardJacket(c, false) },
  'uniform.guardChief': { cat: 'outer', label: 'Gold-Trimmed Uniform Coat (Jack Morgan)', build: (c) => guardJacket(c, true) },
  'coat.hide': {
    cat: 'outer',
    label: 'Fur-Lined Hide Coat (Hunter)',
    build: (c) => {
      const { b, j, v, front } = c, hide = '#8a6440', seam = '#5e4229', furs = ['#cbb893', '#b39c78', '#dccba8'], open = 0.3;
      // Mantelnya terbuka di depan: sisi dalamnya bulu, dan di bawahnya kemeja linen.
      b.box(j, '#c2ae88', 0, 0.01, front - 0.006, 0.12, 0.37, 0.008);
      for (const side of [1, -1]) {
        const arc = side === 1 ? open : -Math.PI, wool = b.material(hide).clone(); wool.side = THREE.DoubleSide;
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.163, 0.35, 24, 3, true, arc, Math.PI - open), wool); body.position.y = -0.012; body.scale.z = 0.87; body.castShadow = body.receiveShadow = true; j.add(body);
        // Ekornya sampai paha, terbelah di belakang supaya ikut langkahnya.
        const skirt = new THREE.CylinderGeometry(0.163, 0.196, 0.23, 24, 5, true, arc, Math.PI - open); skirt.translate(0, -0.115, 0);
        const tail = new THREE.Mesh(skirt, wool); tail.position.y = -0.18; tail.scale.z = 0.87; tail.castShadow = tail.receiveShadow = true; j.add(tail); c.addTail(tail);
        const rnd = mulberry32(side + 7), rim: Parameters<typeof fur>[3][] = [[], [], []], x = Math.sin(open), z = Math.cos(open) * 0.87;
        for (let i = 0; i < 150; i++) { const u = rnd(), r = 0.155 + 0.008 * u; rim[i % 3].push({ at: new THREE.Vector3(side * (x * r + 0.016 * (rnd() - 0.5)), 0.2 - 0.38 * u, z * r + 0.003), to: new THREE.Vector3(-side * 0.35 + 0.9 * (rnd() - 0.5), -0.75, 0.5 + 0.4 * rnd()), long: 0.024 + 0.014 * rnd(), wide: 0.0085 }); }
        rim.forEach((l, i) => fur(b, j, furs[i], l));
      }
      furBand(b, j, furs, { rows: 9, n: 48, deep: 0.88, y: (k) => 0.226 - 0.0095 * k, r: (k) => 0.1 + 0.0098 * k, long: 0.036, wide: 0.0105, lift: 0.75, seed: 41 });
      for (let i = 0; i < 2; i++) { b.tube(v.upper[i], hide, 0, 0.0, 0, 1.78, 1.72, 1.02); b.tube(v.fore[i], hide, 0, 0.02, 0, 1.62, 1.5, 0.98); b.tube(v.fore[i], furs[0], 0, 0.44, 0, 2.05, 1.9, 0.13); b.tube(v.fore[i], furs[1], 0, 0.36, 0, 1.92, 1.8, 0.07); }
      // Tali kulit menyilang dan tas kecil di pinggul kirinya.
      const strap = b.mesh(j, new THREE.TorusGeometry(0.157, 0.013, 6, 48).scale(1.42, 1, 0.45).rotateX(Math.PI / 2), seam, 0.004, -0.004, 0); strap.rotation.z = -0.98;
      b.box(j, '#6b4a2c', 0.166, -0.2, 0.03, 0.05, 0.1, 0.1); b.box(j, seam, 0.194, -0.172, 0.03, 0.006, 0.05, 0.104);
      for (let i = 0; i < 6; i++) b.box(j, seam, 0.194, -0.262, -0.012 + i * 0.017, 0.004, 0.044, 0.007);
    },
  },
  'coat.doc': {
    cat: 'outer',
    label: 'Open Coat, White Shirt & Tie (Doc)',
    build: ({ b, j, look, front }) => {
      b.box(j, look.trim, 0, 0.06, front + 0.002, 0.07, 0.26, 0.006);
      b.box(j, '#6b2633', 0, 0.07, front + 0.007, 0.022, 0.17, 0.006);
      for (const s of [-1, 1]) {
        const m = b.box(j, '#2c2f37', s * 0.045, 0.13, front + 0.008, 0.03, 0.1, 0.006);
        m.rotation.z = -s * 0.35;
      }
    },
  },
  'coat.silas': {
    cat: 'outer',
    label: 'Long Black Duster & Cravat (Silas)',
    build: ({ b, j, look, front }) => {
      b.tube(j, '#191c24', 0, -0.32, 0, 0.152, 0.215, 0.34, 0.86);
      for (const s of [-1, 1]) {
        const lapel = b.box(j, '#252934', s * 0.062, 0.06, front + 0.006, 0.042, 0.28, 0.012);
        lapel.rotation.z = s * 0.14;
      }
      b.box(j, look.trim, 0, 0.11, front + 0.008, 0.042, 0.12, 0.008);
      b.oval(j, '#c8cfd8', 0, 0.115, front + 0.015, 0.014, 0.014, 0.008);
    },
  },
  'suit.exec': {
    cat: 'outer',
    label: 'Suit with Lapels (Billionaire)',
    build: ({ b, j, look, front }) => {
      b.box(j, look.trim, 0, 0.065, front + 0.002, 0.068, 0.25, 0.006);
      for (const s of [-1, 1]) {
        const lapel = b.box(j, look.shirt, s * 0.046, 0.11, front + 0.008, 0.036, 0.16, 0.01);
        lapel.rotation.z = -s * 0.28;
      }
    },
  },
  'jacket.urban': {
    cat: 'outer',
    label: 'Zipped Urban Jacket',
    build: ({ b, j, look, front }) => {
      b.box(j, look.trim, 0, 0.05, front + 0.002, 0.072, 0.28, 0.005);
      b.box(j, '#94a3b8', 0, 0.01, front + 0.007, 0.008, 0.34, 0.006);
    },
  },
  'vest.hiviz': {
    cat: 'outer',
    label: 'Reflective High-Vis Vest',
    build: (c) => {
      const { b, j, front } = c;
      c.vest(c.look.trim);
      const refl = '#e2e8f0';
      b.tube(j, refl, 0, -0.035, -0.010, 0.149, 0.153, 0.032, 0.81);
      b.tube(j, refl, 0, -0.105, -0.010, 0.152, 0.155, 0.028, 0.81);
      for (const s of [-1, 1]) {
        const stripF = b.box(j, refl, s * 0.062, 0.045, front + 0.008, 0.024, 0.25, 0.006);
        stripF.rotation.z = s * 0.04;
        const stripB = b.box(j, refl, s * 0.062, 0.045, -front + 0.004, 0.024, 0.25, 0.006);
        stripB.rotation.z = -s * 0.04;
      }
    },
  },
  'pattern.plaid': {
    cat: 'outer',
    label: 'Plaid Pattern (Clara)',
    build: ({ b, j, look, front }) => {
      for (let k = -2; k <= 2; k++) b.box(j, look.trim, k * 0.05, 0.0, front + 0.003, 0.006, 0.34, 0.004);
      for (let k = -3; k <= 3; k++) b.box(j, look.trim, 0, k * 0.05, front + 0.003, 0.22, 0.006, 0.004);
    },
  },
  'pattern.stripe': {
    cat: 'outer',
    label: 'Blue Striped Shirt (Billy)',
    build: ({ b, j, front }) => {
      for (let k = -3; k <= 3; k++) b.box(j, '#9fb3c4', 0, k * 0.045, front + 0.002, 0.2, 0.008, 0.004);
    },
  },
  'dress.saloon': {
    cat: 'outer',
    label: 'Full Saloon Dress (Rosa)',
    build: ({ b, j, look }) => {
      b.tube(j, look.shirt, 0, -0.36, 0, 0.15, 0.25, 0.36, 0.86);
      b.tube(j, '#8e1c2d', 0, -0.51, 0, 0.255, 0.262, 0.05, 0.86);
      b.tube(j, look.trim, 0, -0.17, 0, 0.152, 0.153, 0.02, 0.82);
      b.tube(j, look.trim, 0, 0.165, 0, 0.135, 0.14, 0.012, 0.82);
    },
  },
  'dress.prairie': {
    cat: 'outer',
    label: 'Long Work Dress with Apron (Farmer\'s Wife)',
    build: (c) => {
      const { b, j, look, front } = c;
      c.drape(look.pants, { apron: '#e6dcc4', long: .94, hem: .15 });
      for (let i = 0; i < 5; i++) b.oval(j, '#e4d6b8', 0, .14 - i * .058, front + .004, .0075, .0075, .005);
      // Dada celemek, dua talinya, dan pita pinggangnya.
      b.tube(j, '#e6dcc4', 0, -.168, 0, .1555, .1555, .036, .84);
      b.box(j, '#e6dcc4', 0, -.055, front + .003, .17, .2, .008);
      for (const s of [-1, 1]) { b.box(j, '#e6dcc4', s * .066, .1, front - .012, .026, .14, .01).rotation.set(-.24, 0, s * .06); b.oval(j, '#e6dcc4', s * .03, -.16, -.134, .036, .024, .013).rotation.z = s * .5; }
    },
  },
  'dress.nightgown': {
    cat: 'outer',
    label: 'Child\'s Nightgown (Bunga)',
    build: (c) => {
      const { b, j, look, front } = c;
      c.drape(look.shirt, { long: .84, hem: .102, pleats: 7 });
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.oval(j, look.trim, Math.sin(a) * .122, .18, Math.cos(a) * .1, .03, .013, .024); }
      for (let i = 0; i < 3; i++) b.oval(j, look.trim, 0, .125 - i * .05, front + .004, .0075, .0075, .005);
    },
  },
  'dress.whitmore': {
    cat: 'outer',
    label: 'Balloon-Sleeve Dress, Pleated Skirt (Elizabeth)',
    build: (c) => {
      const { b, j, look } = c;
      for (let i = 0; i < 5; i++) b.oval(j, '#e4d6b8', 0, .135 - i * .059, .12, .008, .008, .005);
      for (const side of [-1, 1]) {
        b.oval(j, look.shirt, side * .15, .132, 0, .074, .08, .069);
        b.box(j, look.trim, side * .041, .145, .107, .034, .103, .023).rotation.z = -side * .85;
      }
      // Skirt flares around the existing rig. Unequal pleats and a frayed hem.
      const dress = new THREE.CylinderGeometry(.15, .341, .52, 64, 8, true);
      const pos = dress.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i), a = Math.atan2(z, x), u = .5 - pos.getY(i) / .52;
        const fold = 1 + .085 * u * Math.cos(a * 16);
        pos.setXYZ(i, x * fold, pos.getY(i) + u ** 5 * (.028 * Math.sin(13 * a) + .024 * Math.cos(9 * a)), z * fold * (.86 + .24 * u));
      }
      dress.computeVertexNormals();
      const skirt = b.mesh(j, dress, look.pants, 0, -.412, 0);
      c.setHem(skirt);
      skirt.material.side = THREE.DoubleSide;
    },
  },

  /* ── Leher ── */
  'collar.ruth': {
    cat: 'neck',
    label: 'Linen Collar & Brooch (Ruth)',
    build: ({ b, j, look, front }) => {
      // kerah pipih menempel di garis leher (dulu dua oval besar di dada, terlihat seperti mesh dada tambahan)
      for (const s of [-1, 1]) {
        const m = b.oval(j, look.trim, .043 * s, .168, front - .006, .052, .02, .012);
        m.rotation.z = s * .42;
      }
      b.oval(j, '#c8944b', 0, .146, front + .004, .016, .016, .01);
    },
  },
  'bandana.trim': bandanaP('Bandana (Trim Color)', null),
  'bandana.caleb': bandanaP('Blood-Red Bandana (Caleb)', '#b82b16'),
  'bandana.rust': bandanaP('Bandana karat (Billy Hale)', '#9c3c22'),
  'bandana.brown': bandanaP('Brown Bandana (Cole Baker)', '#3a2c24'),
  'bandana.gold': bandanaP('Yellow Bandana (Eli)', '#e1c26a'),
  'tie.bolo': {
    cat: 'neck',
    label: 'Bolo Tie (Walt, Dead Eye)',
    build: ({ b, j, front }) => {
      b.tube(j, '#2b2420', 0, 0.15, front - 0.01, 0.006, 0.006, 0.12);
      b.oval(j, '#8fb3b0', 0, 0.11, front + 0.008, 0.018, 0.018, 0.006);
    },
  },
  'tie.bow': {
    cat: 'neck',
    label: 'Bow Tie (Moe)',
    build: ({ b, j, front }) => {
      for (const s of [-1, 1]) {
        const m = b.mesh(j, new THREE.ConeGeometry(0.022, 0.045, 4), '#7a1f24', s * 0.024, 0.165, front + 0.01);
        m.rotation.z = s * Math.PI / 2;
      }
      b.oval(j, '#5e171b', 0, 0.165, front + 0.012, 0.01, 0.012, 0.008);
    },
  },
  'tie.slim': { cat: 'neck', label: 'Slim Blue-Silver Tie (Consultant)', build: ({ b, j, front }) => void b.box(j, '#0284c7', 0, 0.06, front + 0.007, 0.022, 0.18, 0.006) },
  'tab.walt': { cat: 'neck', label: 'Cream Stand Collar (Walt)', build: ({ b, j, front }) => void b.box(j, '#cfc4a8', 0, 0.14, front + 0.004, 0.012, 0.08, 0.006) },
  'tab.murphy': { cat: 'neck', label: 'Linen Collar (Murphy)', build: ({ b, j, front }) => void b.box(j, '#e8dcc0', 0.0, 0.12, front + 0.003, 0.03, 0.05, 0.006) },

  /* ── Sabuk & senjata ── */
  'belt.caleb': beltP('Brown Belt, Gold Buckle (Caleb)', '#331c14', '#dfad51'),
  'belt.btr_billy': beltP('Worn Belt (Billy Hale)', '#4a3020', '#8c7a5a'),
  'belt.btr_cole': beltP('Dark Belt, Steel Buckle (Cole Baker)', '#2a1f19', '#9a9288'),
  'belt.work': beltP('Work Belt (Murphy)', '#3a2a1e', '#7d6f5a'),
  'belt.guard': beltP('Leather Guard Belt', '#2a1f19'),
  'belt.gunmetal': beltP('Dark Belt, Silver Buckle (Cole)', '#2a2020', '#a8a29a'),
  'belt.western': beltP('Cowboy Belt (Walt)', '#3e2a1e'),
  'belt.jack': beltP('Black Belt, Chrome Buckle (Jack)', '#2a2020', '#b8b8bc'),
  'belt.clara': beltP('Brown Belt (Clara)', '#4a3324'),
  'belt.samuel': beltP('Mining Belt (Samuel)', '#48352a'),
  'belt.navy': beltP('Dark Blue Belt (Elizabeth)', '#1e2d44'),
  'belt.silas': beltP('Black Belt, Silver Buckle (Silas)', '#14151a', '#b8c0cc'),
  'belt.vance': beltP('Velvet Belt, Gold Buckle (Vance)', '#242228', BRASS),
  'belt.mine': beltP('Mining Work Belt', '#262a30', '#9aa4b2'),
  'belt.exec': beltP('Suit Belt', '#14161b', '#cbd5e1'),
  'belt.urban': beltP('Casual Belt', '#1f2937', '#64748b'),
  'belt.de_abe': beltP('Brown Belt (Abe, Dead Eye)', '#3a2a1e'),
  'holster.left': { cat: 'belt', label: 'Left Holster', build: (c) => c.holster(-1) },
  'holster.right': { cat: 'belt', label: 'Right Holster', build: (c) => c.holster(1) },
  'bandolier.jack': { cat: 'belt', label: 'Cross-Body Gun Belt (Jack)', build: (c) => bandolier(c, '#4a3a2e', 1) },
  'bandolier.cole': { cat: 'belt', label: 'Left Cross-Body Gun Belt (Cole)', build: (c) => bandolier(c, '#3e3027', -1) },

  /* ── Aksesoris ── */
  'star.sheriff': { cat: 'acc', label: 'Large Sheriff Star (Walt)', build: (c) => void c.star(0.07, 0.06, 0.03) },
  'star.deputy': { cat: 'acc', label: 'Small Deputy Star (Eli)', build: (c) => void c.star(0.068, 0.07, 0.02) },
  'star.chief': { cat: 'acc', label: 'Head Guard Star (Jack Morgan)', build: (c) => void c.star(0.085, 0.09, 0.02) },
  'badge.guard': { cat: 'acc', label: 'Brass Badge (Thomas)', build: ({ b, j, front }) => void b.box(j, BRASS, 0.085, 0.09, front + 0.006, 0.035, 0.022, 0.004) },
  'buttons.caleb': {
    cat: 'acc',
    label: 'Gold Buttons (Caleb)',
    build: ({ b, j, front }) => {
      for (let k = 0; k < 3; k++) b.oval(j, '#c49344', -0.017, 0.07 - k * 0.067, front + 0.008, 0.01, 0.01, 0.006);
    },
  },
  'pocket.btr_billy': {
    cat: 'acc',
    label: 'Watch Pocket & Wooden Buttons (Billy Hale)',
    build: ({ b, j, front }) => {
      b.box(j, '#26394a', 0.07, -0.06, front + 0.004, 0.075, 0.07, 0.012);
      for (let k = 0; k < 4; k++) b.oval(j, '#6a4a30', -0.02, 0.11 - k * 0.06, front + 0.008, 0.008, 0.008, 0.005);
    },
  },
  'saddle.shoulder': {
    cat: 'acc',
    label: 'Saddle on the Shoulder (Hank)',
    build: ({ b, j }) => {
      const s = new THREE.Group();
      j.add(s);
      s.position.set(0.15, 0.17, 0);
      s.rotation.set(0, 0, -0.35);
      b.oval(s, '#8a5530', 0, 0.035, 0, 0.09, 0.045, 0.17);
      b.oval(s, '#6d3f22', 0, 0.05, 0.13, 0.055, 0.06, 0.045);
      b.tube(s, '#6d3f22', 0, 0.11, 0.15, 0.016, 0.02, 0.06);
      b.oval(s, '#6d3f22', 0, 0.065, -0.12, 0.07, 0.05, 0.04);
      for (const side of [-1, 1]) {
        const flap = b.box(s, '#9a6236', side * 0.07, -0.05, 0, 0.014, 0.17, 0.25);
        flap.rotation.z = side * 0.18;
        b.box(s, '#4c2e1a', side * 0.085, -0.16, 0, 0.008, 0.17, 0.02);
        b.mesh(s, new THREE.TorusGeometry(0.03, 0.007, 6, 16), '#a8a29a', side * 0.09, -0.27, 0);
      }
    },
  },
  'bag.news': {
    cat: 'acc',
    label: 'Newspaper Bag (Billy)',
    build: ({ b, j, front }) => {
      const st = b.box(j, '#7a5b3c', 0, 0.02, front + 0.008, 0.024, 0.42, 0.01);
      st.rotation.z = -0.62;
      b.box(j, '#7a5b3c', -0.12, -0.14, 0.07, 0.09, 0.12, 0.12);
      b.box(j, '#efe9da', -0.12, -0.075, 0.08, 0.075, 0.03, 0.09);
    },
  },
  'garters.moe': {
    cat: 'acc',
    label: 'Red Sleeve Garters (Moe)',
    build: ({ b, v }) => {
      for (let i = 0; i < 2; i++) b.tube(v.upper[i], '#8d2a2a', 0, -0.1, 0, 1.68, 1.68, 0.06);
    },
  },
  'glasses.round': {
    cat: 'acc',
    label: 'Round Gold Glasses (Doc)',
    build: ({ b, h }) => {
      for (const s of [-1, 1]) b.mesh(h, new THREE.TorusGeometry(0.038, 0.0045, 8, 30), '#b59a55', s * 0.05, 0.005, 0.163);
      b.box(h, '#b59a55', 0, 0.008, 0.17, 0.024, 0.005, 0.005);
    },
  },
  'watch.doc': { cat: 'acc', label: 'Straight Watch Chain (Doc)', build: ({ b, j, front }) => void b.box(j, BRASS, 0.07, -0.04, front + 0.006, 0.006, 0.06, 0.004) },
  'watch.vance': {
    cat: 'acc',
    label: 'Curved Gold Watch Chain (Vance)',
    build: ({ b, j, front }) => {
      for (let k = -3; k <= 3; k++) {
        const cx = k * 0.022, cy = -0.07 - Math.cos(k * 0.42) * 0.028;
        b.oval(j, BRASS, cx, cy, front + 0.013, 0.007, 0.007, 0.006);
      }
    },
  },
  'watch.samuel': {
    cat: 'acc',
    label: 'Pocket Watch Chain (Samuel)',
    build: ({ b, j }) => {
      for (let i = 0; i < 11; i++) b.oval(j, BRASS, .076 + i * .006, -.063 - .064 * Math.sin(i * .21), .114 - i * .005, .005, .006, .006);
    },
  },
  'glasses.safety': {
    cat: 'acc',
    label: 'Safety Glasses',
    build: ({ b, h }) => {
      for (const s of [-1, 1]) b.oval(h, '#37424f', s * 0.052, 0.008, 0.164, 0.044, 0.024, 0.012);
      b.box(h, '#282d34', 0, 0.012, 0.169, 0.026, 0.007, 0.008);
    },
  },
  'earmuffs.mine': {
    cat: 'acc',
    label: 'Ear Muffs (Budi)',
    build: ({ b, h }) => {
      // dipasang di kepala pada posisi yang sama dengan helm (grup helm: y 0.105, z 0.004, miring -0.04)
      const g = new THREE.Group();
      h.add(g);
      g.position.set(0, 0.105, 0.004);
      g.rotation.x = -0.04;
      for (const s of [-1, 1]) {
        b.oval(g, '#d9381e', s * 0.182, -0.075, -0.005, 0.028, 0.058, 0.045);
        b.oval(g, '#262a30', s * 0.168, -0.075, -0.005, 0.018, 0.062, 0.048);
        b.box(g, '#2e333b', s * 0.178, -0.022, -0.005, 0.010, 0.055, 0.016);
      }
    },
  },
  'radio.shoulder': {
    cat: 'acc',
    label: 'Shoulder Radio',
    build: ({ b, j, front }) => {
      b.box(j, '#22262e', 0.088, 0.135, front + 0.014, 0.032, 0.056, 0.022);
      b.tube(j, '#1c2026', 0.094, 0.182, front + 0.014, 0.004, 0.005, 0.052);
    },
  },
  'pocketsquare.exec': {
    cat: 'acc',
    label: 'Pocket Square & Platinum Watch (Billionaire)',
    build: ({ b, j, v, front }) => {
      b.box(j, '#38bdf8', 0.066, 0.095, front + 0.011, 0.032, 0.014, 0.006);
      b.tube(v.fore[0], '#d4dde6', 0, 0.34, 0, 1.48, 1.48, 0.06);
      b.box(v.fore[0], '#0f172a', 0.04, 0.34, 0.02, 0.022, 0.042, 0.012);
    },
  },
};

function hardHat(c: PieceCtx, helmCol: string) {
  const { b, h } = c;
  const g = new THREE.Group();
  h.add(g);
  g.position.set(0, 0.105, 0.004);
  g.rotation.x = -0.04;
  const dome = b.mesh(g, new THREE.SphereGeometry(0.184, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), helmCol, 0, 0.005, -0.004);
  dome.scale.set(0.95, 0.90, 1.04);
  b.oval(g, helmCol, 0, 0.145, -0.005, 0.036, 0.035, 0.165);
  b.tube(g, helmCol, 0, 0.008, -0.004, 0.186, 0.194, 0.024, 1.05);
  b.oval(g, helmCol, 0, 0.002, 0.165, 0.125, 0.012, 0.072);
  b.tube(g, '#2e333b', 0, 0.026, -0.004, 0.188, 0.189, 0.020, 1.05);
  b.box(g, '#2b3038', 0, 0.056, 0.184, 0.056, 0.038, 0.028);
  b.oval(g, '#dceeff', 0, 0.056, 0.198, 0.020, 0.014, 0.008);
}

function guardJacket(c: PieceCtx, chief: boolean) {
  const { b, j, v, look, front } = c;
  for (const s of [-1, 1]) {
    b.box(j, look.trim, s * 0.06, 0.0, front, 0.06, 0.38, 0.012).rotation.z = s * 0.04;
    if (chief) b.box(j, '#b8954a', s * 0.03, 0.0, front + 0.007, 0.006, 0.38, 0.004);
    b.tube(v.fore[s === 1 ? 0 : 1], look.trim, 0, 0.33, 0, 1.5, 1.46, 0.22);
    if (chief) b.tube(v.fore[s === 1 ? 0 : 1], '#b8954a', 0, 0.28, 0, 1.53, 1.5, 0.03);
  }
  for (let k = 0; k < 5; k++) for (const x of chief ? [-0.05, 0.05] : [0]) b.oval(j, BRASS, x, 0.13 - k * 0.06, front + 0.009, 0.008, 0.008, 0.005);
}

/* ═══════════════════════ 4. BENTUK BADAN ═══════════════════════ */

export type BodyShape = 'default' | 'chubby' | 'muscular' | 'female' | 'femaleIdeal' | 'femaleChubby';
export const BODY_SHAPES: Array<{ id: BodyShape; label: string; hint: string }> = [
  { id: 'default', label: 'Default', hint: 'Standard Rigmo body' },
  { id: 'chubby', label: 'Heavy', hint: 'Round belly, slightly forward' },
  { id: 'muscular', label: 'Muscular', hint: 'Upper chest slightly forward' },
  { id: 'female', label: 'Female', hint: 'Slightly fuller upper chest and a slightly slimmer waist' },
  { id: 'femaleIdeal', label: 'Female, Balanced', hint: 'Like Female, with more balanced proportions' },
  { id: 'femaleChubby', label: 'Female, Heavy', hint: 'Like Female, with a slightly larger belly' },
];

const gauss = (u: number, c: number, s: number) => Math.exp(-(((u - c) / s) ** 2));
const smooth = (a: number, b: number, u: number) => {
  const t = Math.min(1, Math.max(0, (u - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Bentuk badan sebagai deformasi halus di ruang jaket (x kanan, y atas: -0.2 pinggul .. +0.2 bahu, z depan).
 * Semua garmen di badan (rompi, mantel, kancing, sabuk) ikut deformasi yang sama sehingga tidak ada yang tembus,
 * dan TIDAK ada mesh tambahan: dada / perut murni dari bentuk dasar. Punggung tetap rata (hanya sisi depan maju).
 */
function bodyOffset(shape: BodyShape, p: THREE.Vector3) {
  if (shape === 'default') return;
  const { x, y, z } = p;
  const front = smooth(-0.04, 0.09, z);
  // perut bentuk telur: puncak di pusar, naik landai ke dada, lalu menutup bersama badan utuh ke selangkangan
  // (lihat `torsoShellGeometry`): satu permukaan, jadi tidak ada rak, garis tembus, atau perut menggantung
  const belly = (amt: number) => amt * gauss(y, -0.11, y > -0.11 ? 0.13 : 0.12) * gauss(x, 0, 0.13) * front;
  // dada perempuan: dua tonjolan lembut yang menyatu, bukan bola terpisah
  const bust = (amt: number) => amt * (gauss(x, 0.05, 0.05) + gauss(x, -0.05, 0.05)) * 0.8 * gauss(y, 0.068, 0.056) * front;
  const waist = (sx: number, sz: number) => {
    const w = gauss(y, -0.07, 0.075);
    p.x *= 1 - sx * w;
    p.z *= 1 - sz * w;
  };
  switch (shape) {
    case 'chubby':
      // bulat sedikit ke depan, hampir tidak melebar ke samping
      p.z += belly(0.05);
      p.x *= 1 + 0.04 * gauss(y, -0.12, 0.1);
      break;
    case 'muscular':
      p.z += 0.03 * gauss(y, 0.085, 0.07) * gauss(x, 0, 0.13) * front;
      p.x *= 1 + 0.03 * gauss(y, 0.12, 0.08);
      break;
    case 'female':
      waist(0.05, 0.012);
      p.z += bust(0.037);
      break;
    case 'femaleIdeal':
      waist(0.08, 0.02);
      p.x *= 1 + 0.035 * gauss(y, -0.2, 0.05);
      p.z += bust(0.047);
      break;
    case 'femaleChubby':
      p.z += bust(0.039) + belly(0.04);
      p.x *= 1 + 0.025 * gauss(y, -0.12, 0.1);
      break;
  }
}

export const usesTorsoShell = (shape: BodyShape) => shape === 'chubby' || shape === 'femaleChubby';

/**
 * Badan utuh untuk bentuk berperut: SATU permukaan dari kerah sampai selangkangan (tabung baju yang di bawah
 * pinggul menutup membulat seperti elipsoid), menggantikan tabung baju + bola pinggul rig. Dua benda terpisah
 * selalu meninggalkan garis tembus / lekukan di tempat bertemunya; satu permukaan bisa dibentuk perut yang mulus.
 * Sambungan lingkar di belakang. Perut sendiri dari `shapeBody` (garmen ikut bentuk yang sama).
 */
export function torsoShellGeometry() {
  const yTop = 0.1975, yHip = -0.1975, yEnd = -0.34;
  const seg = 32;
  const rows: number[] = [];
  for (let k = 0; k <= 16; k++) rows.push(yTop + (yHip - yTop) * (k / 16));
  for (let k = 1; k <= 12; k++) rows.push(yHip + (yEnd - yHip) * Math.sin((k / 12) * Math.PI / 2));
  const pos: number[] = [];
  const idx: number[] = [];
  for (const y of rows) {
    let rx: number;
    let rz: number;
    if (y >= yHip) {
      rx = 0.148 + (0.139 - 0.148) * ((y - yHip) / (yTop - yHip));
      rz = rx * 0.8;
    } else {
      const s2 = Math.sqrt(Math.max(0, 1 - ((y - yHip) / (yEnd - yHip)) ** 2));
      rx = 0.148 * s2;
      rz = 0.1184 * s2;
    }
    for (let i = 0; i <= seg; i++) {
      const a = Math.PI + (i / seg) * Math.PI * 2;
      pos.push(Math.sin(a) * rx, y, Math.cos(a) * rz);
    }
  }
  for (let k = 0; k < rows.length - 1; k++) {
    for (let i = 0; i < seg; i++) {
      const a = k * (seg + 1) + i, b = a + seg + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Terapkan bentuk badan ke semua mesh di bawah `jacket` (dipanggil sebelum mesh kostum digabung). */
export function shapeBody(jacket: THREE.Object3D, shape: BodyShape) {
  if (shape === 'default') return;
  jacket.updateWorldMatrix(true, true);
  const toJ = new THREE.Matrix4().copy(jacket.matrixWorld).invert();
  const rel = new THREE.Matrix4();
  const relInv = new THREE.Matrix4();
  const p = new THREE.Vector3();
  jacket.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    rel.multiplyMatrices(toJ, o.matrixWorld);
    relInv.copy(rel).invert();
    const pos = o.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(rel);
      bodyOffset(shape, p);
      p.applyMatrix4(relInv);
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
    o.geometry.computeVertexNormals();
    o.geometry.computeBoundingSphere();
  });
}

/* ═══════════════════════ 5. PRESET KARAKTER LAMA ═══════════════════════ */

const B = (o: Partial<OutfitBase> = {}): OutfitBase => ({ sleeves: 'long', cuff: 'none', legs: 'long', shoes: 'boots', collar: 'trim', ...o });
const western = B({ heel: true });

/** Kostum asli tiap karakter CAST, dibangun ulang dari potongan pustaka (tampilan identik dengan kode lama). */
export const LEGACY_OUTFITS: Record<string, Outfit> = {
  walt: { base: B({ cuff: 'shirt', heel: true }), pieces: ['hat.walt', 'vest', 'star.sheriff', 'belt.western', 'holster.left', 'tab.walt'] },
  eli: { base: western, pieces: ['hat.eli', 'vest', 'star.deputy', 'belt.western', 'holster.left', 'bandana.gold'] },
  jack: { base: B({ cuff: 'shirt', heel: true }), pieces: ['hat.jack', 'bandana.trim', 'belt.jack', 'holster.left', 'holster.right', 'bandolier.jack'] },
  jb_jack: { base: B({ cuff: 'shirt', heel: true }), pieces: ['hat.jack', 'bandana.trim', 'belt.jack'] },
  jb_benny: { base: B({ legs: 'rolled' }), pieces: ['hat.benny'] },
  jb_rosa: { base: B({ sleeves: 'rolled', shoes: 'low', shoeColor: '#2b1d1d', collar: 'shirt' }), pieces: ['dress.saloon'] },
  jb_walt: { base: B({ cuff: 'shirt', heel: true }), pieces: ['hat.walt', 'vest', 'star.sheriff', 'belt.western', 'tab.walt'] },
  hank: { base: B({ sleeves: 'rolled' }), pieces: ['apron.leather', 'saddle.shoulder'] },
  clara: { base: B(), pieces: ['hat.clara', 'belt.clara', 'pattern.plaid', 'hair.braid'] },
  mara: { base: B(), pieces: [] },
  abe: { base: B(), pieces: ['hat.abe', 'suspenders.abe'] },
  billy: { base: B({ sleeves: 'rolled', legs: 'shorts', shoes: 'low', shoeColor: '#4b3a30' }), pieces: ['hat.newsboy', 'pattern.stripe', 'bag.news'] },
  moe: { base: B({ shoes: 'low', shoeColor: '#26211f' }), pieces: ['vest', 'apron.bar', 'tie.bow', 'garters.moe', 'hair.slick'] },
  rosa: { base: B({ sleeves: 'rolled', shoes: 'low', shoeColor: '#2b1d1d', collar: 'shirt' }), pieces: ['dress.saloon', 'hair.rosaBun'] },
  doc: { base: B({ cuff: 'trim', shoes: 'low', shoeColor: '#26211f' }), pieces: ['hat.bowler', 'coat.doc', 'glasses.round', 'watch.doc'] },
  silas: { base: B({ cuff: 'shirt' }), pieces: ['hat.undertaker', 'coat.silas', 'belt.silas', 'holster.left', 'holster.right'] },
  vance: { base: B({ cuff: 'trim' }), pieces: ['hat.tophat', 'vest.velvet', 'watch.vance', 'belt.vance'] },
  bloom_ruth: { base: B(), pieces: ['hair.ruthBun', 'collar.ruth'] },
  bloom_caleb: { base: B({ pelvisPants: true }), pieces: ['hat.caleb', 'vest', 'belt.caleb', 'bandana.caleb', 'buttons.caleb'] },
  tlb_caleb: { base: B({ pelvisPants: true }), pieces: ['hat.caleb', 'vest', 'belt.caleb', 'holster.right', 'bandana.caleb', 'buttons.caleb'] },
  btr_billy: { base: B(), pieces: ['hat.btr_billy', 'vest', 'belt.btr_billy', 'bandana.rust', 'pocket.btr_billy'] },
  btr_cole: { base: B(), pieces: ['hat.btr_cole', 'vest', 'belt.btr_cole', 'holster.right', 'duster', 'bandana.brown'] },
  btr_murphy: { base: B(), pieces: ['hat.murphy', 'suspenders.work', 'belt.work', 'tab.murphy'] },
  btr_don: { base: B(), pieces: ['hat.don', 'suspenders.work', 'belt.work', 'tab.murphy'] },
  btr_thomas: { base: B(), pieces: ['hat.guard', 'uniform.guard', 'belt.guard', 'holster.right', 'badge.guard'] },
  btr_jack: { base: B(), pieces: ['hat.guardChief', 'uniform.guardChief', 'belt.guard', 'holster.right', 'star.chief'] },
  btr_ellis: { base: B(), pieces: ['hat.ellis', 'apron.ellis', 'belt.work'] },
  btr_lee: { base: B(), pieces: ['hat.lee', 'suspenders.lee', 'belt.work'] },
  redrock_captain: { base: B({ gloves: '#e6dcc3', shoes: 'cavalry', shoeColor: '#2a211c', plainHair: true }), pieces: ['hat.officer', 'uniform.guardChief', 'epaulettes.gold', 'belt.guard', 'holster.right'] },
  redrock_sergeant: { base: B({ shoes: 'cavalry', shoeColor: '#4a3526' }), pieces: ['hat.kepi', 'uniform.guard', 'stripes.sergeant', 'belt.guard', 'badge.guard'] },
  redrock_private: { base: B({ plainHair: true, shoes: 'cavalry', shoeColor: '#4a3526' }), pieces: ['hat.kepi', 'uniform.guard', 'crossbelt.white', 'belt.guard'] },
  redrock_recruit: { base: B({ shoes: 'cavalry', shoeColor: '#4a3526' }), pieces: ['hat.kepi', 'uniform.guard', 'crossbelt.white', 'belt.guard'] },
  redrock_veteran: { base: B({ plainHair: true, shoes: 'cavalry', shoeColor: '#4a3526' }), pieces: ['hat.kepi', 'uniform.guard', 'crossbelt.white', 'belt.guard'] },
  redrock_drummer: { base: B({ shoes: 'cavalry', shoeColor: '#4a3526' }), pieces: ['hat.kepi', 'uniform.guard', 'belt.guard'] },
  cave_hunter: { base: B({ shoes: 'cavalry', shoeColor: '#4d3625', plainHair: true }), pieces: ['hat.fur', 'coat.hide', 'belt.work'] },
  farmer_jack: { base: B({ sleeves: 'rolled', pelvisPants: true, collar: 'shirt', shoes: 'cavalry', shoeColor: '#6b4329' }), pieces: ['arms.bare', 'suspenders.brown', 'belt.western'] },
  farmer_wife: { base: B({ sleeves: 'rolled', collar: 'shirt', shoes: 'cavalry', shoeColor: '#4b3326', plainHair: true }), pieces: ['arms.bare', 'dress.prairie', 'collar.ruth', 'hair.homeBun'] },
  farmer_bunga: { base: B({ collar: 'shirt', shoes: 'low', shoeColor: '#8a5a3c', plainHair: true }), pieces: ['dress.nightgown', 'hair.braids'] },
  ww_samuel: { base: B({ fx: 'blackwood' }), pieces: ['belt.samuel', 'suspenders.samuel', 'hair.sideburns', 'watch.samuel'] },
  ww_lizzie: { base: B({ legs: 'bare', cuff: 'lace', fx: 'blackwood' }), pieces: ['belt.navy', 'dress.whitmore', 'hair.whitmore'] },
  de_cole: { base: B(), pieces: ['hat.de_cole', 'vest', 'belt.gunmetal', 'holster.right'] },
  de_benny: { base: B({ legs: 'rolled' }), pieces: ['hat.benny', 'suspenders.benny'] },
  de_abe: { base: B(), pieces: ['hat.de_abe', 'vest', 'belt.de_abe', 'holster.left'] },
  de_walt: { base: B(), pieces: ['hat.de_walt', 'vest', 'belt.western', 'holster.left', 'tie.bolo'] },
  cole: { base: B(), pieces: ['hat.cole', 'belt.gunmetal', 'holster.right', 'bandolier.cole'] },
  mine_eng: { base: B(), pieces: ['hat.hardhatWhite', 'glasses.safety', 'vest.hiviz', 'radio.shoulder', 'belt.mine'] },
  mine_geo: { base: B(), pieces: ['hat.hardhatWhite', 'glasses.safety', 'vest.hiviz', 'radio.shoulder', 'belt.mine'] },
  mine_crew: { base: B(), pieces: ['hat.hardhatYellow', 'glasses.safety', 'earmuffs.mine', 'vest.hiviz', 'radio.shoulder', 'belt.mine'] },
  nw_billionaire: { base: B({ shoes: 'modern' }), pieces: ['hair.executive', 'suit.exec', 'pocketsquare.exec', 'belt.exec'] },
  nw_sales: { base: B({ shoes: 'modern' }), pieces: ['hair.executive', 'suit.exec', 'tie.slim', 'belt.exec'] },
  nw_civ_a: { base: B({ shoes: 'modern' }), pieces: ['hair.casual', 'jacket.urban', 'belt.urban'] },
  nw_civ_b: { base: B({ shoes: 'modern' }), pieces: ['hair.casual', 'jacket.urban', 'belt.urban'] },
};

/** Kostum dasar untuk karakter tanpa preset (kemeja, celana, bot). */
export const DEFAULT_OUTFIT: Outfit = { base: B(), pieces: [] };

export function outfitOf(look: Look): Outfit {
  return look.outfitSpec ?? LEGACY_OUTFITS[look.id] ?? DEFAULT_OUTFIT;
}
