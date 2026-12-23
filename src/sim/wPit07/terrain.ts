import * as T from 'three';
import { barkTex, leafTex } from '../vehicles/textures';
import { canopySpray, laterite } from './nature';
import { buildFracturedRockGeo, makeRockVariantMat } from '../vehicles/miningBlastAssets';
import { Kit, rng } from './kit';
import { scatter, type Placed } from '../scatter';
import { field, ease, N, margin, westMargin, width, index, noise, groundUV } from './ground';
import { X, Z, ponds, sump, river, at, gate, gateYaw, type UV } from './plan';

export function surface(c: number, cutOutlet = false) {
  return new T.ShaderMaterial({
    uniforms: { base: { value: new T.Color(c) }, phase: { value: 0 }, highlight: { value: 0 } },
    vertexShader: `
 #ifdef FILM_SUN
 #include <common>
 #include <shadowmap_pars_vertex>
 #endif
 varying vec3 p;
 void main(){
   vec4 worldPosition=modelMatrix*vec4(position,1.);
   vec4 mvPosition=viewMatrix*worldPosition;
   p=worldPosition.xyz;
   #ifdef FILM_SUN
   vec3 transformedNormal=normalMatrix*normal;
   #include <shadowmap_vertex>
   #endif
   gl_Position=projectionMatrix*mvPosition;
 }`,
    fragmentShader: `
 #ifdef FILM_SUN
 #include <common>
 #include <bsdfs>
 #include <lights_pars_begin>
 #include <shadowmap_pars_fragment>
 #include <shadowmask_pars_fragment>
 uniform vec3 sunDirection;
 #else
 const vec3 sunDirection=vec3(-.62,1.,.44);
 #endif
 varying vec3 p; uniform vec3 base;uniform float phase, highlight;
 #ifdef PROBE_RIPPLES
 uniform vec4 probeCenters;
 #endif
 float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
 void main(){
 ${
   cutOutlet
     ? `vec2 rel=p.xz-vec2(${X(gate[0]).toFixed(3)},${Z(gate[1]).toFixed(3)});
 float c=${Math.cos(gateYaw).toFixed(8)},s=${Math.sin(gateYaw).toFixed(8)};
 vec2 g=vec2(c*rel.x-s*rel.y,s*rel.x+c*rel.y);
 if((abs(g.x)<1.71 && g.y<0.)||(g.x>0. && g.x<16. && g.y<-0.37)) discard;`
     : ''
 }
 vec2 uv=p.xz;vec3 eye=normalize(cameraPosition-p);float f=pow(1.-max(0.,eye.y),3.);
 float m=n(uv*.094)+n(uv*.24)*.44;
 float v=n(uv*vec2(1.74,4.9)+m*2.+phase);
 float h=n(uv*vec2(6.45,22.)+v+phase*.7);
 float gate=1.-smoothstep(9.,100.,distance(cameraPosition,p));
 float cloud=n(uv*.038+vec2(.4,-.6)*m)+.35*n(uv*.017+vec2(1.,-1.)*n(uv*.075));
 vec3 deposit=vec3(.145,.11,.06)*(cloud-.64)*2.41;
 vec3 tint=base*(.82+.191*m+(v-.5)*.09+(h-.5)*gate*.11)+deposit*(1.-gate*.8)*smoothstep(.17,.414,base.r);
 tint=max(tint,vec3(.015));
 float light=.028+gate*(v-.5)*.085+.37*f;
 vec2 drift=vec2(phase*.36,-phase*.24);
 vec2 wave=vec2(n(uv*vec2(1.2,3.3)+drift+v*.25),n(mat2(.8,.56,-.56,.8)*uv*vec2(3.6,1.1)-drift-h*.13))-.5;
 vec3 normal=normalize(vec3(wave.x*.29,1.,wave.y*.19));
 vec3 reflected=reflect(-eye,normal);
 float fresnel=.028+.82*pow(1.-clamp(dot(eye,normal),0.,1.),4.);
 float haze=n(reflected.xz*4.+m*.18);
 vec3 sky=mix(vec3(.7,.83,.87),vec3(.21,.47,.68),smoothstep(.05,.88,reflected.y));
 sky=mix(sky,vec3(.95,.95,.9),smoothstep(.52,.81,haze)*.74);
 #ifdef FILM_SUN
 sky=mix(sky,skyLight(reflected),.78);
 #endif
 float sparkle=pow(max(dot(reflected,normalize(sunDirection)),0.),260.);
 vec3 col=mix(tint*(.95+wave.x*.115),sky,clamp(light*.5+fresnel,0.,.9));
 col+=vec3(1.,.95,.78)*(sparkle*1.46+.32*smoothstep(1.63,1.96,v+h)*gate);
 #ifdef FILM_SUN
 col*=mix(vec3(.54,.62,.72),vec3(1.),getShadowMask());
 #endif
 #ifdef PROBE_RIPPLES
 for(int i=0;i<2;i++) {
   vec2 delta=uv-(i==0?probeCenters.xy:probeCenters.zw);
   float eddy=n(uv*18.+vec2(phase*.47,phase*.32));
   float d=length(delta)+.026*(eddy-.5)+.014*(v-.5);
   float rings=.5+.5*cos(75.*d-phase*4.6+2.3*float(i)+1.8*h);
   col*=.68+.32*smoothstep(.09,.193,d);
   col+=vec3(.065,.078,.085)*pow(rings,3.)*(1.-smoothstep(.09,.33,d))*(.38+.84*eddy);
   vec2 toward=normalize(eye.xz+vec2(.0001));
   float along=dot(delta,toward);
   float width=abs(dot(delta,vec2(-toward.y,toward.x)))+.035*(v-.5);
   float reflection=(1.-smoothstep(.052,.098,width))*smoothstep(0.,.094,along)*(1.-smoothstep(.1,.56,along));
   col=mix(col,i==0?vec3(.16,.048,.052):vec3(.035,.047,.052),reflection*.54);
 }
 #endif
 col=mix(col,vec3(1.),highlight);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  });
}
export function landscape(k: Kit) {
  const F = field(),
    r = rng(7107);
  const groundMat = laterite();
  const groundMeshes: T.Mesh[] = [];
  const palette = [
    0x80827f, 0xb1aaa0, 0x706c62, 0xb9b18a, 0x88904d, 0xd6b07c, 0x6b7f37, 0x4b672a, 0x7e623b, 0xa1885f, 0xdfcca4,
    0x65752d, 0x43484a,
  ].map((c) => new T.Color(c));
  const color = new T.Color();
  // Tiles keep the near-detail camera from processing the entire mine.
  const M = 96;
  for (let v0 = -margin; v0 < N - margin; v0 += M)
    for (let u0 = -westMargin; u0 < N - margin; u0 += M) {
      const geo = new T.PlaneGeometry(M * 0.5, M * 0.5, M, M).rotateX(-Math.PI / 2);
      const p = geo.attributes.position,
        uv = geo.attributes.uv,
        col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const u = u0 + (i % (M + 1)),
          v = v0 + Math.floor(i / (M + 1)),
          j = index(u, v),
          h = F.height[j],
          b = F.bank[j],
          d = F.road[j];
        const detail = noise(u * 0.31, v * 0.31),
          broad = noise(u / 39, v / 39);
        const slope = Math.abs((F.height[j + 1] ?? h) - h) + Math.abs((F.height[j + width + 1] ?? h) - h);
        if (F.pit[j] < 1.026) {
          const a = 0.5 + 0.5 * Math.sin(h * 4.3 + noise(u * 0.047, v * 0.047) * 2.1 + u * 0.041);
          color
            .copy(palette[0])
            .lerp(palette[1], broad * 0.6)
            .lerp(palette[12], ease(0.04, 0.55, slope) * (0.8 - 0.51 * a));
          if (F.pit[j] > 0.99) color.lerp(palette[5], 0.21);
          if (d < 6.3) color.lerp(palette[1], 0.74);
          color.multiplyScalar(
            0.89 +
              0.21 * noise(u * 0.017, v * 0.014) +
              0.13 * Math.cos(0.148 * u + 0.019 * v + noise(u * 0.038, v * 0.015) * 4.1),
          );
          if (b < 2) color.lerp(palette[2], 0.59);
        } else {
          color
            .copy(palette[4])
            .lerp(palette[7], Math.min(1, F.canopy[j] * 1.4))
            .lerp(palette[5], ease(0.45, 0.82, broad) * 0.83);
          color.lerp(palette[11], 0.22 * detail);
          color.lerp(palette[9], 0.93 * ease(7, 0, b));
          if (h < -0.35 && b < 3) color.lerp(palette[8], 0.53);
          if (u > 440 && u < 761 && v > 151 && v < 309 && b > 2) color.lerp(palette[9], 0.37);
          if (v < 140 && b >= 3) color.lerp(palette[6], 0.55);
          if (d < 6.3) color.lerp(palette[10], ease(6.3, 2.7, d) * 0.85);
          if (Math.hypot(u - 695, v - 711) < 22 && b > 1.7) color.lerp(palette[5], 0.87);
        }
        if (d < 4 && Math.abs(d - 2) < 0.46) color.multiplyScalar(0.79);
        if (F.pipe[j] < 6.3 && F.pit[j] > 1) color.lerp(palette[9], 0.6 * ease(6.3, 1, F.pipe[j]));
        color.multiplyScalar(0.9 + 0.19 * detail + 0.093 * noise(u * 1.5, v * 1.5));
        color.toArray(col, i * 3);
        p.setY(i, h);

        uv.setXY(i, u / 13, v / 13);
      }
      geo.setAttribute('color', new T.BufferAttribute(col, 3));
      geo.computeVertexNormals();
      const g = k.mesh(geo, groundMat, X(u0 + M / 2), 0, Z(v0 + M / 2));
      g.name = 'W.Pit 07 • ground';
      groundMeshes.push(g);
    }
  surroundings(k, groundMat);
  for (const { name, edge, level, color } of [...ponds, sump]) {
    // Slight extension under the bank. No raised decorative rim.
    const center = edge.reduce(([x, z], [u, v]) => [x + u / edge.length, z + v / edge.length] as UV, [
      0, 0,
    ] as UV);
    const shape = new T.Shape(
      edge.map(([u, v]) => {
        const d = Math.hypot(u - center[0], v - center[1]);
        return new T.Vector2(X(u + ((u - center[0]) * 2.25) / d), -Z(v + ((v - center[1]) * 2.25) / d));
      }),
    );
    const q = k.mesh(
      new T.ShapeGeometry(shape).rotateX(-Math.PI / 2),
      surface(color, level === ponds[7].level),
      0,
      level,
      0,
    );
    q.castShadow = false;
    q.name = name;
  }
  const line = new T.CatmullRomCurve3(
    river.map(([u, v]) => new T.Vector3(...at(u, -4.13, v))),
    false,
    'catmullrom',
    0.18,
  );
  const flow = new T.PlaneGeometry(1, 1, 1, 850);
  for (let i = 0; i <= 850; i++) {
    const p = line.getPointAt(i / 850),
      d = line.getTangentAt(i / 850);
    for (let a = 0; a < 2; a++)
      flow.attributes.position.setXYZ(i * 2 + a, p.x + d.z * (a ? 6 : -6), p.y, p.z - d.x * (a ? 6 : -6));
  }
  const stream = surface(0x426f65);
  stream.side = T.DoubleSide;
  const q = k.mesh(flow, stream, 0, 0, 0);
  q.name = 'Sungai penerima';
  // Fan over the rounded head of the receiving stream where it meets the concrete outlet.
  const apron = k.mesh(
    new T.CircleGeometry(5.48, 64).rotateX(-Math.PI / 2),
    stream,
    ...at(river[0][0], -4.132, river[0][1]),
  );
  apron.castShadow = false;
  q.castShadow = false;
  // Fractured gravel, on the benches and in the exposed band along each shoreline.
  const stones: Placed[] = [];
  for (let j = 0; j < 85000; j++) {
    let u = j < 62000 ? r() * 940 - 42 : -42 - r() * 384,
      v = r() * 940 - 40,
      i = index(Math.round(u), Math.round(v)),
      d = F.pit[i],
      b = F.bank[i];
    if (Math.hypot(u - 695, v - 711) < 14 || F.pipe[i] < 2.1 || F.crossing[i] || F.road[i] < 4) continue;
    let a = 0;
    if ((d > 0.9 && d < 0.995) || (d > 0.607 && d < 0.657)) a = 0.27 + r() ** 3 * 1.43;
    else if (b > -0.3 && b < 3.8) a = 0.038 + 0.49 * r() ** 3;
    else if (d < 1 && r() < 0.034) a = 0.15 + 0.49 * r();
    if (!a) continue;
    stones.push([
      X(u),
      groundUV(u, v),
      Z(v),
      a,
      a * (0.6 + r() * 0.37),
      a * (0.91 + r() * 0.64),
      r() * 6,
      d < 1 ? 0xbcbfbc : 0xc59f79,
    ]);
  }
  const rock = (detail: number) => buildFracturedRockGeo(65, 1, 0.89, 1.14, detail);
  scatter(k.root, 'Singkapan dan kerikil', [{ px: 5, geo: rock(1) }, { px: 0.8, geo: rock(0) }], makeRockVariantMat(0x988e83, 'wp07'), stones);
  forest(k);
  return groundMeshes;
}
function forest(k: Kit) {
  const F = field(),
    r = rng(781),
    canopy: Placed[] = [],
    trunks: Placed[] = [],
    bush: Placed[] = [];
  const colors = [0x718e38, 0x40622c, 0x538141, 0x809b42, 0x92a951, 0x386b48, 0x708e33, 0x527733];
  for (let j = 0; j < 64000; j++) {
    let u = r() * 1148 - 142,
      v = r() * 1148 - 142,
      i = index(Math.round(u), Math.round(v)),
      density = F.canopy[i];
    if (density < 0.26 || density < r() * 0.91) continue;
    const x = X(u),
      z = Z(v),
      y = groundUV(u, v),
      az = r() * 6.28,
      c = colors[Math.floor(r() * colors.length)];
    let a = 1.3 + r() * 2.6;
    if (density < 0.44 || r() < 0.22 || F.bank[i] < 7) {
      let d = 0.37 + 0.46 * a;
      bush.push([x, y + d * 0.34, z, d, d * 0.84, d * 0.83, az, c]);
      continue;
    }
    let h = 1.7 + a * (0.7 + r() * 1.3);
    trunks.push([x, y + h * 0.48, z, a * 0.059, h * 1.11, a * 0.059, az, 0x66513a]);
    canopy.push([x, y + h, z, a, a * 0.92, a * 0.97, az, c]);
    for (let l = 0; l < 3; l++) {
      let ang = az + 2.094 * l,
        d = a * (0.49 + r() * 0.33);
      canopy.push([
        x + Math.sin(ang) * a * 0.64,
        y + h + (r() - 0.32) * a,
        z + Math.cos(ang) * a * 0.64,
        d,
        d * (1 + r() * 0.44),
        d,
        ang,
        colors[Math.floor(r() * colors.length)],
      ]);
    }
  }
  const foliage = new T.MeshStandardMaterial({ map: leafTex(), roughness: 1, color:0xabc5a6 });
  /** Gumpalan daun tak beraturan. Bentuk ringkasnya memakai titik yang sama, sedikit dibesarkan karena mukanya lebih rata. */
  function crown(detail: number, grow = 1) {
    const g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const a = grow * (.84 + 0.12 * Math.cos(13 * p.getX(j) + 9 * p.getY(j) + 8 * p.getZ(j)));
      p.setXYZ(j, p.getX(j) * a, p.getY(j) * a, p.getZ(j) * a);
    }
    g.setAttribute('normal', p.clone());
    g.normalizeNormals();
    return g;
  }
  const round = crown(0, 1.09), crowns = [{ px: 20, geo: crown(1), shade: round }, { px: 0.7, geo: round }];
  scatter(k.root, 'Hutan • tajuk', crowns, foliage, canopy);
  scatter(k.root, 'Hutan • semak', crowns, foliage, bush);
  const spray = canopySpray(), sprays = [{ px: 7, geo: spray.geo }];
  scatter(k.root, 'Hutan • anak daun', sprays, spray.mat, canopy);
  scatter(k.root, 'Hutan • perdu', sprays, spray.mat, bush);
  // Batang: ukuran terbesarnya tinggi, jadi batasnya lebih longgar.
  const stem = (sides: number, open = false) => new T.CylinderGeometry(0.57, 1, 1, sides, 1, open);
  scatter(k.root, 'Hutan • batang', [{ px: 40, geo: stem(6) }, { px: 6, geo: stem(3, true) }], new T.MeshStandardMaterial({ map: barkTex() }), trunks);
  // Split leaf blades and grass tussocks around the frames where the bank is seen close up.
  const vertices: number[] = [],
    rgb: number[] = [];
  for (const [u0, v0, w, d] of [
    [367, 138, 57, 52],
    [399, 108, 76, 46],
    [696, 711, 37, 32],
    [53, 676, 36, 46],
    [540, 498, 45, 36],
  ]) {
    for (let i = 0; i < 7600; i++) {
      let u = u0 + (r() - 0.5) * 2 * w,
        v = v0 + (r() - 0.5) * 2 * d,
        j = index(Math.round(u), Math.round(v));
      if (
        F.water[j] ||
        F.bank[j] < 0.6 ||
        F.pipe[j] < 1.53 ||
        F.road[j] < 3.7 ||
        F.crossing[j] ||
        F.pit[j] < 1.01 ||
        Math.hypot(u - 695, v - 711) < 14 ||
        (Math.abs(u - 367) < 5 && v > 127 && v < 157)
      )
        continue;
      let x = X(u),
        y = groundUV(u, v) - 0.025,
        z = Z(v),
        h = 0.15 + r() ** 2 * 0.72,
        c = new T.Color(colors[i % 8]).multiplyScalar(0.85 + r() * 0.68);
      for (let n = 0; n < 7; n++) {
        let a = r() * 6.28,
          t = h * (0.54 + r() * 0.53),
          dx = Math.cos(a) * t,
          dz = Math.sin(a) * t;
        let p = [x, y, z],
          q = [x + 0.063 * dz, y, z - 0.063 * dx],
          m = [x + 0.23 * dx, y + t * 0.66, z + 0.23 * dz],
          l = [x + 0.23 * dx + 0.052 * dz, y + t * 0.68, z + 0.23 * dz - 0.052 * dx];
        vertices.push(...p, ...q, ...m, ...m, ...q, ...l, ...m, ...l, x + 0.77 * dx, y + 0.89 * t, z + 0.77 * dz);
        for (let h of [0.38, 0.42, 0.98, 0.98, 0.42, 1, 0.98, 1, 1.55]) rgb.push(c.r * h, c.g * h, c.b * h);
      }
    }
  }
  const blades = new T.BufferGeometry();
  blades.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  blades.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  const g = k.mesh(blades, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), 0, 0, 0);
  g.castShadow = false;
  g.name = 'Rumput tepian';
}

// Low-resolution continuation around the image. At the inner seam, use every
// sample of the working height field. Gradually coarsen toward the horizon.
function surroundings(k: Kit, soil: T.MeshStandardMaterial) {
  const F = field(),
    L = -margin,
    H = N - margin,
    r = rng(4227);
  const foliage: Placed[] = [],
    farMat = soil.clone();
  const pine = new T.Color(0x445c28),
    sage = new T.Color(0x7b8b42),
    rock = new T.Color(0x928e83),
    rust = new T.Color(0xb69b63);
  const tint = new T.Color();
  const riverEnd = river.slice(-11);
  function sample(u: number, v: number) {
    const a = Math.round(Math.min(H, Math.max(-westMargin, u))),
      b = Math.round(Math.min(H, Math.max(L, v)));
    const d = Math.hypot(a - u, b - v),
      j = index(a, b);
    const f = noise(u / 94, v / 95),
      small = noise(u / 18, v / 16),
      wide = noise(u / 351, v / 299);
    const hill = (wide * 66 + f * 19 + small * 1.1) * ease(38, 593, d);
    let h = hill;
    let water = 100;
    if (u > H - 1 && v < 120) {
      for (let i = 1; i < riverEnd.length; i++) {
        const p = riverEnd[i - 1],
          q = riverEnd[i];
        const dx = q[0] - p[0],
          dz = q[1] - p[1];
        const t = Math.max(0, Math.min(1, ((u - p[0]) * dx + (v - p[1]) * dz) / (dx * dx + dz * dz)));
        water = Math.min(water, Math.hypot(u - p[0] - t * dx, v - p[1] - t * dz));
      }
      const bed = -5.6 + Math.max(0, water - 6) * 0.4;
      h = Math.min(h, bed);
    }
    const fade = ease(0, 42, d);
    h = F.height[j] * (1 - fade) + h * fade;
    tint
      .copy(pine)
      .lerp(sage, f)
      .lerp(rust, Math.max(0, (small - 0.66) * 1.6));
    if (F.pit[j] < 1.026) tint.lerp(rock, 1 - fade);
    tint.multiplyScalar(0.69 + 0.29 * small + 0.21 * noise(u * 0.22, v * 0.22));
    return { h, wooded: water > 12 && h > -0.5 };
  }
  for (let side = 0; side < 4; side++) {
    const A = side % 2 ? 1 : -1,
      B = side < 2;
    const verts: number[] = [],
      rgb: number[] = [],
      indices: number[] = [],
      tex: number[] = [];
    let prev: number[] = [],
      dist = 0;
    for (let j = 0; j <= 105; j++) {
      if (j) dist += j < 10 ? 1 : j < 50 ? 5 : j < 77 ? 10 : Math.pow(1.113, j - 77) * 15;
      const segments = B ? width : N;
      const count = j < 2 ? segments : j < 80 ? segments / 4 : segments / 12;
      const edge = A < 0 ? (B ? L : -westMargin) - dist : H + dist;
      let row: number[] = [];
      for (let i = 0; i <= count; i++) {
        const p = (B ? -westMargin : L) - dist + ((segments + 2 * dist) * i) / count,
          u = B ? p : edge,
          v = B ? edge : p;
        const { h } = sample(u, v);
        row.push(verts.length / 3);
        verts.push(X(u), h, Z(v));
        rgb.push(tint.r, tint.g, tint.b);
        tex.push(u / 13, v / 13);
      }
      if (j) {
        const stride = (prev.length - 1) / count;
        for (let i = 0; i < count; i++) {
          let base = i * stride;
          for (let l = 0; l < stride; l++) indices.push(prev[base + l], row[i], prev[base + l + 1]);
          indices.push(prev[base + stride], row[i], row[i + 1]);
        }
      }
      prev = row;
    }
    if (B ? A < 0 : A > 0) indices.reverse();
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(tex, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const obj = k.mesh(geo, farMat, 0, 0, 0);
    obj.name = 'Perbukitan luar';
    obj.castShadow = false;
  }
  for (let i = 0; i < 53000; i++) {
    let u = r() * 2280 - 708,
      v = r() * 2280 - 708;
    if (u >= -westMargin && u <= H && v >= L && v <= H) {
      if (u >= L || F.pit[index(Math.round(u), Math.round(v))] < 1.04) continue;
    }
    let { wooded, h } = sample(u, v);
    if (!wooded) continue;
    let a = (2.2 + 3.3 * r()) * (1 + ease(638, 1120, Math.max(Math.abs(u - 432), Math.abs(v - 432))));
    foliage.push([
      X(u),
      h + 0.74 * a,
      Z(v),
      a,
      1.21 * a,
      a * 0.92,
      r() * 6.2,
      [0x789b43, 0x4b763c, 0x93aa51, 0x568648][i % 4],
    ]);
  }
  const far = new T.IcosahedronGeometry(1.09, 0);
  far.setAttribute('normal', far.attributes.position.clone());
  far.normalizeNormals();
  scatter(k.root, 'Hutan perbukitan', [{ px: 26, geo: new T.IcosahedronGeometry(1, 1) }, { px: 0.7, geo: far }], new T.MeshStandardMaterial({ map: leafTex() }), foliage, { cell: 210, shadow: false });
}
