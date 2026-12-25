/** Gambar untuk lorong gua (caveTube.ts) dan lubang runtuhan (sinkhole.ts): mesh, sambungan, dan berkas cahaya matahari. */
import * as THREE from 'three';
import { limestone } from './caveRock';
import type { CaveTube, Point } from './caveTube';
import type { LookLink } from '../look/runtime';
import { sunDirection } from '../look/sun';
import { turn, type Sinkhole } from './sinkhole';

const { sin, cos, abs, min, max, PI, hypot } = Math;
const RAD = PI / 180;
const smooth = (t: number) => {
  const a = max(0, min(1, t));
  return a * a * (3 - 2 * a);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Satu titik permukaan gua: letak, terangnya warna batu, basah, dan cahaya siang yang sampai ke situ. */
export interface CaveVertex { p: Point; shade: number; wet?: number; day?: number }
export interface CaveGrid { nx: number; nz: number; at: (i: number, j: number) => CaveVertex; omit?: (i: number, j: number) => boolean }

/** Gabungkan beberapa jaring batu kapur jadi satu geometri untuk `rockMaterial(…, true)`. */
export function caveGeometry(grids: CaveGrid[]) {
  const pos: number[] = [], uv: number[] = [], col: number[] = [], day: number[] = [], idx: number[] = [];
  for (const g of grids) {
    const start = pos.length / 3;
    for (let j = 0; j <= g.nz; j++) for (let i = 0; i <= g.nx; i++) {
      const v = g.at(i, j), [x, y, z, a, b, r, gr, bl] = limestone(v.p[0], v.p[1], v.p[2], v.shade, v.wet ?? 0);
      pos.push(x, y, z); uv.push(a, b); col.push(r, gr, bl); day.push(v.day ?? 0);
      if (i && j && !g.omit?.(i, j)) {
        const k = start + j * (g.nx + 1) + i, n = g.nx + 1;
        idx.push(k - n - 1, k - 1, k, k - n - 1, k, k - n);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  for (const [name, values, size] of [['position', pos, 3], ['uv', uv, 2], ['color', col, 3], ['day', day, 1]] as const) geo.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Lantai dan atap sebuah lorong. `roofFrom` = penampang pertama yang beratap. `day(s)` = cahaya siang pada jarak s. */
export function tubeGrids(tube: CaveTube, day: (s: number) => number, roofFrom = 0): { floor: CaveGrid; roof: CaveGrid } {
  const { rows, cols } = tube;
  const point = (k: number, i: number, key: 'floor' | 'roof'): Point => {
    const r = rows[k], q = r.sewn?.[key][i];
    if (q) return q;
    const { x, z } = tube.at(k, i);
    return [x, r[key][i], z];
  };
  return {
    floor: {
      nx: cols, nz: rows.length - 1,
      at: (i, k) => {
        const u = (2 * i) / cols - 1, r = rows[k];
        return { p: point(k, i, 'floor'), shade: 0.62 + 0.3 * (1 - u * u) - 0.16 * abs(u), wet: 0.35 * smooth((0.3 - abs(u + 0.4 * sin(r.s / 11))) / 0.24), day: day(r.s) };
      },
    },
    roof: {
      nx: cols, nz: rows.length - 1 - roofFrom,
      at: (i, j) => {
        const k = j + roofFrom, u = (2 * i) / cols - 1, r = rows[k];
        return { p: point(k, i, 'roof'), shade: 0.5 + 0.3 * abs(u) + 0.2 * sin(r.s * 0.13 + u * 6), day: day(r.s) * (0.55 + 0.45 * abs(u)) };
      },
    },
  };
}

/** Kulit batu antara dua garis titik yang sama banyaknya. `swell` = seberapa jauh batunya menonjol di tengah. */
export function loft(a: Point[], b: Point[], steps: number, swell: Point, day: (t: number) => number, shade = 0.5): CaveGrid {
  return {
    nx: a.length - 1, nz: steps,
    at: (i, j) => {
      const t = j / steps, k = sin(PI * t), p = a[i], q = b[i];
      const x = mix(p[0], q[0], t), y = mix(p[1], q[1], t), z = mix(p[2], q[2], t);
      const rough = 0.32 * k * (sin(x * 1.7 + y * 1.1) + 0.6 * cos(z * 2.3 - y * 1.9 + x));
      return { p: [x + swell[0] * k + rough * 0.6, y + swell[1] * k + rough, z + swell[2] * k + rough * 0.7], shade: shade + 0.16 * sin(i * 2.1 + j), wet: 0.4, day: day(t) };
    },
  };
}

/** Lidah tipis di balik sebuah jahitan: menutup garis cahaya setebal rambut di antara dua mesh yang bertemu. */
export function flange(line: Point[], by: (p: Point, i: number) => Point, day: number, shade = 0.42): CaveGrid {
  return { nx: line.length - 1, nz: 1, at: (i, j) => {
    const p = line[i], d = by(p, i);
    return { p: j ? [p[0] + d[0], p[1] + d[1], p[2] + d[2]] : p, shade, day };
  } };
}

/** Dinding, birai, dan dasar lubang runtuhan, plus tanah datar dari bibirnya sampai tepi kotak yang dilubangi. */
export function sinkholeGeometry(hole: Sinkhole, tone: { grass: number; rock: number; moss: number }) {
  const { door } = hole.spec, angles: number[] = [];
  for (let i = 0; i <= 6; i++) angles.push(-door + (2 * door * i) / 6);
  const rest = Math.round((360 - 2 * door) / 3.1);
  for (let i = 1; i < rest; i++) angles.push(door + ((360 - 2 * door) * i) / rest);
  const n = angles.length, grass = new THREE.Color(tone.grass), rock = new THREE.Color(tone.rock), moss = new THREE.Color(tone.moss), c = new THREE.Color();
  const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  /** Satu sabuk melingkar: `line(sudut)` memberi [jari-jari, tinggi, hijau] dari dalam ke luar atau dari bawah ke atas. */
  const belt = (line: (a: number, i: number) => Array<[r: number, y: number, green: number]>, omit?: (i: number) => boolean) => {
    const start = pos.length / 3, lines = angles.map((a, i) => line(a, i)), m = lines[0].length;
    lines.forEach((pts, i) => pts.forEach(([r, y, green]) => {
      const a = angles[i] * RAD, x = hole.x + r * cos(a), z = hole.z + r * sin(a), deep = max(0, -y / -hole.y);
      pos.push(x, y, z);
      uv.push((angles[i] * RAD * hole.r) / 6, (y + r) / 6);
      const strata = 0.9 + 0.12 * sin(y * 1.35 + 0.8 * sin(a * 3)) + 0.07 * sin(y * 4.1 + a * 5);
      c.copy(rock).multiplyScalar(strata).lerp(moss, green * 0.8).lerp(grass, smooth((green - 0.82) / 0.18)).multiplyScalar(mix(1, 0.5, smooth(deep * 1.05)));
      col.push(c.r, c.g, c.b);
    }));
    for (let i = 0; i < n; i++) {
      if (omit?.(i)) continue;
      const p = start + i * m, q = start + ((i + 1) % n) * m;
      for (let j = 0; j < m - 1; j++) idx.push(p + j, p + j + 1, q + j + 1, p + j, q + j + 1, q + j);
    }
  };
  const wild = (a: number) => smooth((abs(turn(a)) - door - 0.5) / 9);
  const bump = (a: number, y: number) => {
    const t = a * RAD;
    return 0.85 * sin(y * 0.44 + 3 * t + 1) + 0.55 * sin(y * 1.02 - 7 * t) + 0.32 * sin(y * 2.1 + 12 * t) + 0.3 * sin(17 * t + 0.6 * sin(y));
  };
  /** Dinding dari (r0, y0) ke (r1, y1). Kedua ujungnya tepat, di antaranya berlapis. */
  const wall = (a: number, r0: number, y0: number, r1: number, y1: number, rows: number): Array<[number, number, number]> =>
    Array.from({ length: rows + 1 }, (_, j) => {
      const t = j / rows, y = mix(y0, y1, t), tall = abs(y1 - y0), env = wild(a) * smooth((t * tall) / 1.8) * smooth(((1 - t) * tall) / 1.8);
      // Dinding menjauh dari tengah, supaya birai di atasnya tidak pernah menonjol ke jalur di bawahnya.
      return [mix(r0, r1, t) + env * (0.75 + bump(a, y) * 0.62), y, 0.22 * smooth((sin(a * RAD * 4 + y * 0.35) - 0.35) / 0.5)];
    });
  const lip = (a: number) => {
    const { width, y } = hole.ramp(a), rim = hole.rim(a), inner = rim - width;
    return { width, y: min(y, -0.02), rim, inner, low: hole.bottom(inner, a) };
  };
  belt((a) => {
    const { inner, low } = lip(a);
    return Array.from({ length: 13 }, (_, j) => {
      const r = (inner * j) / 12;
      return [r, j === 12 ? low : hole.bottom(r, a), 0.62 + 0.25 * sin(r * 0.8 + a * RAD * 3)];
    });
  });
  belt((a) => {
    const { inner, low, y } = lip(a);
    return wall(a, inner, low, inner, max(low + 0.01, y), 22);
  }, (i) => i < 6);
  belt((a) => {
    const { inner, rim, width, y } = lip(a);
    return Array.from({ length: 7 }, (_, j) => {
      const r = mix(inner, rim, j / 6);
      return [r, width > 0.3 && j && j < 6 ? hole.height(hole.x + r * cos(a * RAD), hole.z + r * sin(a * RAD)) : y, 0.55 + 0.25 * sin(j + a * 0.2)];
    });
  });
  belt((a) => {
    const { rim, y } = lip(a);
    return wall(a, rim, y, rim, min(-0.32, max(y, -0.32)), 22);
  });
  belt((a) => {
    const rim = hole.rim(a);
    return [0, 0.35, 0.7, 1].map((t) => [rim + 2.2 * t, -0.32 * (1 - smooth(t)), 0.9 + 0.1 * t]);
  });
  const walls = new THREE.BufferGeometry();
  for (const [name, values, size] of [['position', pos, 3], ['uv', uv, 2], ['color', col, 3]] as const) walls.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  walls.setIndex(idx);
  walls.computeVertexNormals();

  // Tanah datar dari bibir ke tepi kotak. Kisi sudutnya ikut sudut kotak supaya tidak ada celah.
  const flat: number[] = [], up: number[] = [], tri: number[] = [], RINGS = 4;
  const corner = [[hole.x1, hole.z1], [hole.x0, hole.z1], [hole.x0, hole.z0], [hole.x1, hole.z0]].map(([x, z]) => (Math.atan2(z - hole.z, x - hole.x) / RAD + 360) % 360);
  const all = [...new Set([...angles.map((a) => ((a % 360) + 360) % 360), ...corner])].sort((a, b) => a - b);
  const edge = (a: number) => {
    const s = cos(a * RAD), t = sin(a * RAD);
    return min(s > 0 ? (hole.x1 - hole.x) / s : s < 0 ? (hole.x0 - hole.x) / s : Infinity, t > 0 ? (hole.z1 - hole.z) / t : t < 0 ? (hole.z0 - hole.z) / t : Infinity);
  };
  /** Jari-jari bibir menurut garis lurus antar sudut mesh dinding, supaya tepinya berimpit. */
  const own = [...angles.map((a) => ((a % 360) + 360) % 360)].sort((a, b) => a - b);
  const lipAt = (a: number) => {
    let i = own.findIndex((v) => v > a + 1e-9);
    if (i < 0) i = 0;
    const a0 = own[(i - 1 + own.length) % own.length], a1 = own[i], r0 = hole.rim(a0) + 2.2, r1 = hole.rim(a1) + 2.2;
    if (abs(turn(a - a0)) < 1e-6) return r0;
    const [x0, z0, x1, z1] = [r0 * cos(a0 * RAD), r0 * sin(a0 * RAD), r1 * cos(a1 * RAD), r1 * sin(a1 * RAD)], c1 = cos(a * RAD), s1 = sin(a * RAD);
    return (x0 * (z1 - z0) - z0 * (x1 - x0)) / (c1 * (z1 - z0) - s1 * (x1 - x0));
  };
  all.forEach((a) => {
    const from = lipAt(a), to = edge(a);
    for (let j = 0; j <= RINGS; j++) {
      const r = mix(from, to, j / RINGS);
      flat.push(hole.x + r * cos(a * RAD), 0, hole.z + r * sin(a * RAD));
      up.push(0, 1, 0);
    }
  });
  for (let i = 0; i < all.length; i++) {
    const p = i * (RINGS + 1), q = ((i + 1) % all.length) * (RINGS + 1);
    for (let j = 0; j < RINGS; j++) tri.push(p + j, q + j + 1, p + j + 1, p + j, q + j, q + j + 1);
  }
  const ground = new THREE.BufferGeometry();
  ground.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3));
  ground.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3));
  ground.setIndex(tri);
  return { walls, ground };
}

/**
 * Berkas matahari yang masuk lewat sebuah lubang. Arahnya ikut matahari look, warnanya ikut warna matahari, dan malam hari
 * tinggal samar. Dinding lubang memotongnya sendiri lewat kedalaman gambar.
 */
export function sunbeam(hole: Sinkhole, link: () => LookLink | undefined) {
  const N = 72, pos: number[] = [], side: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const a = (360 * i) / N, r = hole.rim(a) - 0.6;
    for (const t of [0, 1]) {
      pos.push(r * cos(a * RAD), t, r * sin(a * RAD));
      side.push(i / N);
    }
    if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('side', new THREE.Float32BufferAttribute(side, 1));
  geo.setIndex(idx);
  const uniforms = { toward: { value: new THREE.Vector3(0, 1, 0) }, glow: { value: new THREE.Color() }, deep: { value: -hole.y }, clock: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: /* glsl */ `
      attribute float side; uniform vec3 toward; uniform float deep;
      varying float down, along; varying vec3 at;
      void main() {
        down = position.y; along = side;
        vec3 p = vec3(position.x, 0., position.z) - toward / max(toward.y, .3) * deep * position.y * (1.0 + .02 * position.y);
        vec4 w = modelMatrix * vec4(p, 1.);
        at = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 glow; uniform float clock;
      varying float down, along; varying vec3 at;
      float bar(float x, float k, float s) { return .5 + .5 * sin(x * 6.2831853 * k + s); }
      void main() {
        vec3 n = normalize(cross(dFdx(at), dFdy(at))), v = normalize(cameraPosition - at);
        float face = pow(abs(dot(n, v)), 1.35);
        float rays = .35 + .65 * bar(along, 5., 1.3 + .05 * clock) * bar(along, 13., .4 - .04 * clock) + .25 * bar(along, 29., 2.);
        float fade = smoothstep(0., .04, down) * mix(1., .28, down);
        gl_FragColor = vec4(glow * face * rays * fade, 1.);
      }`,
  });
  const beam = new THREE.Mesh(geo, mat);
  beam.position.set(hole.x, 0, hole.z);
  beam.frustumCulled = true;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, hole.y / 2, 0), hypot(hole.r * 2, -hole.y));
  beam.userData.noChunk = true;
  beam.renderOrder = 4;
  beam.onBeforeRender = () => {
    const look = link();
    uniforms.toward.value.copy(sunDirection).normalize();
    uniforms.glow.value.copy(look ? look.sun.color : uniforms.glow.value.set(1, 0.94, 0.82)).multiplyScalar(0.085 * min(2.6, look ? look.sun.intensity : 2));
  };
  return { mesh: beam, tick: (seconds: number) => (uniforms.clock.value = seconds) };
}
