import { evaluateActiveShot } from '/src/studio/cameraEval.ts';
import { inspectMotion } from '/src/studio/acting/inspect.ts';
import { RopeMesh } from '/src/assets/rope.ts';

const encoder = new TextEncoder(),
  cache = new WeakMap();
async function digest(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('');
}
function buffer(a) {
  if (!a) return null;
  const data = a.data ?? a;
  let memo = cache.get(data);
  if (!memo || memo.version !== data.version) {
    memo = { version: data.version, hash: digest(data.array) };
    cache.set(data, memo);
  }
  return memo.hash;
}
function material(m) {
  return [m.type, m.color, m.opacity, m.emissive, m.side, m.visible, m.transparent, m.wireframe, m.map?.image?.src];
}

export function review({ stage, actors, set, cast, scene, cam, renderer, canvas, cin, fast }) {
  const width = fast ? 320 : 640;
  renderer.setSize(width, (width * 9) / 16, false);
  function pose(f) {
    set.update(f / 24, cast);
    const c = evaluateActiveShot(cin, f);
    if (!['point', 'rotation'].includes(c.aimMode) || c.projection !== 'perspective')
      throw Error('Motion preview requires a perspective point or rotation camera.');
    cam.fov = c.fov;
    cam.aspect = c.aspectNumeric;
    cam.updateProjectionMatrix();
    cam.position.set(...c.eye);
    cam.lookAt(...c.target);
    cam.rotateZ((c.roll * Math.PI) / 180);
    return c;
  }
  async function scan({ from, to, contacts }) {
    const inspector = inspectMotion(contacts),
      frames = [];
    for (let f = from; f <= to; f++) {
      const camera = pose(f),
        people = new Map(Object.entries(stage.people).filter(([id]) => actors.get(id)?.view.group.visible));
      inspector.sample(f, stage.show.script(f), people);
      scene.updateMatrixWorld(true);
      const state = [camera, Array.from(people, ([id, h]) => [id, h.params, h.handQ])],
        hashes = [];
      scene.traverseVisible((o) => {
        const length = RopeMesh.lengths.get(o);
        if (length != null) inspector.rope(o, f, length);
        if (o.isLight) state.push([o.type, o.matrixWorld.elements, o.color, o.intensity, o.target?.matrixWorld.elements]);
        const g = o.geometry;
        if (!g) return;
        state.push([
          o.matrixWorld.elements,
          g.drawRange,
          g.groups,
          o.count,
          o.morphTargetInfluences,
          o.skeleton?.bones.map((b) => b.matrixWorld.elements),
          [o.material].flat().map(material),
        ]);
        for (const [name, a] of Object.entries({
          ...g.attributes,
          index: g.index,
          instanceMatrix: o.instanceMatrix,
          instanceColor: o.instanceColor,
        })) {
          if (!a) continue;
          state.push([name, a.itemSize, a.normalized, a.offset, a.data?.stride]);
          hashes.push(buffer(a));
        }
        for (const list of Object.values(g.morphAttributes)) for (const a of list) hashes.push(buffer(a));
      });
      state.push(await Promise.all(hashes));
      frames.push(await digest(encoder.encode(JSON.stringify(state))));
    }
    return { frames, peaks: inspector.peaks, distances: inspector.distances };
  }
  function render(frames) {
    if (frames.length > 12) throw Error('Oversized render batch');
    return frames.map((f) => {
      pose(f);
      renderer.render(scene, cam);
      const url = canvas.toDataURL('image/jpeg', 0.94);
      if (renderer.getContext().isContextLost() || !url.startsWith('data:image/jpeg;')) throw Error('WebGL lost at ' + f);
      return url.split(',')[1];
    });
  }
  return { scan, render };
}
