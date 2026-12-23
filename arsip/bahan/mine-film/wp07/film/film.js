import * as T from 'three';
import { createWP07 } from '../../../src/sim/wPit07/world';
import {
  at,
  inlet,
  pacYaw,
  local,
  outletPoint as G,
  armPoint as S,
  crossings,
} from '../../../src/sim/wPit07/plan';
import { motion } from './water';
import { sediment } from './floc';
import { cuts, fps } from './time.json';
const render = location.search,
  full = render !== '?camera';
const r = new T.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: !!render,
  powerPreference: 'high-performance',
});
r.setSize(full ? 1920 : 896, full ? 1080 : 504);
r.shadowMap.enabled = true;
r.shadowMap.autoUpdate = false;
r.shadowMap.type = T.PCFShadowMap;
document.body.append(r.domElement);
const scene = new T.Scene(),
  site = createWP07(scene);
site.setTheme(scene, r, 'light');
const act = motion(site),
  micro = sediment();
const cam = new T.PerspectiveCamera(41, 16 / 9, 0.04, 1660);
const C = (x, y, z) => local(inlet, pacYaw, x, y, z);
const B = (x, y, z) => local(crossings[2].mid, crossings[2].yaw, x, y, z);
const F = (x, y, z) => [x, y, z];
const V = (a) => new T.Vector3(...a);
const travel = [
  [at, [-47, 67, 834], [93, -14, 638], [-17, 20, 767], [61, -19, 666], 44],
  [at, [20, -13, 690], [48, -21.22, 675], [32, -16.41, 697], [47.4, -21.16, 673.9], 37],
  [at, [291, 231, 939], [314, -12, 667], [491, 230, 929], [445, -8, 670], 43],
  [at, [493, 301, 882], [576, -1, 444], [429, 296, 798], [550, -1, 450], 44],
  [C, [8.56, 5.98, 11.2], [0, 1.14, 0.29], [4.1, 4.72, 9.4], [-0.3, 1.16, 0.43], 41],
  [C, [1.11, 1.39, 3.96], [0.28, 0.52, 2.29], [0.1, 2.5, 2.37], [-0.944, 0.816, 0.82], 34],
  [C, [-0.94, 2.29, -9.97], [3.1, 0.263, -5.09], [1.04, 1.77, -9.66], [3.14, 0.133, -5.575], 36],
  [F, [-0.64, 1.92, 6.25], [0.13, 2.26, 0], [0.65, 1.04, 5.15], [0.135, 0.87, 0], 39],
  [B, [-3.58, 2.41, -9.78], [0.11, -1.09, -0.13], [-1.14, 3.4, -7.56], [0, -1.18, 0.35], 40],
  [at, [365, 136, 458], [480, -2, 324], [323, 119, 314], [434, -2, 243], 46],
  [G, [4.67, 2.27, 6.04], [0.25, -2.11, 0.14], [2.49, 0.73, 4.98], [0.06, -2.12, 0.14], 40],
  [G, [-1.48, 0.4, -3.81], [0, -3.25, -1.39], [-0.53, -0.44, -3.97], [0.07, -3.25, -1.43], 36],
  [S, [-0.87, 2.64, -1.32], [-0.38, -2.97, -5.07], [0.47, 0.92, -2.21], [-0.28, -3.24, -5.26], 42],
  [G, [9.28, 13.67, 3.87], [5.36, -2.68, -4.62], [9.16, 29.6, 7.88], [10.8, -2.82, -8.5], 43],
];
let last = -1;
function draw(n) {
  const i = cuts.findLastIndex((x) => n >= x);
  const u = (n - cuts[i]) / (cuts[i + 1] - cuts[i] - 1),
    v = i === 5 ? u * u * (3 - 2 * u) * 0.89 + 0.11 * u : u * (0.51 + 0.49 * u * (3 - 2 * u));
  const [convert, a, b, c, d, fov] = travel[i],
    from = V(convert(...a)),
    end = V(convert(...c)),
    p = V(convert(...b)),
    q = V(convert(...d));
  let aim = p.clone().lerp(q, v);
  cam.position.copy(from).lerp(end, v);
  cam.lookAt(aim);
  if (i !== last) {
    last = i;
    cam.fov = fov;
    cam.near = [0, 2, 3, 9, 13].includes(i) ? 0.55 : 0.029;
    cam.far = [621, 144, 860, 910, 250, 46, 245, 128, 146, 685, 120, 46, 58, 350][i];
    cam.updateProjectionMatrix();
    const target = p.clone().lerp(q, 0.5);
    let radius = [127, 21, 316, 308, 24, 6.4, 12, 12, 22, 196, 14, 7.5, 12, 43][i];
    site.sun.position.copy(target).add(new T.Vector3(-0.62, 1, 0.44).multiplyScalar(radius * 1.58));
    site.sun.target.position.copy(target);
    Object.assign(site.sun.shadow.camera, {
      left: -radius,
      right: radius,
      bottom: -radius,
      top: radius,
      near: 0.02,
      far: radius * 4.7,
    });
    site.sun.shadow.camera.updateProjectionMatrix();
    site.sun.shadow.normalBias = radius * 0.00063;
    site.sun.shadow.mapSize.set(full ? 3072 : 1536, full ? 3072 : 1536);
    r.shadowMap.needsUpdate = true;
    scene.fog = new T.FogExp2(0xdcebf0, [2, 3, 9].includes(i) ? 0.00062 : i === 0 ? 0.0026 : 0.0046);
  }
  if (i === 7) micro.animate(u);
  else act(n / fps, i, v);
  r.render(i === 7 ? micro.scene : scene, cam);
}
async function run() {
  let start = performance.now();
  const end = cuts.at(-1);
  if (!render) {
    for (let i = 0; i < cuts.length - 1; i++) draw(cuts[i]);
    start = performance.now();
    function play() {
      draw(Math.floor((performance.now() - start) * fps * 0.001) % end);
      requestAnimationFrame(play);
    }
    play();
    return;
  }
  const wanted = location.hash.slice(1).split(',').filter(Boolean).map(Number);
  console.log(
    r.getContext().getParameter(r.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
  );
  for (let i = 0; i < cuts.length - 1; i++) {
    if (wanted.length && !wanted.includes(i)) continue;
    let list = full
      ? Array.from({ length: cuts[i + 1] - cuts[i] }, (_, k) => cuts[i] + k)
      : [cuts[i], Math.floor((cuts[i] + cuts[i + 1]) / 2), cuts[i + 1] - 1];
    for (const n of list) {
      draw(n);
      const body = await new Promise((resolve) => r.domElement.toBlob(resolve, 'image/jpeg', 0.963));
      const response = await fetch('/' + n, { method: 'POST', body });
      if (!response.ok) throw Error('write ' + n);
    }
  }
  await fetch('/done');
}
run().catch((e) => fetch('/error', { method: 'POST', body: e.stack }));
