# W.Pit 07 · 01 · Pengolahan air

Film klien: air tambang dari sump, delapan kolam, pengolahan dengan PAC, titik penaatan, lalu sungai.
49,875 detik (1197 bingkai), 24 fps, 16:9, 2 shot. Id scene `wp07_pengolahan_air`, data di `projects/w_pit_07/`.

| Bagian | Berkas |
| --- | --- |
| Kamera (disusun pemilik project), popup, look | `projects/w_pit_07/scenes/wp07_pengolahan_air.json` |
| Operator PAC, flok, cahaya di pipa, kolam menyala | `set.ts`, memakai aksi bawaan map di `src/sim/wPit07/film.ts` |
| Narasi Roxy, musik, dan efek dalam satu mix | `public/audio/wpit07/pengolahan-air.mp3` |
| Naskah, rekaman mentah, versi lama | `arsip/bahan/mine-film/wp07/film/` |

## Popup lokasi

Grafis `lokasi` di baris Grafis timeline. Isi, titik, letak kartu, ukuran, dan waktunya bisa diubah di panel Grafis.
Popup menemani selama tempatnya dibahas narasi. Klip berurutan dengan nama sama adalah satu popup yang pindah titik, jadi
kartu dan garisnya tidak pernah hilang. Saat tempatnya di luar layar atau di belakang kamera, penandanya tertahan di tepi
dan menunjuk ke arahnya.

| Pembahasan | Bingkai | Yang ditunjuk |
| --- | --- | --- |
| Sump | 6 sampai 204 | Sump dari udara, lalu air di dekat pompa |
| Settling Pond | 198 sampai 312 | Kolam tengah, dari luar layar sampai terlihat dari udara |
| Titik Treatment | 304 sampai 640 | Drum pelarut PAC, lalu titik injeksi |
| Settling Pond | 632 sampai 918 | Dasar kolam pertama, lalu kolam yang jernih |
| Titik Penaatan | 910 sampai akhir | Sensor di air, lalu lemari SPARING |

Penamaan resmi tiap kolam belum jelas dari klien, jadi kolamnya tidak diberi nomor.
