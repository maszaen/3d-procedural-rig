import * as T from 'three';
import { rng } from '../../../src/sim/wPit07/kit';
const smooth = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
// Illustrative macro view. Each nucleus collects a different size distribution
// of initially suspended grains, then sinks to its own contact point.
export function sediment(inPond = false) {
  const scene = new T.Scene(),
    rand = rng(6402),
    TAU = Math.PI * 2;
  const clear = new T.Color(0x315860);
  const suspendedSilt = new T.Color(0x70695a);
  const turbidity = { value: 1 };
  if (!inPond) {
    scene.background = suspendedSilt.clone();
    scene.fog = new T.FogExp2(suspendedSilt, 0.164);
  }
  const sun = new T.DirectionalLight(0xffefbc, 3.97);
  sun.position.set(-4.6, 6, 1);
  if (!inPond) scene.add(sun, new T.HemisphereLight(0xeafaff, 0x736547, 1.31));
  const geo = new T.PlaneGeometry(49, 47, 198, 160).rotateX(-Math.PI / 2),
    p = geo.attributes.position;
  const bed = (x, z) => 0.026 * Math.sin(x * 6 + z * 0.3) + 0.035 * Math.sin(z * 4 + x);
  for (let i = 0; i < p.count; i++) p.setY(i, bed(p.getX(i), p.getZ(i)) + rand() * 0.038);
  geo.computeVertexNormals();
  const soil = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0x776345, flatShading: true }));
  scene.add(soil);
  const tray = new T.Object3D(),
    colors = [0xe8ad58, 0xc78141, 0xffda87, 0xc79558, 0xd89146, 0x996036];
  const grain = new T.IcosahedronGeometry(1, 0),
    material = new T.MeshStandardMaterial({ roughness: 0.86, flatShading: true });
  function batch(n, g = grain, m = material) {
    const b = new T.InstancedMesh(g, m, n);
    b.frustumCulled = false;
    scene.add(b);
    return b;
  }
  const base = batch(12500);
  for (let i = 0; i < base.count; i++) {
    let x = rand() * 16 - 8,
      z = rand() * 14 - 10,
      r = 0.012 + rand() ** 3 * 0.095;
    tray.position.set(x, bed(x, z), z);
    tray.rotation.set(rand(), rand() * 5, rand());
    tray.scale.set(r, 0.86 * r, 1.13 * r);
    tray.updateMatrix();
    base.setMatrixAt(i, tray.matrix);
    base.setColorAt(i, new T.Color(colors[i % 6]).multiplyScalar(0.22 + rand() * 0.34));
  }
  const plate = new T.Mesh(
    new T.PlaneGeometry(98, 90, 1, 1).rotateX(Math.PI / 2),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { t: { value: 0 }, turbidity },
      vertexShader: `varying vec2 st; void main(){st=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st; uniform float t,turbidity;void main(){
  vec2 w=st*2.;float s=0.;for(int i=0;i<5;i++){w+=.76*sin(w.yx*1.36+vec2(t,-t)*.62);s+=abs(sin(w.x+w.y));}
  float light=pow(1.-s*.19,2.);
  vec3 shallow=mix(vec3(.08,.23,.235),vec3(.175,.195,.154),turbidity);
  vec3 shafts=mix(vec3(.55,.83,.75),vec3(.73,.80,.66),turbidity);
  vec3 deep=mix(vec3(.031,.098,.117),vec3(.163,.144,.10),turbidity);
  gl_FragColor=vec4(mix(mix(shallow,shafts,light),deep,smoothstep(3.,15.,length(st))),1.);
  #include <colorspace_fragment>
  }`,
    }),
  );
  plate.position.y = 4.52;
  if (!inPond) scene.add(plate);
  const specks = batch(
    5700,
    grain,
    new T.MeshBasicMaterial({ color: inPond ? 0xe2b17e : 0xcce8c8, transparent: true, opacity: 0.36 }),
  );
  const suspended = Array.from({ length: specks.count }, () => [
    rand() * 14 - 7,
    0.14 + rand() * 4.17,
    rand() * 12 - (inPond ? 6.5 : 9),
    rand() * TAU,
    0.002 + rand() * 0.005,
  ]);
  const clusters = [];
  const grainsPerFloc = 96;
  for (let i = 0; i < 158; i++) {
    let [x, y, z, r, start] = [
      rand() * 10.6 - 5.3,
      0.69 + rand() * 3.04,
      i < 42 ? 1.15 - rand() * 2.34 : -1.2 - rand() * 5.4,
      0.052 + 0.121 * rand() ** 1.4,
      rand() * 0.31,
    ];
    if (i < 7)
      [x, y, z, r, start] = [
        [-1.53, 1.9, 0.3, 0.19, 0.13],
        [0.13, 2.17, 0.55, 0.254, 0.02],
        [1.07, 2.8, -0.21, 0.17, 0.1],
        [-0.74, 2.99, -0.43, 0.124, 0.08],
        [1.91, 1.4, 0.9, 0.13, 0.09],
        [-2.4, 3.01, -0.6, 0.156, 0.24],
        [0.97, 1.31, -0.65, 0.14, 0.2],
      ][i];
    // Keep a few drifting clusters within the short sightline in turbid water.
    if (inPond && i >= 7 && i < 42 && i % 3 === 0) z += 2;
    let cloud = [];
    // Each porous floc grows from six smaller aggregates, with its own settling delay.
    const lobes = Array.from({length:6}, (_,k)=>new T.Vector3(rand()-.5,rand()-.5,rand()-.5)
      .normalize().multiplyScalar(k ? r*(.28+.48*rand()) : 0));
    for (let j = 0; j < grainsPerFloc; j++) {
      let q = new T.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5)
        .normalize().multiplyScalar(r * (.04 + .43 * rand() ** .67)).add(lobes[j%6]);
      cloud.push([
        q,
        new T.Vector3((rand() - 0.5) * 1.89, (rand() - 0.5) * 1.51, (rand() - 0.5) * 1.6),
        0.006 + r * (.03 + rand() * .144),
        rand() * 0.17,
        rand() * TAU,
      ]);
    }
    clusters.push({ x, y, z, r, start, cloud });
  }
  const flocs = batch(grainsPerFloc * clusters.length);
  const clay = inPond ? [0x9a562e, 0x794124, 0xc18755, 0xa56942, 0x8e4828, 0x63391e] : colors;
  for (let i = 0; i < flocs.count; i++) flocs.setColorAt(i, new T.Color(clay[Math.floor(rand() * clay.length)]));
  const disk = new T.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
  const shadows = batch(
    clusters.length,
    disk,
    new T.MeshBasicMaterial({ color: 0x181812, transparent: true, opacity: 0.33, depthWrite: false }),
  );
  const beams = [];
  for (let j = 0; !inPond && j < 17; j++) {
    let shader = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st;void main(){float w=sin(st.x*3.14159);gl_FragColor=vec4(.64,.85,.71,w*w*pow(st.y,2.)*.126);}`,
    });
    const ray = new T.Mesh(new T.PlaneGeometry(0.33 + rand() * 1.18, 6.25), shader);
    ray.rotation.z = 0.31;
    ray.position.set(rand() * 13 - 6, 2, -rand() * 6 - 1.5);
    scene.add(ray);
    beams.push(ray);
  }
  const axis = new T.Vector3(.44,.89,.1).normalize();
  function animate(u) {
    const t = u * 5.2;
    plate.material.uniforms.t.value = t;
    beams.forEach((r, i) => (r.rotation.z = 0.34 + 0.043 * Math.sin(0.9 * t + i * 2.3)));
    // A cold start must match seeking back here after animating the flocs.
    tray.rotation.set(0, 0, 0);
    suspended.forEach(([x, y, z, a, r], i) => {
      tray.position.set(x + 0.17 * Math.sin(t + a), y + 0.053 * Math.cos(t + a), z + 0.06 * t);
      tray.scale.setScalar(r);
      tray.updateMatrix();
      specks.setMatrixAt(i, tray.matrix);
    });
    specks.instanceMatrix.needsUpdate = true;
    let j = 0,
      loose = 0,
      settled = 0;
    for (let i = 0; i < clusters.length; i++) {
      let { x, y, z, r, start, cloud } = clusters[i];
      const v = Math.max(0, Math.min(1, (u - 0.23 - start) / (0.731 - r * 0.64)));
      const sink = v * v * (1.39 - 0.39 * v),
        xx = x + 0.36 * Math.sin(3.4 * u) * (1 - sink),
        yy = y + (bed(x, z) + r * 0.82 - y) * sink;
      settled += sink;
      for (let [off, wand, size, lag, spin] of cloud) {
        const collect = smooth((u - start - lag + 0.09) / 0.437),
          free = 1 - collect;
        loose += free;
        tray.position.copy(off).applyAxisAngle(axis, t * 0.56);
        tray.position.addScaledVector(wand, free);
        tray.position.x += xx + free * 0.095 * Math.sin(t * 2 + spin);
        tray.position.y += yy + free * 0.092 * Math.cos(t + spin);
        tray.position.z += z;
        tray.position.y = Math.min(4.42, Math.max(bed(tray.position.x,tray.position.z)+size, tray.position.y));
        tray.rotation.set(spin, t * 0.46 + spin, spin);
        tray.scale.set(size * 1.49, size * 1.12, size * 0.94);
        tray.updateMatrix();
        flocs.setMatrixAt(j++, tray.matrix);
      }
      tray.rotation.set(0, 0, 0);
      tray.scale.setScalar(r * (0.64 + 0.74 * sink));
      tray.position.set(xx, bed(xx, z) + 0.037, z);
      tray.updateMatrix();
      shadows.setMatrixAt(i, tray.matrix);
    }
    // Derive clarity from this frame's suspended fraction, including on a backward scrub.
    // Loose grains dominate light loss until enough of them have joined a floc.
    // A lighter haze remains while the heavy aggregates start to descend.
    const freeFraction = loose / flocs.count, fall = settled / clusters.length;
    const silt = inPond
      ? 0.8 * smooth((freeFraction - 0.02) / 0.58) + 0.2 * (1 - smooth(fall / 0.29))
      : smooth(0.72 * freeFraction + 0.28 * (1 - fall));
    turbidity.value = silt;
    if (inPond) specks.material.opacity = 0.1 + 0.37 * silt;
    if (!inPond) {
      scene.background.copy(clear).lerp(suspendedSilt, silt);
      scene.fog.color.copy(scene.background);
      scene.fog.density = 0.15 + 0.014 * silt;
    }
    shadows.instanceMatrix.needsUpdate = flocs.instanceMatrix.needsUpdate = true;
  }
  return { scene, animate, turbidity };
}
