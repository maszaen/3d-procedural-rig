/** Memasang look ke dunia 3D: lampu, langit, kabut, permukaan, dan pantulan. Satu per map yang dimuat. */
import * as T from 'three';
import type { Terrain } from '../sim/terrain';
import { characterFill } from '../sim/toon';
import type { World } from '../sim/world';
import type { LookValues } from './params';
import { createSky, type Sky } from './sky';
import { createSun, skyDirection, sunDirection } from './sun';
import { createSurface } from './surface';

/** Yang boleh dipakai sebuah map: air W.Pit 07 memantulkan langit, ruang NP01 mematikan matahari. */
export interface LookLink {
  renderer: T.WebGLRenderer;
  sky: Sky;
  sun: T.DirectionalLight;
  hemi: T.HemisphereLight;
  rim: T.DirectionalLight;
  airColor: T.Color;
  /** Kerapatan kabut untuk mata pada ketinggian y. */
  airAt: (y: number) => number;
  /** Kabut dan pantulan khusus selama kamera berada di dalam air atau ruangan. null = ikut look. */
  fog: T.FogExp2 | null;
  environment: T.Texture | null;
}

/** Kerapatan FogExp2 supaya benda di `view` meter tinggal 5% kelihatan. */
const density = (view: number) => 1.73 / Math.max(1, view);

export function createLook(renderer: T.WebGLRenderer, scene: T.Scene, world: World, terrain: Terrain) {
  const hemi = new T.HemisphereLight(), rim = new T.DirectionalLight();
  hemi.position.set(0, 60, 0);
  scene.add(hemi, rim);
  const sun = createSun(scene, world.floor ?? ((x, z, eyeY) => terrain.heightAt(x, z, Math.max(0, eyeY))), world.closeUp);
  const sky = createSky(scene);
  const surface = createSurface(world.group, sky);
  const even = new T.FogExp2(0xffffff, 0.001), far = new T.Fog(0xffffff);
  const eye = new T.Vector3();
  let map = world.light(false), night = false, view = 1730, from = 0, applied = '';
  /** Dari ketinggian, garis pandang melewati lebih sedikit udara berdebu. */
  const thin = (y: number) => Math.hypot(1, Math.max(0, y - 60) / 126);
  const link: LookLink = {
    renderer, sky, sun: sun.light, hemi, rim, airColor: even.color, airAt: (y) => density(view) / thin(y), fog: null, environment: null,
  };

  const previous = scene.onBeforeRender;
  scene.onBeforeRender = function (...args) {
    previous.apply(this, args);
    const camera = args[2], plain = !!scene.overrideMaterial;
    // Tinggi gambar yang sedang dibuat. Pohon memilih tingkat rincinya dari sini.
    camera.userData.pixelsHigh = (args[3] as unknown as T.WebGLRenderTarget | null)?.height ?? args[0].domElement.height;
    sky.show(!plain);
    if (!plain) {
      camera.getWorldPosition(eye);
      const k = thin(eye.y);
      even.density = density(view) / k;
      far.near = from * k;
      far.far = Math.max(from + 1, view) * k;
      scene.fog = link.fog ?? (from > 0 ? far : even);
      scene.background = sky.backdrop;
      scene.environment = link.environment ?? (world.reflectsSky ? sky.photo : null);
      scene.environmentRotation.y = -2 * Math.PI * (sky.uniforms.skyTurn.value - 0.5);
    }
    if (!scene.userData.keepSun) sun.follow(camera);
  };
  world.bindLook?.(link);

  return {
    sky,
    surface,
    sun: sun.light,
    /** Cahaya asli map untuk siang atau malam yang sedang dipakai. */
    get map(): Partial<LookValues> { return map; },
    get ready() { return Promise.all([world.ready, sky.ready]).then(() => undefined); },
    /** Lampu bangunan menyala atau padam. Material asal map sudah berganti sebelum ini dipanggil. */
    setNight(on: boolean) {
      night = on;
      map = { ...world.light(night), ...(!surface.available && { surface: 'realistis' as const }) };
      surface.sync();
      applied = '';
    },
    apply(v: LookValues) {
      const next = JSON.stringify(v);
      if (next === applied) return;
      applied = next;
      skyDirection(sunDirection, v.sunAzimuth, v.sunHeight);
      sun.light.intensity = v.sunPower;
      sun.light.color.set(v.sunColor);
      sun.light.shadow.radius = v.shadowSoft;
      sun.light.shadow.intensity = v.shadow;
      hemi.intensity = v.ambient;
      hemi.color.set(v.ambientSky);
      hemi.groundColor.set(v.ambientGround);
      rim.intensity = v.rim;
      rim.color.set(v.rimColor);
      skyDirection(rim.position, v.sunAzimuth + v.rimTurn, v.rimHeight);
      surface.set(v.surface);
      surface.mirror.value = v.reflect;
      characterFill.value = v.charFill;
      even.color.set(v.airColor);
      far.color.copy(even.color);
      view = v.view;
      from = v.fogFrom;
      sky.apply(v, !!world.reflectsSky);
    },
    /** Jam air. */
    tick(time: number) {
      surface.clock.value = time;
    },
    dispose() {
      scene.onBeforeRender = previous;
      sun.dispose();
      scene.remove(hemi, rim);
      surface.dispose();
      sky.dispose();
      scene.fog = scene.background = scene.environment = null;
    },
  };
}
export type Look = ReturnType<typeof createLook>;
