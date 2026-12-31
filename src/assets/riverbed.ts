/**
 * Yang ada di dalam sungai yang dalam: pohon mati yang tenggelam, dengan sela cabang yang bisa menjepit tali, dan ganggang panjang yang rebah
 * ditarik arusnya. Letak di dunia, waktu dalam frame 24 per detik.
 *
 *   const pohon = sunkenTree({ root: [142, -25, 31], tip: [149, -15.4, 31], seed: 3 });   // pohon.fork = sela cabangnya
 *   const ganggang = new RiverWeeds([...pohon.weeds, { x: 146, y: -20, z: 40, long: 1.2 }], { speed: () => 1.8 });
 *   stage.add((set) => { set.add(pohon.group, ganggang.mesh); return (t) => ganggang.update(t); });
 */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32, smoothNoise } from '../sim/mathx';

type P3 = readonly [number, number, number];
const v = (p: P3) => new T.Vector3(...p), FPS = 24;

/* ───────── Pohon yang tenggelam ───────── */

export interface SunkenTreeOpts {
  /** Pangkalnya di dasar atau di lereng sungai, dan pucuk patahnya. */
  root: P3; tip: P3;
  /** Tebal pangkal batangnya, meter. */
  thick?: number;
  /** Arah air mengalir: cabangnya condong ke sana. */
  flow?: P3;
  seed?: number;
}
/** Satu dahan: tabung yang menipis lewat titik-titik ini, kulitnya beralur dan bertonjolan. `dome` = ujungnya membulat, untuk yang disambung dahan lain. */
function limb(points: T.Vector3[], r0: number, r1: number, seed: number, around = 12, dome = false) {
  const curve = new T.CatmullRomCurve3(points, false, 'centripetal'), len = curve.getLength(), n = Math.max(4, Math.ceil(len / 0.09)), { normals, binormals } = curve.computeFrenetFrames(n), pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, c = curve.getPointAt(u), s = u * len, r = (r0 + (r1 - r0) * u ** 0.85) * (dome ? Math.sqrt(Math.max(0.02, 1 - Math.max(0, 1 - ((1 - u) * len) / (1.5 * r1)) ** 2)) : 1);
    for (let k = 0; k <= around; k++) {
      const a = ((k % around) / around) * Math.PI * 2, bump = 1 + 0.16 * smoothNoise(s * 2.3 + seed, a * 1.7 + seed * 3.1) + 0.09 * Math.sin(a * 5 + 2.2 * smoothNoise(s * 1.4, seed));
      const p = c.clone().addScaledVector(normals[i], Math.cos(a) * r * bump).addScaledVector(binormals[i], Math.sin(a) * r * bump);
      pos.push(p.x, p.y, p.z); uv.push((k / around) * Math.max(1, Math.round((r0 * 6.28) / 0.55)), s / 0.75);
      if (i < n && k < around) { const q = i * (around + 1) + k; idx.push(q, q + 1, q + around + 1, q + 1, q + around + 2, q + around + 1); }
    }
  }
  // Ujung yang patah: ditutup, meruncing miring.
  const end = pos.length / 3, tip = curve.getPointAt(1).addScaledVector(curve.getTangentAt(1), r1 * (dome ? 0.02 : 1.4)); pos.push(tip.x, tip.y, tip.z); uv.push(0.5, len / 0.75);
  for (let k = 0; k < around; k++) idx.push(n * (around + 1) + k, n * (around + 1) + k + 1, end);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
let bark: T.MeshStandardMaterial | undefined;
/** Kulit kayu yang lama terendam: gelap, sisi atasnya berlumut. */
function sodden() {
  if (bark) return bark;
  bark = new T.MeshStandardMaterial({ color: 0x9a9578, roughness: 0.96 });
  if (typeof document !== 'undefined') {
    const load = (name: string, color: boolean) => { const t = new T.TextureLoader().load(`/models/trees/${name}.webp`); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace; return t; };
    bark.map = load('bark-oak', true); bark.normalMap = load('bark-oak-normal', false); bark.normalScale.setScalar(1.3);
  }
  bark.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 mossUp; varying vec3 mossAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nmossUp=normalize(mat3(modelMatrix)*normal); mossAt=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 mossUp; varying vec3 mossAt; float mossH(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float mossN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(mossH(i),mossH(i+vec3(1,0,0)),f.x),mix(mossH(i+vec3(0,1,0)),mossH(i+vec3(1,1,0)),f.x),f.y),mix(mix(mossH(i+vec3(0,0,1)),mossH(i+vec3(1,0,1)),f.x),mix(mossH(i+vec3(0,1,1)),mossH(i+vec3(1,1,1)),f.x),f.y),f.z);}').replace('#include <map_fragment>', '#include <map_fragment>\nfloat moss=smoothstep(.05,.75,mossUp.y+.9*(mossN(mossAt*3.1)*.6+mossN(mossAt*8.7)*.4-.5)); diffuseColor.rgb=mix(diffuseColor.rgb*.72,vec3(.19,.25,.085)*(.7+.6*mossN(mossAt*21.)),moss*.8);');
  };
  return bark;
}
/**
 * Pohon mati yang tersangkut di dasar sungai, miring dari pangkalnya ke pucuk yang bercabang dua. `fork` = sela dua cabang itu, selebar tali,
 * tempat benda yang hanyut terjepit; `through` = arah lewat selanya, ke hilir; `solid` = dua cabang itu tidak bisa ditembus tali (`RopeRun`);
 * `weeds` = tempat ganggang menempel di dahannya, untuk `RiverWeeds`.
 */
