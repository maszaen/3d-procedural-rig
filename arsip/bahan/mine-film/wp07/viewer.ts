import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createWP07 } from '../../src/sim/wPit07/world';
import { views } from '../../src/sim/wPit07/plan';

const output = new URLSearchParams(location.search).get('render');
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: !!output });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
document.body.append(renderer.domElement);
const scene = new T.Scene(),
  site = createWP07(scene);
site.setTheme(scene, renderer, 'light');
const perspective = new T.PerspectiveCamera(42, 1, 0.045, 1900);
const plan = new T.OrthographicCamera(-225, 225, 225, -225, 0.1, 1600);
let camera: T.PerspectiveCamera | T.OrthographicCamera = perspective;
let controls: OrbitControls;
let current = 0;
function draw() {
  renderer.render(scene, camera);
}
function shadow() {
  const target = controls.target;
  const radius = Math.min(
    312,
    Math.max(8, (camera === plan ? (plan.top * 2) / plan.zoom : perspective.position.distanceTo(target)) * 0.97),
  );
  site.sun.position.copy(target).add(new T.Vector3(-0.65, 1, 0.44).multiplyScalar(radius * 1.51));
  site.sun.target.position.copy(target);
  Object.assign(site.sun.shadow.camera, {
    left: -radius,
    right: radius,
    bottom: -radius,
    top: radius,
    near: 0.02,
    far: radius * 4.8,
  });
  site.sun.shadow.camera.updateProjectionMatrix();
  site.sun.shadow.normalBias = radius * 0.00049;
  site.sun.shadow.mapSize.set(output ? 4096 : 2048, output ? 4096 : 2048);
  renderer.shadowMap.needsUpdate = true;
}
function preset(id: number) {
  controls?.dispose();
  current = id;
  const v = views[id],
    test = output === 'test';
  const w = output ? (v.span ? (test ? 965 : 2304) : test ? 1056 : 2048) : innerWidth;
  const h = output ? (v.span ? w : Math.round((w * 9) / 16)) : innerHeight;
  renderer.setPixelRatio(output ? 1 : Math.min(devicePixelRatio, 1.75));
  renderer.setSize(w, h);
  camera = v.span ? plan : perspective;
  if (v.span) {
    const half = v.span / 2;
    plan.left = -half * Math.max(w / h, 1);
    plan.right = -plan.left;
    plan.top = half * Math.max(h / w, 1);
    plan.bottom = -plan.top;
  }
  perspective.aspect = w / h;
  camera.position.set(...v.eye);
  camera.zoom = 1;
  camera.lookAt(...v.target);
  camera.updateProjectionMatrix();
  scene.fog = v.span ? null : new T.FogExp2(0xcde2e8, id === 1 || id === 2 ? 0.00064 : 0.003);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...v.target);
  controls.minDistance = 0.55;
  controls.maxDistance = 960;
  controls.maxPolarAngle = Math.PI * 0.498;
  controls.screenSpacePanning = false;
  controls.minPolarAngle = 0;
  if (v.span) controls.maxPolarAngle = Math.PI * 0.495;
  controls.zoomToCursor = true;
  controls.update();
  shadow();
  draw();
  controls.addEventListener('change', draw);
  controls.addEventListener('end', () => {
    shadow();
    draw();
  });
}
if (!output) {
  preset(0);
  addEventListener('resize', () => preset(current));
  addEventListener('keydown', (e) => {
    if (e.key.length === 1 && /[0-9]/.test(e.key)) preset(Number(e.key));
    if (e.key === '-') preset(10);
    if (e.key === '=') preset(11);
    if (e.key === 'Home') preset(0);
  });
  renderer.domElement.addEventListener('dblclick', (e) => {
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2((2 * e.clientX) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight), camera);
    const hit = ray.intersectObjects(site.group.children, true).find((h) => h.object.visible);
    if (!hit) return;
    const delta = hit.point.clone().sub(controls.target);
    controls.target.copy(hit.point);
    camera.position.add(delta);
    controls.update();
    shadow();
    draw();
  });
} else {
  async function render() {
    for (const i of location.hash ? location.hash.slice(1).split(',').map(Number) : views.map((_, i) => i)) {
      preset(i);
      const body = await new Promise<Blob | null>((resolve) =>
        renderer.domElement.toBlob(resolve, 'image/jpeg', 0.97),
      );
      await fetch('/' + i, { method: 'POST', body });
    }
    await fetch('/done');
  }
  render().catch((e) => fetch('/error', { method: 'POST', body: e.stack }));
}
