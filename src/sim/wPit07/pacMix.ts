import * as T from 'three';
import { rng } from './kit';

const smooth = T.MathUtils.smoothstep;
const level = .742;
const first = 23;
const fall = .31;

// Dissolved fines spread into the current as the visible grains shrink.
// Soft, view-facing patches prevent a visible tube at the waterline.
function suspendedPowder(drum: T.Object3D) {
  const haze = new T.InstancedMesh(new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false, transparent: true,
      vertexShader: `
        varying vec2 st;
        varying float strength;
        void main(){
          vec4 p=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
          st=position.xy;
          p.xy+=st*instanceMatrix[0].x;
          strength=instanceMatrix[1].y;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader: `
        varying vec2 st;
        varying float strength;
        void main(){
          float s=max(0.,1.-dot(st,st));
          gl_FragColor=vec4(.92,.61,.098,strength*s*s);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }), 210);
  haze.name = 'Sebaran PAC dalam air';
  haze.renderOrder = 1;
  haze.frustumCulled = false;
  drum.add(haze);
  const m = new T.Matrix4();
  const random = rng(720);
  const specs = Array.from({length: haze.count}, () => [random(), random() - .5, random() - .5]);
  return (time: number) => {
    haze.visible = time > 0;
    if (!haze.visible) return;
    for (let i = 0; i < specs.length; i++) {
      const [phase, x, z] = specs[i];
      const v = (phase + time / 1.85) % 1;
      const angle = -.72 + v * (4.5 + 3.2 * v + x * 2.5);
      const radius = .18 - .084 * v + (.048 + .11 * v) * x;
      const size = .027 + .073 * v + .014 * z;
      const opacity = .088 * smooth(time - v * 1.85, 0, .38) * (1 - smooth(v, .13, 1));
      m.makeScale(size, opacity, 1);
      m.setPosition(radius * Math.sin(angle), level - .03 - v * (.51 + z * .16), radius * Math.cos(angle));
      haze.setMatrixAt(i, m);
    }
    haze.instanceMatrix.needsUpdate = true;
  };
}

