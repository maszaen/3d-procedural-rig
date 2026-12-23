# Jebakan yang SUDAH terjadi (dan perbaikannya)

## Simulasi & koreografi
| Gejala | Penyebab | Perbaikan |
|---|---|---|
| Aktor berbalik/berputar tiba-tiba sebelum aksi | `b.move` baru dimulai dari key move sebelumnya; heading berbeda → berputar lebih awal | jangkar move (posisi & heading sama) tepat sebelum gerak; reaksi pakai heading sendiri |
| Aktor diam setelah turun kuda | move dikirim saat masih dismount/mounted → diabaikan | jangkar move ±1.2–1.5 s setelah `dismount` |
| Kuda naik berputar aneh | running mount | `mount(...,'standing')` setelah aktor berhenti di sisi sanggurdi |
| Kuda lewat menembus kuda tumbang/penunggang | rute awal tanpa `until` masih mengirim waypoint lama | beri `until` pada rute lama setiap kali rute baru menyusul |
| Kuda melambat/mengerem di tengah, belok terlalu awal, tersangkut tiang/pagar | rute open-loop: estimasi waktu melenceng 1–7 s setelah manuver | **pecah rute** di titik belok, mulai rute kedua pada waktu tiba TERUKUR dari skrip; waypoint pelurus di tengah jalan sebelum jembatan/gerbang; lead kecil (0.15–0.3) |
| Dua kuda pengejar menyatu/tembus | kecepatan sama + rute sama | kecepatan berbeda (7.6 vs 6.9–7.1) atau offset lateral `dz`; rem bersamaan |
| Simulasi mendadak 20–50× lebih lambat | (a) target `ride` tak terjangkau (di balik bangunan/di luar pagar) → A* gagal penuh tiap 0.6 s; (b) kuda diam tumpang-tindih solid perabot | target akhir yang terjangkau (mis. ujung lorong kandang); kuda kandang diposisikan bebas dari palung/sekat |
| Pengejar kembali ke gerbang terus | area berpagar keliling (peternakan) — satu-satunya jalan = gerbang | rute keluar lewat gerbang lagi; jangan target di luar pagar |
| Pengejar terlihat "berhenti tanpa sebab" | slidingStop/jeda | ganti dengan swerve langsung ke kiri/kanan, atau melambat karena kehilangan jejak (terlihat menoleh) |
| Hero terlihat dari jembatan saat sembunyi | jalan lurus sejajar jembatan | sembunyi di interior/di balik bangunan; drift kuda sebagai tameng; uji garis pandang (`verification.md`) |
| Obrolan kaku/aneh | pose cheer/shockBack/excited acak | SPEAK = talk/point (mulut bergerak), LISTEN = listen/fold/idle/hips, kepala menoleh ke pembicara |

## Kamera
| Gejala | Penyebab | Perbaikan |
|---|---|---|
| Kamera mendongak ke langit saat ikuti aktor virtual | bone 'chest' +1.22 m | kompensasi di locator / offset y |
| Close-up memotong kepala / menangkap belakang kepala | aktor jongkok (kepala rendah) / heading terbalik (0 = +z) | bone 'chest'; cek heading aktor vs posisi kamera |
| Kamera di dalam tiang/rumah/bukit | posisi tebakan | cek `terrain.solids` / `groundAt`; raycast sederhana; snapshot |
| Snapshot salah frame / pintu belum bergerak | loop render me-reset stage ke playhead; smoothing butuh frame kontinu | `npm run film -- ... --frame=`; `smooth:0` untuk shot statis |
| Subjek terlalu kecil di wide jauh | focal kecil | telefoto 45–135 mm atau `autoZoom` |

## Peta
| Gejala | Penyebab | Perbaikan |
|---|---|---|
| Ladang muncul di kota baru | kode lama memakai frame terakhir (woodpile) | `kit.setFrame(0,0,0)` sebelum elemen ber-koordinat dunia |
| Jembatan baru tak dipakai nav | sungai = solid menerus | tambah celah di `buildCreek.gaps` |
| Bangunan/solid di bukit tak bertabrakan | `solid` default y 0…2.7 | `yRange` absolut |
| Jalan tenggelam di bukit | ROADS rata y≈0 | `drape()` mengikuti kontur |
| "STABLES" di Main Street bukan kandang | itu fasad toko 6 m | kandang cerita = lumbung peternakan (−126, −2) ber-interior |

## Operasional
- Jangan render video penuh untuk memeriksa. Pakai skrip pengukur, `--detik`, atau `--lembar`.
- `renders/`, `logs/`, dan `rigmo-data/` tidak ikut git.
- Film lama sudah dihapus dari aplikasi. Kodenya di commit `2dc1ded`, bahannya di `arsip/`.
- Jangan longgarkan `mountAnomalyDetector.ts`; perbaiki animasinya.
- Kredensial TTS milik pemilik project. Jangan dicetak, jangan menjalankan pembuat suara tanpa izin.
- Gambar pertama sesudah melompat ke frame lain sudah benar. Yang butuh frame berurutan hanya kamera dengan `smooth` > 0.
