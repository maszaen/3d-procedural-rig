/**
 * Air terjun dilihat dari baliknya: tirai air yang jatuh di antara gua dan dunia luar. Cahaya siang menembusnya, jadi yang tipis terang dan
 * yang tebal kebiruan, dan guratannya memanjang makin ke bawah karena airnya makin kencang. Tepinya pecah jadi untaian. Fungsi waktu film.
 *
 *   const tirai = fallsCurtain({ x: [149, 163], lip: { y: -14.9, z: 58 }, speed: 6.4, drop: 22 });
 *   stage.add((set) => { set.add(tirai.mesh); return (t) => tirai.update(t); });
 */
import * as T from 'three';
import { mulberry32 } from '../sim/mathx';

export interface CurtainOpts {
  /** Lebarnya, dunia. */
  x: [number, number];
  /** Tempat airnya lepas dari bibirnya. */
  lip: { y: number; z: number };
  /** Lajunya waktu lepas, ke +z, m/dtk. */
  speed: number;
  /** Digambar sampai sejauh ini ke bawah, meter. */
  drop: number;
  /** Warna cahaya di luar, dan seterang apa ia menembus. */
  light?: number; power?: number;
  seed?: number;
}
const FPS = 24, G = 9.81;

export function fallsCurtain(o: CurtainOpts) {
  const [x0, x1] = o.x, long = Math.sqrt((2 * o.drop) / G), nx = Math.ceil((x1 - x0) / 0.1), ns = Math.ceil(long / 0.03), rnd = mulberry32(o.seed ?? 5), pos: number[] = [], run: number[] = [], index: number[] = [];
  // Tebal tipisnya tidak sama di sepanjang bibirnya: di situ airnya menonjol atau tertinggal, dan jatuhnya sedikit lebih jauh atau lebih dekat.
  const bump = Array.from({ length: 7 }, () => [0.5 + rnd() * 3.4, rnd() * 6.3, 0.35 + rnd()] as const), lobe = (x: number) => bump.reduce((a, [f, p, w]) => a + w * Math.sin(x * f + p), 0) / 5;
  for (let k = 0; k <= ns; k++) for (let i = 0; i <= nx; i++) {
    const s = (long * k) / ns, x = x0 + ((x1 - x0) * i) / nx, u = (2 * i) / nx - 1, b = lobe(x);
    pos.push(x + 0.05 * s * Math.sin(i * 2.3), o.lip.y - 0.5 * G * s * s, o.lip.z + o.speed * s * (1 + 0.035 * b) - 0.3 * u ** 4 * s); run.push(s, u, b);
    if (k && i) { const a = k * (nx + 1) + i; index.push(a - nx - 2, a - 1, a, a - nx - 2, a, a - nx - 1); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('run', new T.Float32BufferAttribute(run, 3)); g.setIndex(index);
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide, transparent: true, depthWrite: true, uniforms: { clock: { value: 0 }, light: { value: new T.Color(o.light ?? 0xe6f3ff) }, power: { value: o.power ?? 1 }, shift: { value: rnd() * 30 } },
    vertexShader: 'attribute vec3 run; varying vec3 r; varying vec3 w; void main(){ r=run; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 r; varying vec3 w; uniform float clock,power,shift; uniform vec3 light;
float h(vec2 v){vec3 a=fract(vec3(v.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
void main(){
  // Setiap jengkal air membawa guratannya sendiri: "kapan ia lepas dari bibirnya" tidak berubah selama ia jatuh.
  float s=r.x-clock+shift, x=w.x+.05*(n(vec2(w.x*2.,s*5.))-.5);
  float broad=n(vec2(x*.9,s*1.1)), cord=n(vec2(x*3.1,s*2.6)), thread=n(vec2(x*9.5,s*6.)), fine=n(vec2(x*24.,s*13.));
  float thick=.34*broad+.3*cord+.22*thread+.14*fine+.05*r.z;
  float thin=smoothstep(.62,.3,thick);
  // Guratan putih: gelembung udara di dalam airnya menyebarkan cahayanya.
  float froth=smoothstep(.55,.78,.45*thread+.3*cord+.25*fine);
  vec3 deep=vec3(.36,.52,.62), clear=vec3(.86,.95,1.), white=vec3(1.05,1.06,1.05);
  vec3 c=mix(mix(deep,clear,thin),white,.75*froth)*light*(.62+.55*thin+.4*froth)*power;
  // Tepinya pecah jadi untaian, makin ke bawah makin banyak.
  float side=smoothstep(.8,1.,abs(r.y)), torn=side*(.5+.6*r.x);
  float a=1.-smoothstep(1.-torn*1.25,1.12-torn*1.25,.55*thread+.3*cord+.15*fine+.18*side);
  a=mix(1.,a,step(.001,side)); if(a<.02)discard;
  gl_FragColor=vec4(c,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
  const sheet = new T.Mesh(g, mat); sheet.name = 'Falls curtain'; sheet.frustumCulled = false; sheet.renderOrder = 3; sheet.raycast = () => {};
  // Di luarnya siang: kabut air yang disinari, terang di atas dan makin biru ke bawah, terlihat di sela dan di samping tirainya.
  const wide = x1 - x0 + 44, high = o.drop + 34, veil = new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: { clock: mat.uniforms.clock, light: mat.uniforms.light, power: mat.uniforms.power },
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform float clock,power; uniform vec3 light;
float h(vec2 v){vec3 a=fract(vec3(v.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
void main(){ float m=n(u*vec2(9.,7.)+vec2(clock*.12,-clock*.3))*.6+n(u*vec2(21.,16.)+vec2(-clock*.2,-clock*.5))*.4; gl_FragColor=vec4(mix(vec3(.4,.56,.67),vec3(.92,.98,1.02),smoothstep(.15,.85,u.y+.3*(m-.5)))*(.8+.3*m)*light*power,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const back = new T.Mesh(new T.PlaneGeometry(wide, high), veil); back.position.set((x0 + x1) / 2, o.lip.y + 12 - high / 2, o.lip.z + o.speed * long * 0.62 + 6); back.name = 'Falls daylight'; back.raycast = () => {}; back.frustumCulled = false;
  const mesh = new T.Group(); mesh.add(sheet, back);
  return { mesh, update: (t: number, power = o.power ?? 1) => { mat.uniforms.clock.value = t / FPS; mat.uniforms.power.value = power; } };
}
