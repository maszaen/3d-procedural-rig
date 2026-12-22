import { BUILTIN_PACKS, parseRigmoJson, serializeRigmoFile } from '../../src/studio/rigmoFormat';
import {
  WP07_ID,
  crossings,
  X,
  Z,
  endpoints,
  ponds,
  sump,
  links,
  signedDistance,
  views,
  pump,
  pacYaw,
  inlet,
  local,
  gate,
} from '../../src/sim/wPit07/plan';
import { groundUV, ground } from '../../src/sim/wPit07/ground';
import { buildSpecTerrain } from '../../src/sim/customMap';
import { createWorldFromSpec } from '../../src/sim/world';
import { Scene } from 'three';
const assert = {
  ok: (b: boolean) => {
    if (!b) throw new Error('Failed continuity check');
  },
  equal: (a: unknown, b: unknown) => {
    if (a !== b) throw new Error(String(a) + ' !== ' + b);
  },
};
async function check() {
  const site = BUILTIN_PACKS.find((p) => p.id === WP07_ID)!.build();
  const data = serializeRigmoFile(site);
  const project = parseRigmoJson(data);
  assert.equal(project.map.id, WP07_ID);
  assert.equal(project.projects[0].cinematography.cameras.length, views.length - 1);
  assert.equal(project.projects[0].cinematography.cuts.length, 0);
  assert.equal(ponds.length, 8);
  assert.equal(links.length, ponds.length - 1);
  assert.ok(signedDistance(...pump, sump.edge) < 0);
  for (let i = 0; i < links.length; i++) {
    const { up, down, length } = endpoints(i),
      [a, b] = links[i];
    const start = signedDistance(...a, ponds[i].edge),
      end = signedDistance(...b, ponds[i + 1].edge);
    let minDepth = 999;
    for (let j = 0; j <= 96; j++) {
      const f = j / 96;
      const x = up[0] * (1 - f) + down[0] * f,
        z = up[1] * (1 - f) + down[1] * f;
      const height = groundUV(x, z),
        water = ponds[i].level * (1 - f) + ponds[i + 1].level * f;
      minDepth = Math.min(minDepth, water - height);
    }
    console.log('Channel', i + 1, start, end, length, minDepth);
    assert.ok(start < 0 && end < 0 && length > 0.5 && minDepth > 0.12 && ponds[i].level > ponds[i + 1].level);
  }
  const [x, , z] = local(inlet, pacYaw, 3.2, 0, -6.48);
  assert.ok(ground(x, z) < ponds[0].level);
  assert.ok(groundUV(...gate) < ponds[7].level);
  for (const p of site.map.teleports ?? []) console.log(p.label, ground(p.x, p.z));
  const scene = new Scene();
  const terrain = buildSpecTerrain(project.map);
  for (const { mid, deck } of crossings) assert.equal(terrain.heightAt(X(mid[0]), Z(mid[1])), deck);
  const world = createWorldFromSpec(scene, terrain, project.map);
  assert.ok(world.group.name.includes('W.Pit 07'));
  assert.ok(world.walkables.length >= 144);
  let tanks = 0,
    plugs = 0,
    sensor = 0;
  world.group.traverse((o) => {
    if (o.name === 'Tandon PAC') tanks++;
    if (o.name.startsWith('Pipa penutup ')) plugs++;
    if (o.name.startsWith('SPARING •')) sensor++;
  });
  assert.equal(tanks, 2);
  assert.equal(plugs, 9);
  assert.equal(sensor, 1);
  world.dispose(scene);
  await fetch('/pack', { method: 'POST', body: data });
  await fetch('/done');
}
check().catch((e) => fetch('/error', { method: 'POST', body: e.stack }));
