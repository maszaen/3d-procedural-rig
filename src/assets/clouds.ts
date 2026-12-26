/**
 * Lautan awan yang bisa ditembus kamera: lapisan setebal puluhan meter dengan gumpalan, celah, dan sisi yang disinari matahari
 * scene. Dari atas ia hamparan sampai cakrawala, di dalamnya kabut, dan di bawahnya kosong lagi. Bentuknya fungsi waktu film, aman
 * digeser maju mundur.
 *
 *   const sky = cloudDeck({ low: 110, high: 150, cover: 0.7 });
 *   set.add(sky.group);  sky.update(t);  sky.fade(0.4);
 */
import * as T from 'three';
import { mulberry32 } from '../sim/mathx';
import { sunDirection } from '../look/sun';

export interface CloudDeckOpts {
  /** Dasar dan puncak lapisannya, meter dari permukaan map. */
  low: number; high: number;
  /** 0 = tinggal gumpalan kecil, 1 = tertutup rapat. */
  cover?: number;
  /** Lebar satu gumpalan besar, meter. */
  size?: number;
  /** Warna sisi yang kena matahari, dan sisi teduhnya di atas dan di bawah. */
  light?: T.ColorRepresentation; shade?: T.ColorRepresentation; under?: T.ColorRepresentation;
  /** Hanyutnya, meter per detik ke x dan z. */
  drift?: [number, number];
  /** Sejauh apa hamparannya dari titik tengah `at`. */
  span?: number; at?: [number, number];
  /** Pekatnya per meter: 0,1 = sekitar dua puluh meter sudah putih. */
  thick?: number;
  seed?: number;
}

let grain: T.Data3DTexture | null = null;
/** Bintik awan 3D yang bersambung di semua sisinya. R = gumpalan besar, G = keriting kecil. Dibuat sekali. */
function cloudGrain() {
  if (grain) return grain;
  const N = 48, rnd = mulberry32(4711), data = new Uint8Array(N * N * N * 2);
  /** Sel acak bersambung: jarak ke titik terdekat, dibalik, jadi bulatan yang menggembung. */
  const cells = (n: number) => {
    const p = Float32Array.from({ length: n * n * n * 3 }, () => rnd());
    return (x: number, y: number, z: number) => {
      const X = x * n, Y = y * n, Z = z * n, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z);
      let near = 9;
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
        const u = (i + a + n) % n, v = (j + b + n) % n, w = (k + c + n) % n, q = (u + n * (v + n * w)) * 3, dx = i + a + p[q] - X, dy = j + b + p[q + 1] - Y, dz = k + c + p[q + 2] - Z, d = dx * dx + dy * dy + dz * dz;
        if (d < near) near = d;
      }
      return 1 - Math.min(1, Math.sqrt(near));
    };
  };
  /** Bukit acak yang bersambung. */
  const hills = (n: number) => {
    const p = Float32Array.from({ length: n * n * n }, () => rnd()), at = (i: number, j: number, k: number) => p[((i + n) % n) + n * (((j + n) % n) + n * ((k + n) % n))], s = (v: number) => v * v * (3 - 2 * v);
    return (x: number, y: number, z: number) => {
      const X = x * n, Y = y * n, Z = z * n, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z), u = s(X - i), v = s(Y - j), w = s(Z - k), mix = (a: number, b: number, t: number) => a + (b - a) * t;
      return mix(mix(mix(at(i, j, k), at(i + 1, j, k), u), mix(at(i, j + 1, k), at(i + 1, j + 1, k), u), v), mix(mix(at(i, j, k + 1), at(i + 1, j, k + 1), u), mix(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), u), v), w);
    };
  };
  const h4 = hills(4), h8 = hills(8), c4 = cells(4), c8 = cells(8), c16 = cells(14);
  for (let z = 0, q = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = x / N, b = y / N, c = z / N, big = c4(a, b, c), mid = c8(a, b, c);
    data[q++] = 255 * Math.min(1, Math.max(0, h4(a, b, c) * 0.42 + h8(a, b, c) * 0.13 + big * 0.33 + mid * 0.12));
    data[q++] = 255 * Math.min(1, mid * 0.62 + c16(a, b, c) * 0.38);
  }
  grain = new T.Data3DTexture(data, N, N, N);
  Object.assign(grain, { format: T.RGFormat, type: T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, wrapR: T.RepeatWrapping, unpackAlignment: 1, needsUpdate: true });
  return grain;
}

