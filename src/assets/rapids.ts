/**
 * Air deras: selembar buih di atas muka airnya, tergurat memanjang makin cepat arusnya, pecah di depan batu dengan ekor V di belakangnya,
 * memutih di bibir air terjun, dan kabut yang naik dari bawahnya. Guratannya hanyut dengan laju arus yang sebenarnya. Semuanya fungsi
 * waktu film, aman digeser maju mundur. Letak di dunia.
 *
 *   const deras = new Rapids({ level: riverLevel, speed: riverSpeed, x: [146, 164], from: 44, lip: 57.4, rocks: [{ x: 159, z: 54, r: 0.95 }] });
 *   stage.add((set) => { set.add(deras.group); return (t) => deras.update(t); });
 */
import * as T from 'three';
import { clamp, mulberry32, smoothstep } from '../sim/mathx';
import { puffCloud, type Puff } from './puffs';

export interface RapidsOpts {
  /** Tinggi muka air di titik itu. */
  level: (x: number, z: number) => number;
  /** Laju arusnya ke +z, m/dtk. */
  speed: (z: number) => number;
  /** Lebar alirannya, dari tepi ke tepi. */
  x: [number, number];
  /** Mulai berbuih di z ini, dan bibirnya. */
  from: number; lip: number;
  /** Batu yang menonjol dari airnya. `r` = jari-jarinya di garis air. */
  rocks?: Array<{ x: number; z: number; r: number }>;
  /** Seberapa putih seluruhnya, 1 = biasa. */
  white?: number;
  /** Guratan buih yang selalu ada di arusnya, 0..0,5, juga di tempat yang belum memutih: sungai yang besar arusnya tapi belum berbuih. */
  streak?: number;
  seed?: number;
}

const FPS = 24, NOISE = 'float h(vec2 v){vec3 a=fract(vec3(v.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);} float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}';

