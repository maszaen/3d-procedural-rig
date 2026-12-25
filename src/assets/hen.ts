/** Ayam betina kartun: badan gemuk, leher lentur, sayap yang bisa berakting, paruh, jengger, dan wajah galak. Tinggi ±0,55 m. */
import * as T from 'three';
import { crate } from './handProps';
import { Toy, inkMaterial, toon } from './toy';

const TAU = Math.PI * 2, OUT = 0.0055;
export const HEN = { leg: 0.15, hip: 0.052, body: 0.2, /** pangkal leher terhadap tengah badan */ neck: [0, 0.075, 0.115] as const, rest: [0, 0.2, 0.075] as const, headR: 0.062 };

/** Gambar bulu bersisik untuk badan. */
function feathers(base: string, line: string, rows: number, cols: number) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!, h = 512 / rows, w = 512 / cols;
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  g.lineWidth = 3.2; g.lineCap = 'round';
  for (let r = rows; r >= -1; r--) for (let k = -1; k <= cols; k++) {
    const x = (k + (r % 2 ? 0.5 : 0)) * w + w / 2, y = r * h, big = ((k * 7 + r * 13) % 5) / 5;
    g.strokeStyle = line; g.globalAlpha = 0.34 + 0.3 * big;
    g.beginPath(); g.arc(x, y, w * 0.47, 0.18 * Math.PI, 0.82 * Math.PI); g.stroke();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
  return t;
}

export interface HenModel {
  root: T.Group;
  /** badan dan yang menempel: sayap, ekor. Titik nol di tengah badan */
  body: T.Group;
  head: T.Group;
  jaw: T.Group;
  /** paruh atas, dan rongga mulut yang tampak saat menganga */
  bill: T.Group;
  maw: T.Object3D;
  comb: T.Group;
  wattle: T.Group;
  wings: T.Group[];
  tips: T.Group[];
  tail: T.Group;
  thighs: T.Mesh[];
  shanks: T.Mesh[];
  feet: T.Group[];
  lids: T.Group[];
  brows: T.Mesh[];
  pupils: T.Mesh[];
  /** Bentuk leher dari pangkal ke kepala (ruang root). `lump` 0..1 = benjolan sedang turun, −1 = tidak ada. */
  bendNeck(from: T.Vector3, mid: T.Vector3, to: T.Vector3, lump: number, size: number, thick: number): void;
}

