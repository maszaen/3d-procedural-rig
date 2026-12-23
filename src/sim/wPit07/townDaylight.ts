/**
 * Tampilan film W.Pit 07 di peta kota: matahari dan bayangannya, langit 8K, kabut udara, lampu pengisi, air yang
 * memantulkan langit, dan material bertekstur tanpa garis tinta. Dipasang lewat `look: 'wp07'` di RigmoMapSpec.
 */
import * as T from 'three';
import type { Terrain } from '../terrain';
import type { World } from '../world';
import { SUN_DIRECTION, filmDaylight } from './daylight';
import { filmSky, skyShader } from './sky';

/** Kilap bahan peta. Sisanya kayu, tanah, dan plester yang kusam. */
const FINISH: Record<string, { roughness: number; metalness?: number }> = {
  rail: { roughness: 0.42, metalness: 0.34 },
  metal: { roughness: 0.58, metalness: 0.22 },
  roofTin: { roughness: 0.5, metalness: 0.2 },
  brass: { roughness: 0.4, metalness: 0.3 },
  glass: { roughness: 0.16 },
  bottle: { roughness: 0.24 },
  stone: { roughness: 0.93 },
};

function solid(toon: T.MeshToonMaterial) {
  const m = new T.MeshStandardMaterial({
    name: toon.name,
    color: toon.color,
    map: toon.map,
    alphaMap: toon.alphaMap,
    vertexColors: toon.vertexColors,
    side: toon.side,
    transparent: toon.transparent,
    opacity: toon.opacity,
    alphaTest: toon.alphaTest,
    depthWrite: toon.depthWrite,
    polygonOffset: toon.polygonOffset,
    polygonOffsetFactor: toon.polygonOffsetFactor,
    polygonOffsetUnits: toon.polygonOffsetUnits,
    emissive: toon.emissive,
    emissiveIntensity: toon.emissiveIntensity,
    ...(FINISH[toon.name] ?? { roughness: 0.9 }),
  });
  m.onBeforeCompile = toon.onBeforeCompile;
  m.customProgramCacheKey = toon.customProgramCacheKey;
  return m;
}

/** Pantulan langit dan kilau matahari di atas warna air bawaan peta (buih dan arusnya tetap). */
function glaze(water: T.MeshStandardMaterial, sky: ReturnType<typeof filmSky>, clock: T.IUniform<number>) {
  if (water.userData.glazed) return;
  water.userData.glazed = true;
  water.roughness = 0.62;
  water.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sky.uniforms, { wpClock: clock, wpSun: { value: SUN_DIRECTION } });
    shader.vertexShader = 'varying vec3 wpAt;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n  wpAt = (modelMatrix * vec4(position, 1.)).xyz;',
    );
    shader.fragmentShader = `${skyShader}
      varying vec3 wpAt; uniform float wpClock; uniform vec3 wpSun;
      float wpHash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
      float wpNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(wpHash(i),wpHash(i+vec2(1.,0.)),f.x),mix(wpHash(i+vec2(0.,1.)),wpHash(i+1.),f.x),f.y);}
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 wpFace = inverseTransformDirection(normal, viewMatrix);
      // Hanya muka air yang rebah. Air terjun tetap buih.
      float wpFlat = smoothstep(.55, .93, abs(wpFace.y));
      if (wpFlat > 0.) {
        vec3 wpEye = normalize(cameraPosition - wpAt);
        vec2 wpDrift = vec2(wpClock * .36, -wpClock * .24);
        vec2 wpWave = vec2(wpNoise(wpAt.xz * vec2(1.2, 3.3) + wpDrift),
          wpNoise(mat2(.8, .56, -.56, .8) * wpAt.xz * vec2(3.6, 1.1) - wpDrift)) - .5;
        vec3 wpUp = normalize(vec3(wpWave.x * .29, 1., wpWave.y * .19));
        vec3 wpBounce = reflect(-wpEye, wpUp);
        wpBounce.y = abs(wpBounce.y);
        float wpFresnel = .028 + .82 * pow(1. - clamp(dot(wpEye, wpUp), 0., 1.), 4.);
        float wpGlint = pow(max(dot(wpBounce, wpSun), 0.), 260.);
        vec3 wpSkyLight = daylightSky(wpBounce, wpSun);
        outgoingLight = mix(outgoingLight, wpSkyLight, clamp(wpFresnel + .05, 0., .9) * wpFlat);
        outgoingLight += vec3(1., .95, .78) * wpGlint * 1.46 * wpFlat;
      }
      #include <opaque_fragment>`);
  };
  water.customProgramCacheKey = () => 'wp07-water';
}

