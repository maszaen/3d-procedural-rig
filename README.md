# Rigmo Max

Studio film 3D: peta, pemeran, kuda, kendaraan, kamera, cahaya, suara, dan render, semuanya di satu aplikasi.

```bash
npm install
npm run desktop
```

`npm run desktop` membuka aplikasi desktop. Pertama kali dijalankan, Electron diunduh dulu (sekitar 120 MB). Untuk memakainya
di browser: `npm run dev`. Render film tidak butuh program lain. FFmpeg hanya dipakai `npm run film -- <project> --video`.

## Aplikasi yang dipasang

```bash
npm run installer
```

Hasilnya `dist-app/Rigmo Max Setup <versi>.exe`, bisa dipasang di komputer mana pun tanpa Node, git, atau kode sumber ini.
Project disimpan di folder kerja pilihan user, bawaannya `Documents/Rigmo Max`. Untuk memakai project di repo ini, pilih
folder repo-nya lewat File, Change Work Folder. Installer-nya belum ditandatangani, jadi Windows menampilkan peringatan saat
pertama dibuka: pilih More info, lalu Run anyway.

| Baca | Isi |
| --- | --- |
| [docs/arsitektur.md](docs/arsitektur.md) | Project, scene, map, folder, dan perintah |
| [docs/folder-kerja.md](docs/folder-kerja.md) | File keluar masuk, skrip film, dan perintah `rigmo`. Untuk user dan AI |
| [docs/katalog.md](docs/katalog.md) | Semua yang bisa dipakai ulang |
| [docs/pintasan.md](docs/pintasan.md) | Semua pintasan. Di aplikasi: F1 |
| [AGENTS.md](AGENTS.md) | Aturan untuk AI yang bekerja di repo ini |