export function sunkenTree(o: SunkenTreeOpts) {
  const rnd = mulberry32(o.seed ?? 5), r = () => rnd() - 0.5, root = v(o.root), tip = v(o.tip), axis = tip.clone().sub(root), long = axis.length(); axis.normalize();
  const flow = v(o.flow ?? [0, 0, 1]).normalize(), side = new T.Vector3().crossVectors(axis, flow).normalize(), out = new T.Vector3().crossVectors(side, axis).normalize(), thick = o.thick ?? 0.36, parts: T.BufferGeometry[] = [], weeds: Weed[] = [];
  const trunk = Array.from({ length: 7 }, (_, i) => root.clone().lerp(tip, i / 6).addScaledVector(side, i && i < 6 ? long * 0.035 * r() * 2 : 0).addScaledVector(out, i && i < 6 ? long * 0.03 * r() * 2 : 0)), spine = new T.CatmullRomCurve3(trunk, false, 'centripetal'), wide = (u: number) => thick * (1 - 0.72 * u ** 0.85);
  // Batangnya habis di pangkal dua cabang itu.
  parts.push(limb(Array.from({ length: 9 }, (_, i) => spine.getPointAt((0.945 * i) / 8)), thick, wide(0.945), 1.7, 18, true));
  const cling = (c: T.CatmullRomCurve3, n: number, long: number) => { for (let i = 0; i < n; i++) { const p = c.getPointAt(0.25 + 0.72 * rnd()); weeds.push({ x: p.x, y: p.y, z: p.z, long: long * (0.5 + 0.9 * rnd()), wide: 0.02 + 0.02 * rnd() }); } };
  const branch = (from: T.Vector3, dir: T.Vector3, length: number, r0: number, deep: number): T.CatmullRomCurve3 => {
    const pts = [from.clone()], d = dir.clone().normalize(), step = length / 4;
    for (let i = 0; i < 4; i++) { d.add(new T.Vector3(r(), r() + 0.05, r()).multiplyScalar(0.34)).normalize(); pts.push(pts[i].clone().addScaledVector(d, step)); }
    const c = new T.CatmullRomCurve3(pts, false, 'centripetal'); parts.push(limb(pts, r0, Math.max(0.006, r0 * 0.24), rnd() * 20, deep ? 7 : 10));
    if (deep < 2) for (let i = 0; i < 2 + (deep ? 0 : 1); i++) { const u = 0.35 + 0.5 * rnd(), p = c.getPointAt(u), t = c.getTangentAt(u); branch(p, t.multiplyScalar(0.8).add(new T.Vector3(r(), r() + 0.2, r()).multiplyScalar(1.5)), length * (0.28 + 0.2 * rnd()), r0 * (0.62 - 0.3 * u), deep + 1); }
    cling(c, deep ? 1 : 3, 0.5); return c;
  };
  // Dahan di sepanjang batangnya, berselang-seling, condong ke hilir.
  for (let i = 0; i < 6; i++) { const u = 0.3 + 0.1 * i + 0.04 * r(), p = spine.getPointAt(u); branch(p, side.clone().multiplyScalar(i % 2 ? 1 : -1).addScaledVector(axis, 0.5 + 0.3 * rnd()).addScaledVector(flow, 0.35 + 0.4 * rnd()), long * (0.2 + 0.1 * rnd()), wide(u) * 0.52, 0); }
  // Pucuknya bercabang dua seperti ketapel. Makin ke pangkalnya selanya makin sempit: yang tertarik ke sana terjepit sendiri.
  const at = spine.getPointAt(0.93), ahead = spine.getTangentAt(0.93), across = side.clone().addScaledVector(ahead, -side.dot(ahead)).normalize(), through = new T.Vector3().crossVectors(across, ahead).normalize(), r0 = wide(0.93) * 0.74, far = 1.25;
  const arms = [1, -1].map((s) => {
    const pts = [0, 0.1, 0.3, 0.62, 1].map((u, i) => at.clone().addScaledVector(ahead, far * u * 0.88 - 0.05).addScaledVector(across, s * (0.03 + far * (0.5 * u - 0.07 * u * u))).addScaledVector(through, 0.1 * r() * Math.min(1, i / 2)));
    parts.push(limb(pts, r0, r0 * 0.4, 3.1 + s, 14)); const c = new T.CatmullRomCurve3(pts, false, 'centripetal');
    for (const u of [0.55, 0.82]) branch(c.getPointAt(u), c.getTangentAt(u).multiplyScalar(0.7).addScaledVector(across, s * (0.6 + 0.4 * rnd())).add(new T.Vector3(r(), r(), r())), 0.5 * (1.1 - 0.5 * u), r0 * 0.34, 2);
    cling(c, 2, 0.45); return c;
  });
  const thin = (u: number) => r0 * (1 - 0.6 * u ** 0.85);
  const beads = arms.flatMap((c) => Array.from({ length: 22 }, (_, i) => ({ p: c.getPointAt(i / 21), r: thin(i / 21) }))), shaft = Array.from({ length: 14 }, (_, i) => ({ p: spine.getPointAt(0.7 + (0.24 * i) / 13), r: wide(0.7 + (0.24 * i) / 13) }));
  const solid = (p: T.Vector3, gap: number): T.Vector3 | null => { let deep = 0, best: T.Vector3 | null = null; for (const b of [...beads, ...shaft]) { const d = p.clone().sub(b.p), l = d.length(), into = b.r + gap - l; if (into > deep && l > 1e-4) { deep = into; best = d.multiplyScalar(into / l); } } return best; };
  // Selanya di tempat tali setebal ini baru muat, sedikit terjepit.
  const middle = (u: number) => arms[0].getPointAt(u).lerp(arms[1].getPointAt(u), 0.5); let u = 0.02; while (u < 0.9 && solid(middle(u), 0.012)) u += 0.005;
  const fork = middle(u);
  cling(spine, 12, 0.8);
  // Selanya sendiri bersih: tidak ada ganggang yang menutupinya.
  const clear = weeds.filter((w) => Math.hypot(w.x - fork.x, w.y - fork.y, w.z - fork.z) > 0.55 + 0.5 * w.long);
  const group = new T.Group(), mesh = new T.Mesh(mergeGeometries(parts)!, sodden()); parts.forEach((g) => g.dispose()); mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'Sunken tree'; group.add(mesh);
  return { group, weeds: clear, fork, through, solid };
}

