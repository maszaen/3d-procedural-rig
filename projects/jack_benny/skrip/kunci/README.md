# Jack & Benny · 01 · Kuncinya!

Film anak berbahasa Indonesia. 8 menit (478,7 detik), 24 fps, 16:9, 22 gambar panjang untuk 51 adegan. Id scene
`jb_01_kunci`, map Copper Valley, look `ceria`.

## Cerita

Jack (si cerdik) dan Benny (si lapar, tanpa sepatu) terkurung di kereta tahanan di tengah pasar. Sheriff Walt tidur di
bangku kusir dengan kunci di pinggangnya. Kuncinya cuma sejengkal. Setiap akal menambah satu musuh.

| Babak | Berkas | Kejadian |
| --- | --- | --- |
| 1 | `a_buka.ts` | Pasar. Baru lima menit dan Benny sudah lapar. Penjual permen lewat. Kilau kunci mengenai muka Jack |
| 2 | `b_tangan.ts` | Tangan kurang panjang. Diseruduk, kepalanya lolos dari jeruji dan bertemu ayam. Ditarik sampai melar |
| 3 | `c_karet.ts` | Karet suspender jadi pancing: pai Moe, wig Rosa (mendarat di kuda, Doc jatuh hati), lalu kuncinya, lalu gong |
| 4 | `d_jagung.ts` | Jejak jagung. Ayamnya mengambilkan kunci. Kuncinya melayang, diam sebentar di udara, lalu jatuh ke paruh yang menganga |
| 5 | `e_telur.ts` | Ayam dikocok, jadi senapan telur. Moe, Rosa, dan Billy kena. Telur terakhir berisi kunci |
| 6 | `f_bebas.ts` | Klik. Benny melompat keluar, mencium tanah, lalu jadi keset. Bayangan. Semua korban sudah menunggu |
| 7 | `g_kejar.ts` | Satu putaran penuh sampai mengejar yang mengejar. Terkepung. Satu-satunya tempat aman: kandangnya sendiri |
| 8 | `h_tutup.ts` | Lega. Puk. Ayamnya ikut terkunci di dalam |

Yang diulang supaya anak menunggu: kunci berkilau (ting), benjol Jack, wig di kepala Dusty, dan "kuncinya... aman...".

## Aturan film ini

- **Tempo**: `pace: 1.4` di `panggung.ts`, jadi gerak ditulis pada 24 frame akting per detik dan diputar 1,4 kali lebih lambat. Setelah
  kejadian penting ada `wait` supaya anak sempat mengerti sebab dan akibatnya, saat puncak ada `tempo` (gerak lambat).
- **Kamera**: gambar panjang yang berputar, zoom, dan mengikuti benda (kunci, telur, pai). Potongan hanya untuk lompat tempat.
- **Badan**: kaki tidak pernah di bawah pijakannya, kepala tidak menembus jeruji belakang, jatuh lebih dari 60 cm secepat
  gravitasi sungguhan.
- **Jeruji depan selalu terlihat**, dari awal sampai akhir, juga saat menutupi muka. Kamera boleh menembusnya sekejap waktu
  berpindah, tapi tidak pernah berhenti tepat di belakang satu batang.
- Semua gerak ada sebabnya di layar. Tiap rasa punya beberapa wajah. Saat ekspresi berganti, mukanya menghadap kamera.
- Kelopak mata atas selalu terlihat. Mata melotot (`syok`) cuma untuk kejadian yang benar-benar mengagetkan, paling lama
  sepuluh frame.
- Selalu ada paling sedikit dua kegiatan di latar, dan semua orang yang terlihat bergerak.

`npm test jack-benny` menjaga semuanya.

## Isi folder

Folder ini hanya cerita, pose, kamera, dan penempatan. Mesinnya milik aplikasi: [akting kartun](../../../../docs/akting-kartun.md).

| Bagian | Berkas |
| --- | --- |
| Tempat, pemain, dan ayunan kunci | `panggung.ts` |
| Adegan | `a_buka.ts` sampai `h_tutup.ts` |
| Rosa, Moe, dan Billy sebelum giliran mereka | `sela.ts` |
| Siapa saja di pasar, mengerjakan apa, di mana | `pasar.ts` |
| Kapan Dusty kaget dan bergaya | `kuda.ts` |
| Judul | `judul.ts` |
| Kereta, perjalanan kunci, noda, wig, kilau, lingkaran tamat | `set.ts` |
| Isi scene di Studio | `scene.ts` |
| Ucapan: teks, waktu tiap kata, bentuk mulut | `ucapan.json`, aturannya `ucapan.atur.json` → `media/dialog.mp3` |
| Musik tiap adegan dan bunyi khusus | `suara.py` → `media/the-key.mp3` |

Letak ditulis relatif ke tengah kereta: +x ke kuda, +z ke penonton. Mengubah panjang satu adegan menggeser semua sesudahnya,
termasuk ucapan dan efeknya. Potongan musik dan suasana di `suara.py` memakai frame film, jadi disesuaikan tangan.

## Suara

| Tokoh | Suara ElevenLabs (Eleven v4) |
| --- | --- |
| Jack, Benny | Agus, Alqis |
| Sheriff Walt, Moe, Rosa, Billy | Bowo, kurnia, Sekar, Lunetta |
| Doc, Clara, Hank, penjual permen | Yudo, Bombolong, Jatmiko, Bangnik |

201 ucapan dibuat dari akun ElevenLabs pemilik project. Musik dan 50 efeknya disimpan di `public/audio` dan terdaftar di
[library.ts](../../../../src/sound/library.ts), jadi film lain bisa memakainya dari menu Audio. Efek kecil disintesis
`scripts/suara/efek.py` dengan bank FluidR3 GM (MIT). Huruf judul dari Rye (OFL).

## Mengubah lalu membuat ulang

```bash
npm run scene -- jack_benny/kunci            # gerak dan pemeran, kamera di Studio dibiarkan
npm run scene -- jack_benny/kunci --kamera   # kamera ikut ditulis ulang dari kode
npm run film  -- jack_benny jb_01_kunci --lembar=12
npm run suara -- jack_benny/kunci projects/jack_benny/media/the-key.mp3
```
