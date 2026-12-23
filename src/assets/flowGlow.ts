/** Cahaya yang merambat di sepanjang jalur, misalnya arah aliran di dalam pipa. Letaknya dihitung dari waktu film, jadi
 *  aman di-scrub. Tebalnya dijaga tetap terbaca dari jauh. */
import * as THREE from 'three';

export interface FlowGlow {
  mesh: THREE.Mesh;
  /** `front` 0 sampai 1 = ujung cahaya di sepanjang jalur, `strength` 0 = mati. `sec` menggerakkan denyutnya. */
  set(sec: number, front: number, strength: number): void;
  dispose(): void;
}

export function flowGlow(path: THREE.Curve<THREE.Vector3>, { radius = 0.81, segments = 770 } = {}): FlowGlow {
  const uniforms = { front: { value: 0 }, strength: { value: 0 }, time: { value: 0 }, radius: { value: radius } };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
      uniform float radius; varying vec2 v; varying float lit;
      void main() {
        v = uv;
        vec3 eye = (modelViewMatrix * vec4(position, 1.)).xyz;
        vec3 n = normalize(normalMatrix * normal);
        float width = mix(.30, 1.06, smoothstep(15., 135., length(eye)));
        lit = .56 + .44 * max(0., dot(n, normalize(-eye)));
        gl_Position = projectionMatrix * vec4(eye + n * (width - radius), 1.);
      }`,
    fragmentShader: `
      varying vec2 v; varying float lit; uniform float front, time, strength;
      void main() {
        float packet = fract(v.x * 10. - time * 1.85);
        float head = smoothstep(0., .94, packet);
        float gate = 1. - smoothstep(front - .015, front, v.x);
        float glint = exp(-pow(abs((v.x - front + .014) * 75.), 2.));
        float opacity = gate * strength * (.69 + head * .31);
        vec3 col = mix(vec3(.001, .16, 1.), vec3(.08, .92, 1.), pow(head, 4.));
        gl_FragColor = vec4(mix(col * lit, vec3(.63, 1., 1.), glint), opacity);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(path, segments, radius, 14), material);
  mesh.name = 'Cahaya aliran';
  mesh.visible = false;
  mesh.raycast = () => {};
  return {
    mesh,
    set(sec, front, strength) {
      mesh.visible = strength > 0;
      uniforms.time.value = sec;
      uniforms.front.value = front;
      uniforms.strength.value = strength;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