export function daylightTown(scene: T.Scene, world: World, terrain: Terrain) {
  const swaps = new Map<T.Material, T.MeshStandardMaterial>();
  const ink: T.LineSegments[] = [];
  world.group.traverse((o) => {
    if (o instanceof T.LineSegments) ink.push(o);
    if (!(o instanceof T.Mesh)) return;
    const swap = (m: T.Material) => {
      if (!(m instanceof T.MeshToonMaterial)) return m;
      if (!swaps.has(m)) swaps.set(m, solid(m));
      return swaps.get(m)!;
    };
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
  });
  for (const line of ink) {
    line.removeFromParent();
    line.geometry.dispose();
  }

  const { sun, hemi, rim } = world;
  let day = true;
  const floor = (x: number, z: number, eyeY: number) => {
    const y = terrain.heightAt(x, z, eyeY);
    // Kamera di sekitar jembatan memotret orang di atas dek, bukan dasar ngarai.
    return eyeY > -6 ? Math.max(-1.5, y) : y;
  };
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { near: 1, far: 940 });
  const release = filmDaylight(scene, sun, { floor, tele: true, active: () => day });
  const sky = filmSky(scene);
  const clock = { value: 0 };
  const waters = new Set<T.Material>();
  world.group.traverse((o) => {
    if (o instanceof T.Mesh) for (const m of [o.material].flat()) if (m.name === 'water') waters.add(m);
  });
  for (const m of waters) if (m instanceof T.MeshStandardMaterial) glaze(m, sky, clock);

  const background = new T.Color(0xcde2e8);
  const air = new T.FogExp2(0xb5c9d6, 0.001);
  const eye = new T.Vector3(), none = new T.Color();
  const before = scene.onBeforeRender;
  scene.onBeforeRender = function (...args) {
    before.apply(this, args);
    if (!day) return;
    args[2].getWorldPosition(eye);
    air.density = 0.001 / Math.hypot(1, Math.max(0, eye.y - 60) / 126);
    sky.update(0, none);
  };

  const theme = world.setTheme;
  world.setTheme = (s, renderer, next) => {
    theme(s, renderer, next);
    for (const [toon, m] of swaps) {
      // Tema mengubah material asal peta (warna air, kaca menyala). Ikutkan ke penggantinya.
      if (!(toon instanceof T.MeshToonMaterial)) continue;
      m.color.copy(toon.color);
      m.emissive.copy(toon.emissive);
      m.emissiveIntensity = toon.emissiveIntensity;
    }
    day = next !== 'dark';
    if (!day) {
      sky.update(1, none);
      return;
    }
    s.background = background;
    s.fog = air;
    renderer.setClearColor(background);
    sun.color.setHex(0xffefda);
    sun.intensity = 3.32;
    hemi.color.setHex(0xf6fbff);
    hemi.groundColor.setHex(0xe3c7a4);
    hemi.intensity = 1.43;
    rim.color.setHex(0xc4e3ff);
    rim.intensity = 0.46;
    rim.position.set(100, 72, -110);
  };
  const tick = world.updateDynamic;
  world.updateDynamic = (time, renderTime) => {
    clock.value = time;
    tick?.(time, renderTime);
  };
  const dispose = world.dispose;
  world.dispose = (s) => {
    scene.onBeforeRender = before;
    release();
    sky.dispose();
    if (s.fog === air) s.fog = null;
    if (s.background === background) s.background = null;
    for (const toon of swaps.keys()) toon.dispose();
    dispose(s);
  };
  world.ready = sky.ready;
  return world;
}