/* ───────── Ganggang ───────── */

export interface Weed { x: number; y: number; z: number; /** panjang helainya, meter */ long: number; wide?: number }
/** Helai ganggang yang rebah ke hilir dan melambai. Makin kencang arusnya, makin rata dan makin cepat lambaiannya. */
export class RiverWeeds {
  readonly mesh: T.Mesh;
  private uniforms = { weedClock: { value: 0 } };
  constructor(list: Weed[], o: { speed: (z: number) => number; blades?: number; seed?: number }) {
    const rnd = mulberry32(o.seed ?? 19), blades = o.blades ?? 7, n = list.length * blades, g = new T.InstancedBufferGeometry(), plane = new T.PlaneGeometry(1, 1, 1, 14);
    g.index = plane.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, plane.attributes[k]);
    const seat = new Float32Array(n * 3), look = new Float32Array(n * 4), run = new Float32Array(n * 2);
    list.forEach((w, i) => { for (let b = 0; b < blades; b++) { const k = i * blades + b, s = 0.12; seat.set([w.x + s * (rnd() - 0.5), w.y - 0.02, w.z + s * (rnd() - 0.5)], k * 3); look.set([w.long * (0.55 + 0.6 * rnd()), (w.wide ?? 0.03) * (0.6 + 0.7 * rnd()), rnd() * 40, rnd() * 2 - 1], k * 4); run.set([o.speed(w.z), rnd()], k * 2); } });
    g.setAttribute('seat', new T.InstancedBufferAttribute(seat, 3)); g.setAttribute('weedLook', new T.InstancedBufferAttribute(look, 4)); g.setAttribute('weedRun', new T.InstancedBufferAttribute(run, 2)); g.instanceCount = n;
    const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, side: T.DoubleSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 seat; attribute vec4 weedLook; attribute vec2 weedRun; uniform float weedClock; varying float weedV; varying float weedTone;')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(.25*sin(weedLook.z),1.,-.35));')
        .replace('#include <begin_vertex>', `float w=position.y+.5, len=weedLook.x, fast=weedRun.x, ph=weedLook.z; weedV=w; weedTone=weedRun.y;
          float s=w*len, go=weedClock*(2.2+2.6*fast), rise=(.9/(.5+fast*fast))*(1.-exp(-2.4*w))*len*.42;
          float sway=.16*w*sin(s*5.2-go+ph)+.07*w*sin(s*11.-go*1.9+ph*2.3), lift=.10*w*sin(s*4.4-go*.86+ph*1.7);
          vec3 transformed=seat+vec3(sway*(.5+.5*len)+weedLook.w*.18*s+position.x*weedLook.y*(1.-.82*w*w), rise+lift*(.5+.5*len), s*(1.-.12*w));`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float weedV; varying float weedTone;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb=mix(mix(vec3(.07,.10,.03),vec3(.13,.13,.045),weedTone),mix(vec3(.24,.32,.09),vec3(.30,.27,.10),weedTone),weedV);');
    };
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.raycast = () => {}; this.mesh.name = 'River weeds';
  }
  update(t: number) { this.uniforms.weedClock.value = t / FPS; }
}
