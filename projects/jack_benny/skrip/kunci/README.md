# Jack & Benny · 01 · The Key

Film anak tanpa dialog. 128 detik, 24 fps, 16:9, 51 shot. Id scene `jb_01_kunci`, map Copper Valley, look `ceria`.

## Cerita

Jack (si cerdik) dan Benny (si lapar, tanpa sepatu) terkurung di kereta tahanan di tengah pasar. Sheriff Walt tidur di
bangku kusir dengan kunci di pinggangnya. Kuncinya cuma sejengkal. Setiap akal menambah satu musuh.

| Babak | Berkas | Kejadian |
| --- | --- | --- |
| 1 | `a_buka.ts` | Pasar. Bosan. Penjual permen lewat, perut Benny berbunyi. Kilau kunci mengenai muka Jack |
| 2 | `b_tangan.ts` | Tangan kurang panjang. Diseruduk, kepalanya lolos dari jeruji dan bertemu ayam. Ditarik sampai melar |
| 3 | `c_karet.ts` | Karet suspender jadi pancing: pai Moe, wig Rosa (mendarat di kuda, Doc jatuh hati), lalu kuncinya, lalu gong |
| 4 | `d_jagung.ts` | Jejak jagung. Ayamnya mengambilkan kunci, hampir sampai di tangan, ditelan |
| 5 | `e_telur.ts` | Ayam dikocok, jadi senapan telur. Moe, Rosa, dan Billy kena. Telur terakhir berisi kunci |
| 6 | `f_bebas.ts` | Klik. Benny melompat keluar, mencium tanah, lalu jadi keset. Joget. Bayangan. Semua korban sudah menunggu |
| 7 | `g_kejar.ts` | Keliling kereta sampai mengejar yang mengejar. Terkepung. Satu-satunya tempat aman: kandangnya sendiri |
| 8 | `h_tutup.ts` | Lega. Puk. Ayamnya ikut terkunci di dalam |

Yang diulang supaya anak menunggu: kunci berkilau (ting), benjol Jack, wig di kepala Dusty, Walt yang tidak pernah bangun
di saat yang tepat.

## Aturan film ini

- Semua gerak ada sebabnya di layar. Ekspresi ganti tiap 0,2 sampai 0,5 detik, tiap rasa punya beberapa wajah.
- Kelopak mata atas selalu terlihat. Mata melotot (`syok`) cuma untuk kejadian yang benar-benar mengagetkan, paling lama
  sepuluh frame. `npm test jack-benny` menjaganya.
- Selalu ada paling sedikit dua kegiatan di latar, dan semua orang yang terlihat bergerak.
- Kunci dan tangan yang mengejarnya selalu terlihat di gambar yang sama. Saat ekspresi berganti, mukanya menghadap kamera.

## Isi folder

| Bagian | Berkas |
| --- | --- |
| Tempat, pemain, benda lepas, jadwal bunyi | `panggung.ts` |
| Yang digambar tiap frame: kereta, kunci, telur, wig, noda, kilau, lingkaran tamat | `set.ts` |
| Judul dan kilau | `judul.ts` |
| Pasar dan 28 warganya | `pasar.ts`, `lari.ts` |
| Rosa, Moe, Billy, dan penjual permen sebelum giliran mereka | `sela.ts` |
| Dusty | `kuda.ts` |
| Kamera dan pemeran untuk Studio | `scene.ts` |
| Suara | `bunyi.ts` (jadwal), `musik.py`, `efek.py`, `celetuk.py`, `suara.py` → `media/the-key.mp3` |

Letak ditulis relatif ke tengah kereta: +x ke kuda, +z ke penonton. Waktu dalam frame. Mengubah panjang satu shot menggeser
semua sesudahnya, termasuk suaranya.

## Mengubah lalu membuat ulang

```bash
npm run scene -- jack_benny/kunci            # gerak dan pemeran, kamera di Studio dibiarkan
npm run scene -- jack_benny/kunci --kamera   # kamera ikut ditulis ulang dari kode
npm run film  -- jack_benny jb_01_kunci --lembar=7
npm run ts    -- projects/jack_benny/skrip/kunci/bunyi.ts jadwal.json
python projects/jack_benny/skrip/kunci/suara.py jadwal.json FluidR3_GM.sf2 <folder take> projects/jack_benny/media/the-key.mp3
```

Panjang shot berubah = jadwal bunyi, campuran suara, dan `npm run scene ... --kamera` dibuat ulang bertiga.

## Sudah dicek (2026-12-24)

- Seluruh 3080 frame dirender 1280×720 di Copper Valley. Tiap shot dilihat dari render akhirnya setiap 2 sampai 6 frame
  (paling jarang 0,25 detik), aksi cepat setiap 1 sampai 3 frame. Belum setiap frame.
- Suara: -15,5 LUFS, puncak -1,2 dB, tidak ada bagian kosong, dan tepat dengan gambarnya. Ini hasil ukur, belum didengar
  dengan telinga di speaker atau HP.
- Terbuka dan tergambar sama di browser dan di aplikasi desktop.

Musik ditulis sendiri untuk film ini dan dimainkan bank instrumen FluidR3 GM (MIT, paket `fluid-soundfont-gm`). Celetukan
tokoh dibuat Kokoro 82M (Apache 2.0) lalu dinaikkan nadanya. Huruf judul dari Rye (OFL).
