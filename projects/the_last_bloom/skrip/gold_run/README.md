# The Last Bloom · 01 · Gold Run

Status: **ditahan** atas permintaan pemilik proyek (2026-12-23). Adegan utuh dan bisa diputar, belum lulus review akhir.

61 detik, 24 fps, 2.39:1, 26 shot. Id scene `tlb_s01_gold_run`, data di `projects/the_last_bloom/`, dandanan scene di folder ini.

| Bagian | Berkas |
| --- | --- |
| Jam dan jarak seluruh adegan | `marks.ts` |
| Kuda dan Caleb di pelana (rekaman) | Rencananya `ride.ts`, direkam `bake.ts` ke `ride.json` dengan `src/sim/rideTake.ts` |
| Berdiri di pelana, lompat, peti, lompat balik | `stunt.json`, diputar dengan `src/sim/poseTake.ts` |
| Peti, emas, tas, debu, asap, wajah | `set.ts`, `src/assets/puffs.ts`, `src/assets/goldProps.ts` |
| Kamera | `projects/the_last_bloom/scenes/tlb_s01_gold_run.json`. Dibuat awal oleh `scene.ts` lewat `npm run scene -- the_last_bloom/gold_run --kamera` |
| Suara dan musik | `cues.ts`, `sound.py` → `projects/the_last_bloom/media/gold-run.mp3` |
| Tampilan | Preset look `wpit07` |
| Uji waktu, kontak, kamera | `scripts/test-gold-run.ts` |

Kereta memakai Copper Valley No. 27 asli lewat track kereta proyek.

## Sudah dicek
Seluruh 1464 bingkai dirender. Contoh dari tiap shot dilihat, bukan setiap bingkai. Setelah itu lompat balik ke kuda
diganti dengan hasil hitungan fisika dan 32 bingkai dilihat ulang.

## Sisa kalau dilanjutkan
- Review tiap bingkai per shot sesuai `.agents/skills/rigmo-motion-review`.
- Shot 23: satu pohon lewat dekat sekali di kanan layar, bingkai 1224 sampai 1232.
- Gerak di dek (tembak gembok, buka peti, ambil emas) masih pose kunci, belum dihitung seperti lompatannya.
- Dengarkan mix suara di speaker dan HP.
