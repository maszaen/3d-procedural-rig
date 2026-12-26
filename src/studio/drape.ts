/**
 * Rok panjang yang jatuh mengikuti kedua kaki: berjalan, duduk, berlutut, berbaring. Bentuknya dihitung tiap frame dari pinggul,
 * lutut, dan mata kaki, jadi tidak pernah ditembus tungkai dan tidak perlu gerakan sendiri. Ruangnya sama dengan `WorldPose`.
 */
import * as THREE from 'three';

export interface DrapeOpts {
  cloth: THREE.Material;
  ink?: THREE.Material;
  /** Celemek di bagian depan. */
  apron?: THREE.Material;
  /** Sampai mana roknya turun: 1 = mata kaki. */
  long?: number;
  /** Lebar kelimannya di sekeliling tiap kaki, meter. */
  hem?: number;
  /** Banyaknya lipatan. */
  pleats?: number;
}
export interface DrapePose { pelvis: THREE.Vector3; torsoQ: THREE.Quaternion; hip: THREE.Vector3[]; knee: THREE.Vector3[]; ankle: THREE.Vector3[] }

const ROWS = 17, SEG = 44;
const tan = new THREE.Vector3(), side = new THREE.Vector3(), front = new THREE.Vector3(), mid = new THREE.Vector3(), up = new THREE.Vector3(), out = new THREE.Vector3();
const L = new THREE.Vector3(), R = new THREE.Vector3(), L2 = new THREE.Vector3(), R2 = new THREE.Vector3(), dir = new THREE.Vector3();

export class Drape {
  readonly mesh: THREE.Mesh;
  private skins: Array<{ g: THREE.BufferGeometry; grow: number; part: 'all' | 'front' }> = [];
  constructor(parent: THREE.Object3D, private o: DrapeOpts) {
    this.mesh = this.layer(parent, o.cloth, 0, 'all');
    if (o.ink) this.layer(parent, o.ink, 0.0055, 'all').castShadow = false;
    if (o.apron) this.layer(parent, o.apron, 0.0065, 'front');
  }
  private layer(parent: THREE.Object3D, m: THREE.Material, grow: number, part: 'all' | 'front') {
    const g = new THREE.BufferGeometry(), n = part === 'all' ? SEG : 18, idx: number[] = [], uv: number[] = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ROWS * (n + 1) * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(ROWS * (n + 1) * 3), 3));
    for (let k = 0; k < ROWS; k++) for (let i = 0; i <= n; i++) uv.push(i / n, 1 - k / (ROWS - 1));
    for (let k = 0; k < ROWS - 1; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.name = 'Drape';
    parent.add(mesh);
    this.skins.push({ g, grow, part });
    return mesh;
  }
  /** Titik di tungkai: `u` 0 = pinggul, 0,5 = lutut, 1 = mata kaki. Di sekitar lutut melengkung, tidak menyudut. */
  private leg(p: DrapePose, i: 0 | 1, u: number, to: THREE.Vector3) {
    const a = p.hip[i], b = p.knee[i], c = p.ankle[i], w = 0.13;
    if (u <= 0.5 - w) return to.copy(a).lerp(b, u * 2);
    if (u >= 0.5 + w) return to.copy(b).lerp(c, (u - 0.5) * 2);
    const k = (u - 0.5 + w) / (2 * w), s = to.copy(a).lerp(b, 1 - 2 * w), e = dir.copy(b).lerp(c, 2 * w);
    return s.multiplyScalar((1 - k) ** 2).addScaledVector(b, 2 * k * (1 - k)).addScaledVector(e, k * k);
  }
  update(p: DrapePose) {
    const { long = 0.95, hem = 0.13, pleats = 9 } = this.o;
    up.set(0, 1, 0).applyQuaternion(p.torsoQ);
    for (const { g, grow, part } of this.skins) {
      const pos = g.attributes.position as THREE.BufferAttribute, n = part === 'all' ? SEG : 18, arc = part === 'all' ? Math.PI * 2 : 1.75;
      for (let k = 0; k < ROWS; k++) {
        const v = k / (ROWS - 1), row = part === 'all' ? v : 0.02 + v * 0.86, u = Math.max(0, (row - 0.1) / 0.9) * long, top = Math.max(0, 1 - row / 0.26);
        this.leg(p, 0, u, L); this.leg(p, 1, u, R); this.leg(p, 0, Math.min(1, u + 0.03), L2); this.leg(p, 1, Math.min(1, u + 0.03), R2);
        if (u + 0.03 > 1) { L2.copy(L).add(L).sub(p.knee[0]); R2.copy(R).add(R).sub(p.knee[1]); }
        mid.copy(L).lerp(R, 0.5);
        tan.copy(L2).add(R2).multiplyScalar(0.5).sub(mid).normalize();
        // Di pinggang potongannya tegak lurus punggung, di bawahnya tegak lurus kaki.
        tan.lerp(dir.copy(up).negate(), Math.min(1, top * 1.25)).normalize();
        side.set(1, 0, 0).applyQuaternion(p.torsoQ).addScaledVector(tan, -side.dot(tan)).normalize();
        front.crossVectors(side, tan).normalize();
        if (row < 0.1) mid.copy(p.pelvis).addScaledVector(up, 0.05 * (1 - row / 0.1));
        const r = THREE.MathUtils.lerp(0.082, hem, u ** 0.8) + grow, wide = 0.152 + grow, deep = 0.127 + grow;
        const la = dir.subVectors(L, mid).dot(side), lb = dir.dot(front), ra = dir.subVectors(R, mid).dot(side), rb = dir.dot(front);
        for (let i = 0; i <= n; i++) {
          const a = part === 'all' ? (i / n) * Math.PI * 2 : -arc / 2 + (i / n) * arc, sn = Math.sin(a), cs = Math.cos(a);
          // Kain meregang di antara dua kaki: titik terluar dari keduanya, berpindah halus.
          const wl = Math.exp(26 * (la * sn + lb * cs)), wr = Math.exp(26 * (ra * sn + rb * cs)), q = wl / (wl + wr), fold = 1 + 0.085 * u * Math.cos(a * pleats + 0.6) + 0.03 * u * Math.cos(a * (pleats * 2 - 1));
          const x = (la * q + ra * (1 - q)) * 1.04 + sn * r * fold, y = (lb * q + rb * (1 - q)) * 1.04 + cs * r * fold, e = Math.min(1, top * 1.15), t = e * e * (3 - 2 * e);
          out.copy(mid).addScaledVector(side, x + (sn * wide - x) * t).addScaledVector(front, y + (cs * deep - y) * t);
          pos.setXYZ(k * (n + 1) + i, out.x, out.y, out.z);
        }
      }
      pos.needsUpdate = true;
      g.computeVertexNormals();
      if (part === 'all') { const nor = g.attributes.normal as THREE.BufferAttribute; for (let k = 0; k < ROWS; k++) { const a = k * (n + 1), b = a + n; out.set(nor.getX(a) + nor.getX(b), nor.getY(a) + nor.getY(b), nor.getZ(a) + nor.getZ(b)).normalize(); nor.setXYZ(a, out.x, out.y, out.z); nor.setXYZ(b, out.x, out.y, out.z); } }
    }
  }
}
