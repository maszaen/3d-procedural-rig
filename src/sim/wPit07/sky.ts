import * as T from 'three';
import { SUN_DIRECTION } from './daylight';

// Sunflowers (Pure Sky), Sergej Majboroda and Jarod Guest, Poly Haven, CC0.
// The sun is at pixel (4940, 1044) of the 8192 x 4096 equirectangular JPG.
const panorama = '/sky/wp07-sunflowers-8k.jpg';
const sunU = 4940 / 8192;
const sunSlope = Math.tan((.5 - 1044 / 4096) * Math.PI);
const sun = SUN_DIRECTION;
const azimuth = Math.atan2(sun.z, sun.x);

// Use the same azimuth and elevation for both the background and its reflection.
export const skyShader = /* glsl */ `
  uniform sampler2D wpSky;
  uniform float wpSkyReady;
  vec3 daylightSky(vec3 dir, vec3 sunlight) {
    float lon = atan(dir.z,dir.x) * .159154943 + ${(sunU - azimuth / (2*Math.PI)).toFixed(9)};
    float lat = atan(dir.y * ${(sunSlope*Math.hypot(sun.x,sun.z)/sun.y).toFixed(9)}, length(dir.xz));
    // Hide the mirrored ground below the horizon of the sky-only panorama.
    vec2 uv = vec2(lon, .5 + max(0.,lat) * .318309886);
    // A derivative across atan's wrap must span only neighbouring texels.
    vec2 dx=dFdx(uv), dy=dFdy(uv);
    dx.x-=floor(dx.x+.5);
    dy.x-=floor(dy.x+.5);
    vec3 clouds = textureGrad(wpSky,uv,dx,dy).rgb;
    vec3 horizon = vec3(.60,.734,.805);
    float air = smoothstep(-.045,.097,lat);
    vec3 sky = mix(horizon, clouds * vec3(1.27,1.30,1.36), .33+.67*air);
    float cosSun = clamp(dot(dir,sunlight),0.,1.);
    sky += vec3(1.,.927,.77) * (2.15*pow(cosSun,4400.) + 6.*smoothstep(.999976,.999993,cosSun));
    return mix(horizon,sky,wpSkyReady);
  }
`;

export function filmSky(scene: T.Scene) {
  let disposed = false;
  const uniforms = {
    wpSky: { value: null as T.Texture | null },
    wpSkyReady: { value: 0 },
  };
  const ready = new T.TextureLoader().loadAsync(panorama).then(map => {
    if (disposed) { map.dispose(); return; }
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = T.RepeatWrapping;
    uniforms.wpSky.value = map;
    uniforms.wpSkyReady.value = 1;
  });
  // The editor can still show the fallback horizon if the file is unavailable.
  ready.catch(error => console.warn('W.Pit 07 sky unavailable', error));
  const material = new T.ShaderMaterial({
    uniforms: { ...uniforms, sunlight: { value: sun }, water: { value: 0 }, tint: { value: new T.Color() } },
    depthWrite: false, depthTest: false,
    vertexShader: `
      varying vec3 ray;
      void main() {
        vec2 lens = vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
        vec2 sensor = position.xy + projectionMatrix[2].xy;
        ray = vec3(sensor / lens,-1.) * mat3(viewMatrix);
        gl_Position = vec4(position.xy,.5,1.);
      }`,
    fragmentShader: `
      ${skyShader}
      varying vec3 ray;
      uniform vec3 sunlight, tint;
      uniform float water;
      void main() {
        vec3 sky = daylightSky(normalize(ray),sunlight);
        gl_FragColor = vec4(mix(sky,tint,water),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new T.Mesh(new T.PlaneGeometry(2,2), material);
  dome.name = 'Langit tambang · Sunflowers 8K';
  dome.frustumCulled = false;
  dome.renderOrder = -10000;
  dome.raycast = () => {};
  scene.add(dome);
  return {
    uniforms, ready,
    update(wet: number, tint: T.Color) {
      dome.visible = !scene.overrideMaterial && wet < 1;
      material.uniforms.water.value = wet;
      material.uniforms.tint.value.copy(tint);
    },
    dispose() {
      disposed = true;
      scene.remove(dome);
      dome.geometry.dispose();
      material.dispose();
      uniforms.wpSky.value?.dispose();
    },
  };
}
