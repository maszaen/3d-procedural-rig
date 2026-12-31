/**
 * Air yang menetes dari orang yang basah kuyup: butirnya jatuh dari baju, siku, dan rambutnya, pecah kecil di lantai, lalu meninggalkan
 * bercak basah yang tinggal di situ. Semuanya fungsi waktu film, aman digeser maju mundur. Letak di dunia, waktu dalam frame 24 per detik.
 *
 *   const basah = new WetTrail({ floor: (x, z) => 0.6 });
 *   basah.drip(f(0), f(200), (t) => jack.part('elbowL', t), { rate: 3 });
 */
import * as T from 'three';
import { mulberry32 } from '../sim/mathx';

type Path = (t: number) => T.Vector3 | null;
interface Drop { t: number; p: T.Vector3; v: T.Vector3; r: number; hit: number; low: number; wide: number; turn: number }
interface Late { from: number; to: number; make: () => void; done?: boolean }
const FPS = 24, G = 9.81, MOST = 700;

export class WetTrail {
  readonly group = new T.Group();
  private drops: Drop[] = []; private late: Late[] = []; private rnd: () => number;
  private beads: T.InstancedMesh; private spots: T.InstancedMesh;
  constructor(private o: { /** tinggi lantai di titik itu, dunia */ floor: (x: number, z: number) => number; /** warna dan pekatnya bercak basah */ color?: number; dark?: number; seed?: number; /** seterang apa butirnya: di tempat gelap air tidak menyala sendiri */ lit?: (t: number) => number }) {
    this.rnd = mulberry32(o.seed ?? 41); this.group.name = 'Wet trail';
    this.beads = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: 0xe2f5f8, transparent: true, opacity: 0.85, depthWrite: false }), MOST);
    // Bercaknya tidak bundar sempurna, dan pinggirnya lebih muda.
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 3, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.72, 'rgba(255,255,255,.92)'); r.addColorStop(0.9, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.beginPath(); for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2, k = 27 + 3.4 * Math.sin(a * 3 + 1) + 1.8 * Math.sin(a * 7); g[i ? 'lineTo' : 'moveTo'](32 + Math.cos(a) * k, 32 + Math.sin(a) * k); } g.fill();
    this.spots = new T.InstancedMesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), color: o.color ?? 0x1c120c, transparent: true, opacity: o.dark ?? 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), MOST);
    for (const m of [this.beads, this.spots]) { m.frustumCulled = false; m.raycast = () => {}; m.count = 0; this.group.add(m); }
    this.spots.renderOrder = 1; this.beads.renderOrder = 6;
  }
  /** Menetes dari titik yang bergerak. `rate` = butir per detik, `spread` = selebar apa asalnya, `size` = jari-jari butirnya, meter. */
  drip(from: number, to: number, at: Path, o: { rate?: number; spread?: number; size?: number } = {}) {
    const step = FPS / (o.rate ?? 3), s = o.spread ?? 0.06;
    for (let a = from; a < to; a += 24) this.late.push({ from: a, to: a + 24, make: () => {
      for (let n = Math.ceil((a - from) / step), t = from + n * step; t < Math.min(to, a + 24); t = from + ++n * step) {
        const p = at(t), q = at(t - 1); if (!p) continue;
        const r = () => this.rnd() - 0.5, v = q ? p.clone().sub(q).multiplyScalar(FPS * 0.8) : new T.Vector3(), when = t + step * 0.8 * this.rnd(), big = (o.size ?? 0.0055) * (0.6 + 0.8 * this.rnd());
        p.x += r() * s; p.z += r() * s; p.y += r() * s * 0.4;
        let low = this.o.floor(p.x, p.z), fall = 0.2; for (let i = 0; i < 3; i++) { const deep = Math.max(0.01, p.y - low); fall = (v.y + Math.sqrt(Math.max(0, v.y * v.y + 2 * G * deep))) / G; low = this.o.floor(p.x + v.x * fall, p.z + v.z * fall); }
        this.drops.push({ t: when, p, v, r: big, hit: when + fall * FPS, low, wide: big * (3.2 + 2.6 * this.rnd()), turn: this.rnd() * 6.28 });
      }
    } });
    return this;
  }
  update(t: number) {
    if (this.o.lit) (this.beads.material as T.MeshBasicMaterial).color.setHex(0xe2f5f8).multiplyScalar(this.o.lit(t));
    for (const q of this.late) if (!q.done && t >= q.from - 1) { q.done = true; q.make(); }
    const m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3(), up = new T.Vector3(0, 1, 0), v = new T.Vector3(); let n = 0, k = 0;
    for (const d of this.drops) {
      const u = (t - d.t) / FPS; if (u < 0) continue;
      if (t < d.hit) {
        if (n >= MOST) continue;
        p.copy(d.p).addScaledVector(d.v, u); p.y -= 0.5 * G * u * u; v.copy(d.v); v.y -= G * u; const fast = Math.min(3.2, 1 + 0.35 * v.length());
        this.beads.setMatrixAt(n++, m.compose(p, q.setFromUnitVectors(up, v.clone().negate().normalize()), s.set(d.r / Math.sqrt(fast), d.r * fast, d.r / Math.sqrt(fast)))); continue;
      }
      const x = d.p.x + d.v.x * ((d.hit - d.t) / FPS), z = d.p.z + d.v.z * ((d.hit - d.t) / FPS), w = (t - d.hit) / FPS;
      if (k < MOST) { const grow = d.wide * Math.min(1, 0.35 + w * 7); this.spots.setMatrixAt(k++, m.compose(p.set(x, d.low + 0.0025 + 0.0004 * (k % 5), z), q.setFromAxisAngle(up, d.turn), s.set(grow * 1.15, 1, grow))); }
      // Pecahannya: beberapa butir kecil yang melompat pendek.
      if (w < 0.26) for (let i = 0; i < 4 && n < MOST; i++) { const a = d.turn + i * 1.7, h = 0.9 + 0.3 * ((i * 7) % 3), y = h * w - 0.5 * G * w * w; if (y < 0) continue; this.beads.setMatrixAt(n++, m.compose(p.set(x + Math.cos(a) * 0.32 * w, d.low + y, z + Math.sin(a) * 0.32 * w), q.identity(), s.setScalar(d.r * 0.42))); }
    }
    this.beads.count = n; this.spots.count = k; this.beads.instanceMatrix.needsUpdate = this.spots.instanceMatrix.needsUpdate = true;
  }
}
