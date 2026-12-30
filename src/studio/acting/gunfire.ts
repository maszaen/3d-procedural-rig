/**
 * Senapan yang meletus: kilatannya dua frame di ujung laras, lalu asap mesiu yang menyembur, berhenti, dan menggantung terbawa angin.
 * Asap satu regu menutup pandangan mereka sendiri, seperti mesiu hitam yang sebenarnya.
 *
 *   gunfire(stage, [{ t: f(12), muzzle: aim.muzzle, dir: (t) => sasaran }], { wind: [0.4, 0, 0.9] });
 */
import * as T from 'three';
import { puffCloud, type Puff } from '../../assets/puffs';
import type { V3 } from '../../sim/acting/human';
import { mulberry32 } from '../../sim/mathx';
import type { AnyStage } from './stage';

export interface GunShot { /** frame meletusnya */ t: number; /** ujung laras di dunia */ muzzle: (t: number) => T.Vector3; /** titik yang dibidiknya, dunia */ aim: (t: number) => T.Vector3 }
export interface GunfireOpts {
  /** Angin yang membawa asapnya, m/dtk. */
  wind?: V3;
  /** Banyaknya asap, 1 = satu senapan laras panjang. */
  thick?: number;
  /** Lamanya menggantung, detik. */
  life?: number;
  seed?: number;
  /** Gumpalan tambahan: asap yang sudah berkumpul di suatu tempat. */
  bank?: Puff[];
  /** Tinggi muka air atau tanah di bawah asapnya (dunia). */
  floor?: number;
}
const FPS = 24;
function flash() {
  const g = new T.Group(), m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { k: { value: 1 }, seed: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 p; uniform float k,seed; void main(){ vec2 q=vec2(p.x*.5+.5,p.y); float a=atan(q.y,q.x+.08), r=length(vec2(q.x*.92,q.y*1.5)), spike=.42+.3*abs(sin(a*3.5+seed))+.28*abs(sin(a*7.+seed*2.3));
      float s=1.-smoothstep(spike*.35,spike,r); gl_FragColor=vec4(mix(vec3(1.,.42,.1),vec3(1.,.93,.72),s)*(1.+2.6*s),s*k); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  // Dua lembar bersilang di sepanjang larasnya, dan satu yang menghadap ke depan.
  for (const turn of [0, Math.PI / 2]) { const q = new T.Mesh(new T.PlaneGeometry(2, 2), m); q.rotation.order = 'ZYX'; q.rotation.set(turn, -Math.PI / 2, 0); q.scale.set(0.36, 0.19, 1); q.position.z = 0.36; g.add(q); }
  const ball = new T.Mesh(new T.PlaneGeometry(2, 2), m); ball.scale.setScalar(0.16); ball.position.z = 0.05; g.add(ball);
  g.traverse((o) => { o.renderOrder = 9; o.raycast = () => {}; }); g.visible = false;
  return { g, m };
}
export function gunfire(stage: AnyStage, shots: GunShot[], o: GunfireOpts = {}) {
  const [wx, wy, wz] = o.wind ?? [0.35, 0.05, 0.5], rnd = mulberry32(o.seed ?? 5), life = o.life ?? 5, list: Puff[] = [...(o.bank ?? [])];
  stage.add((set) => {
    const lights = shots.map(() => flash()), smoke = puffCloud(list, 0xe9e6df, { max: 1400, shade: 0.66, floor: o.floor }), known = new Set<number>();
    set.add(smoke.mesh, ...lights.map((l) => l.g));
    const born = (i: number) => {
      const s = shots[i], p = s.muzzle(s.t), d = s.aim(s.t).clone().sub(p).normalize(), side = () => (rnd() - 0.5) * 2, n = Math.round(15 * (o.thick ?? 1));
      for (let k = 0; k < n; k++) {
        const u = k / n, fast = 1.5 + 9 * (1 - u) ** 1.5 * (0.6 + 0.5 * rnd()), v = d.clone().multiplyScalar(fast).add(new T.Vector3(side(), side() * 0.7 + 0.25, side()).multiplyScalar(0.55 + 0.4 * rnd()));
        list.push({ t0: s.t / FPS + 0.02 + 0.05 * u * rnd(), life: life * (0.55 + 0.6 * rnd()), x: p.x, y: p.y, z: p.z, vx: v.x + wx * 3, vy: v.y + wy * 3, vz: v.z + wz * 3, r0: 0.05 + 0.05 * rnd(), r1: 0.45 + 0.75 * rnd(), alpha: 0.5 + 0.22 * rnd(), seed: rnd(), drag: 3.1 });
      }
      list.sort((a, b) => a.t0 - b.t0);
    };
    return (t) => {
      shots.forEach((s, i) => {
        if (t >= s.t - 1 && !known.has(i)) { known.add(i); born(i); }
        const { g, m } = lights[i], on = t >= s.t && t < s.t + 2.4;
        g.visible = on;
        if (!on) return;
        const p = s.muzzle(s.t), k = 1 - (t - s.t) / 2.6;
        g.position.copy(p); g.lookAt(s.aim(s.t)); g.scale.setScalar(1.15 - 0.25 * (t - s.t)); m.uniforms.k.value = k; m.uniforms.seed.value = i * 2.7 + Math.floor(t - s.t) * 1.9;
      });
      smoke.update(t / FPS);
    };
  });
}
