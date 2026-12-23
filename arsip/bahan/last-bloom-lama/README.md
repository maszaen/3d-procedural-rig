# The Last Bloom · A Thousand Dollars

[Putar Scene 02](scene02.mp4) · 27 detik · 648 frame · 24 fps · 768 × 322

Buka paket **The Last Bloom** di Studio, pilih **02 · A Thousand Dollars**, atau putar Scene 01 sampai akhir dengan perpindahan adegan otomatis aktif. Keduanya memakai peta Wild West bawaan. Proyek `last_bloom_s02` dibangun dari [kamera](../../src/studio/lastBloom/home/scene.ts), [gerak](../../src/studio/lastBloom/home/blocking.ts), [properti](../../src/studio/lastBloom/home/set.ts) dan [dialog](../../src/studio/lastBloom/home/lines.json) pada revisi yang sama dengan video.

Sepuluh hari setelah pencurian, Caleb pulang membawa emasnya lagi. Penjual obat mengenali namanya. Di rumah, Ruth masih sempat menanyakan makan malam kedua anaknya sebelum tangannya kehilangan pegangan.

## Pemeriksaan gerak

Render kerja WebGL menggunakan kamera proyek, bayangan karakter dan fokus optik pada shot poster. Pencahayaan pratinjau dan material bisa berbeda dari ekspor akhir Studio. Nomor frame dimulai dari nol. Tautan pada kolom pertama membuka lembar urutan per shot.

| Shot | Frame | Pemeriksaan |
|---|---|---|
| [01A](review/1-1.jpg) | 000–030 | Billy di atas Sunny membuka dengan pertanyaan tentang obat. Rekaman baru selesai sebelum cut. |
| [01B](review/2-1.jpg) | 031–076 | Caleb menjawab dari sisi seberang. Wajah tetap terbaca di atas leher Midnight. |
| [01C](review/3-1.jpg) | 077–097 | Billy melihat kakaknya saat bertanya. Kedua kuda mempertahankan laju. |
| [01D](review/4-1.jpg) | 098–120 | Caleb mengalihkan mata ke jalan. Akhir kalimat terdengar saat kamera berpindah ke pinggir jalan. |
| [02](review/5-1.jpg) | 121–191 | Pan 34 mm berhenti saat keduanya mendekati tiang. Mereka sempat bertumpuk saat lewat. Fokus pindah ke nama dan hadiah di poster. |
| [03](review/6-1.jpg) | 192–244 | Cut langsung melewati waktu turun dari pelana. Kamera awal ditarik mundur agar kuda dan jalur melewati pagar terlihat. |
| [04](review/7-1.jpg) | 245–299 | Kamera di dalam sebelum Caleb lewat ambang. Billy memanggil ibunya sambil masuk menyusul. |
| [05](review/8-1.jpg) | 300–354 | Ruth menengok, bertanya, lalu mengangkat cangkir dengan tangan kanan. Tangan kiri tetap di meja. |
| [06](review/9-1.jpg) | 355–400 | Caleb mendekat saat tangan Ruth gemetar. Sudut diperlebar agar wajah dan benda terbaca bersamaan. |
| [07](review/10-1.jpg) | 401–430 | Kamera dipindah dari balik lemari. Pegangan lepas di 419, cangkir jatuh dengan percepatan 9,81 m/s² dan membentur lantai di antara 429 dan 430. |
| [08](review/11-1.jpg) | 431–520 | Caleb merendahkan badan dan menahan bahu Ruth. Bunyi pantulan kedua terdengar setelah cut. |
| [09](review/12-1.jpg) | 521–566 | Caleb memalingkan kepala ke Billy sambil tetap menopang Ruth. |
| [10](review/13-1.jpg) | 567–595 | Billy memastikan siapa yang dimaksud. |
| [11](review/14-1.jpg) | 596–613 | Jawaban Caleb berlanjut sebentar melewati cut. |
| [12](review/15-1.jpg) | 614–647 | Kamera keluar dari tembok dan mengikuti Billy saat ia melewati sofa dan berlari keluar. |

## Reproduksi

Jalankan Vite dengan `npm run dev`. Dari terminal kedua, jalankan `python scripts/bloom-render.py --scene 2 --width 768 --software WORK_DIR` dengan Playwright, Chromium dan FFmpeg. Gunakan direktori terpisah untuk tiap adegan. Berkas proyek yang dihasilkan memuat kedua adegan. Untuk membuat ulang mix, jalankan `python scripts/bloom-home-audio.py WORK_DIR/coords.json` lalu render ulang. Suara sementara berbahasa Inggris dibuat dengan Kokoro. Video memakai satu mix stereo tanpa teks tertanam.

Di halaman `/bloom.html` pada Vite, jalankan pemeriksaan berikut di konsol.

```js
(await import('/scripts/test-bloom-replay.ts')).result
(await import('/scripts/test-bloom-home.ts')).result
```

Tes pertama membandingkan posisi gerbong dengan kamera pada lima laju layar dan menguji kedua sisi batas frame untuk anggota badan dan tapak. Tes kedua memeriksa dua ritme langkah pada 9,6 m/s, fokus poster, pegangan cangkir, lintasan jatuh, kontak bahu dan hasil setelah mundur di timeline.
