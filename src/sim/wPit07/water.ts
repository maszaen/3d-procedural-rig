import * as T from 'three';
import { rng } from './kit';
import { crossings } from './plan';

/** Air, ponton, dan arus di bawah jembatan W.Pit 07 sebagai fungsi waktu mutlak. */
export function waterMotion(root: T.Group) {
  type Water = T.ShaderMaterial;
  const random = rng(2032820816), tick: Array<(t: number) => void> = [], clock = { value: 0 };
  const channel = root.getObjectByName('Saluran penghubung 3')!;
  const pontoon = root.getObjectByName('Pompa tambang • ponton')!;
  const base = pontoon.position.y;
  const pumpWater = (root.getObjectByName('Sump') as T.Mesh).material as Water;
  const intake = pontoon.localToWorld(new T.Vector3(2.85, -0.36, 2.17));
  for (const mat of [pumpWater]) {
    mat.uniforms.center = { value: new T.Vector2(intake.x, intake.z) };
    mat.fragmentShader =
      'uniform vec2 center;\n' +
      mat.fragmentShader.replace(
        'gl_FragColor=vec4(col,1.);',
        `
  float rd=length(uv-center);
  float ring=.5+.5*cos(rd*13.-phase*5.6+aNoise(uv)*2.);
  col+=vec3(.19,.16,.115)*pow(ring,5.)*(1.-smoothstep(.22,2.12,rd));
  gl_FragColor=vec4(col,1.);`.replace('aNoise(uv)', 'n(uv*3.)'),
      );
  }
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const m = o.material as Water;
    if (m.uniforms?.phase) {
      tick.push((t) => (m.uniforms.phase.value = t * 0.98));
      m.fragmentShader = m.fragmentShader.replace('m*2.+phase', 'm*2.+vec2(.27,.68)*phase');
    }
    if (m.uniforms?.jetTime) m.uniforms.jetTime = clock;
  });
  // Actual shear streaks drift in the direction of flow under the bridge.
  const { length } = crossings[2];
  channel.children.forEach((o) => {
    if (((o as T.Mesh).material as T.MeshStandardMaterial | undefined)?.color?.getHex() === 0xc4d8cc) o.visible = false;
  });
  const flecks = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({ color: 0xf5f7ea, transparent: true, opacity: 0.81 }),
    156,
  );
  flecks.frustumCulled = false;
  channel.add(flecks);
  const stream = Array.from({ length: 156 }, () => [(random() - 0.5) * 2.24, random(), 0.69 + random(), 0.044 + 0.079 * random()]);
  const e = new T.Object3D();
  return (time: number) => {
    clock.value = time;
    pontoon.position.y = base + 0.012 * Math.sin(time * 2.38);
    pontoon.rotation.z = 0.003 * Math.cos(time * 1.54);
    tick.forEach((f) => f(time));
    stream.forEach(([x, p, s, r], j) => {
      const v = (p + time * s * 0.249) % 1;
      e.position.set(x + 0.028 * Math.sin(7 * v + j), -1.28 - 0.24 * v, (v - 0.5) * length);
      e.scale.set(0.016, 0.006, r * Math.sin(Math.PI * v));
      e.updateMatrix();
      flecks.setMatrixAt(j, e.matrix);
    });
    flecks.instanceMatrix.needsUpdate = true;
  };
}
