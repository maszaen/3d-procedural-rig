/** Matahari: satu arah untuk cahaya, langit, dan pantulan air, dengan bayangan yang mengikuti kamera. */
import * as T from 'three';

/** Arah menuju matahari. Dibagikan lewat referensi ke semua shader yang membutuhkannya. */
export const sunDirection = new T.Vector3(0.86, 1, 0.54).normalize();

/** Arah ke langit: 0° = −z (utara peta), 90° = +x (timur). */
export function skyDirection(out: T.Vector3, azimuth: number, height: number) {
  const a = T.MathUtils.degToRad(azimuth), h = T.MathUtils.degToRad(T.MathUtils.clamp(height, 1, 90));
  return out.set(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h));
}

/** `closeUp` = fokus kamera sedekat ini atau kurang memakai kotak bayangan selebar sekitar kamera, bukan setajam subjeknya. */
export function createSun(scene: T.Scene, floor: (x: number, z: number, eyeY: number) => number, closeUp = 0) {
  const sun = new T.DirectionalLight();
  const shadow = sun.shadow, sc = shadow.camera;
  sun.name = 'Sun';
  sun.castShadow = true;
  shadow.mapSize.set(4096, 4096);
  Object.assign(sc, { near: 1, far: 940 });
  scene.add(sun, sun.target);
  const right = new T.Vector3(), up = new T.Vector3(), eye = new T.Vector3(), dir = new T.Vector3();
  return {
    light: sun,
    /**
     * Kotak bayangan dipasang di depan kamera yang sedang menggambar, jadi tajam di mana pun kamera berada (juga PiP
     * dan lensa panjang). Gridnya dikunci ke ruang dunia supaya tepi bayangan tidak merayap saat kamera bergerak.
     */
    follow(camera: T.Camera) {
      camera.getWorldPosition(eye);
      camera.getWorldDirection(dir);
      const altitude = Math.max(0, eye.y - floor(eye.x, eye.z, eye.y));
      const aimed = camera.userData.shadowFocus as number | undefined, focus = aimed && aimed > closeUp ? aimed : undefined;
      const reach = focus && camera instanceof T.PerspectiveCamera ? focus * Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * camera.aspect : 0;
      const frameWidth = camera instanceof T.OrthographicCamera ? (camera.right - camera.left) / camera.zoom : 0;
      const radius = focus ? T.MathUtils.clamp(9 + 1.35 * reach, 15, 335) : T.MathUtils.clamp(Math.max(26, 15 + 2.45 * altitude, frameWidth), 26, 335);
      if (sc.right !== radius) {
        sc.left = sc.bottom = -radius;
        sc.right = sc.top = radius;
        sc.updateProjectionMatrix();
      }
      const texel = (2 * radius) / shadow.mapSize.x;
      shadow.normalBias = Math.min(0.066, texel * 1.08);
      shadow.bias = -Math.max(0.000004, (texel * 0.23) / sc.far);
      const aim = sun.target.position.copy(eye).addScaledVector(dir, focus ?? Math.min(0.52 * radius, 32));
      if (!focus) aim.y = floor(aim.x, aim.z, eye.y);
      right.crossVectors(sun.up, sunDirection).normalize();
      up.crossVectors(sunDirection, right);
      for (const axis of [right, up]) {
        const at = aim.dot(axis);
        aim.addScaledVector(axis, Math.round(at / texel) * texel - at);
      }
      sun.position.copy(aim).addScaledVector(sunDirection, 460);
      sun.target.updateMatrixWorld();
      sun.updateMatrixWorld();
    },
    dispose() {
      scene.remove(sun, sun.target);
      sun.dispose();
    },
  };
}