const VERTEX = /* glsl */ `
  uniform vec2 slab; uniform float inner;
  varying vec3 world; varying float along; flat varying vec2 lens;
  #include <fog_pars_vertex>
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.);
    world = w.xyz;
    vec4 mvPosition = viewMatrix * w;
    gl_Position = projectionMatrix * mvPosition;
    along = -mvPosition.z; lens = vec2(projectionMatrix[2][2], projectionMatrix[3][2]);
    // Dua kotak yang sama: satu untuk kamera di luar lapisannya, satu untuk kamera di dalamnya. Yang tidak terpakai dilipat habis.
    bool within = cameraPosition.y > slab.x && cameraPosition.y < slab.y;
    if (within != (inner > .5)) gl_Position = vec4(2., 2., 2., 1.);
    #include <fog_vertex>
  }`;

const FRAGMENT = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D grain;
  uniform vec2 slab, shift;
  uniform float cover, size, thick, fade, seed, reach;
  uniform vec3 sun, light, shade, under;
  varying vec3 world; varying float along; flat varying vec2 lens;
  #include <fog_pars_fragment>
  /** Seberapa tinggi gumpalan di titik ini menjulang, 0..1. */
  float mass(vec2 q) {
    float a = texture(grain, vec3(q * .21, seed)).r, b = texture(grain, vec3(q * .57 + .37, seed + .31)).r;
    return smoothstep(1. - cover, 1.32 - cover * .62, a * .66 + b * .34 + .16);
  }
  float body(vec3 p, float m) {
    float h = (p.y - slab.x) / (slab.y - slab.x), top = .22 + .78 * m;
    return m * smoothstep(0., .1, h) * smoothstep(top, top * .35, h);
  }
  float cloud(vec3 p, out float m) {
    vec2 q = (p.xz + shift) / size;
    m = mass(q);
    float d = body(p, m);
    if (d < .01) return 0.;
    vec3 r = vec3(p.x + shift.x, p.y * 1.25, p.z + shift.y) / size;
    float curl = texture(grain, r * .74).g * .62 + texture(grain, r * 2.3 + .4).g * .38;
    return clamp((d - (1. - curl) * .56) * 2.6, 0., 1.);
  }
  float soft(vec3 p) { vec2 q = (p.xz + shift) / size; float m = mass(q), curl = texture(grain, vec3(p.x + shift.x, p.y * 1.25, p.z + shift.y) / size * .74).g; return clamp((body(p, m) - (1. - curl) * .5) * 2.2, 0., 1.); }
  void main() {
    vec3 ro = cameraPosition, rd = normalize(world - ro);
    float y = abs(rd.y) < 1e-4 ? 1e-4 : rd.y, a = (slab.x - ro.y) / y, b = (slab.y - ro.y) / y, t0 = max(0., min(a, b)), t1 = min(reach, max(a, b));
    if (t1 <= t0) discard;
    // Titik mulainya digeser acak per piksel, supaya lapisan langkahnya tidak terlihat sebagai garis.
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), t = t0, seen = 0., through = 1., depth = 0.;
    vec3 sum = vec3(0.);
    float toward = max(0., dot(rd, sun)), halo = .72 + .55 * pow(toward, 5.) + 1.5 * pow(toward, 36.);
    // Langkahnya rapat di dekat kamera dan makin renggang ke jauh, pas habis di ujung lapisannya.
    const float N = 80.;
    float dt = max(1.6, .0125 * t0), L = t1 - t0, grow = 1.;
    if (L > dt * N) { grow = 1.03; for (int i = 0; i < 5; i++) grow = pow(1. + L * (grow - 1.) / dt, 1. / N); }
    for (int i = 0; i < 80; i++) {
      vec3 p = ro + rd * (t + dt * jitter);
      if (t + dt * jitter > t1 || through < .015) break;
      float m, d = cloud(p, m);
      if (d > .004) {
        float h = clamp((p.y - slab.x) / (slab.y - slab.x), 0., 1.), blocked = soft(p + sun * size * .09) * .8 + soft(p + sun * size * .24) * 1.15;
        vec3 c = mix(under, shade, smoothstep(.05, .75, h)) + light * exp(-1.75 * blocked) * halo * (.42 + .58 * (1. - exp(-3.4 * d)));
        float k = 1. - exp(-d * thick * dt);
        sum += through * k * c; depth += through * k * t; seen += through * k; through *= 1. - k;
      }
      t += dt; dt *= grow;
    }
    if (seen < .003) discard;
    vec3 col = sum / seen;
    float far = depth / seen;
    // Yang jauh larut ke warna udara di cakrawala.
    #ifdef USE_FOG
      col = mix(col, fogColor * 1.1 + light * .16 * pow(toward, 6.), 1. - exp(-pow(far / 1150., 1.5)));
    #endif
    float veil = min(1., seen * 1.02) * fade * (1. - smoothstep(reach * .8, reach, far));
    gl_FragColor = vec4(col, veil);
    // Jaraknya ikut ditulis, jadi garis lipatan dan fokus lensa memakai awannya, bukan tanah di baliknya.
    float z = -far * along / max(1e-3, distance(world, ro)), ndc = (lens.x * z + lens.y) / -z;
    #ifdef USE_REVERSED_DEPTH_BUFFER
      gl_FragDepth = clamp(ndc, 0., 1.);
    #else
      gl_FragDepth = clamp(ndc * .5 + .5, 0., 1.);
    #endif
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function cloudDeck(o: CloudDeckOpts) {
  const span = o.span ?? 2500, high = o.high - o.low, group = new T.Group(), drift = o.drift ?? [2.2, 0.8], [x, z] = o.at ?? [0, 0];
  const uniforms = () => T.UniformsUtils.merge([T.UniformsLib.fog, { slab: { value: new T.Vector2(o.low, o.high) }, cover: { value: o.cover ?? 0.7 }, size: { value: o.size ?? 110 }, thick: { value: o.thick ?? 0.11 }, seed: { value: ((o.seed ?? 3) * 0.137) % 1 }, reach: { value: span * 0.98 }, light: { value: new T.Color(o.light ?? '#ffbd8a') }, shade: { value: new T.Color(o.shade ?? '#8f8db4') }, under: { value: new T.Color(o.under ?? '#74778f') } }]);
  const shift = { value: new T.Vector2() }, fade = { value: 1 };
  const mesh = (inner: number) => {
    const u = uniforms(), m = new T.Mesh(new T.BoxGeometry(span * 2, high, span * 2), new T.ShaderMaterial({ uniforms: { ...u, grain: { value: cloudGrain() }, sun: { value: sunDirection }, shift, fade, inner: { value: inner } }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthFunc: inner ? T.AlwaysDepth : T.LessEqualDepth, side: inner ? T.BackSide : T.FrontSide, fog: true }));
    m.position.set(x, o.low + high / 2, z);
    m.name = inner ? 'Clouds inside' : 'Clouds'; m.frustumCulled = false; m.renderOrder = 9; m.raycast = () => {};
    return m;
  };
  group.add(mesh(0), mesh(1));
  return {
    group,
    /** `t` detik film. */
    update(t: number) { shift.value.set(-drift[0] * t, -drift[1] * t); },
    /** 1 = penuh, 0 = hilang. */
    fade(k: number) { fade.value = k; group.visible = k > 0.002; },
  };
}