// Keep the curved blue wall and rolled rim legible during the temporary reveal.
export function mixing(drum: T.Object3D, release: (frame: number) => T.Vector3, fps: number) {
  const wall = drum.getObjectByName('Dinding drum PAC') as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  const blue = wall.material;
  const glass = blue.clone();
  glass.transparent = true;
  glass.depthWrite = false;
  const rotor = drum.getObjectByName('Rotor PAC')!;
  const diffuse = suspendedPowder(drum);
  const oldSurface = drum.getObjectByName('Permukaan larutan PAC')!;
  oldSurface.visible = false;
  const water = new T.Mesh(new T.CylinderGeometry(.295, .292, level - .072, 72, 1, true),
    new T.MeshStandardMaterial({ transparent: true, depthWrite: false, color: 0x8bd5dc, roughness: .27 }));
  water.position.y = (level + .072) / 2;
  water.renderOrder = 2;
  water.name = 'Air di tabung pengaduk';
  const clear = new T.Color(0x8bd5dc), golden = new T.Color(0xe6be59);
  const uniforms = {
    seconds: { value: 0 }, mixture: { value: 0 }, wet: { value: 0 },
    impact: { value: new T.Vector2() },
  };
  const skin = new T.Mesh(new T.CircleGeometry(.296, 96).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true, side: T.DoubleSide, depthWrite: false, uniforms,
      vertexShader: `varying vec2 st;
        void main(){st=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
        uniform float seconds,mixture,wet;
        uniform vec2 impact;
        varying vec2 st;
        void main(){
          float r=length(st)/.296, a=atan(st.y,st.x), t=seconds;
          float tide=sin(4.*a+8.*t+12.*r+.53*sin(7.*a+t*14.+r*18.));
          float sheen=pow(.5+.5*tide,7.)*.54+.19*pow(.5+.5*sin(49.*r+t*6.+a*4.),6.);
          float d=length(st-impact);
          float splash=wet*(1.-smoothstep(.015,.113,d))*(.42+.55*cos(d*182.-t*30.));
          float edge=smoothstep(.88,1.,r);
          vec3 col=mix(vec3(.19,.59,.67),vec3(.86,.54,.067),mixture);
          col+=vec3(.60,.66,.63)*(sheen+edge*.35)+vec3(.8,.59,.18)*splash;
          gl_FragColor=vec4(col,clamp(.15+mixture*.43+sheen*.51+edge*.34+splash,.12,.96));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
  skin.name = 'Pusaran mixer PAC';
  skin.position.y = level;
  skin.renderOrder = 3;
  wall.renderOrder = 4;
  drum.add(water, skin);

  // The outlet is sampled at birth, rather than moving grains with the bag.
  // A fractional-frame lookup keeps the stream continuous when scrubbing.
  const origins = Array.from({ length: Math.ceil(8 * fps) }, (_, j) => release(first + j));
  const origin = new T.Vector3();
  function mouth(frame: number) {
    const u = T.MathUtils.clamp(frame - first, 0, origins.length - 1);
    const j = Math.min(origins.length - 2, Math.floor(u));
    return origin.lerpVectors(origins[j], origins[j + 1], u - j);
  }
  const random = rng(9317);
  const airborne = 1760;
  const cloud = 1140;
  const grains = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ flatShading: true, roughness: .9 }), airborne + cloud);
  grains.name = 'Serbuk PAC • jatuh dan tersedot';
  grains.frustumCulled = false;
  drum.add(grains);
  const palette = [0xf4ca49, 0xe7b832, 0xffdc6b, 0xf6cb5a, 0xdba42c].map(x => new T.Color(x));
  const specs = Array.from({ length: grains.count }, (_, i) => {
    grains.setColorAt(i, palette[Math.floor(random() * palette.length)]);
    const a = random() * 2 * Math.PI;
    const r = Math.sqrt(random());
    return {
      u: random(), x: Math.cos(a) * r, z: Math.sin(a) * r,
      size: .0014 + .0034 * random() ** 2, velocity: .16 + .24 * random(),
      loose: random() ** 5, spin: random() * 6.28,
    };
  });
  const grain = new T.Object3D();
  function sprinkle(frame: number, t: number) {
    const elapsed = (frame - first) / fps;
    const life = 1.31, cycle = fall + .015;
    const hit = mouth(frame - .25 * fps);
    uniforms.impact.value.set(hit.x - .017, hit.z - .032);
    let count = 0;
    for (let j = 0; j < specs.length; j++) {
      const { u, x, z, size, velocity, loose, spin } = specs[j];
      const falling = j < airborne;
      const age = (((elapsed / (falling ? cycle : life)) + u) % 1) * (falling ? cycle : life);
      const birth = elapsed - age - (falling ? 0 : .25);
      if (birth < 0) continue;
      const amount = smooth(birth, 0, .38);
      const p = mouth(first + birth * fps);
      const pulse = 1 + .11 * Math.sin(birth * 19) + .07 * Math.sin(birth * 37);
      if (falling) {
        const height = p.y - velocity * age - 4.905 * age * age;
        if (height < level - .008) continue;
        const spread = (.013 + amount * .016) * pulse + loose * age * .12;
        grain.position.set(p.x - .066 * age + x * spread, height,
          p.z - .129 * age + z * spread * .62);
        const s = size * (.39 + .72 * amount);
        grain.scale.set(s, s * (1.14 + age * 3.8), s * .89);
        grain.rotation.set(.13 * Math.sin(spin + age * 8), spin + age * 12, .08 * z);
      } else {
        // Entrain air and powder into the same clockwise current as the blades.
        const v = age / life;
        const angle = Math.atan2(p.x - .017, p.z - .032) + age * (2.2 + 1.16 * v + .65 * x);
        const radius = Math.hypot(p.x - .017, p.z - .032) - .095 * v + x * (.026 + .083 * v);
        grain.position.set(Math.sin(angle) * radius,
          level - v * (.46 + .13 * z) + .012 * Math.sin(8 * age + spin), Math.cos(angle) * radius);
        grain.scale.setScalar(size * (1 + .41 * amount) * (1 - smooth(v, .17, .97)));
        grain.rotation.set(spin, t * 4 + spin, spin);
      }
      grain.updateMatrix();
      grains.setMatrixAt(count, grain.matrix);
      for (let k = 0; k < 3; k++) grains.instanceColor!.array[count * 3 + k] = colors[j * 3 + k];
      count++;
    }
    grains.count = count;
    grains.instanceMatrix.needsUpdate = grains.instanceColor!.needsUpdate = true;
  }
  // Index colors remain tied to their grains when the live set compacts.
  const colors = grains.instanceColor!.array.slice();
  return (frame: number, time: number, active: boolean) => {
    const reveal = smooth(frame, -12, 10) * (1 - smooth(frame, 72, 88));
    const mixed = smooth(frame, first + 6, 91);
    wall.material = reveal > 0 ? glass : blue;
    wall.castShadow = reveal < .7;
    glass.opacity = 1 - .84 * reveal;
    water.visible = reveal > 0;
    water.material.color.copy(clear).lerp(golden, mixed);
    water.material.opacity = .115 + .24 * mixed;
    rotor.rotation.y = time * 6;
    uniforms.seconds.value = time;
    uniforms.mixture.value = mixed;
    uniforms.wet.value = active ? smooth(frame, first + 5, first + 12) : 0;
    diffuse(active ? (frame - first) / fps - .25 : 0);
    grains.visible = active && frame >= first;
    if (grains.visible) sprinkle(frame, time);
  };
}
