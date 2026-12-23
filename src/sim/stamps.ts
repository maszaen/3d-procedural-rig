/**
 * Cetakan bentuk dasar untuk pembangun map. Kota terdiri dari puluhan ribu kotak dan silinder kecil. Membuat satu
 * BufferGeometry untuk masing-masing lalu menggabungnya makan waktu, jadi bentuknya dicetak sekali dan angkanya
 * langsung ditulis ke tumpukan petak yang dituju.
 */
import * as THREE from 'three';

export interface Stamp {
  /** Segitiga lepas, tiga titik per segitiga. */
  pos: Float32Array;
  nor: Float32Array;
  /** Calon garis tepi: dua titik per garis. */
  edges: Float32Array;
  /** Normal dua muka di tiap garis (6 angka), untuk bentuk yang boleh digepengkan. Tanpa ini semua garis dipakai. */
  faces?: Float32Array;
}

const NONE = new Float32Array(0);
const flat = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);

/** Cetak sebuah geometri. Garis tepi = pertemuan muka yang sudutnya lebih dari `edge` derajat. */
export function cut(g: THREE.BufferGeometry, edge: number): Stamp {
  const f = flat(g);
  return {
    pos: f.attributes.position.array as Float32Array,
    nor: f.attributes.normal.array as Float32Array,
    edges: edge > 0 ? (new THREE.EdgesGeometry(g, edge).attributes.position.array as Float32Array) : NONE,
  };
}

/** Seperti `cut`, tapi garis tepinya dipilih lagi setelah digepengkan. Untuk bentuk tertutup. */
export function cutSoft(g: THREE.BufferGeometry): Stamp {
  const s = cut(g, 0), { pos } = s, edges: number[] = [], faces: number[] = [];
  const at = (i: number) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  const key = (v: THREE.Vector3) => v.toArray().map((n) => Math.round(n * 1e4)).join();
  const open = new Map<string, { a: THREE.Vector3; b: THREE.Vector3; n: THREE.Vector3 }>();
  for (let t = 0; t < pos.length / 9; t++) {
    const p = [at(t * 3), at(t * 3 + 1), at(t * 3 + 2)], n = new THREE.Triangle(...(p as [THREE.Vector3, THREE.Vector3, THREE.Vector3])).getNormal(new THREE.Vector3());
    for (let e = 0; e < 3; e++) {
      const a = p[e], b = p[(e + 1) % 3], twin = open.get(`${key(b)}|${key(a)}`);
      if (!twin) open.set(`${key(a)}|${key(b)}`, { a, b, n });
      else {
        edges.push(...a.toArray(), ...b.toArray());
        faces.push(...n.toArray(), ...twin.n.toArray());
      }
    }
  }
  return { ...s, edges: new Float32Array(edges), faces: new Float32Array(faces) };
}

const made = new Map<string, Stamp>();
export function stamp(key: string, make: () => Stamp): Stamp {
  let s = made.get(key);
  if (!s) {
    // Bentuk berukuran acak (batang pohon, atap) bisa ribuan. Yang lama dibuang.
    if (made.size > 6000) made.clear();
    made.set(key, (s = make()));
  }
  return s;
}

/** Titik-titik satu petak yang sedang diisi. */
export class Pile {
  private size = 0;
  private data = { position: new Float32Array(1536), normal: new Float32Array(1536), uv: new Float32Array(1024) };

  add(pos: Float32Array, nor: Float32Array, uv: Float32Array, count: number) {
    const need = this.size + count;
    if (need * 3 > this.data.position.length) {
      const room = Math.max(need, (this.data.position.length / 3) * 2);
      const grow = (a: Float32Array, n: number) => {
        const b = new Float32Array(room * n);
        b.set(a.subarray(0, this.size * n));
        return b;
      };
      this.data = { position: grow(this.data.position, 3), normal: grow(this.data.normal, 3), uv: grow(this.data.uv, 2) };
    }
    this.data.position.set(pos.subarray(0, count * 3), this.size * 3);
    this.data.normal.set(nor.subarray(0, count * 3), this.size * 3);
    this.data.uv.set(uv.subarray(0, count * 2), this.size * 2);
    this.size = need;
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(this.data)) {
      const n = name === 'uv' ? 2 : 3;
      g.setAttribute(name, new THREE.BufferAttribute(a.slice(0, this.size * n), n));
    }
    g.computeBoundingSphere();
    return g;
  }
}
