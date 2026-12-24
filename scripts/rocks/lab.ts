/** Halaman pembantu `bake.mjs`: mengolah foto batu dan memotret hasilnya dengan bahan yang dipakai aplikasi. Tidak ikut di aplikasi. */
import * as T from 'three';
import { layRocks, ROCK_FORMS, type Rock } from '../../src/assets/rocks';

const picture = (url: string) => new Promise<HTMLImageElement>((ok, no) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = () => no(new Error('gambar rusak'));
  i.src = url;
});
const SIZE = 1024;
const paper = () => {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high';
  return [c, g] as const;
};
const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), toScreen = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

const lab = {
  /**
   * Foto batu jadi netral: rata-ratanya sama di ketiga warna (warna batunya dari map), dan terang gelap yang lebar diratakan
   * supaya ulangannya tidak kelihatan. `vivid` = kuatnya beda warna di dalam foto, `punch` = kontrasnya.
   */
  async photo(url: string, normal: string, { vivid, punch, even }: { vivid: number; punch: number; even: number }) {
    const [a, g] = paper(), [b, h] = paper(), N = SIZE * SIZE;
    g.drawImage(await picture(url), 0, 0, SIZE, SIZE);
    h.drawImage(await picture(normal), 0, 0, SIZE, SIZE);
    const img = g.getImageData(0, 0, SIZE, SIZE), d = img.data, v = new Float32Array(N * 3), mean = [0, 0, 0], C = 10, cell = SIZE / C, wide = new Float32Array(C * C), at = (i: number, j: number) => wide[((j + C) % C) * C + ((i + C) % C)];
    for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) mean[k] += (v[i * 3 + k] = toLinear(d[i * 4 + k] / 255)) / N;
    for (let i = 0; i < N; i++) wide[Math.min(C - 1, Math.floor(Math.floor(i / SIZE) / cell)) * C + Math.min(C - 1, Math.floor((i % SIZE) / cell))] += (v[i * 3] / mean[0] + v[i * 3 + 1] / mean[1] + v[i * 3 + 2] / mean[2]) / 3 / (cell * cell);
    const sum = [0, 0, 0];
    for (let i = 0; i < N; i++) {
      const x = (i % SIZE) / cell - 0.5, y = Math.floor(i / SIZE) / cell - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), s = (t: number) => t * t * (3 - 2 * t), u = s(x - x0), w = s(y - y0);
      const low = (at(x0, y0) * (1 - u) + at(x0 + 1, y0) * u) * (1 - w) + (at(x0, y0 + 1) * (1 - u) + at(x0 + 1, y0 + 1) * u) * w, c = [0, 1, 2].map((k) => v[i * 3 + k] / mean[k] / low ** even), grey = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      for (let k = 0; k < 3; k++) sum[k] += (v[i * 3 + k] = Math.max(0.001, grey + (c[k] - grey) * vivid) ** punch) / N;
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) d[i * 4 + k] = 255 * toScreen(Math.min(1, (0.36 * v[i * 3 + k]) / sum[k]));
    g.putImageData(img, 0, 0);
    return { color: a.toDataURL('image/webp', 0.86), normal: b.toDataURL('image/webp', 0.88) };
  },
  /** Contoh: semua bentuk berjajar, dekat, dan satu tebing. */
  async show(view: 'row' | 'levels' | 'close' | 'near', w = 1600, h = 900) {
    const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), s = new T.Scene(), rocks: Rock[] = [];
    r.setSize(w, h);
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    r.toneMapping = T.ACESFilmicToneMapping;
    s.background = new T.Color(0xb9cfe2);
    s.add(new T.HemisphereLight('#f6fbff', '#e3c7a4', 1.43));
    const sun = new T.DirectionalLight('#ffefda', 3.32), floor = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshStandardMaterial({ color: 0x9a9460, roughness: 1 }));
    sun.name = 'Sun';
    sun.position.set(30, 42, 27);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 140 });
    sun.shadow.mapSize.set(4096, 4096);
    sun.shadow.bias = -0.0004;
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    s.add(sun, floor);
    const c = new T.PerspectiveCamera(30, w / h, 0.05, 500), add = (x: number, z: number, sx: number, sy: number, sz: number, yaw: number, mat: string, skin: Rock['skin'], sink = 0.72) => rocks.push({ x, y: sy * sink, z, sx, sy, sz, yaw, mat, skin });
    if (view === 'close') {
      add(-0.9, 0, 0.8, 0.62, 0.7, 0.4, 'rock', 'mossy');
      add(0.75, 0.2, 0.36, 0.25, 0.44, 1, 'rockDark', 'mossy');
      add(1.5, -0.6, 0.62, 0.5, 0.7, 2, 'redRock', 'dry');
      add(0.2, -2.4, 1.6, 1.3, 1.3, 2.4, 'rock', 'dry');
      add(-3.4, -3, 3.1, 3.4, 2.8, 0.2, 'rockDark', 'mossy');
      add(3.6, -3.2, 2.9, 2.2, 2.6, 1.9, 'redRockDark', 'dry');
      c.position.set(0.2, 1.5, 5.2);
      c.lookAt(0, 0.65, 0);
    } else if (view === 'near') {
      add(-2.4, 0, 2.9, 2.4, 2.6, 1.9, 'redRockDark', 'dry');
      add(3, 0, 3.1, 3.4, 2.8, 0.2, 'rock', 'mossy');
      c.position.set(0.2, 2.4, 8.4);
      c.lookAt(0.2, 2.2, 0);
    } else {
      const sizes = [0.4, 0.42, 0.9, 1, 1.9, 2.2, 3, 3.4, 3.8];
      let x = -16.5;
      for (const [j, skin] of (['mossy', 'dry'] as const).entries()) {
        x = -16.5;
        for (const [i, k] of sizes.entries()) (add((x += k), -j * 9, k, k * 0.8, k * 0.92, i, `${j ? 'redRock' : 'rock'}${i % 2 ? '' : 'Dark'}`, skin), (x += k + 0.25));
      }
      c.position.set(0, 7, view === 'row' ? 40 : 150);
      if (view === 'levels') c.fov = 8.2;
      c.updateProjectionMatrix();
      c.lookAt(0, 1.4, -3);
    }
    const f = layRocks(s, rocks, { rock: 0x8b8679, rockDark: 0x5f5a52, redRock: 0xb5603f, redRockDark: 0x8a432e })!;
    await f.ready;
    c.userData.pixelsHigh = h;
    c.updateMatrixWorld();
    if (view === 'levels') c.userData.pixelsHigh = h / 4;
    r.render(s, c);
    r.render(s, c);
    const url = r.domElement.toDataURL('image/jpeg', 0.92), drawn = { ...f.drawn, tris: r.info.render.triangles };
    f.dispose();
    r.dispose();
    r.forceContextLoss();
    return { url, drawn };
  },
  forms: ROCK_FORMS,
};
export type Lab = typeof lab;
Object.assign(window, { lab });
