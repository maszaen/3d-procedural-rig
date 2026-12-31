/**
 * Yang terjadi di air selagi ada orang atau peluru di dalamnya: riak dan buih di mukanya, air deras yang menumpuk dan pecah di badan yang
 * tertahan, semburan kecil, gelembung yang naik, garis putih peluru, dan arus di dalam air yang menyeret pasir, gelembung halus, dan daun.
 * Semuanya fungsi waktu film, aman digeser maju mundur. Letak di dunia, waktu dalam frame 24 per detik.
 *
 *   const air = new WaterFx({ level: riverLevel, flow: riverSpeed });
 *   air.bubbles(f(0), f(40), (t) => jack.part('head', t), { rate: 3 });
 *   air.bullet(f(12), titikMasuk, arah);
 */
import * as T from 'three';
import { clamp, mulberry32 } from '../sim/mathx';

type Spot = T.Vector3 | (() => T.Vector3);
type Path = (t: number) => T.Vector3 | null;
export interface WaterFxOpts { /** tinggi muka air di titik itu */ level: (x: number, z: number) => number; /** laju arus ke +z, m/dtk */ flow?: (z: number) => number; /** seberapa jalan arusnya di titik itu, 0..1: di balik batu airnya tenang */ open?: (x: number, z: number) => number; /** airnya habis di z ini: riak tidak lewat dari sini */ end?: number; /** mulai z ini muka airnya melengkung turun ke air terjun, `bend` meter per meter kuadrat */ brink?: { z: number; bend: number }; seed?: number; most?: number; /** seterang apa butir dan riaknya: di tempat gelap air tidak menyala sendiri */ lit?: (t: number) => number }
interface Ring { t: number; x: number; z: number; r0: number; r1: number; life: number; alpha: number; foam: number; seed: number }
interface Drop { t: number; p: T.Vector3; v: T.Vector3; r: number; low: number }
interface Bubble { t: number; p: T.Vector3; v: T.Vector3; r: number; up: number; life: number; seed: number }
interface Streak { t: number; a: T.Vector3; d: T.Vector3; len: number; seed: number }
/** Badan yang tertahan di air deras: arus yang melewatinya menumpuk di depannya dan pecah ke hilir. */
interface Rush { from: number; to: number; at: Path; held: (t: number) => boolean; r: number; hard: number; seed: number }
/** Arus yang kelihatan di dalam air: sekotak pasir dan gelembung halus di sekitar kameranya, tiap butir ikut hanyut. */
interface Stream { from: number; to: number; at: Path; speed: (t: number) => number; far?: Float64Array; n: number; leaves: number; box: T.Vector3; alpha: number; long: number; seed: number }
/** Yang isinya baru dihitung waktu pertama kali dekat ke waktunya: letaknya mengikuti pemain yang belum siap saat adegannya ditulis. */
interface Late { from: number; to: number; make: () => void; done?: boolean }

/** Selisih laju air dan badannya (m/dtk) di mana riak bulat mulai berganti air yang pecah. */
const RUSH = 1.5;
const FPS = 24, get = (p: Spot) => (typeof p === 'function' ? p() : p).clone();
const FOG = '#include <fog_pars_fragment>', END = '#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>';
const NOISE = 'float h(vec2 v){vec3 a=fract(vec3(v.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);} float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}';

