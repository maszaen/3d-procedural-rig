/** Halaman pembantu `bake.mjs`: mengolah gambar ranting dan kulit kayu, memotret pohon. Tidak ikut di aplikasi. */
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BLOOMS, pad, reed, rings, saguaro, spines, wheat, type G } from './draw';

const picture = (url: string) => new Promise<HTMLImageElement>((ok, no) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = () => no(new Error('gambar rusak'));
  i.src = url;
});
const paper = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const;
};

/** Kotak terkecil yang memuat gambar ranting, dan letak pangkalnya. */
function crop(img: HTMLImageElement) {
  const [, g] = paper(img.width, img.height);
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, img.width, img.height).data;
  let x0 = img.width, x1 = 0, y0 = img.height, y1 = 0, stem = 0, n = 0;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (d[(y * img.width + x) * 4 + 3] > 40) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  for (let y = y1 - 12; y <= y1; y++) for (let x = x0; x <= x1; x++) if (d[(y * img.width + x) * 4 + 3] > 40) (stem += x), n++;
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, stem: (stem / Math.max(1, n) - x0) / (x1 - x0 + 1) };
}

/** Lumut janggut (Spanish moss): untaian tipis kelabu hijau. */
function moss(w: number, h: number) {
  const [c, g] = paper(w, h);
  let s = 77;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.lineCap = 'round';
  for (let i = 0; i < 230; i++) {
    let x = w * (0.5 + (rnd() - 0.5) * 0.5), y = rnd() * h * 0.12;
    const len = h * (0.25 + 0.72 * rnd() ** 0.8) * (1 - Math.abs(x / w - 0.5) * 1.1), tone = 96 + rnd() * 74;
    g.strokeStyle = `rgb(${tone * 0.98},${tone * 1.02},${tone * 0.78})`;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 22; k++) {
      x += (rnd() - 0.5) * w * 0.05 + (w / 2 - x) * 0.012;
      y += len / 22;
      g.lineTo(x, y);
      if (rnd() < 0.5) (g.lineTo(x + (rnd() - 0.5) * w * 0.09, y + rnd() * h * 0.03), g.moveTo(x, y));
    }
    g.lineWidth = 1.6 + rnd() * 2.6;
    g.stroke();
  }
  return c;
}

/** Warna di balik tepi daun diteruskan ke bagian kosong, supaya tidak ada garis putih atau hitam di pinggirnya. */
function bleed(g: CanvasRenderingContext2D, w: number, h: number) {
  const img = g.getImageData(0, 0, w, h), base = img.data;
  type Layer = { w: number; h: number; d: Float32Array };
  const layers: Layer[] = [];
  let d = new Float32Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const a = base[i * 4 + 3] / 255;
    for (let k = 0; k < 3; k++) d[i * 4 + k] = base[i * 4 + k] * a;
    d[i * 4 + 3] = a;
  }
  layers.push({ w, h, d });
  for (let lw = w, lh = h; lw > 1 && lh > 1; ) {
    const nw = lw >> 1, nh = lh >> 1, next = new Float32Array(nw * nh * 4);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) for (let k = 0; k < 4; k++) {
      const q = (y * 2 * lw + x * 2) * 4 + k;
      next[(y * nw + x) * 4 + k] = d[q] + d[q + 4] + d[q + lw * 4] + d[q + lw * 4 + 4];
    }
    layers.push({ w: nw, h: nh, d: next });
    (d = next), (lw = nw), (lh = nh);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (base[i + 3] > 250) continue;
    for (const l of layers) {
      const q = (Math.min(l.h - 1, Math.floor((y * l.h) / h)) * l.w + Math.min(l.w - 1, Math.floor((x * l.w) / w))) * 4, a = l.d[q + 3];
      if (a < (l === layers[0] ? 0.9 : 0.35)) continue;
      for (let k = 0; k < 3; k++) base[i + k] = l.d[q + k] / a;
      break;
    }
  }
  return img;
}

