# Rigmo Studio · Outro dengan VO

[Video siap pakai](../Rigmo-Studio-Outro.mp4) · [Animasi HTML asli](../Rigmo-Studio.html) · [Sumber gerak](../intro.js) · [Sumber suara](../outro.py) · [Mix WAV](../Rigmo-Studio-Outro.wav)

S01 mencakup F000–311, satu pengambilan sepanjang 5,2 detik pada 60 fps. Seluruh 312 frame diperiksa ulang berurutan dari MP4 hasil render 1920 × 1080 setelah koreksi tipografi. Tidak ada subtitle atau potongan tambahan.

## Jarak huruf

Lekukan S menyisakan ruang kosong di bawah palang T. Penyesuaian jarak optis pada pasangan S–T dan T–U dilakukan sebelum menghitung titik tengah tulisan. Pada frame terakhir, celah S–T berkurang dari 18 menjadi 8 piksel dan T–U dari 17 menjadi 13 piksel. Tulisan tetap di tengah selama animasi. [Perbandingan sebelum di atas dan sesudah di bawah](spacing.png).

| Waktu | Gambar dan suara |
| --- | --- |
| 0,00–0,75 dtk | Cahaya muncul dari kiri. Suara udara mengikuti sapuan biru, disertai nada rendah saat buku terangkat. |
| 0,75–2,42 dtk | Tujuh aksen mengikuti waktu buka tiap lembar kaca di fungsi draw. Denting menyebar ke kiri dan kanan. |
| 2,42–2,96 dtk | Saat lambang memutih, nada rendah terakhir berbunyi dan efek mereda. Pada uji pertama denting berakhir terlalu cepat. Versi ini mempertahankan resonansi tipis di belakang ucapan. |
| 2,96–5,20 dtk | Sapuan teks mulai sekitar F178. Bunyi awal “Rigmo” masuk sekitar F179. “Studio” mulai sekitar F224 saat tulisan sudah terbaca. Suara selesai utuh sebelum gambar terakhir. |

## Sumber dan verifikasi

- VO01 menggunakan seluruh take [ElevenLabs American Bass](../RMSElevenLabs_2026-12-22T05_12_20_American%20Bass_pvc_s8_sim79_v4.mp3), dimulai F170 termasuk jeda asli sebelum huruf R. Setelah dekode ke 48 kHz, panjangnya 97.803 sampel. Kanal kiri dan kanan memuat VO yang sama dengan gain 1, tanpa penyesuaian tempo, EQ, kompresi, atau gema.
- Seluruh efek dan nada dibuat dengan sintesis di Python. Seed 122207. Ruang stereo dan pantulan hanya diterapkan pada efek. [Trek VO](../outro-audio/VO.wav) dan [trek efek](../outro-audio/SFX.wav) sepanjang 249.600 sampel per kanal. Suara instrumental versi awal tetap tersimpan terpisah.
- Perbandingan VO terhadap mix, pemutaran stereo dan mono, serta [pemeriksaan kecepatan asli](playback.txt) selesai. Mix akhir sekitar −17,8 LUFS dengan puncak −2,56 dBTP pada AAC 320 kb/s. Dekode AAC mentah memuat 256 sampel hening tambahan dari pengodean. Durasi yang diputar dan WAV sama-sama 5,2 detik.
- [Uji gambar dan suara](qa.log) memastikan gambar H.264 pada outro identik dengan video senyap hasil render terbaru. Trek AAC disalin utuh dari versi sebelumnya dan diverifikasi identik. [Skrip pemeriksaan](check.py) memeriksa jarak huruf sebelum dan saat pembesaran, termasuk F311. Pemeriksaan ulang seluruh S01 tidak menemukan masalah sinkronisasi atau frame terlewat.

## Lembar bernomor S01

[000–053](S01-000-053.jpg) · [054–107](S01-054-107.jpg) · [108–161](S01-108-161.jpg) · [162–215](S01-162-215.jpg) · [216–269](S01-216-269.jpg) · [270–311](S01-270-311.jpg)
