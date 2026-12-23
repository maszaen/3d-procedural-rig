# Memeriksa tanpa render penuh

## 1. Mengukur dari skrip, tanpa browser

Kode dunia dan gerak jalan di Node. Tulis berkas `.ts` sementara di scratchpad (atau `scripts/` bila berguna lagi) lalu
`npm run ts -- berkas.ts`.

```ts
import { baseMap } from '../src/maps/catalog';
import { buildSpecTerrain } from '../src/sim/worlds';
import { Locomotion } from '../src/sim/locomotion';
import { NavSystem, NAV_R } from '../src/sim/nav';

const spec = baseMap('copper_valley').spec, T = buildSpecTerrain(spec), nav = new NavSystem(T, spec.navBounds, NAV_R);
const l = new Locomotion(T); l.nav = nav; l.reset(0, 0, 0, 0); l.moveTo(37.5, -10.2, 1.8);
for (let i = 0; i < 120 * 30 && l.cmd.mode === 'target'; i++) { l.step(1 / 120); if (i % 120 === 0) console.log((i / 120), l.x.toFixed(1), l.z.toFixed(1), l.speed.toFixed(1)); }
```

Yang dicari: laju turun tanpa sebab, dua badan di tempat yang sama, mondar-mandir, aktor tidak berangkat sesudah turun kuda.

**Garis pandang** antara dua titik (dinding lebih tinggi dari 2,2 m):

```ts
const seen = (ax, az, bx, bz) => !T.solids.some((q) => {
  if (q.y1 <= 2.2) return false;
  const c = Math.cos(q.yaw), s = Math.sin(q.yaw);
  for (let u = 0.01; u < 0.995; u += 0.004) {
    const x = ax + (bx - ax) * u - q.cx, z = az + (bz - az) * u - q.cz;
    if (Math.abs(x * c - z * s) < q.hu && Math.abs(x * s + z * c) < q.hv) return true;
  }
  return false;
});
```

## 2. Melihat film

```bash
npm run film -- <project> <scene>                    # daftar shot dan batas frame-nya
npm run film -- <project> <scene> --detik=3.5,10     # gambar pada detik itu
npm run film -- <project> <scene> --lembar=5         # semua frame shot 5, bernomor
npm run film -- <project> <scene> --video --rentang=240-480
```
Hasilnya di `renders/tinjau/<scene>/`. Perintah ini membuka aplikasi tersembunyi dan tidak menulis ke folder project.

## 3. Memeriksa keadaan di dalam aplikasi

`window.rigmo` di konsol: `session` (data dan perintah), `stage` (`horseSlots`, `locateActor(id, frame)`), `engine`
(`terrain`, `cam`), dan `film` (`open`, `frame`, `sheet`, `sound`). Dari skrip pakai `openApp()` di `scripts/app.mjs`.

## 4. Peta tampak atas

`node scripts/map-thumbs.mjs <id>` memotret base map. Sudut lain: salin satu baris `VIEWS`. Untuk gambar tegak lurus, taruh
kamera tinggi menghadap ke bawah dengan focal panjang.
