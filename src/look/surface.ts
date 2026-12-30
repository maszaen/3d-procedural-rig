/** Gaya permukaan map: kartun bergaris tinta, atau realistis (material halus, tanpa garis, air memantulkan langit). */
import * as T from 'three';
import type { LookValues } from './params';
import { skyShader, type Sky } from './sky';

/** Kilap bahan map menurut nama materialnya. Sisanya kusam: kayu, tanah, plester. */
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
    name: toon.name, color: toon.color, map: toon.map, alphaMap: toon.alphaMap, vertexColors: toon.vertexColors,
    side: toon.side, transparent: toon.transparent, opacity: toon.opacity, alphaTest: toon.alphaTest, depthWrite: toon.depthWrite,
    polygonOffset: toon.polygonOffset, polygonOffsetFactor: toon.polygonOffsetFactor, polygonOffsetUnits: toon.polygonOffsetUnits,
    emissive: toon.emissive, emissiveIntensity: toon.emissiveIntensity,
    ...(FINISH[toon.name] ?? { roughness: 0.9 }),
  });
  m.onBeforeCompile = toon.onBeforeCompile;
  m.customProgramCacheKey = toon.customProgramCacheKey;
  return m;
}

/** Pantulan langit dan kilau matahari di atas warna air bawaan map (buih dan arusnya tetap). `river` = air mengalir: riaknya lebih
 *  halus di dekat mata, dan warna airnya sendiri lebih banyak tersisa. */
function glaze(water: T.MeshStandardMaterial, sky: Sky, clock: T.IUniform<number>, mirror: T.IUniform<number>, river = false) {
  water.roughness = 0.62;
  water.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sky.uniforms, { lookClock: clock, lookMirror: mirror });
    shader.vertexShader = 'varying vec3 lookAt3;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n  lookAt3 = (modelMatrix * vec4(position, 1.)).xyz;');
    shader.fragmentShader = `${skyShader}
      varying vec3 lookAt3; uniform float lookClock, lookMirror;
      float lkHash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
      float lkNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(lkHash(i),lkHash(i+vec2(1.,0.)),f.x),mix(lkHash(i+vec2(0.,1.)),lkHash(i+1.),f.x),f.y);}
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 lkFace = inverseTransformDirection(normal, viewMatrix);
      // Hanya muka air yang rebah. Air terjun tetap buih.
      float lkFlat = smoothstep(.55, .93, abs(lkFace.y));
      if (lkFlat > 0.) {
        vec3 lkEye = normalize(cameraPosition - lookAt3);
        vec2 lkDrift = vec2(lookClock * .36, -lookClock * .24);
        vec2 lkWave = vec2(lkNoise(lookAt3.xz * vec2(1.2, 3.3) + lkDrift),
          lkNoise(mat2(.8, .56, -.56, .8) * lookAt3.xz * vec2(3.6, 1.1) - lkDrift)) - .5;
        ${river ? `float lkNear = exp(-length(cameraPosition - lookAt3) / 34.);
        vec2 lkFine = vec2(lkNoise(lookAt3.xz * vec2(4.3, 7.9) + lkDrift * 2.7), lkNoise(mat2(.6, -.8, .8, .6) * lookAt3.xz * vec2(9.7, 5.2) - lkDrift * 3.1)) - .5;
        lkWave = lkWave * mix(1., .42, lkNear) + lkFine * .8 * lkNear;` : ''}
        vec3 lkUp = normalize(vec3(lkWave.x * .29, 1., lkWave.y * .19));
        ${river ? `if (cameraPosition.y < lookAt3.y) {
          // Dari dalam air: langit hanya kelihatan di lingkaran di atas kepala, dibengkokkan gelombang. Di luarnya cermin yang gelap.
          vec3 lkSkin = normalize(vec3(lkWave.x * .62 + lkFine.x * .3, 1., lkWave.y * .5 + lkFine.y * .3));
          vec3 lkAir = refract(-lkEye, -lkSkin, 1.333);
          float lkPass = 0.; vec3 lkAbove = vec3(0.);
          if (dot(lkAir, lkAir) > .001) {
            lkPass = .97 * (1. - pow(1. - clamp(lkAir.y, 0., 1.), 4.));
            lkAbove = skyLight(normalize(vec3(lkAir.x, max(.02, lkAir.y), lkAir.z))) * 1.35 + skyGlow * (.5 * pow(max(dot(lkAir, skySun), 0.), 40.) + 2.6 * pow(max(dot(lkAir, skySun), 0.), 400.));
            // Jembatannya di atas sana: pita gelap.
            vec2 lkDeck = lookAt3.xz + lkAir.xz * ((.1 - lookAt3.y) / max(.06, lkAir.y));
            lkAbove *= 1. - .84 * (1. - smoothstep(3.1, 3.8, abs(lkDeck.y - 22.5))) * (1. - smoothstep(53., 55., abs(lkDeck.x - 156.)));
          }
          #ifdef USE_FOG
            vec3 lkUnder = fogColor * (.72 + .5 * lkNear * (lkWave.x + lkWave.y + .5));
          #else
            vec3 lkUnder = vec3(.05, .16, .18);
          #endif
          outgoingLight = mix(lkUnder, lkAbove, lkPass * lkFlat);
        } else {` : ''}
        vec3 lkBounce = reflect(-lkEye, lkUp);
        lkBounce.y = abs(lkBounce.y);
        float lkFresnel = .028 + .82 * pow(1. - clamp(dot(lkEye, lkUp), 0., 1.), 4.);
        outgoingLight = mix(outgoingLight, skyLight(lkBounce), clamp((lkFresnel + .05) * lookMirror, 0., .9) * lkFlat${river ? ' * .66' : ''});
        outgoingLight += skyGlow * vec3(1., 1.10061, 1.11253) * pow(max(dot(lkBounce, skySun), 0.), 260.) * 1.46 * lkFlat;
        ${river ? '}' : ''}
      }
      #include <opaque_fragment>`);
  };
  water.customProgramCacheKey = () => (river ? 'look-river' : 'look-water');
  water.needsUpdate = true;
}