const webp = (c: HTMLCanvasElement, q: number) => c.toDataURL('image/webp', q);
/** Warna penuh dan bentuk tepinya terpisah: kanvas membuang warna di bagian yang bening. Digabung `bake.mjs`. */
function split(g: CanvasRenderingContext2D, w: number, h: number, q: number) {
  const img = bleed(g, w, h), [a, ga] = paper(w, h), [b, gb] = paper(w, h), solid = new ImageData(new Uint8ClampedArray(img.data), w, h);
  for (let i = 3; i < solid.data.length; i += 4) solid.data[i] = 255;
  ga.putImageData(solid, 0, 0);
  gb.putImageData(img, 0, 0);
  return { color: webp(a, q), shape: webp(b, 0.3) };
}
const SIZE = 2048, PAD = 12, SMALL = 1024;
type Tile = { u0: number; v0: number; u1: number; v1: number; ratio: number; stem: number };

let scene: T.Scene, models: Record<string, T.Mesh>, tex: Record<string, T.Texture>, facts: Record<string, { bark: string; sheet: string; forms: Array<{ name: string; tall: number; wide: number }> }>;
const load = async (url: string, color: boolean) => {
  const t = new T.Texture(await picture(url));
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
};
function stage(w: number, h: number) {
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(w, h);
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFSoftShadowMap;
  r.toneMapping = T.ACESFilmicToneMapping;
  scene = new T.Scene();
  scene.background = new T.Color(0xb9cfe2);
  scene.add(new T.HemisphereLight('#f6fbff', '#e3c7a4', 1.43));
  const sun = new T.DirectionalLight('#ffefda', 3.32);
  sun.position.set(60, 84, 55);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 50, bottom: -30, near: 1, far: 260 });
  sun.shadow.mapSize.set(8192, 4096);
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  const floor = new T.Mesh(new T.PlaneGeometry(500, 500), new T.MeshStandardMaterial({ color: 0x9a9460, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  return r;
}
function plant(kind: string, name: string, lod: string, x: number, z = 0) {
  const g = new T.Group(), { bark, sheet } = facts[kind], some = models[`${name}.${lod}.wood`] ?? models[`${name}.${lod}.leaf`];
  const wood = new T.Mesh(models[`${name}.${lod}.wood`]?.geometry ?? new T.BufferGeometry(), new T.MeshStandardMaterial({ map: tex[`bark-${bark}.webp`], normalMap: tex[`bark-${bark}-normal.webp`], vertexColors: true, roughness: 0.95 }));
  const leaf = new T.Mesh(models[`${name}.${lod}.leaf`]?.geometry ?? new T.BufferGeometry(), new T.MeshStandardMaterial({ map: tex[`${sheet}.webp`], alphaTest: 0.42, side: T.DoubleSide, vertexColors: true, roughness: 0.9 }));
  leaf.material.forceSinglePass = true;
  for (const m of [wood, leaf]) {
    if (!m.geometry.index) continue;
    m.scale.copy(some.scale);
    m.castShadow = m.receiveShadow = true;
    (m.material as T.MeshStandardMaterial).onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('normal *= faceDirection;', '');
      s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR_ALPHA\nvColor.a = 1.;\n#endif');
    };
    g.add(m);
  }
  g.position.set(x, 0, z);
  scene.add(g);
}

const lab = {
  /** Lembar daun: tiap ranting di kotaknya sendiri. `poplar` = daun aspen yang masih hijau. */
  async leaves(twigs: Record<string, string>) {
    const [, g] = paper(SIZE, SIZE), atlas: Record<string, Tile> = {};
    const rows = [['pine', 'oak', 'aspen'], ['ash', 'poplar', 'moss']];
    for (const [j, row] of rows.entries()) {
      let x = PAD;
      const H = SIZE / 2 - 2 * PAD;
      for (const name of row) {
        const y = j * (SIZE / 2) + PAD;
        let w: number, stem = 0.5;
        if (name === 'moss') {
          w = 430;
          // Pangkalnya di bawah lembar, sama seperti ranting: lumut digambar terbalik lalu digantung ke bawah.
          g.save();
          g.translate(x + w / 2, y + H / 2);
          g.rotate(Math.PI);
          g.drawImage(moss(w, H), -w / 2, -H / 2);
          g.restore();
        } else {
          const img = await picture(twigs[name === 'poplar' ? 'aspen' : name]), k = crop(img);
          w = Math.round((H * k.w) / k.h);
          stem = k.stem;
          g.imageSmoothingQuality = 'high';
          g.filter = name === 'poplar' ? 'hue-rotate(33deg) saturate(0.66) brightness(0.86)' : 'none';
          g.drawImage(img, k.x, k.y, k.w, k.h, x, y, w, H);
          g.filter = 'none';
        }
        atlas[name] = { u0: x / SIZE, u1: (x + w) / SIZE, v0: 1 - (y + H) / SIZE, v1: 1 - y / SIZE, ratio: w / H, stem };
        x += w + 2 * PAD;
      }
      console.log(`baris ${j + 1}: ${x} dari ${SIZE}`);
      if (x > SIZE) throw new Error('lembar daun penuh');
    }
    return { sheet: split(g, SIZE, SIZE, 0.84), atlas };
  },
  /** Lembar kedua untuk tanaman kecil: rumput dan daun berfoto, sisanya dilukis di `draw.ts`. */
  async small({ grass, ash }: Record<string, string>) {
    const [, g] = paper(SMALL, SMALL), atlas: Record<string, Tile> = {}, P = 10;
    const put = (name: string, x: number, y: number, w: number, h: number, paint: (g: G, w: number, h: number) => void) => {
      // Dilukis dua kali lebih besar lalu diperkecil, supaya pinggirnya halus.
      const [c, k] = paper(w * 2, h * 2);
      paint(k, w * 2, h * 2);
      g.imageSmoothingQuality = 'high';
      g.drawImage(c, x, y, w, h);
      atlas[name] = { u0: x / SMALL, u1: (x + w) / SMALL, v0: 1 - (y + h) / SMALL, v1: 1 - y / SMALL, ratio: w / h, stem: 0.5 };
    };
    const photo = async (url: string, color?: [string, string]) => {
      const img = await picture(url), k = crop(img);
      return [k.w / k.h, (g: G, w: number, h: number) => {
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, k.x, k.y, k.w, k.h, 0, 0, w, h);
        if (!color) return;
        const fill = g.createLinearGradient(0, h, 0, 0);
        fill.addColorStop(0, color[0]);
        fill.addColorStop(1, color[1]);
        g.globalCompositeOperation = 'multiply';
        g.fillStyle = fill;
        g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = 'destination-in';
        g.drawImage(img, k.x, k.y, k.w, k.h, 0, 0, w, h);
      }] as const;
    };
    const [rg, drawGrass] = await photo(grass, ['#7c8a42', '#e2d590']), [ra, drawAsh] = await photo(ash);
    put('grass', P, P, Math.round(380 * rg), 380, drawGrass);
    let x = 2 * P + Math.round(380 * rg);
    put('sprig', x, P, Math.round(380 * ra), 380, drawAsh);
    x += Math.round(380 * ra) + P;
    put('reed', x, P, 960 - x, 380, reed);
    put('wheat', P, 400, 220, 520, wheat);
    put('pad', 240, 400, 330, 330, pad);
    put('rings', 240, 740, 180, 180, rings);
    ['daisy', 'susan', 'cornflower', 'poppy'].forEach((n, i) => put(n, 580 + (i % 2) * 195, 400 + (i >> 1) * 195, 185, 185, BLOOMS[n]));
    put('spines', 978, P, 36, SMALL - 2 * P, spines);
    return { sheet: split(g, SMALL, SMALL, 0.88), atlas };
  },
  /** Kulit saguaro dan reliefnya. */
  cactus() {
    const S = 1024, [c, g] = paper(S, S), [, d] = paper(S, S), [n, h] = paper(512, 512);
    saguaro(g, d, S);
    const up = d.getImageData(0, 0, S, S).data, out = new ImageData(S, S), at = (x: number, y: number) => up[(((y + S) % S) * S + ((x + S) % S)) * 4] / 255, [full, f] = paper(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = (at(x - 2, y) - at(x + 2, y)) * 1.6, dy = (at(x, y + 2) - at(x, y - 2)) * 1.6, l = Math.hypot(dx, dy, 1), i = (y * S + x) * 4;
      out.data.set([(dx / l) * 127.5 + 127.5, (dy / l) * 127.5 + 127.5, (1 / l) * 127.5 + 127.5, 255], i);
    }
    f.putImageData(out, 0, 0);
    h.imageSmoothingQuality = 'high';
    h.drawImage(full, 0, 0, 512, 512);
    return { color: webp(c, 0.86), normal: webp(n, 0.88) };
  },
  async bark({ color, normal }: { color: string; normal: string }) {
    const [a, ga] = paper(1024, 1024), [b, gb] = paper(512, 512);
    ga.drawImage(await picture(color), 0, 0, 1024, 1024);
    gb.imageSmoothingQuality = 'high';
    gb.drawImage(await picture(normal), 0, 0, 512, 512);
    return { color: webp(a, 0.8), normal: webp(b, 0.85) };
  },
  async load(glb: string, pictures: Record<string, string>, info: typeof facts) {
    facts = info;
    const bin = Uint8Array.from(atob(glb), (c) => c.charCodeAt(0)), { scene: s } = await new GLTFLoader().parseAsync(bin.buffer, '');
    models = {};
    s.traverse((o) => { if (o instanceof T.Mesh) models[o.name.includes('.') ? o.name : (o.userData.name ?? o.name)] = o; });
    tex = {};
    for (const [n, url] of Object.entries(pictures)) tex[n] = await load(url, !n.includes('normal'));
    console.log(Object.keys(models).slice(0, 6).join(' '), Object.keys(models).length);
  },
  /** Potret satu pohon dari `N` x `N` arah setengah bola: warna dan arah hadapnya. `half` = setengah lebar dan tinggi kotaknya (m). */
  shoot(name: string, bark: string, sheet: string, half: [number, number], mid: number, N: number, px: [number, number]) {
    const S = 4, [w, h] = [px[0] * N, px[1] * N], r = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, alpha: true }), s = new T.Scene(), mats: T.ShaderMaterial[] = [];
    r.setSize(w * S, h * S);
    r.setClearColor(0, 0);
    for (const part of ['wood', 'leaf']) {
      if (!models[`${name}.near.${part}`]) continue;
      const m = new T.ShaderMaterial({
        side: part === 'leaf' ? T.DoubleSide : T.FrontSide, uniforms: { map: { value: tex[part === 'leaf' ? `${sheet}.webp` : `bark-${bark}.webp`] }, facing: { value: 0 }, cut: { value: part === 'leaf' ? 0.42 : 0 } },
        vertexShader: 'attribute vec4 color; varying vec2 at; varying vec3 tone, n; void main() { at = uv; tone = color.rgb; n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform sampler2D map; uniform float facing, cut; varying vec2 at; varying vec3 tone, n;
          void main() { vec4 t = texture2D(map, at); if (t.a < cut) discard; gl_FragColor = vec4(t.rgb * tone, 1.);
            if (facing > .5) { gl_FragColor = vec4(normalize(n) * .5 + .5, 1.); return; }
            #include <colorspace_fragment>
          }`,
      }), mesh = new T.Mesh(models[`${name}.near.${part}`].geometry, m);
      mesh.scale.copy(models[`${name}.near.wood`].scale);
      mats.push(m);
      s.add(mesh);
    }
    const out = [0, 1].map((facing) => {
      mats.forEach((m) => (m.uniforms.facing.value = facing));
      r.setScissorTest(true);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const u = (i / (N - 1)) * 2 - 1, v = (j / (N - 1)) * 2 - 1, x = (u + v) / 2, z = (u - v) / 2, d = new T.Vector3(x, 1 - Math.abs(x) - Math.abs(z), z).normalize();
        const c = new T.OrthographicCamera(-half[0], half[0], half[1], -half[1], 0.1, 200), right = d.y > 0.999 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0).cross(d).normalize();
        c.up.copy(d).cross(right);
        c.position.copy(d).multiplyScalar(60).setY(d.y * 60 + mid);
        c.lookAt(0, mid, 0);
        const box = [i * px[0] * S, j * px[1] * S, px[0] * S, px[1] * S] as const;
        r.setViewport(...box);
        r.setScissor(...box);
        r.render(s, c);
      }
      const k = facing ? 2 : 1, [, g] = paper(w / k, h / k);
      g.imageSmoothingQuality = 'high';
      g.drawImage(r.domElement, 0, 0, w / k, h / k);
      return split(g, w / k, h / k, facing ? 0.8 : 0.78);
    });
    r.dispose();
    r.forceContextLoss();
    return { color: out[0], facing: out[1].color };
  },
  /** Semua jenis berjajar. */
  show(lod: string) {
    const list = Object.entries(facts).flatMap(([k, f]) => f.forms.map((x) => ({ k, ...x }))).filter((f) => f.tall > 3), r = stage(2000, 1100), rows = [list.slice(0, Math.ceil(list.length / 2)), list.slice(Math.ceil(list.length / 2))];
    rows.forEach((row, j) => {
      let x = -row.reduce((s, f) => s + f.wide * 2 + 1.6, 0) / 2;
      for (const f of row) (plant(f.k, f.name, lod, (x += f.wide + 0.8), -j * 24), (x += f.wide + 0.8));
    });
    const c = new T.PerspectiveCamera(26, 2000 / 1100, 0.5, 600);
    c.position.set(0, 13, 78);
    c.lookAt(0, 9.5, 0);
    r.render(scene, c);
    r.render(scene, c);
    const url = r.domElement.toDataURL('image/jpeg', 0.92);
    r.dispose();
    return url;
  },
  /** Yang kecil, dari dekat. */
  tiny(lod = 'near') {
    const r = stage(2000, 1100), list = Object.entries(facts).flatMap(([k, f]) => f.forms.map((x) => ({ k, ...x }))).filter((f) => f.tall < 1.4), rows = [list.filter((f) => f.tall <= 0.6 && f.k !== 'log'), list.filter((f) => f.tall > 0.6 || f.k === 'log')];
    rows.forEach((row, j) => {
      let x = -row.reduce((s, f) => s + f.wide * 2 + 0.25, 0) / 2;
      for (const f of row) (plant(f.k, f.name, lod, (x += f.wide + 0.125), -j * 2 + 1.6), (x += f.wide + 0.125));
    });
    plant('saguaro', 'saguaro2', 'near', -4.4, -4);
    plant('saguaro', 'saguaro4', 'near', 0.6, -5.5);
    plant('saguaro', 'saguaro1', 'near', 4.4, -4);
    const c = new T.PerspectiveCamera(32, 2000 / 1100, 0.1, 600);
    c.position.set(0, 2.1, 9.4);
    c.lookAt(0, 1.15, 0);
    r.render(scene, c);
    r.render(scene, c);
    const url = r.domElement.toDataURL('image/jpeg', 0.92);
    r.dispose();
    return url;
  },
  /** Setinggi mata, dari dekat. */
  close() {
    const r = stage(2000, 1100), list = Object.entries(facts).map(([k, f]) => ({ k, ...f.forms[0] }));
    let x = -16;
    for (const f of list.slice(0, 5)) (plant(f.k, f.name, 'near', x, 0), (x += 8));
    const c = new T.PerspectiveCamera(50, 2000 / 1100, 0.1, 600);
    c.position.set(-3, 1.7, 12);
    c.lookAt(0, 5.5, 0);
    r.render(scene, c);
    r.render(scene, c);
    const url = r.domElement.toDataURL('image/jpeg', 0.92);
    r.dispose();
    return url;
  },
};
export type Lab = typeof lab;
Object.assign(window, { lab });