export class Rapids {
  readonly group = new T.Group();
  private mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  constructor(readonly o: RapidsOpts) {
    const [x0, x1] = o.x, stepX = 0.12, stepZ = 0.14, nx = Math.ceil((x1 - x0) / stepX), nz = Math.ceil((o.lip + 0.25 - o.from) / stepZ), rnd = mulberry32(o.seed ?? 11), shift = rnd() * 40;
    const pos = new Float32Array((nx + 1) * (nz + 1) * 3), run = new Float32Array((nx + 1) * (nz + 1) * 3), index: number[] = [];
    let tau = 0;
    for (let k = 0; k <= nz; k++) {
      const z = o.from + k * stepZ, fast = o.speed(Math.min(z, o.lip)); if (k) tau += stepZ / Math.max(0.2, fast);
      for (let i = 0; i <= nx; i++) {
        const x = x0 + i * stepX, a = k * (nx + 1) + i;
        // Seberapa banyak buihnya: menurut lajunya, di bibirnya, dan di sekitar tiap batu.
        let foam = (o.streak ?? 0) + 0.4 * smoothstep(1.4, 5.4, fast) + 0.08 * smoothstep(o.lip - 2.2, o.lip - 0.4, z), calm = 0;
        for (const q of o.rocks ?? []) {
          const dx = (x - q.x) / q.r, dz = (z - q.z) / q.r, far = Math.hypot(dx, dz), wide = 1.02 + 0.2 * Math.max(0, dz), side = Math.abs(dx);
          if (dz < 0.5) foam += 0.5 * Math.exp(-(((far - 1.12) / 0.17) ** 2)) * (1 - smoothstep(-0.2, 0.5, dz));
          if (dz > -0.4) { foam += 0.42 * Math.exp(-(((side - wide) / (0.18 + 0.06 * Math.max(0, dz))) ** 2)) * Math.exp(-Math.max(0, dz) / 3.4) * smoothstep(-0.4, 0.2, dz); if (side < wide && dz > 0) { foam += 0.2 * Math.exp(-(((dz - 1.7) / 0.9) ** 2)); calm = Math.max(calm, Math.exp(-dz / 2.4)); } }
        }
        const edge = Math.min(1, (x - x0) / 0.8, (x1 - x) / 0.8) * smoothstep(0, 1.6, z - o.from) * (1 - smoothstep(o.lip - 2.4, o.lip + 0.2, z));
        pos.set([x, o.level(x, Math.min(z, o.lip)) + 0.035, z], a * 3); run.set([tau, clamp(foam, 0, 0.72) * Math.max(0, edge) * (o.white ?? 1), calm], a * 3);
        if (k < nz && i < nx) index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('run', new T.BufferAttribute(run, 3)); g.setIndex(index);
    this.mesh = new T.Mesh(g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, fog: true, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -40, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), clock: { value: 0 }, shift: { value: shift } },
      vertexShader: 'attribute vec3 run; varying vec3 r; varying vec2 w;\n#include <fog_pars_vertex>\nvoid main(){ r=run; w=position.xz; vec4 mvPosition=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: `varying vec3 r; varying vec2 w; uniform float clock,shift; ${NOISE}
#include <fog_pars_fragment>
void main(){
  if(r.y<.015)discard;
  // Sepotong air membawa buihnya sendiri: "kapan ia lewat di hulu" tidak pernah berubah selama ia hanyut.
  float s=r.x-clock+shift;
  float bend=n(vec2(w.x*1.1,s*2.1))-.5, x=w.x+.2*bend+.05*(n(vec2(w.x*5.,s*7.))-.5);
  vec2 q=vec2(x*5.2,s*2.6);
  // Guratan yang lebih tipis dari satu piksel tinggal rata-ratanya.
  float px=max(fwidth(q.x),fwidth(q.y)); vec3 seen=clamp(1.5-1.5*px*vec3(1.,2.5,5.4),0.,1.);
  float group=n(vec2(w.x*.75+3.,s*1.05))*.6+n(vec2(w.x*1.9,s*2.3+9.))*.4;
  float thread=mix(.5,n(q),seen.x)*.46+mix(.5,n(q*vec2(2.7,2.2)+7.),seen.y)*.32+mix(.5,n(q*vec2(6.3,4.6)+11.),seen.z)*.22;
  float cover=r.y*(.55+.9*group), v=thread+.22*(group-.5);
  // Di balik batu airnya berputar di tempat.
  vec2 eddy=vec2(sin(clock*1.3),cos(clock*1.1)); float pool=n(w*2.9+.4*eddy)*.6+n(w*7.3-.6*eddy+5.)*.4; v=mix(v,pool,.75*r.z);
  float a=smoothstep(.92-cover,1.2-cover,v)*smoothstep(.015,.16,r.y);
  if(a<.01)discard;
  gl_FragColor=vec4(mix(vec3(.62,.79,.85),vec3(.95,.985,.99),smoothstep(.1,.8,a)),a*.92);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.raycast = () => {}; this.mesh.name = 'Rapids';
    this.group.add(this.mesh);
    this.update(0);
  }
  update(t: number) { this.mesh.material.uniforms.clock.value = t / FPS; }
}

/**
 * Kabut yang naik dari bawah air terjun, dari frame `from` sampai `to`. `x` = lebar bibirnya, `y` dan `z` = tempat ia mulai terlihat.
 * Kembaliannya `mesh` untuk dipasang di panggung dan `update(t)` tiap frame.
 */
export function fallsMist(from: number, to: number, o: { x: [number, number]; y: number; z: number; rate?: number; big?: number; alpha?: number; rise?: number; seed?: number }) {
  const rnd = mulberry32(o.seed ?? 3), list: Puff[] = [], rate = o.rate ?? 7, big = o.big ?? 2.4;
  for (let s = from / FPS - 8; s < to / FPS; s += 1 / rate) list.push({ t0: s, life: 5 + 4 * rnd(), x: o.x[0] + (o.x[1] - o.x[0]) * rnd(), y: o.y - 1.5 * rnd(), z: o.z + 1.8 * rnd(), vx: 0.4 * (rnd() - 0.5), vy: (o.rise ?? 0.8) * (0.6 + 0.8 * rnd()), vz: 0.25 + 0.5 * rnd(), r0: big * (0.3 + 0.2 * rnd()), r1: big * (0.8 + 0.6 * rnd()), alpha: (o.alpha ?? 0.2) * (0.6 + 0.7 * rnd()), seed: rnd(), drag: 0.12 });
  const cloud = puffCloud(list, 0xf2f7f8, { max: 140, shade: 0.86 });
  return { mesh: cloud.mesh, update: (t: number) => cloud.update(t / FPS) };
}
