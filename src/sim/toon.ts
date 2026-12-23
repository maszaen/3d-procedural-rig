import * as THREE from 'three';

/** Tiga tingkat terang untuk material kartun: bayangan, tengah, terang. */
export function toonGradient(): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([168, 174, 186, 255, 228, 232, 240, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}
