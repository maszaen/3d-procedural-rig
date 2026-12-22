import * as T from 'three';
import { rng } from '../../../src/sim/wPit07/kit';
import { crossings, ponds } from '../../../src/sim/wPit07/plan';
import { fps } from './time.json';
export function motion(site, continuous = false) {
  const root = site.group,
    // Preserve the channel pattern independently of the mixer particles.
    random = rng(2032820816),
    tick = [],
    clock = { value: 0 };
  const line = root.getObjectByName('Sistem pengolahan air').userData.wpFlowPath;
  const channel = root.getObjectByName('Saluran penghubung 3');
  const pontoon = root.getObjectByName('Pompa tambang • ponton');
  const base = pontoon.position.y;
  // The plan lists the water surfaces in downstream order, from the PAC inlet to the gate.
  const pondLights = continuous
    ? ponds.map(({ name }) => root.getObjectByName(name).material.uniforms.highlight)
    : [];
  const sweepStart = 284 / fps;
  const e = new T.Object3D();
  const halo = new T.Mesh(
    new T.TubeGeometry(line, 770, 0.81, 14),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { front: { value: 0 }, strength: { value: 1 }, time: clock },
      vertexShader: `varying vec2 v; varying float lit;
      void main(){
        v=uv;
        vec3 eye=(modelViewMatrix*vec4(position,1.)).xyz;
        vec3 n=normalize(normalMatrix*normal);
        float width=mix(.30,1.06,smoothstep(15.,135.,length(eye)));
        lit=.56+.44*max(0.,dot(n,normalize(-eye)));
        gl_Position=projectionMatrix*vec4(eye+n*(width-.81),1.);
      }`,
      fragmentShader: `varying vec2 v;varying float lit;uniform float front,time,strength;
   void main(){
    float packet=fract(v.x*10.-time*1.85);
    float head=smoothstep(0.,.94,packet);
    float gate=1.-smoothstep(front-.015,front,v.x);
    float glint=exp(-pow(abs((v.x-front+.014)*75.),2.));
    float opacity=gate*strength*(.69+head*.31);
    vec3 col=mix(vec3(.001,.16,1.),vec3(.08,.92,1.),pow(head,4.));
    gl_FragColor=vec4(mix(col*lit,vec3(.63,1.,1.),glint),opacity);
    #include <colorspace_fragment>
   }`,
    }),
  );
  // Rigmo partitions long static meshes. Keep this animated tube and its uniforms together.
  halo.userData.noChunk = true;
  root.add(halo);
  const pumpWater = root.getObjectByName('Sump').material;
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
    if (!o.isMesh) return;
    const m = o.material;
    if (m.uniforms?.phase) {
      tick.push((t) => (m.uniforms.phase.value = t * 0.98));
      m.fragmentShader = m.fragmentShader.replace('m*2.+phase', 'm*2.+vec2(.27,.68)*phase');
    }
    if (m.uniforms?.jetTime) m.uniforms.jetTime = clock;
  });
  // Actual shear streaks drift in the direction of flow under the bridge.
  const waterway = crossings[2],
    length = waterway.length;
  channel.children.forEach((o) => {
    if (o.material?.color?.getHex() === 0xc4d8cc) o.visible = false;
  });
  const flecks = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({ color: 0xf5f7ea, transparent: true, opacity: 0.81 }),
    156,
  );
  channel.add(flecks);
  const stream = Array.from({ length: 156 }, () => [
    (random() - 0.5) * 2.24,
    random(),
    0.69 + random(),
    0.044 + 0.079 * random(),
  ]);
  flecks.frustumCulled = false;
  return (time, i, u) => {
    clock.value = time;
    // Distance along the pipe, aligned with the pan and the lift to the ponds.
    const frame = time * fps;
    const pulse = T.MathUtils.smoothstep(frame, 180, 195) * (1 - T.MathUtils.smoothstep(frame, 283, 299));
    halo.visible = continuous ? pulse > 0 : i === 2;
    halo.material.uniforms.strength.value = continuous ? pulse : 1;
    halo.material.uniforms.front.value = continuous
      ? .012 + 1.025 * T.MathUtils.smootherstep(frame, 187, 299) : 0.06 + u * 1.09;
    // Sample from absolute film time. 100 ms is 2.4 frames, so rounding each delay drifts.
    pondLights.forEach((light, index) => {
      const age = time - sweepStart - index * 0.1;
      light.value = age > 0 && age < 0.2 ? 0.9 * Math.sin(Math.PI * age / 0.2) ** 2 : 0;
    });
    pontoon.position.y = base + 0.012 * Math.sin(time * 2.38);
    pontoon.rotation.z = 0.003 * Math.cos(time * 1.54);
    tick.forEach((f) => f(time));
    if (continuous || i === 8) {
      for (let j = 0; j < stream.length; j++) {
        const [x, p, s, r] = stream[j],
          v = (p + time * s * 0.249) % 1,
          z = (v - 0.5) * length;
        e.position.set(x + 0.028 * Math.sin(7 * v + j), -1.31 - 0.24 * v + 0.03, z);
        e.scale.set(0.016, 0.006, r * Math.sin(Math.PI * v));
        e.updateMatrix();
        flecks.setMatrixAt(j, e.matrix);
      }
      flecks.instanceMatrix.needsUpdate = true;
    }
  };
}
