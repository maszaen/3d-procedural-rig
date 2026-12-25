# Rigmo Max

Studio film 3D prosedural: TypeScript, three.js, React, Vite. Mesinnya satu, film adalah data di atasnya.

**Sebelum mengerjakan apa pun**, baca [`rigmo-studio`](.claude/skills/rigmo-studio/SKILL.md) dan cari di
[katalog](docs/katalog.md) apakah yang dibutuhkan sudah ada. Yang baru didaftarkan supaya film berikutnya bisa memakainya
lagi. Susunan sistemnya di [docs/arsitektur.md](docs/arsitektur.md).

Aturan yang selalu berlaku:

- Yang bisa dipakai lagi (mesin, helper, benda, bunyi, alat) milik aplikasi: ditulis sebagai modul di `src/` atau `scripts/`.
  Folder project hanya berisi cerita, pose, kamera, penempatan, dan datanya.
- Base map terkunci. Perubahan untuk satu film ditulis di `elements` map project.
- Satu shader, satu mesin kendaraan, satu pencampur suara, satu gaya grafis. Atur lewat data, jangan membuat tandingannya.
- Kamera dan look yang diatur di Studio milik pemilik project. Jangan ditimpa tanpa diminta.
- Skrip dan uji tidak menulis ke `projects/`. Pakai `scripts/app.mjs` untuk membuka aplikasi.
- Teks di aplikasi berbahasa Inggris, tanpa tanda pisah panjang. Isi film mengikuti bahasa filmnya.
- Selesai = `npm run types`, `npm test`, dan `npm run build` lolos, dan hasil gambarnya sudah dilihat.

## Produksi film

Untuk pembuatan, revisi, atau peninjauan adegan film, wajib baca dan ikuti
[`rigmo-motion-review`](.agents/skills/rigmo-motion-review/SKILL.md) sebelum mulai.
Jangan nyatakan adegan selesai selama ada shot yang belum diperiksa secara visual
dari frame pertama sampai terakhir setelah revisi terakhirnya.

Untuk dialog, efek suara, dan mixing film, ikuti juga
[`rigmo-film-audio`](.agents/skills/rigmo-film-audio/SKILL.md).
