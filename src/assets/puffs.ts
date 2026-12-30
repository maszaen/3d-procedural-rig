/** Debu, asap dan percikan sebagai fungsi waktu film, aman di-scrub maju mundur. Satu draw call per jenis. */
import * as T from 'three';

export interface Puff {
  /** detik lahir dan umur */
  t0: number;
  life: number;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** jari-jari awal dan akhir (m) */
  r0: number; r1: number;
  alpha: number;
  seed: number;
  /** redaman laju per detik */
  drag?: number;
}

export function puffCloud(list: Puff[], color: number, opts: { max?: number; shade?: number; glow?: boolean; /** Lantai atau muka air di bawahnya: gumpalannya menipis menjelang situ, tidak terpotong lurus. */ floor?: number } = {}) {
  const max = opts.max ?? 420;
  list.sort((a, b) => a.t0 - b.t0);
  const geo = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry(2, 2);
  geo.index = quad.index;
  geo.setAttribute('position', quad.attributes.position);
  const at = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4);
  const look = new T.InstancedBufferAttribute(new Float32Array(max * 2), 2);
  geo.setAttribute('at', at);
  geo.setAttribute('look', look);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: opts.glow ? T.AdditiveBlending : T.NormalBlending,
    uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { tint: { value: new T.Color(color) }, shade: { value: opts.shade ?? 0.62 }, floorY: { value: opts.floor ?? -1e6 } }]),
    fog: true,
    vertexShader: `
      attribute vec4 at; attribute vec2 look;
      varying vec2 p; varying vec2 l; varying float high;
      #include <fog_pars_vertex>
      void main() {
        p = position.xy; l = look;
        float a = look.y * 6.2831853;
        vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy;
        vec4 mvPosition = modelViewMatrix * vec4(at.xyz, 1.);
        mvPosition.xy += q * at.w; high = (inverse(viewMatrix) * mvPosition).y;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying vec2 p; varying vec2 l; varying float high; uniform vec3 tint; uniform float shade, floorY;
      #include <fog_pars_fragment>
      float h(vec2 v){vec3 a=fract(vec3(v.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
      float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
      void main() {
        float r = length(p);
        vec2 s = p * 1.9 + l.y * 57.;
        float m = n(s) * .55 + n(s * 2.3) * .3 + n(s * 4.9) * .15;
        float edge = smoothstep(1., .12, r + (m - .5) * .72);
        float a = edge * l.x * smoothstep(floorY, floorY + .3, high);
        if (a < .004) discard;
        vec3 c = tint * mix(shade, 1.08, clamp(.5 + .5 * p.y + (m - .5) * .9, 0., 1.));
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new T.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.raycast = () => {};
  return {
    mesh,
    update(t: number) {
      let n = 0;
      for (const q of list) {
        if (q.t0 > t) break;
        const age = t - q.t0;
        if (age >= q.life || n >= max) continue;
        const u = age / q.life, k = q.drag ?? 2.2, s = (1 - Math.exp(-k * age)) / k;
        at.setXYZW(n, q.x + q.vx * s, q.y + q.vy * s, q.z + q.vz * s, q.r0 + (q.r1 - q.r0) * (1 - (1 - u) ** 2));
        look.setXY(n, q.alpha * Math.min(1, u * 9) * (1 - u) ** 1.4, q.seed);
        n++;
      }
      geo.instanceCount = n;
      at.needsUpdate = look.needsUpdate = true;
      mesh.visible = n > 0;
    },
    dispose() {
      geo.dispose();
      quad.dispose();
      material.dispose();
    },
  };
}
