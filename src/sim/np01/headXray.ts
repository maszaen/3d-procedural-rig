/**
 * np01/headXray.ts — Kepala transparan di SATU SISI (gaya X-ray): hanya otak di dalamnya yang tampak.
 * Sisi yang menghadap kamera (lokal kepala −x = sisi kanan karakter) memudar ke alpha rendah dengan rim fresnel
 * kebiruan tipis agar siluet kepala tetap terbaca; sisi lain tetap utuh. `uXray` 0..1 = fade-in.
 */
import * as THREE from 'three';

export interface XrayUniforms {
  uXray: { value: number };
  uHeadInv: { value: THREE.Matrix4 };
}

export function makeXray(): XrayUniforms {
  return { uXray: { value: 0 }, uHeadInv: { value: new THREE.Matrix4() } };
}

/** Pasang ke semua material di bawah headGroup (sekali). */
export function applyXray(head: THREE.Object3D, u: XrayUniforms, skip: THREE.Object3D[]) {
  const done = new Set<THREE.Material>();
  head.traverse((o) => {
    if (skip.some((s) => s === o || isDescendant(o, s))) return;
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mt of mats) {
      if (done.has(mt) || (mt.userData as { np01Xray?: boolean }).np01Xray) continue;
      done.add(mt);
      (mt.userData as { np01Xray?: boolean }).np01Xray = true;
      const isOutline = (mt as THREE.MeshBasicMaterial).isMeshBasicMaterial && mt.side === THREE.BackSide;
      const wasTransparent = mt.transparent;
      mt.transparent = true;
      // sisi dalam kepala dirender (dinding rongga gelap & opak) agar ruang tidak tembus saat sisi dekat transparan
      const interior = !isOutline && !wasTransparent;
      if (interior) mt.side = THREE.DoubleSide;
      const prev = mt.onBeforeCompile;
      const prevKey = mt.customProgramCacheKey?.bind(mt);
      mt.onBeforeCompile = (sh, r) => {
        prev?.call(mt, sh, r);
        Object.assign(sh.uniforms, u);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vXrW;\nvarying vec3 vXrN;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvXrW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvXrN = normalize(mat3(modelMatrix) * objectNormal);');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vXrW;\nvarying vec3 vXrN;\nuniform float uXray;\nuniform mat4 uHeadInv;')
          .replace(
            '#include <dithering_fragment>',
            `#include <dithering_fragment>
  if (uXray > 0.001) {
    vec3 hl = (uHeadInv * vec4(vXrW, 1.0)).xyz;
    float sideK = smoothstep(0.035, -0.05, hl.x);
    vec3 V = normalize(cameraPosition - vXrW);
    float fr = pow(1.0 - abs(dot(normalize(vXrN), V)), 3.0);
    float a = mix(1.0, ${isOutline ? '0.0' : '0.05 + 0.4 * fr'}, sideK * uXray);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.7, 0.86, 1.0), sideK * uXray * fr * ${isOutline ? '0.0' : '0.6'});
    gl_FragColor.a *= a;
    ${interior ? 'if (!gl_FrontFacing) { gl_FragColor.rgb *= 0.22; gl_FragColor.a = 1.0; }' : ''}
  } else {
    ${interior ? 'if (!gl_FrontFacing) discard;' : ''}
  }`
          );
      };
      mt.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|np01xray${interior ? 'i' : ''}`;
      mt.needsUpdate = true;
    }
  });
}

function isDescendant(o: THREE.Object3D, root: THREE.Object3D) {
  let p = o.parent;
  while (p) {
    if (p === root) return true;
    p = p.parent;
  }
  return false;
}

/** Perbarui matriks dunia→lokal kepala (tiap frame). */
export function updateXray(u: XrayUniforms, head: THREE.Object3D, amount: number) {
  head.updateMatrixWorld();
  u.uHeadInv.value.copy(head.matrixWorld).invert();
  u.uXray.value = amount;
}