/** Kaca jendela: langit yang terpantul, sedikit bergelombang seperti kaca tua, di atas gelapnya ruangan. */
function pane(glass: T.MeshStandardMaterial, sky: Sky, mirror: T.IUniform<number>) {
  glass.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sky.uniforms, { lookMirror: mirror });
    shader.vertexShader = 'varying vec3 lookAt3;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n  lookAt3 = (modelMatrix * vec4(position, 1.)).xyz;');
    shader.fragmentShader = `${skyShader}
      varying vec3 lookAt3; uniform float lookMirror;
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 lkEye = normalize(cameraPosition - lookAt3), lkFace = inverseTransformDirection(normal, viewMatrix);
      vec3 lkBent = normalize(lkFace + .007 * vec3(sin(lookAt3.y * 3.1 + lookAt3.x * 1.7), sin(lookAt3.x * 2.3 + lookAt3.z * 2.1 + lookAt3.y * 1.3), sin(lookAt3.y * 2.7 - lookAt3.z * 1.9)));
      vec3 lkBounce = reflect(-lkEye, lkBent);
      lkBounce.y = abs(lkBounce.y) + .02;
      float lkSheen = .15 + .7 * pow(1. - clamp(dot(lkEye, lkFace), 0., 1.), 4.);
      outgoingLight = mix(outgoingLight, skyLight(lkBounce) * .82, lkSheen * clamp(lookMirror, 0., 1.));
      #include <opaque_fragment>`);
  };
  glass.customProgramCacheKey = () => 'look-pane';
  glass.needsUpdate = true;
}

export function createSurface(root: T.Object3D, sky: Sky) {
  const meshes: Array<[T.Mesh, T.Material | T.Material[]]> = [], ink: T.LineSegments[] = [];
  const swaps = new Map<T.MeshToonMaterial, T.MeshStandardMaterial>();
  const clock = { value: 0 }, mirror = { value: 1 }, rivers = new Set<T.Material>();
  // `keepSurface` = tokoh di dalam map yang tetap digambar seperti pemeran film.
  const visit = (o: T.Object3D) => {
    if (o.userData.keepSurface) return;
    if (o instanceof T.LineSegments && !o.userData.keepLines) ink.push(o);
    if (o instanceof T.Mesh && [o.material].flat().some((m) => m instanceof T.MeshToonMaterial)) meshes.push([o, o.material]);
    // Sungai yang bahannya sudah realistis memantulkan langit yang sama dengan air lain di map itu.
    if (o instanceof T.Mesh) for (const m of [o.material].flat()) if (m instanceof T.MeshStandardMaterial && m.name === 'water' && m.userData.mirror && !rivers.has(m)) { rivers.add(m); glaze(m, sky, clock, mirror, true); }
    o.children.forEach(visit);
  };
  visit(root);
  const real = (m: T.Material) => {
    if (!(m instanceof T.MeshToonMaterial)) return m;
    let s = swaps.get(m);
    if (!s) {
      swaps.set(m, (s = solid(m)));
      if (m.name === 'water') glaze(s, sky, clock, mirror);
      if (m.userData.mirror) pane(s, sky, mirror);
    }
    return s;
  };
  let style: LookValues['surface'] = 'kartun';
  return {
    clock,
    mirror,
    /** false = map ini tidak punya gaya kartun (semua materialnya sudah realistis). */
    available: meshes.length > 0,
    set(next: LookValues['surface']) {
      if (next === style || !meshes.length) return;
      style = next;
      for (const [mesh, toon] of meshes) mesh.material = next === 'kartun' ? toon : Array.isArray(toon) ? toon.map(real) : real(toon);
      for (const l of ink) l.visible = next === 'kartun';
    },
    /** Tema map mengubah material asal (warna air, jendela menyala). Ikutkan ke penggantinya. */
    sync() {
      for (const [toon, m] of swaps) {
        m.color.copy(toon.color);
        m.emissive.copy(toon.emissive);
        m.emissiveIntensity = toon.emissiveIntensity;
      }
    },
    dispose() {
      this.set('kartun');
      swaps.forEach((m) => m.dispose());
    },
  };
}
