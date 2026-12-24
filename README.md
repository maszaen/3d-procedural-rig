# Rigmo Max

Studio film 3D: peta, pemeran, kuda, kendaraan, kamera, cahaya, suara, dan render, semuanya di satu aplikasi.

```bash
npm install
npm run desktop
```

`npm run desktop` membuka aplikasi desktop. Pertama kali dijalankan, Electron diunduh dulu (sekitar 120 MB). Untuk memakainya
di browser: `npm run dev`. Render film tidak butuh program lain. FFmpeg hanya dipakai `npm run film -- <project> --video`.

| Baca | Isi |
| --- | --- |
| [docs/arsitektur.md](docs/arsitektur.md) | Project, scene, map, folder, dan perintah |
| [docs/folder-kerja.md](docs/folder-kerja.md) | File keluar masuk, skrip film, dan perintah `rigmo`. Untuk user dan AI |
| [docs/katalog.md](docs/katalog.md) | Semua yang bisa dipakai ulang |
| [docs/pintasan.md](docs/pintasan.md) | Semua pintasan. Di aplikasi: F1 |
| [AGENTS.md](AGENTS.md) | Aturan untuk AI yang bekerja di repo ini |