export function henModel(): HenModel {
  const white = toon(0, { map: feathers('#fbf3e4', '#c9b79c', 9, 9) }), plume = toon(0xfbf3e4), warm = toon(0xe6d3b4), tan = toon(0xcaa97e), red = toon(0xd8332c), beak = toon(0xf2a32c), leg = toon(0xeaa136), black = toon(0x241a20), eyeWhite = toon(0xfffaf0), pink = toon(0xe88a92);
  const root = new T.Group(), body = new T.Group();
  root.add(body);

  // ── Badan: telur gemuk, dada membusung, belakang naik ──
  const shape = (t: number) => {
    const g = new T.SphereGeometry(1, 40, 30), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), back = Math.max(0, -z), front = Math.max(0, z);
      const w = 0.158 * (1 - 0.34 * back * back) , h = 0.158 * (1 - 0.2 * back * back);
      p.setXYZ(i, x * (w + t), y * (h + t) + 0.088 * back ** 1.7 - 0.018 * front, z * (0.205 + t) + 0.012 * (1 - y) * front);
    }
    g.computeVertexNormals();
    return g;
  };
  const trunk = new T.Mesh(shape(0), white), skin = new T.Mesh(shape(OUT), inkMaterial);
  trunk.castShadow = true;
  body.add(trunk, skin);

  // ── Ekor: kipas bulu ──
  const tail = new T.Group(), fan = new Toy(OUT * 0.9);
  tail.position.set(0, 0.085, -0.165);
  for (let i = 0; i < 7; i++) {
    const a = ((i - 3) / 3) * 0.62, l = 0.19 - 0.02 * Math.abs(i - 3), dir = new T.Vector3(Math.sin(a) * 0.62, Math.cos(a) * 0.86, -0.52).normalize();
    const g = new T.SphereGeometry(1, 16, 12);
    g.scale(0.03, l / 2, 0.0105); g.translate(0, l / 2 - 0.012, 0);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir));
    fan.add(i % 2 ? warm : plume, g);
  }
  tail.add(fan.done());
  body.add(tail);

  // ── Sayap: pangkal di bahu, ujungnya seperti jari ──
  const wings: T.Group[] = [], tips: T.Group[] = [];
  for (const s of [1, -1]) {
    const wing = new T.Group(), arm = new Toy(OUT * 0.9), tip = new T.Group(), hand = new Toy(OUT * 0.9);
    wing.position.set(s * 0.132, 0.05, 0.045);
    arm.ball(white, [s * 0.012, -0.036, -0.045], [0.026, 0.082, 0.1], [0.5, 0, 0]);
    for (let i = 0; i < 4; i++) arm.ball(i % 2 ? warm : plume, [s * 0.016, -0.075 + i * 0.012, -0.075 - i * 0.022], [0.014, 0.03, 0.062], [0.62 + i * 0.12, 0, 0], 14);
    for (let i = 0; i < 3; i++) hand.ball(i === 1 ? warm : plume, [0, -0.012 + (i - 1) * 0.03, -0.052], [0.011, 0.017, 0.062], [(i - 1) * -0.34, 0, 0], 14);
    tip.position.set(s * 0.016, -0.07, -0.125);
    tip.add(hand.done());
    wing.add(arm.done(), tip);
    body.add(wing);
    wings.push(wing); tips.push(tip);
  }

  // ── Leher: tabung lentur yang dibentuk ulang tiap frame ──
  const RINGS = 12, SIDES = 18, tube = (m: T.Material) => {
    const g = new T.BufferGeometry(), n = (RINGS + 1) * (SIDES + 1), idx: number[] = [], uv = new Float32Array(n * 2);
    for (let i = 0; i <= RINGS; i++) for (let k = 0; k <= SIDES; k++) { const o = i * (SIDES + 1) + k; uv[o * 2] = k / SIDES; uv[o * 2 + 1] = i / RINGS; if (i < RINGS && k < SIDES) idx.push(o, o + 1, o + SIDES + 1, o + 1, o + SIDES + 2, o + SIDES + 1); }
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx);
    const mesh = new T.Mesh(g, m); mesh.frustumCulled = false;
    return mesh;
  };
  const neck = tube(white), neckInk = tube(inkMaterial);
  neck.castShadow = true;
  root.add(neck, neckInk);
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n1 = new T.Vector3(), n2 = new T.Vector3(), tan1 = new T.Vector3(), side = new T.Vector3(1, 0, 0);
  const bendNeck: HenModel['bendNeck'] = (from, mid, to, lump, size, thick) => {
    for (const [mesh, extra] of [[neck, 0], [neckInk, OUT]] as const) {
      const p = mesh.geometry.attributes.position as T.BufferAttribute, q = mesh.geometry.attributes.normal as T.BufferAttribute;
      for (let i = 0; i <= RINGS; i++) {
        const u = i / RINGS, w = 1 - u;
        a.copy(from).multiplyScalar(w * w).addScaledVector(mid, 2 * u * w).addScaledVector(to, u * u);
        tan1.copy(mid).sub(from).multiplyScalar(2 * w).addScaledVector(b.subVectors(to, mid), 2 * u);
        if (tan1.lengthSq() < 1e-9) tan1.set(0, 1, 0);
        tan1.normalize();
        n1.copy(side).addScaledVector(tan1, -side.dot(tan1)).normalize();
        n2.crossVectors(tan1, n1);
        const r = ((0.094 * w ** 1.6 + 0.047 + 0.012 * Math.sin(u * Math.PI)) * thick + size * Math.exp(-(((u - lump) / 0.13) ** 2)) * (lump >= 0 ? 1 : 0)) + extra;
        for (let k = 0; k <= SIDES; k++) {
          const t = (k / SIDES) * TAU, o = i * (SIDES + 1) + k;
          c.copy(n1).multiplyScalar(Math.cos(t)).addScaledVector(n2, Math.sin(t));
          p.setXYZ(o, a.x + c.x * r, a.y + c.y * r, a.z + c.z * r); q.setXYZ(o, c.x, c.y, c.z);
        }
      }
      p.needsUpdate = q.needsUpdate = true;
    }
  };

  // ── Kepala ──
  const head = new T.Group(), H = HEN.headR, skull = new Toy(OUT), comb = new T.Group(), wattle = new T.Group(), jaw = new T.Group();
  skull.ball(plume, [0, 0, 0], [H, H * 1.04, H * 1.05], undefined, 28);
  skull.ball(plume, [0, -0.02, -0.006], [H * 0.98, H * 0.8, H * 0.96]);
  const top = new T.ConeGeometry(0.027, 0.07, 20); top.rotateX(Math.PI / 2); top.scale(1, 0.78, 1);
  head.add(skull.done());
  // Paruh atas dan rongga mulutnya terpisah, supaya bisa menganga jauh lebih lebar dari ayam sungguhan.
  const bill = new T.Group(), maw = new Toy(OUT * 0.5).ball(toon(0x8e2430), [0, 0, 0], [0.024, 0.021, 0.012], undefined, 20).ball(pink, [0, -0.011, 0.007], [0.014, 0.006, 0.009], undefined, 14).done();
  bill.position.set(0, -0.004, H - 0.006); bill.add(new Toy(OUT).add(beak, top, [0, 0, 0.03], [0.16, 0, 0]).done()); maw.position.set(0, -0.012, H - 0.002); head.add(bill, maw);
  const low = new Toy(OUT * 0.8), under = new T.ConeGeometry(0.021, 0.05, 18); under.rotateX(Math.PI / 2); under.scale(1, 0.5, 1); under.translate(0, 0, 0.026);
  low.add(beak, under).ball(pink, [0, 0.005, 0.02], [0.01, 0.004, 0.018], undefined, 12);
  jaw.position.set(0, -0.019, H - 0.006); jaw.add(low.done());
  const crest = new Toy(OUT * 0.9);
  for (const [y, z, r] of [[0.012, 0.036, 0.021], [0.029, 0.012, 0.027], [0.026, -0.018, 0.024], [0.01, -0.042, 0.018]]) crest.ball(red, [0, y, z], [r * 0.46, r * 1.15, r], undefined, 16);
  comb.position.set(0, H * 0.92, 0); comb.add(crest.done());
  const drops = new Toy(OUT * 0.8);
  for (const s of [-1, 1]) drops.ball(red, [s * 0.013, -0.024, 0], [0.012, 0.027, 0.011], [0, 0, s * 0.12], 16);
  wattle.position.set(0, -0.034, H - 0.004); wattle.add(drops.done());
  head.add(jaw, comb, wattle);

  // Mata dengan kelopak yang selalu ada, dan alis yang bisa galak.
  const lids: T.Group[] = [], brows: T.Mesh[] = [], pupils: T.Mesh[] = [], R = 0.0215;
  for (const s of [1, -1]) {
    const socket = new T.Group();
    socket.position.set(s * 0.034, 0.021, H * 0.78);
    socket.rotation.set(-0.12, s * 0.42, 0);
    const ball = new T.Mesh(new T.SphereGeometry(R, 22, 16), eyeWhite), rim = new T.Mesh(new T.SphereGeometry(R + 0.0036, 22, 16), inkMaterial), dot = new T.Mesh(new T.SphereGeometry(R * 0.5, 16, 12), black);
    for (const m of [ball, rim]) m.scale.set(0.94, 1.1, 0.62);
    dot.scale.set(1, 1.12, 0.4); dot.position.z = R * 0.55;
    const lid = new T.Group(), cap = new Toy(0.0028);
    cap.add(tan, new T.SphereGeometry(R * 1.12, 22, 10, 0, TAU, 0, Math.PI / 2));
    lid.add(cap.done(false)); lid.scale.set(0.98, 1.14, 0.7);
    const brow = new T.Mesh(new T.CapsuleGeometry(0.0046, 0.033, 4, 10), black);
    brow.rotation.z = Math.PI / 2; brow.position.set(0, R * 1.5, R * 0.52);
    socket.add(rim, ball, dot, lid, brow);
    head.add(socket);
    lids.push(lid); brows.push(brow); pupils.push(dot);
  }
  root.add(head);

  // ── Kaki ──
  const thighs: T.Mesh[] = [], shanks: T.Mesh[] = [], feet: T.Group[] = [], rod = new T.CylinderGeometry(1, 1, 1, 12);
  const bone = (m: T.Material, r: number) => { const o = new T.Mesh(rod, m), i = new T.Mesh(rod, inkMaterial); i.scale.set((r + 0.004) / r, 1, (r + 0.004) / r); o.add(i); o.userData.r = r; o.castShadow = true; root.add(o); return o; };
  for (let i = 0; i < 2; i++) {
    thighs.push(bone(plume, 0.022)); shanks.push(bone(leg, 0.0088));
    const f = new Toy(0.0036);
    for (const t of [-0.52, 0, 0.52]) f.rod(leg, [0, 0.008, 0], [Math.sin(t) * 0.064, 0.0065, Math.cos(t) * 0.064], 0.0088, 0.006, 10);
    f.rod(leg, [0, 0.008, 0], [0, 0.0065, -0.036], 0.008, 0.0055, 10).ball(leg, [0, 0.01, 0], 0.0115, undefined, 12);
    const g = new T.Group(); g.add(f.done()); root.add(g); feet.push(g);
  }
  return { root, body, head, jaw, bill, maw, comb, wattle, wings, tips, tail, thighs, shanks, feet, lids, brows, pupils, bendNeck };
}
/** Peti berisi jerami tempat ayam mengeram. Bibir jeraminya di y = 0,46. */
export function henNest() {
  const g = new T.Group(), c = crate(3).group, straw = toon(0xe3b95a), t = new Toy(0.003);
  c.scale.set(0.78, 1, 0.92);
  g.add(c);
  for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 0.13 + 0.06 * ((i * 7) % 5) / 5; t.rod(straw, [Math.cos(a) * r, 0.45 + 0.02 * (i % 3), Math.sin(a) * r], [Math.cos(a + 0.9) * (r + 0.05), 0.465 + 0.018 * ((i * 3) % 4), Math.sin(a + 0.9) * (r + 0.05)], 0.006, 0.004, 6); }
  g.add(t.done());
  return g;
}
