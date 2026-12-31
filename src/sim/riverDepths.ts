/**
 * Di dalam Sungai Redrock. Begitu kameranya di bawah muka air, udaranya jadi air: jarak pandang memendek, warnanya makin gelap ke dasar,
 * sinar matahari menembus dari atas, dan butiran lumpur melayang ikut arus. Muka air dari bawah digambar di src/look/surface.ts.
 */
import * as T from 'three';
import type { LookLink } from '../look/runtime';
import { sunDirection } from '../look/sun';
import { mulberry32 } from './mathx';
import { REACH, channelAt, reachHeight } from './redrockReach';

/** Jam air, detik: dipakai bersama oleh sinar, butiran, dan cahaya di dasar sungai. */
export const riverClock = { value: 0 };
/** Tinggi muka air dan arus sungai yang dalam di titik mana pun, dunia. Pelan di bawah jembatan, makin kencang ke bibir air terjun. */
export const riverLevel = (_x: number, z: number) => channelAt(z).level;
export function riverSpeed(z: number) {
  const keys = [[-20, 0.35], [28, 0.45], [38, 0.62], [44, 1.5], [49, 3.1], [53, 4.7], [58, 6.2]];
  for (let i = 1; i < keys.length; i++) if (z < keys[i][0]) { const [a, u] = keys[i - 1], [b, w] = keys[i], k = Math.max(0, (z - a) / (b - a)); return u + (w - u) * k * k * (3 - 2 * k); }
  return 6.2;
}

const NOISE = `
  float rdHash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  float rdNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rdHash(i),rdHash(i+vec2(1.,0.)),f.x),mix(rdHash(i+vec2(0.,1.)),rdHash(i+1.),f.x),f.y);}
  // Lensa gelombang: garis-garis terang yang bergerak, seperti cahaya di dasar kolam.
  float rdLens(vec2 p,float t){float a=rdNoise(p+vec2(t*.31,-t*.23)),b=rdNoise(p*1.7+vec2(-t*.27,t*.35)+7.3);return pow(max(0.,1.-abs(a+b*.62-.81)*1.55),7.);}`;
/** Cahaya bergelombang di dasar, untuk shader tebing: `caustic(letak)` di atas 0. */
export const causticShader = `uniform float riverClock;${NOISE}
  float riverLight(vec3 at,float level){float deep=level-at.y;if(deep<.02)return 0.;return (rdLens(at.xz*.62,riverClock)+.6*rdLens(at.xz*1.13+3.,riverClock*1.2))*exp(-.14*deep)*smoothstep(.02,.5,deep);}`;