/** Kotak-kotak datar yang digambar sekali jalan. `vert` menaruh satu titiknya, `frag` mewarnainya. `seg` = dibagi berapa, untuk yang melengkung. */
function quads(most: number, names: Record<string, number>, vert: string, frag: string, order: number, uniforms: Record<string, T.IUniform> = {}, seg: [number, number] = [1, 1]) {
  const g = new T.InstancedBufferGeometry(), plane = new T.PlaneGeometry(2, 2, ...seg), own = Object.keys(uniforms).map((k) => `uniform float ${k};`).join(' '), at: Record<string, T.InstancedBufferAttribute> = {};
  g.index = plane.index; g.setAttribute('position', plane.attributes.position);
  for (const [k, n] of Object.entries(names)) g.setAttribute(k, (at[k] = new T.InstancedBufferAttribute(new Float32Array(most * n), n)));
  const decl = Object.entries(names).map(([k, n]) => `attribute ${n === 1 ? 'float' : `vec${n}`} ${k};`).join(' ');
  const mesh = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, fog: true, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), ...uniforms },
    vertexShader: `${decl} ${own} varying vec2 p; varying vec4 l; varying vec3 w; varying vec3 m; ${NOISE}\n#include <fog_pars_vertex>\nvoid main(){ p=position.xy; m=vec3(0.); vec3 at3; ${vert} w=at3; vec4 mvPosition=viewMatrix*vec4(at3,1.); gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `${own} varying vec2 p; varying vec4 l; varying vec3 w; varying vec3 m; ${NOISE}\n${FOG}\nvoid main(){ ${frag}\n${END}\n}`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.raycast = () => {};
  return { mesh, at, done(n: number) { g.instanceCount = n; mesh.visible = n > 0; for (const a of Object.values(at)) a.needsUpdate = true; } };
}

export class WaterFx {
  readonly group = new T.Group();
  private streams: Stream[] = []; private silt; private leaf: T.InstancedMesh;
  private rings: Ring[] = []; private drops: Drop[] = []; private bubs: Bubble[] = []; private streaks: Streak[] = []; private late: Late[] = []; private rushes: Rush[] = [];
  private rnd: () => number;
  private flat; private balls; private lines; private surge; private wet: T.InstancedMesh; private most: number;
  private lit = { value: 1 };
  constructor(private o: WaterFxOpts) {
    this.rnd = mulberry32(o.seed ?? 77); this.most = o.most ?? 900; this.group.name = 'Water effects';
    // Riak: lingkaran yang melebar di muka air, tepinya buih yang pecah.
    this.flat = quads(260, { at: 4, look: 4 }, 'l=look; at3=at.xyz+vec3(position.x,0.,position.y)*at.w;', `
      float r=length(p); if(r>1.)discard; float a=atan(p.y,p.x), e=mix(.5,n(vec2(a*3.+l.w*9.,r*7.+l.w*31.)),smoothstep(.16,.5,r))*.6+n(w.xz*7.+l.w*13.)*.4;
      float rim=smoothstep(.62,.86,r)*(1.-smoothstep(.88,1.,r)), foam=smoothstep(.62-.34*l.z,.86,e+.22*(1.-r))*l.z*(1.-smoothstep(.55,1.,r));
      float s=max(rim*(.35+.65*smoothstep(.35,.7,e)),foam); gl_FragColor=vec4(mix(vec3(.55,.75,.8),vec3(.95,1.,1.),clamp(e+foam,0.,1.))*lit,s*l.x);`, 4, { lit: this.lit });
    // Air deras yang tertahan badan: menumpuk di depan dadanya, menutupi yang di bawahnya, lalu tergurat putih ke hilir dan ikut jatuh di
    // bibir air terjun. `m` = letaknya di air yang mengalir (meter) dan tinggi tumpukannya.
    this.surge = quads(6, { at: 4, look: 4, run: 2 }, `
      l=look; float u=position.x, v=position.y*.5+.5, s=-.38+v*(.38+look.y), x=u*at.w*mix(.5,1.,smoothstep(0.,.55,v)), z=at.z+s;
      float pile=smoothstep(-.38,-.05,s)*exp(-max(0.,s-.12)*1.15)*pow(max(0.,1.-u*u),1.5); m=vec3(x,s-run.x,pile);
      float y=at.y+run.y*s+.03+look.z*pile*(.55+.8*n(vec2(x*7.+look.w,m.y*2.6))), far=max(0.,z-edge); at3=vec3(at.x+x,y-bend*far*far,z);`, `
      float v=p.y*.5+.5, a=n(vec2(m.x*11.+l.w,m.y*1.5))*.46+n(vec2(m.x*24.+3.,m.y*3.4))*.32+n(vec2(m.x*47.+7.,m.y*8.))*.22;
      float fade=(1.-smoothstep(.5,1.,abs(p.x)+.5*(a-.5)))*smoothstep(0.,.14,v)*(1.-smoothstep(.4,1.,v+.3*(a-.5)));
      float cover=(.3+.7*m.z)*fade, foam=smoothstep(.74-.5*cover,.95-.42*cover,a), sheet=.75*smoothstep(.08,.6,m.z);
      gl_FragColor=vec4(mix(vec3(.3,.56,.68),vec3(.95,.985,.99),foam),max(foam,sheet)*smoothstep(0.,.3,fade)*l.x);`, 5, { edge: { value: o.brink?.z ?? 1e9 }, bend: { value: o.brink?.bend ?? 0 } }, [16, 34]);
    // Gelembung: tepinya terang, tengahnya hampir kosong, satu kilau di atas kiri.
    this.balls = quads(this.most, { at: 4, look: 4 }, 'l=look; vec4 c=viewMatrix*vec4(at.xyz,1.); c.xy+=position.xy*at.w*vec2(1.+.16*look.y,1.-.16*look.y); at3=(inverse(viewMatrix)*c).xyz;', `
      float r=length(p); if(r>1.)discard; float rim=smoothstep(.6,.93,r)*(1.-smoothstep(.95,1.,r)), top=.35+.65*smoothstep(-.6,.9,p.y), hi=1.-smoothstep(.05,.26,length(p-vec2(-.32,.42)));
      gl_FragColor=vec4(mix(vec3(.55,.86,.86),vec3(1.),rim*top+hi),(rim*.85*top+hi*.9+.07)*l.x);`, 8);
    // Garis peluru: pita yang menghadap kamera, terkoyak dari ekornya.
    this.lines = quads(48, { a0: 4, b0: 4, look: 4 }, 'l=look; float u=position.x*.5+.5; vec3 c=mix(a0.xyz,b0.xyz,u), side=normalize(cross(b0.xyz-a0.xyz,c-cameraPosition)); at3=c+side*position.y*mix(a0.w,b0.w,u);', `
      float u=p.x*.5+.5, e=n(vec2(u*l.w*3.+l.z*17.,p.y*1.6+l.z*5.))*.6+n(vec2(u*l.w*9.+l.z,p.y*4.))*.4, body=1.-smoothstep(.25,1.,abs(p.y)+(e-.5)*(.6+l.y*1.5));
      gl_FragColor=vec4(vec3(.86,.98,.97),body*l.x*smoothstep(0.,.04,u)*(1.-smoothstep(.93,1.,u))*mix(1.,smoothstep(.3,.75,e),l.y));`, 8);
    this.wet = new T.InstancedMesh(new T.SphereGeometry(1, 7, 5), new T.MeshBasicMaterial({ color: 0xd9f4f6, transparent: true, opacity: 0.78, depthWrite: false }), 900);
    this.wet.frustumCulled = false; this.wet.renderOrder = 6; this.wet.raycast = () => {};
    // Pasir dan gelembung halus di arusnya: guratan pendek searah lajunya, ujungnya lembut.
    this.silt = quads(700, { a0: 4, b0: 4, look: 4 }, 'l=look; float u=position.x*.5+.5; vec3 c=mix(a0.xyz,b0.xyz,u), side=normalize(cross(b0.xyz-a0.xyz,c-cameraPosition)); at3=c+side*position.y*a0.w;', `
      float e=1.-smoothstep(.2,1.,abs(p.y)), ends=smoothstep(0.,.3,p.x*.5+.5)*(1.-smoothstep(.7,1.,p.x*.5+.5));
      gl_FragColor=vec4(mix(vec3(.62,.55,.38),vec3(.86,.99,.95),l.y),e*ends*l.x);`, 7);
    const blade = new T.PlaneGeometry(1, 0.42, 6, 2), at = blade.attributes.position;
    for (let i = 0; i < at.count; i++) { const x = at.getX(i), w = 1 - (2 * Math.abs(x)) ** 1.8; at.setXYZ(i, x, at.getY(i) * w, 0.1 * Math.sin(x * 2.6) + 0.16 * Math.abs(at.getY(i)) * w); }
    blade.computeVertexNormals();
    this.leaf = new T.InstancedMesh(blade, new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: T.DoubleSide }), 48);
    for (let i = 0; i < 48; i++) this.leaf.setColorAt(i, new T.Color([0x6d6a2f, 0x4c5a2c, 0x6b4a26, 0x87803c][i % 4]));
    this.leaf.frustumCulled = false; this.leaf.raycast = () => {};
    this.group.add(this.flat.mesh, this.surge.mesh, this.balls.mesh, this.lines.mesh, this.wet, this.silt.mesh, this.leaf);
    this.update(-1e9);
  }
  private z(x: number, z: number) { return (this.o.flow?.(z) ?? 0) * (this.o.open?.(x, z) ?? 1); }
  private later(from: number, to: number, make: () => void) { this.late.push({ from, to, make }); return this; }

  /** Satu riak di muka air. `foam` 0..1 = buih di tengahnya. */
  ring(t: number, at: Spot, o: { r?: number; from?: number; life?: number; alpha?: number; foam?: number } = {}) {
    return this.later(t, t + 60, () => { const p = get(at); this.rings.push({ t, x: p.x, z: p.z, r0: o.from ?? 0.05, r1: o.r ?? 0.9, life: (o.life ?? 1.6) * FPS, alpha: o.alpha ?? 0.7, foam: o.foam ?? 0.3, seed: this.rnd() }); });
  }
  /** Semburan butir air dari satu titik: tinggi `up` m/dtk, melebar `wide` m/dtk. `along` = laju bendanya. */
  spurt(t: number, at: Spot, o: { up?: number; wide?: number; n?: number; size?: number; along?: T.Vector3 } = {}) {
    return this.later(t, t + 60, () => {
      const p = get(at), up = o.up ?? 3, wide = o.wide ?? 0.9, low = this.o.level(p.x, p.z) - 0.02;
      for (let i = 0; i < (o.n ?? 40); i++) { const a = this.rnd() * 6.283, q = this.rnd() ** 0.7, k = 0.35 + 0.65 * this.rnd(); this.drops.push({ t: t + this.rnd() * 1.4, p: p.clone().add(new T.Vector3(Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03)), v: new T.Vector3(Math.cos(a) * wide * q, up * k, Math.sin(a) * wide * q).add(o.along ?? new T.Vector3()), r: (o.size ?? 0.011) * (0.45 + 0.9 * this.rnd() ** 2), low }); }
    });
  }
  /** Air yang menetes dan terpercik dari badan yang basah. `rate` butir per frame. */
  drip(from: number, to: number, at: Path, o: { rate?: number; spread?: number; fling?: number } = {}) {
    for (let t = from; t < to; t += 24) this.later(t, t + 60, () => { for (let q = t; q < Math.min(to, t + 24); q += 1 / (o.rate ?? 0.7)) { const p = at(q); if (!p) continue; const s = o.spread ?? 0.1, r = () => this.rnd() - 0.5; this.drops.push({ t: q, p: p.clone().add(new T.Vector3(r() * s, r() * s * 0.6, r() * s)), v: new T.Vector3(r(), 0.4 * this.rnd(), r()).multiplyScalar(o.fling ?? 0.5), r: 0.005 + 0.006 * this.rnd() ** 2, low: this.o.level(p.x, p.z) - 0.02 }); } });
    return this;
  }
  /** Gelembung yang lepas dari titik yang bergerak. `rate` per frame, `down` = terseret ke bawah dulu (m/dtk). */
  bubbles(from: number, to: number, at: Path, o: { rate?: number; size?: number; spread?: number; down?: number; push?: number } = {}) {
    for (let t = from; t < to; t += 24) this.later(t, t + 190, () => {
      for (let q = t; q < Math.min(to, t + 24); q += 1 / (o.rate ?? 1.5)) {
        const p = at(q); if (!p) continue;
        const s = o.spread ?? 0.1, r = () => this.rnd() - 0.5, big = (o.size ?? 0.018) * (0.3 + 1.1 * this.rnd() ** 2), c = p.clone().add(new T.Vector3(r() * s, r() * s, r() * s)), top = this.o.level(c.x, c.z);
        if (c.y > top - 0.02) continue;
        const up = 0.2 + 1.7 * Math.sqrt(big), down = o.down ?? 0;
        this.bubs.push({ t: q, p: c, v: new T.Vector3(r() * (o.push ?? 0.5), -down * (0.4 + 0.8 * this.rnd()), r() * (o.push ?? 0.5)), r: big, up, life: 0, seed: this.rnd() * 50 });
      }
    });
    return this;
  }
  /**
   * Satu peluru masuk ke air di `at` dengan arah `dir`: semburan dan riak di atas, garis putih yang habis sesudah `reach` meter di bawah,
   * lalu pecah jadi gelembung.
   */
  bullet(t: number, at: Spot, dir: Spot, o: { reach?: number } = {}) {
    this.ring(t, at, { r: 0.55, life: 1.1, foam: 0.6, alpha: 0.85 }).spurt(t, at, { up: 4.2, wide: 0.55, n: 26, size: 0.012 });
    return this.later(t, t + 60, () => {
      const a = get(at), d = get(dir).normalize(), len = o.reach ?? 1.5;
      this.streaks.push({ t, a, d, len, seed: this.rnd() });
      for (let i = 0; i < 26; i++) { const u = this.rnd(), r = () => this.rnd() - 0.5, big = 0.004 + 0.012 * this.rnd() ** 2; this.bubs.push({ t: t + 1.5 + u * 2, p: a.clone().addScaledVector(d, u * len).add(new T.Vector3(r(), r(), r()).multiplyScalar(0.05)), v: d.clone().multiplyScalar(0.7 * this.rnd()).add(new T.Vector3(r(), r(), r()).multiplyScalar(0.4)), r: big, up: 0.2 + 1.7 * Math.sqrt(big), life: 0, seed: this.rnd() * 50 }); }
    });
  }
  /** Seberapa deras air melewati badan ini, m/dtk: laju arusnya dikurangi laju badannya. */
  private past(at: Path, t: number) { const p = at(t); if (!p) return null; const a = at(t - 1.5) ?? p, b = at(t + 1.5) ?? p; return { p, by: this.z(p.x, p.z) - ((b.z - a.z) * FPS) / 3 }; }
  /**
   * Riak dan buih di sekitar badan yang mengapung atau berenang. `hard` = seberapa ia memercik. `held` = kapan ia tertahan tali atau
   * genggamannya sendiri dan rebah di muka air: di air deras ia tidak beriak bulat, airnya menumpuk di depannya dan pecah ke hilir, makin
   * deras makin tinggi. Yang berenang atau hanyut dengan kepala saja di luar tidak begitu, airnya akan menutup mukanya.
   */
  wake(from: number, to: number, at: Path, o: { every?: number; r?: number; hard?: number; held?: (t: number) => boolean } = {}) {
    if (o.held) this.rushes.push({ from, to, at, held: o.held, r: o.r ?? 0.95, hard: o.hard ?? 0.5, seed: (from * 0.37) % 40 });
    for (let t = from; t < to; t += o.every ?? 6) this.later(t, t + 60, () => { const p = at(t); if (!p || (o.held?.(t) && this.past(at, t)!.by > RUSH + 0.8)) return; this.rings.push({ t, x: p.x, z: p.z, r0: 0.16, r1: (o.r ?? 0.95) * (0.8 + 0.5 * this.rnd()), life: (1 + 0.7 * this.rnd()) * FPS, alpha: 0.5 + 0.35 * (o.hard ?? 0.5), foam: 0.25 + 0.6 * (o.hard ?? 0.5), seed: this.rnd() }); });
    return this;
  }

  /**
   * Arus yang kelihatan di dalam air: pasir, gelembung halus, dan daun yang hanyut lewat. Isinya sekotak di sekitar `at` (letak kameranya, atau
   * titik di depannya), tiap butir tetap di airnya sendiri, jadi kamera yang ikut orangnya tetap melihat arus itu lewat. `speed` = laju
   * arusnya ke +z, m/dtk; boleh berubah, misalnya tersentak-sentak. `n` = berapa guratan, `leaves` = berapa daun.
   */
  stream(from: number, to: number, at: Path, o: { speed: number | ((t: number) => number); n?: number; leaves?: number; box?: [number, number, number]; alpha?: number; long?: number }) {
    const speed = typeof o.speed === 'number' ? () => o.speed as number : o.speed;
    this.streams.push({ from, to, at, speed, n: o.n ?? 320, leaves: o.leaves ?? 14, box: new T.Vector3(...(o.box ?? [6, 4, 7])), alpha: o.alpha ?? 0.5, long: o.long ?? 1, seed: (from * 0.618) % 1 });
    return this;
  }

  update(t: number) {
    for (const q of this.late) if (!q.done && t >= q.from - 2 && t <= q.to + 40) { q.done = true; q.make(); }
    let n = 0;
    const { flat, balls, lines, wet, o } = this;
    if (o.lit) { this.lit.value = o.lit(t); (wet.material as T.MeshBasicMaterial).color.setHex(0xd9f4f6).multiplyScalar(this.lit.value); }
    for (const q of this.rings) {
      const u = (t - q.t) / q.life;
      if (u < 0 || u >= 1 || n >= 260) continue;
      const z = q.z + this.z(q.x, q.z) * ((t - q.t) / FPS), wide = q.r0 + (q.r1 - q.r0) * (1 - (1 - u) ** 2);
      if (o.end !== undefined && z + wide > o.end) continue;
      flat.at.at.setXYZW(n, q.x, o.level(q.x, z) + 0.014 + 0.002 * (n % 5), z, wide);
      flat.at.look.setXYZW(n++, q.alpha * Math.min(1, u * 12) * (1 - u) ** 1.3, u, q.foam * (1 - u), q.seed * 10);
    }
    flat.done(n); n = 0;
    for (const q of this.rushes) {
      if (t < q.from || t > q.to || n >= 6 || !q.held(t)) continue;
      const now = this.past(q.at, t); if (!now) continue;
      const much = clamp((now.by - RUSH) / 1.6, 0, 1) * clamp((t - q.from) / 6, 0, 1) * clamp((q.to - t) / 6, 0, 1); if (much <= 0) continue;
      const { p, by } = now, flow = this.z(p.x, p.z), y = o.level(p.x, p.z);
      this.surge.at.at.setXYZW(n, p.x, y, p.z, q.r * 0.68);
      this.surge.at.look.setXYZW(n, much * (0.75 + 0.25 * q.hard), 0.8 + 0.22 * by, Math.min(0.24, 0.0062 * by * by), q.seed);
      this.surge.at.run.setXY(n++, (flow * t) / FPS, (o.level(p.x, p.z) - o.level(p.x, p.z - 0.5)) / 0.5);
    }
    this.surge.done(n); n = 0;
    for (const q of this.bubs) {
      const s = (t - q.t) / FPS;
      if (s < 0 || s > 7 || n >= this.most) continue;
      const k = (1 - Math.exp(-3.2 * s)) / 3.2, y = q.p.y + q.v.y * k + q.up * Math.max(0, s - 0.12 * (1 - Math.exp(-6 * s))), x = q.p.x + q.v.x * k + 0.03 * Math.sin(s * 5 + q.seed) * Math.min(1, s), z = q.p.z + q.v.z * k + this.z(q.p.x, q.p.z) * 0.75 * s + 0.03 * Math.cos(s * 4.3 + q.seed) * Math.min(1, s), top = o.level(x, z);
      if (y > top - 0.01) continue;
      balls.at.at.setXYZW(n, x, y, z, q.r * Math.min(1, 0.3 + s * 9));
      balls.at.look.setXYZW(n++, 0.9 * Math.min(1, s * 14) * clamp((7 - s) / 1.5, 0, 1), Math.sin(s * 9 + q.seed), 0, 0);
    }
    balls.done(n); n = 0;
    for (const q of this.streaks) {
      const s = (t - q.t) / FPS;
      if (s < 0 || s > 1.7 || n >= 48) continue;
      // Ujungnya melesat lalu habis tenaganya dalam sekejap.
      const far = q.len * (1 - Math.exp(-s * 26)), old = clamp((s - 0.1) / 1.5, 0, 1), w = 0.012 + 0.05 * Math.sqrt(s);
      lines.at.a0.setXYZW(n, q.a.x, q.a.y + 0.05 * s, q.a.z + this.z(q.a.x, q.a.z) * s * 0.8, w * 1.5);
      const b = q.a.clone().addScaledVector(q.d, far); lines.at.b0.setXYZW(n, b.x, b.y + 0.12 * s, b.z + this.z(q.a.x, q.a.z) * s * 0.8, w * 0.45);
      lines.at.look.setXYZW(n++, 0.92 * (1 - old) ** 1.4, old, q.seed, q.len);
    }
    lines.done(n); n = 0;
    const m = POSE;
    for (const q of this.drops) {
      const s = (t - q.t) / FPS;
      if (s < 0 || s > 2.6 || n >= 900) continue;
      const k = 0.25 + 0.003 / q.r, e = Math.exp(-k * s), d = (1 - e) / k, y = q.p.y + q.v.y * d - (9.81 * (s - d)) / k;
      if (y < q.low) continue;
      SPEED.copy(q.v).multiplyScalar(e); SPEED.y -= 9.81 * d;
      m.position.set(q.p.x + q.v.x * d, y, q.p.z + q.v.z * d); m.scale.set(q.r, q.r + SPEED.length() * 0.0035, q.r); m.quaternion.setFromUnitVectors(UP, SPEED.lengthSq() > 1e-6 ? SPEED.normalize() : UP); m.updateMatrix(); wet.setMatrixAt(n++, m.matrix);
    }
    wet.count = n; wet.visible = n > 0; wet.instanceMatrix.needsUpdate = true;
    this.drift(t);
  }
  private drift(t: number) {
    const { silt, leaf, o } = this, m = POSE; let n = 0, k = 0;
    for (const q of this.streams) {
      if (t < q.from || t >= q.to) continue;
      const c = q.at(t); if (!c) continue;
      // Sejauh apa airnya sudah hanyut sejak awal, dijumlahkan sekali dari lajunya.
      if (!q.far) { q.far = new Float64Array(Math.ceil(q.to - q.from) + 2); for (let i = 1; i < q.far.length; i++) q.far[i] = q.far[i - 1] + q.speed(q.from + i - 0.5) / FPS; }
      const u = t - q.from, i0 = Math.floor(u), far = q.far[i0] + (q.far[i0 + 1] - q.far[i0]) * (u - i0), fast = q.speed(t), { box } = q, s = u / FPS;
      const wrap = (x: number, mid: number, size: number) => mid + ((((x - mid) / size + 0.5) % 1) + 1) % 1 * size - size / 2;
      for (let i = 0; i < q.n + q.leaves; i++) {
        const [a, b, d, e] = [0.7548776662, 0.5698402910, 0.8191725134, 0.4142135623].map((g, j) => (((i + 1) * g + q.seed * (j + 1)) % 1)), own = 0.82 + 0.36 * e, big = i >= q.n;
        // Airnya bergulung: tiap butir naik turun dan melipir sedikit di jalurnya sendiri.
        const x = wrap(a * box.x * 7.3 + 0.16 * Math.sin(s * (1.6 + e) + b * 40), c.x, box.x), y = wrap(b * box.y * 5.1 + 0.13 * Math.sin(s * (1.9 + 1.3 * d) + a * 50), c.y, box.y), z = wrap(d * box.z * 6.7 + far * own, c.z, box.z);
        if (y > o.level(x, z) - 0.06) continue;
        const edge = Math.min(1, (0.5 - Math.abs(x - c.x) / box.x) * 5, (0.5 - Math.abs(y - c.y) / box.y) * 5, (0.5 - Math.abs(z - c.z) / box.z) * 5); if (edge <= 0.02) continue;
        if (big) {
          if (k >= 48) continue;
          const w = s * (1.4 + 2 * e) * Math.sign(b - 0.5) * (0.4 + fast * 0.5); m.position.set(x, y, z); m.rotation.set(w * 1.3 + a * 6, w + d * 6, w * 0.7 + b * 6); m.scale.setScalar((0.035 + 0.05 * e * e) * edge); m.updateMatrix(); leaf.setMatrixAt(k++, m.matrix); continue;
        }
        if (n >= 700) continue;
        const len = (0.02 + 0.045 * fast * own * (0.4 + 0.9 * e)) * q.long, slope = 0.09 * Math.cos(s * (1.9 + 1.3 * d) + a * 50), side = 0.09 * Math.cos(s * (1.6 + e) + b * 40);
        silt.at.a0.setXYZW(n, x - side * len, y - slope * len, z - len, 0.0022 + 0.0042 * d * d); silt.at.b0.setXYZW(n, x, y, z, 0);
        silt.at.look.setXYZW(n++, q.alpha * edge * (0.35 + 0.65 * a), e > 0.3 ? 1 : 0, 0, 0);
      }
    }
    silt.done(n); leaf.count = k; leaf.visible = k > 0; leaf.instanceMatrix.needsUpdate = true;
  }
}
const POSE = new T.Object3D(), SPEED = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
