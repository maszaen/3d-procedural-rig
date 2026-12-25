---
name: rigmo-safe-render
description: Cara AMAN melihat, memotret, dan merender film Rigmo Max dari skrip tanpa menyentuh data atau browser pemilik project. Perintah siap pakai untuk gambar, lembar semua frame, dan video pratinjau, plus jebakan yang pernah terjadi. Baca SEBELUM membuka aplikasi di browser tersembunyi, mengambil frame, atau merender.
---

# Melihat dan merender dengan aman

Editor menyimpan sendiri setiap perubahan ke `projects/`. Pernah terjadi: browser uji menimpa kamera buatan pemilik
project. Sejak itu aturannya:

1. **Jangan menyentuh browser atau layar pemilik project.** Selalu aplikasi tersembunyi dari `scripts/app.mjs`: menyalakan
   server sendiri, profil kosong, dan semua permintaan yang menulis dijawab palsu.
2. Uji yang mengubah data hanya hidup di memori browser itu.
3. Menulis ke `projects/` hanya lewat `npm run scene`, yang membiarkan kamera dan look. `--kamera` hanya bila diminta, dan
   versi lamanya otomatis disalin ke `rigmo-data/trash/`.
4. Setelah pekerjaan besar, `git status` di `projects/` harus kosong atau berisi persis yang diminta.

```bash
npm run film -- <project>                                  # daftar shot
npm run film -- <project> <scene> --detik=3.5,10           # gambar
npm run film -- <project> <scene> --lembar                 # semua frame, satu lembar per shot
npm run film -- <project> <scene> --lembar=5,6 --lompat=2
npm run film -- <project> <scene> --video --rentang=0-240  # video bersuara
```

Hasil di `renders/tinjau/<scene>/` (tidak ikut git). Tambahkan `--lebar=640` untuk lebih cepat. Tanpa kartu grafis satu
frame memakan sekitar setengah detik, jadi jalankan pekerjaan panjang di latar belakang.

Render akhir untuk pemilik project memakai tombol **Render Film** di aplikasinya sendiri, suara dan subtitle ikut. Gambar dan
suaranya dihitung dengan cara yang sama dengan perintah di atas. Bedanya, gambar 3D-nya dibuat dua kali lebih besar (paling
besar 4K) lalu dikecilkan supaya semua tepi halus, dan dikodekan x264 dengan mutu tetap (`server/encoder.ts`): besar filenya
mengikuti isi gambarnya. Ketajaman hasil akhir jangan dinilai dari `npm run film`, tepinya memang lebih kasar.

## Jebakan

- Pendeteksi "kedip" per piksel salah tangkap gerak kamera cepat dan tekstur bintik tanah. Jangan menyatakan kedip hilang
  dari angka itu saja. Minta detiknya, lalu lihat frame-nya.
- Terlihat di viewport tapi hilang sebentar di render pada benda berulang (InstancedMesh) = batas pandangnya dihitung dari
  posisi awal. Pasang `frustumCulled = false` untuk instans yang bergerak.
- Kamera dengan kehalusan (`smooth` > 0) bergantung pada frame sebelumnya. Untuk memeriksanya pakai `--lembar` atau
  `--video`, bukan satu gambar lepas.
