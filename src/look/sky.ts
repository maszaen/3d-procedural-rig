/**
 * Langit untuk semua map: foto awan 8K, foto cerah, gradasi, atau malam berbintang. Matahari di foto digeser ke arah
 * matahari scene, jadi bayangan, langit, dan pantulan air selalu cocok.
 */
import * as T from 'three';
import { sunDirection } from './sun';
import type { LookValues } from './params';

/**
 * Foto equirectangular. `sun` = letak matahari di foto [u, v], `gain` = terang foto,
 * `far` = warna cakrawala dibanding warna kabut, supaya tepi medan menyatu dengan langit.
 */
const PHOTOS = {
  // Sunflowers (Pure Sky), Sergej Majboroda dan Jarod Guest, Poly Haven, CC0.
  awan: { url: '/sky/wp07-sunflowers-8k.jpg', sun: [4940 / 8192, 1044 / 4096], gain: [1.27, 1.3, 1.36], far: [1.29848, 1.25668, 1.19713] },
  // Kloofendal 43d Clear (Pure Sky), Poly Haven, CC0. Cakram mataharinya dihapus, tinggal pendarnya.
  cerah: { url: '/sky/sky_day_4k.jpg', sun: [0.5723, 0.3398], gain: [1, 1, 1], far: [1, 1, 1] },
} as const;

/** `skyLight(arah)`: warna langit linear. Dipakai kubah langit dan pantulan air. */
export const skyShader = /* glsl */ `
  uniform sampler2D skyPhoto;
  uniform float skyReady, skyMode, skyTurn, skySlope, skyPower, skyMist;
  uniform vec3 skyTint, skyAir, skySun, skyGlow, skyGain, skyFar;
  float skyHash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  vec3 skyStars(vec3 d) {
    vec3 q = d * 210., id = floor(q), f = fract(q) - .5;
    float r = skyHash(id), s = step(.9925, r) * smoothstep(.34, .02, length(f + .3 * (vec3(skyHash(id + 7.), skyHash(id + 13.), skyHash(id + 19.)) - .5)));
    return vec3(.8, .88, 1.) * s * (.35 + 1.9 * fract(r * 711.));
  }
  vec3 skyLight(vec3 dir) {
    float cosSun = clamp(dot(dir, skySun), 0., 1.);
    vec3 sky = skyAir, paint = skyTint * skyPower;
    if (skyMode < .5) {
      float lon = atan(dir.z, dir.x) * .159154943 + skyTurn;
      float lat = atan(dir.y * skySlope, length(dir.xz));
      // Foto hanya berisi langit: di bawah cakrawala pakai warna udara.
      vec2 uv = vec2(lon, .5 + max(0., lat) * .318309886);
      vec2 dx = dFdx(uv), dy = dFdy(uv);
      dx.x -= floor(dx.x + .5);
      dy.x -= floor(dy.x + .5);
      vec3 far = skyAir * skyFar;
      float lift = (.33 + .67 * smoothstep(-.045, .097, lat)) * smoothstep(-.1, -.03, lat);
      sky = mix(far, textureGrad(skyPhoto, uv, dx, dy).rgb * skyGain * paint, lift);
      sky += skyGlow * vec3(1., 1.07396, 1.09827) * (2.15 * pow(cosSun, 4400.) + 6. * smoothstep(.999976, .999993, cosSun)) * skyPower;
      sky = mix(far, sky, skyReady);
    } else if (skyMode < 1.5) {
      float h = pow(clamp(dir.y, 0., 1.), .55);
      vec3 zenith = vec3(.10, .26, .56);
      sky = mix(skyAir * 1.12, mix(zenith, zenith * 1.4, 1. - h) * paint, smoothstep(0., .75, h) * .9);
      float low = pow(1. - clamp(dir.y, 0., 1.), 5.);
      sky += skyGlow * (.55 * pow(cosSun, 6.) * (.35 + .65 * low) + 1.2 * pow(cosSun, 64.) + 2.4 * pow(cosSun, 2600.) + 9. * smoothstep(.99996, .99999, cosSun));
    } else if (skyMode < 2.5) {
      float h = clamp(dir.y, 0., 1.);
      sky = mix(skyAir * 1.1 + vec3(.012, .02, .036), vec3(.004, .008, .02) * paint, pow(h, .5));
      sky += skyStars(dir) * smoothstep(.02, .22, h) * paint;
      sky += skyGlow * (.09 * pow(cosSun, 18.) + .35 * pow(cosSun, 900.) + 5.5 * smoothstep(.99985, .99991, cosSun));
    }
    // Udara tebal menelan langit sampai agak tinggi, jadi gunung tidak lebih terang dari langit di belakangnya.
    if (skyMist > 0.) sky = mix(skyAir, sky, smoothstep(0., skyMist, dir.y));
    return sky;
  }
`;

