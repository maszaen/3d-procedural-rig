# W.Pit 07 · 01 · Pengolahan air

Film klien: air tambang dari sump, delapan kolam, pengolahan dengan PAC, titik penaatan, lalu sungai.
49,875 detik (1197 bingkai), 24 fps, 16:9, 2 shot. Id scene `wp07_pengolahan_air`, data di `projects/w_pit_07/`.

| Bagian | Berkas |
| --- | --- |
| Kamera (disusun pemilik project), popup, look | `projects/w_pit_07/scenes/wp07_pengolahan_air.json` |
| Operator PAC, flok, cahaya di pipa, kolam menyala | `set.ts`, memakai aksi bawaan map di `src/sim/wPit07/film.ts` |
| Narasi Roxy, musik, dan efek dalam satu mix | `projects/w_pit_07/media/pengolahan-air.mp3` |
| Huruf popup, layar SPARING, dan label: Google Sans | `public/fonts/`, lewat `src/graphics/font.ts` |
| Naskah, rekaman mentah, versi lama | `arsip/bahan/mine-film/wp07/film/` |

## Popup lokasi

Grafis `lokasi` di baris Grafis timeline. Titik, letak kartu, ukuran, dan waktunya bisa diubah di panel Grafis.
Aturan pemilik project: satu tempat hanya diperkenalkan sekali, titiknya tidak pernah pindah, isinya nama tempat saja, dan
saat tempatnya di luar layar kartunya menempel di tepi tanpa garis dan tanpa panah.

| Tempat | Bingkai | Titiknya |
| --- | --- | --- |
| Sump | 6 sampai 204 | Permukaan air di dekat pompa, sama di kedua shot |
| Settling Pond | 198 sampai 312 | Kolam tengah |
| Titik Treatment | 304 sampai 558 | Drum pelarut PAC. Selesai sebelum kamera menyelam |
| Titik Penaatan | 910 sampai akhir | Sensor SPARING di air |

Penamaan resmi tiap kolam belum jelas dari klien, jadi kolamnya tidak diberi nomor.