export function riverDepths(scene: T.Scene) {
  /* ── Sinar: menyusuri garis pandang, menjumlahkan cahaya yang lewat celah gelombang di atasnya ── */
  const rays = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { depth: { value: 1 }, riverClock, sunlight: { value: sunDirection }, tone: { value: new T.Color(0xbfe9dc) }, power: { value: 0 } },
    transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec3 ray; void main(){ ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix); gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec3 ray; uniform float depth,riverClock,power; uniform vec3 sunlight,tone;${NOISE}
      void main(){
        vec3 d=normalize(ray), sun=normalize(vec3(sunlight.x*.55,1.,sunlight.z*.55));
        float far=d.y>.02?min(13.,depth/d.y):13., sum=0., jit=.5+.5*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        for(int i=0;i<24;i++){
          float s=far*(float(i)+jit)/24.; float down=depth-d.y*s;
          vec2 p=cameraPosition.xz+d.xz*s+sun.xz*down;
          float w=rdNoise(p*1.15+vec2(riverClock*.21,-riverClock*.15))*.62+rdNoise(p*2.9-vec2(riverClock*.33,riverClock*.27))*.38;
          sum+=smoothstep(.56,.86,w)*exp(-.17*s-.13*down)*far/24.;
        }
        float ahead=.35+.65*pow(clamp(dot(d,sun),0.,1.),1.6);
        gl_FragColor=vec4(tone*sum*ahead*power,1.);
        #include <colorspace_fragment>
      }`,
  }));
  rays.name = 'Redrock · sunbeams'; rays.frustumCulled = false; rays.renderOrder = 20; rays.raycast = () => {}; rays.visible = false;
  /* ── Butiran: satu kotak yang mengikuti kamera, tiap butir tetap di tempatnya di air ── */
  const N = 900, BOX = 11, rnd = mulberry32(606), seat = new Float32Array(N * 3), kind = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { seat.set([rnd(), rnd(), rnd()], i * 3); kind.set([rnd(), rnd()], i * 2); }
  const dots = new T.BufferGeometry(); dots.setAttribute('position', new T.BufferAttribute(seat, 3)); dots.setAttribute('kind', new T.BufferAttribute(kind, 2));
  const motes = new T.Points(dots, new T.ShaderMaterial({
    uniforms: { riverClock, level: { value: 0 }, drift: { value: 0.6 }, high: { value: 720 }, tone: { value: new T.Color(0xd8efe2) } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 kind; uniform float riverClock,level,drift,high; varying float a;
      void main(){
        vec3 p=position*${BOX}.; p.z+=riverClock*drift; p.y-=riverClock*.03*(.3+kind.x); p.x+=.25*sin(riverClock*.23+kind.y*40.);
        p=cameraPosition+mod(p-cameraPosition,${BOX}.)-${BOX / 2};
        vec4 q=viewMatrix*vec4(p,1.); float d=-q.z;
        a=smoothstep(.25,.9,d)*smoothstep(${BOX / 2}.,1.6,d)*(.25+.6*kind.y)*step(p.y,level-.03);
        gl_PointSize=max(1.,(.006+.012*kind.x*kind.x)*high/max(.2,d)); gl_Position=projectionMatrix*q; }`.replace(/(\d+\.\d+)\./g, '$1'),
    fragmentShader: 'varying float a; uniform vec3 tone; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(tone,a*smoothstep(1.,.2,r)*.5); \n#include <colorspace_fragment>\n }',
  }));
  motes.name = 'Redrock · silt'; motes.frustumCulled = false; motes.renderOrder = 7; motes.raycast = () => {}; motes.visible = false;
  scene.add(rays, motes);
  let look: LookLink | undefined, ours = false;
  const fog = new T.FogExp2(0x2f6f73, 0.1), eye = new T.Vector3(), shallow = new T.Color(0x3f8f8d), deep = new T.Color(0x0a2c36), size = new T.Vector2(), before = scene.onBeforeRender;
  scene.onBeforeRender = function (...args) {
    before.apply(this, args);
    if (!look || scene.overrideMaterial) return;
    args[2].getWorldPosition(eye);
    // Di bawah dasarnya bukan air lagi: gua di balik air terjun lewat di sana.
    const here = eye.x > REACH.x0 && eye.x < REACH.x1 && eye.z > REACH.z0 && eye.z < 58.5 && eye.y > reachHeight(eye.x, eye.z) - 0.4, level = here ? riverLevel(eye.x, eye.z) : -Infinity, depth = level - eye.y, wet = depth > 0;
    rays.visible = motes.visible = wet;
    if (!wet) { if (ours) { look.fog = null; look.sky.cover(0); ours = false; } return; }
    ours = true;
    // Terangnya mengikuti mataharinya: siang jernih, malam nyaris gelap.
    const day = Math.min(1.15, 0.2 + look.sun.intensity * 0.27), k = 1 - Math.exp(-depth * 0.16);
    fog.color.copy(shallow).lerp(deep, k).multiplyScalar(day);
    fog.density = 0.092 + 0.004 * Math.min(8, depth);
    look.fog = fog; look.sky.cover(1, fog.color);
    const r = rays.material.uniforms, m = motes.material.uniforms;
    r.depth.value = depth; r.power.value = 0.085 * look.sun.intensity * Math.exp(-0.05 * depth);
    m.level.value = level; m.drift.value = riverSpeed(eye.z) * 0.55;
    args[0].getDrawingBufferSize(size); m.high.value = (args[3] as unknown as T.WebGLRenderTarget | null)?.height ?? size.y;
  };
  return {
    bind(to: LookLink) { look = to; },
    tick(seconds: number) { riverClock.value = seconds; },
    dispose() { scene.onBeforeRender = before; scene.remove(rays, motes); rays.geometry.dispose(); rays.material.dispose(); dots.dispose(); motes.material.dispose(); },
  };
}
