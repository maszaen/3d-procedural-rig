# Folder kerja Rigmo

Semua yang dibuat di Rigmo ada di satu folder kerja, dalam file yang bisa dibaca dan diedit. Aplikasi yang sedang terbuka
memantau folder ini: file yang diubah dari luar langsung tampil, dan Ctrl+Z di aplikasi membatalkannya. Dokumen ini untuk
user dan untuk AI yang membantu dari luar aplikasi.

```
projects/<project>/project.json          judul, map milik project, urutan scene
projects/<project>/scenes/<scene>.json   kamera, shot, gerak, look, grafis, suara
projects/<project>/media/                suara milik project, ditulis `media/<file>` di data scene
projects/<project>/skrip/index.ts        kode khusus film ini (boleh tidak ada)
maps/  looks/  actor-anim/takes/         base map, preset look, dan rekaman gerak buatan sendiri
renders/                                 gambar dan video hasil perintah
rigmo-data/                              tempat sampah dan data komputer ini. Jangan diedit
```

Yang sudah tersedia (map, kendaraan, benda, look, pose, grafis, suara) ada di [katalog](katalog.md). Bentuk data scene ada di
tipe `RigmoProject` (`rigmo/studio/rigmoFormat`), dan contoh terbaiknya file scene yang sudah ada. Skrip diperiksa dengan
`npx -p typescript tsc -p .`.

## Tiga cara mengubah film

1. **Edit filenya.** Ubah JSON scene, simpan, selesai. Kalau di aplikasi masih ada editan yang belum tersimpan, user
   diminta memilih versi mana yang dipakai, jadi tidak ada yang tertimpa.
2. **`rigmo jalankan ubah.ts`** untuk perubahan yang lebih enak dihitung. Hasilnya satu langkah undo:

   ```ts
   import type { RigmoSession } from 'rigmo/studio/rigmoSession';

   export default ({ session }: { session: RigmoSession }) => {
     for (const cam of session.cameras) session.updateCameraMeta(cam.id, { locked: true });
     return session.cameras.length;
   };
   ```
3. **Skrip film** untuk yang bergerak menurut waktu dan tidak bisa ditulis sebagai data: properti, air, asap, mesin.
   Tulis di `projects/<project>/skrip/index.ts`. Dimuat saat project dibuka, dan dimuat ulang setiap disimpan:

   ```ts
   import * as THREE from 'three';
   import { registerFilmSet } from 'rigmo/studio/filmSets';

   registerFilmSet('id_scene', {
     build({ root }) {
       const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5), new THREE.MeshStandardMaterial({ color: '#ffb020' }));
       root.add(ball);
       return {
         update: (t) => ball.position.set(0, 1 + Math.sin(t * 2), 0), // t = detik film, jangan memakai jam atau Math.random
         hide: () => ball.removeFromParent(),
       };
     },
   });
   ```

   Seluruh mesin bisa diimpor sebagai `rigmo/<folder>/<berkas>`. Skrip yang salah tidak menghentikan aplikasi: tulisan
   "Skrip bermasalah" muncul di kanan atas, dan `rigmo status` memberi tahu sebabnya.

## Perintah `rigmo`

Dikerjakan oleh aplikasi yang sedang terbuka, memakai kartu grafis komputer ini. Dari kode sumber: `npm run rigmo -- status`.

| Perintah | Guna |
| --- | --- |
| `rigmo status` | Project, scene, frame, dan kamera yang sedang dilihat user |
| `rigmo daftar` | Semua project dan scene |
| `rigmo buka <project> [scene]` | Buka di aplikasi |
| `rigmo gambar --detik=3,8` | Gambar film pada detik itu, atau `--frame=90,170`. Layar user kembali seperti semula |
| `rigmo gambar --lembar` | Satu lembar berisi tengah tiap shot |
| `rigmo jalankan <berkas.ts>` | Ubah project dengan kode |
| `rigmo render --keluar=film.mp4` | Render film. Pilihan: `--ukuran=720`, `1080`, `1440`, `2160`, `--scene`, `--dari=0 --sampai=120`, `--cepat` (tepi tidak dihaluskan) |

`rigmo gambar <project> <scene>` mengambil gambar project lain tanpa menutup yang sedang dibuka user.

## File yang bisa dipindah

Semua berakhiran `.rigmo`, dibuka lewat File, Buka atau impor (Ctrl+O).

| File | Isi | Dibuat lewat |
| --- | --- | --- |
| Project | ZIP: seluruh folder project beserta suara, skrip, dan preset look yang dipakai | File, Save a Copy (Ctrl+Shift+S) |
| Look, map, kamera | JSON | Menu File, Export |
| Grafis, pemeran, rekaman gerak | JSON | Tombol Export di panelnya |

File JSON-nya berbentuk `{ "rigmo": "look", "versi": 1, "nama": "...", "isi": { ... } }`, jadi AI bisa membuatnya langsung.
Project dari orang lain yang membawa skrip selalu ditanyakan dulu sebelum skripnya dipakai.

## Aturan

- Kamera dan look yang sudah diatur user tidak diubah kecuali diminta.
- Base map tidak diubah. Perubahan tempat untuk satu film ditulis di `elements` map project.
- Angka acak selalu dari benih tetap (`mulberry32` di `rigmo/sim/mathx`), supaya gambarnya sama setiap diputar.
- Teks di film mengikuti bahasa filmnya, tanpa tanda pisah panjang.
- Sebelum bilang selesai, lihat hasilnya lewat `rigmo gambar`.
