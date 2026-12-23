import * as T from 'three';
import { sediment } from '../../../mine-film/wp07/film/floc.js';
import { ponds } from './plan';
import { ground } from './ground';
import { SUN_DIRECTION } from './daylight';
import { filmSky, skyShader } from './sky';

// March along the current view ray through sun shafts. The source pattern
// lives on the water surface so swimming and looking around produce parallax.
function shafts(suspendedLoad: T.IUniform<number>) {
  const material = new T.ShaderMaterial({
    uniforms: {
      depth: { value: 0 }, column: { value: 0 }, clock: { value: 0 }, weight: { value: 0 },
      scatter: { value: new T.Color() },
      suspendedLoad,
      sunlight: { value: SUN_DIRECTION },
    },
    transparent: true, depthTest: false, depthWrite: false,
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray = vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.) * mat3(viewMatrix);
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform float depth, column, clock, weight, suspendedLoad;
      uniform vec3 sunlight, scatter;
      void main(){
        vec3 d=normalize(ray);
        float len = d.y>0. ? min(10.,max(0.,depth)/max(.001,d.y)) : 10.;
        float sum=0.;
        for(int i=0;i<14;i++){
          float s=len*(float(i)+.5)/14.;
          float water=depth-d.y*s;
          vec2 p=cameraPosition.xz+d.xz*s+sunlight.xz*water;
          p+=.15*sin(p.yx*2.8+clock*.62);
          float w=.5+.5*sin(p.x*5.3+p.y*2.5+.63*sin(p.y*3.4+clock*.85));
          sum+=pow(w,7.)*exp(-.32*s-.78*water);
        }
        // Looking down through the near plane still means looking through
        // a column of water, even just before the lens crosses the surface.
        float slope=max(.08,-d.y);
        float path=min(9.,max(0.,column-max(0.,depth))/slope);
        float edge=1.-smoothstep(.035,.62,abs(depth)/slope);
        // Cover the transparent part of the surface as it approaches the near
        // plane. Ease the veil out as the submerged camera's volume takes over.
        float crossing=depth<0. ? 1.-smoothstep(.12,1.56,-depth/slope)
                                : 1.-smoothstep(0.,.68,depth);
        float veil=mix(edge,crossing,suspendedLoad)*smoothstep(-.02,.12,-d.y)
                    *(1.-exp(-(.13+.48*suspendedLoad)*path));
        vec3 rays=vec3(1.,.98,.82)*weight*sum*len*.018;
        gl_FragColor=vec4(scatter,veil);
        #include <colorspace_fragment>
        gl_FragColor.rgb=gl_FragColor.rgb*veil+rays;
      }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  quad.name = 'Sinar di dalam air';
  quad.frustumCulled = false;
  quad.renderOrder = 20;
  quad.raycast = () => {};
  return quad;
}

// Render both sides of the real water boundary. Approaching the surface
// reveals nearby objects before the near clip plane can slice through it.
function interfaceMaterial(m: T.ShaderMaterial, sky: ReturnType<typeof filmSky>) {
  m.lights = true;
  m.fog = true;
  m.defines.FILM_SUN = 1;
  Object.assign(m.uniforms, T.UniformsUtils.clone(T.UniformsLib.lights),
    T.UniformsUtils.clone(T.UniformsLib.fog), sky.uniforms, { sunDirection: { value: SUN_DIRECTION } });
  m.side = T.DoubleSide;
  m.forceSinglePass = true;
  m.transparent = true;
  // Share the bed's optical depth and tint across the horizon under water.
  m.fragmentShader = skyShader + 'uniform float fogDensity; uniform vec3 fogColor;\n' +
    m.fragmentShader.replace('gl_FragColor=vec4(col,1.);', `
    float dEye=length(cameraPosition-p);
    float submerged=1.-smoothstep(-.09,.09,cameraPosition.y-p.y);
    vec3 daylight=mix(vec3(.098,.245,.26),vec3(.57,.82,.76),smoothstep(.55,1.31,v+.6*h));
    daylight=mix(daylight,vec3(.08,.18,.175),smoothstep(2.,11.,dEye));
    #ifdef FOG_EXP2
      float opticalDepth=fogDensity*max(0.,-(viewMatrix*vec4(p,1.)).z);
      col=mix(fogColor,mix(col,daylight,submerged),exp(-opticalDepth*opticalDepth));
    #else
      col=mix(col,daylight,submerged);
    #endif
    float boundary=smoothstep(.12,1.56,dEye);
    gl_FragColor=vec4(col,boundary);
  `);
}

export function waterColumn(scene: T.Scene, root: T.Group) {
  const waters: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[] = [];
  const materials = new Set<T.ShaderMaterial>();
  root.traverse(o => {
    if (!(o instanceof T.Mesh)) return;
    const m = o.material;
    if (!(m instanceof T.ShaderMaterial) || !m.uniforms.phase || !m.uniforms.base) return;
    waters.push(o);
    materials.add(m);
    o.userData.noChunk = true;
  });
  const suspendedLoad = { value: 0 };
  const panorama = filmSky(scene);
  materials.forEach(m => interfaceMaterial(m, panorama));
  const micro = sediment(true);
  // Anchor the reaction to a real patch of the inlet bed below the discharge.
  const bed = new T.Group();
  bed.name = 'Pembentukan flok di kolam masuk';
  bed.add(...micro.scene.children);
  bed.position.set(124, ponds[0].level - 3.49, 117);
  bed.scale.setScalar(.76);
  bed.traverse(o => { o.userData.noChunk = true; });
  const light = shafts(suspendedLoad);
  root.add(bed, light);
  const sky = new T.Color(0xcde2e8), tint = new T.Color(), background = new T.Color();
  const siltColour = new T.Color(0x93876b);
  const inletClay = new T.Color(0x98613b);
  const fog = new T.FogExp2(0x578684, 0);
  const haze = .001;
  const air = new T.FogExp2(0xb5c9d6, haze);
  const probe = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 12);
  const eye = new T.Vector3();
  const before = scene.onBeforeRender;
  let progress = 0, last = -1;

  scene.onBeforeRender = function (...args) {
    before.apply(this, args);
    const camera = args[2];
    camera.getWorldPosition(eye);
    // Query only local water. A camera down in the dry pit may be far
    // below the elevation of all eight settling ponds.
    const nearby = eye.y < 1.5;
    probe.ray.origin.copy(eye).y += 8;
    const hit = nearby ? probe.intersectObjects(waters, false)[0] : undefined;
    const level = hit?.point.y ?? -Infinity;
    const column = hit ? level - ground(eye.x, eye.z) : 0;
    const depth = column > 0 ? level - eye.y : -Infinity;
    const wet = T.MathUtils.smoothstep(depth, -.17, .68);
    const inlet = hit?.object.name === ponds[0].name;
    bed.visible = !!inlet && depth > -1.55 && Math.hypot(eye.x-bed.position.x,eye.z-bed.position.z) < 21;
    const atInlet = inlet && depth > -1.56;
    if (atInlet && last !== progress) {
      micro.animate(progress);
      last = progress;
    }
    light.visible = (atInlet || depth > -.62) && !scene.overrideMaterial;
    if (scene.overrideMaterial) {
      panorama.update(1, tint);
      return;
    }
    const silt = inlet ? micro.turbidity.value : .31;
    suspendedLoad.value = atInlet ? silt : 0;
    if (light.visible) {
      tint.set(0x487e83).lerp(inlet ? inletClay : siltColour, silt);
      light.material.uniforms.scatter.value.copy(tint);
      light.material.uniforms.column.value = column;
      light.material.uniforms.depth.value = depth;
      light.material.uniforms.weight.value = wet * (1 - .76 * suspendedLoad.value);
    }
    // Long sight lines cross more dusty air than a vertical view of the ponds.
    // The clear air above the valley contributes progressively less extinction.
    const height = Math.max(0, eye.y - 60);
    air.density = haze / Math.hypot(1, height / 126);
    if (wet > 0) {
      const d = Math.max(0, depth);
      const immersion = T.MathUtils.smoothstep(wet, 0, .14);
      fog.color.copy(air.color).lerp(tint, immersion).multiplyScalar(Math.exp(-.075*d));
      const density = inlet ? .11 + .30*silt + .009*d : .145 + .042*silt + .011*d;
      fog.density = T.MathUtils.lerp(air.density, density, wet);
      panorama.update(immersion, fog.color);
      scene.fog = fog;
      scene.background = background.copy(sky).lerp(fog.color, immersion);
    } else {
      panorama.update(0, air.color);
      scene.fog = air;
      scene.background = sky;
    }
  };
  return {
    ready: panorama.ready,
    animate(seconds: number, u: number) {
      progress = u;
      light.material.uniforms.clock.value = seconds;
    },
    dispose() {
      scene.onBeforeRender = before;
      panorama.dispose();
      if (scene.fog === fog || scene.fog === air) scene.fog = null;
    },
  };
}