export function createSky(scene: T.Scene) {
  const loader = new T.TextureLoader(), photos = new Map<string, T.Texture>();
  const uniforms = {
    skyPhoto: { value: null as T.Texture | null },
    skyReady: { value: 0 }, skyMode: { value: 0 }, skyTurn: { value: 0 }, skySlope: { value: 1 }, skyPower: { value: 1 }, skyMist: { value: 0 },
    skyTint: { value: new T.Color(1, 1, 1) }, skyAir: { value: new T.Color() }, skySun: { value: sunDirection }, skyGlow: { value: new T.Color() },
    skyGain: { value: new T.Vector3(1, 1, 1) }, skyFar: { value: new T.Vector3(1, 1, 1) },
  };
  const cover = { wet: { value: 0 }, wetColor: { value: new T.Color() } };
  const material = new T.ShaderMaterial({
    uniforms: { ...uniforms, ...cover },
    depthWrite: false,
    depthTest: false,
    vertexShader: `
      varying vec3 ray;
      void main() {
        vec2 lens = vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
        vec2 sensor = position.xy + projectionMatrix[2].xy;
        ray = vec3(sensor / lens, -1.) * mat3(viewMatrix);
        gl_Position = vec4(position.xy, .5, 1.);
      }`,
    fragmentShader: `
      ${skyShader}
      varying vec3 ray;
      uniform float wet;
      uniform vec3 wetColor;
      void main() {
        gl_FragColor = vec4(mix(skyLight(normalize(ray)), wetColor, wet), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  dome.name = 'Sky';
  dome.frustumCulled = false;
  dome.renderOrder = -10000;
  dome.raycast = () => {};
  dome.visible = false;
  scene.add(dome);
  /** Warna polos di balik kubah, dan satu-satunya langit untuk pilihan `polos`. */
  const backdrop = new T.Color();
  let on = false, photo = '', gone = false;
  let ready = Promise.resolve();
  const usePhoto = (id: keyof typeof PHOTOS, turn: number) => {
    const { url, sun: [u, v], gain, far } = PHOTOS[id];
    uniforms.skyTurn.value = u - Math.atan2(sunDirection.z, sunDirection.x) / (2 * Math.PI) + turn / 360;
    uniforms.skySlope.value = T.MathUtils.clamp((Math.tan((0.5 - v) * Math.PI) * Math.hypot(sunDirection.x, sunDirection.z)) / Math.max(0.02, sunDirection.y), 0.35, 3);
    uniforms.skyGain.value.fromArray(gain);
    uniforms.skyFar.value.fromArray(far);
    if (photo === id) return;
    photo = id;
    const show = (map: T.Texture) => {
      uniforms.skyPhoto.value = map;
      uniforms.skyReady.value = 1;
    };
    const known = photos.get(id);
    if (known) return show(known);
    uniforms.skyReady.value = 0;
    ready = loader.loadAsync(url).then((map) => {
      map.colorSpace = T.SRGBColorSpace;
      map.wrapS = T.RepeatWrapping;
      map.mapping = T.EquirectangularReflectionMapping;
      if (gone) return map.dispose();
      photos.set(id, map);
      if (photo === id) show(map);
    }, (error) => console.warn('The sky photo could not be loaded', url, error));
  };
  return {
    uniforms,
    backdrop,
    get ready() { return ready; },
    /** Foto langit yang sedang dipakai, untuk pantulan material. */
    get photo() { return uniforms.skyReady.value ? uniforms.skyPhoto.value : null; },
    /** Kamera di bawah air atau di dalam jaringan: langit tertutup warna di sekitarnya. */
    cover(amount: number, color?: T.Color) {
      cover.wet.value = amount;
      if (color) cover.wetColor.value.copy(color);
    },
    apply(v: LookValues, needPhoto: boolean) {
      on = v.sky !== 'polos';
      if (v.sky === 'awan' || v.sky === 'cerah') usePhoto(v.sky, v.skyTurn);
      else if (needPhoto) usePhoto('cerah', v.skyTurn);
      uniforms.skyMode.value = { cerah: 0, awan: 0, gradasi: 1, malam: 2, polos: 3 }[v.sky];
      uniforms.skyPower.value = v.skyPower;
      uniforms.skyMist.value = 1.2 * Math.max(0, 1 - v.view / 1000);
      uniforms.skyTint.value.set(v.skyTint);
      uniforms.skyAir.value.set(v.airColor);
      uniforms.skyGlow.value.set(v.sunColor);
      backdrop.copy(uniforms.skyAir.value).multiply(uniforms.skyTint.value).multiplyScalar(v.skyPower);
    },
    /** Dipanggil sesaat sebelum menggambar. */
    show(visible: boolean) {
      dome.visible = visible && (on || cover.wet.value > 0);
    },
    dispose() {
      gone = true;
      dome.removeFromParent();
      dome.geometry.dispose();
      material.dispose();
      photos.forEach((p) => p.dispose());
    },
  };
}
export type Sky = ReturnType<typeof createSky>;
