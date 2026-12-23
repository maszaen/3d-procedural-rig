# Gold Mine · W.Pit 07

**Film pengolahan air tambang · Revisi Roxy · 21 Desember 2026**

Putar `Gold-Mine-W.Pit-07.mp4` yang disertakan terpisah untuk menonton film dengan audio lengkap. Video 16∶9 ini berdurasi tepat 45 detik dengan 1.080 frame pada 24 fps. Tidak ada teks tambahan, subtitle atau logo di atas gambar.

## Isi proyek

- `mine-film/wp07/W.Pit-07.html` memuat peta 3D secara lokal di Chrome atau Edge dengan WebGL 2. Seret untuk memutar, gulir untuk mendekat dan tekan Home untuk kembali ke denah.
- `mine-film/wp07/W.Pit-07.rigmo` memuat peta dan kamera di Rigmo versi yang mendukung W.Pit 07. Urutan film dibuat di `film/film.js` dengan batas shot di `film/time.json`. Timeline dalam berkas peta Rigmo tetap kosong.
- `mine-film/wp07/film/W.Pit-07-Film.html` menjalankan animasi WebGL tanpa audio secara berulang. Kelancaran tergantung kemampuan perangkat. MP4 merupakan acuan waktu dan suara.
- Di dalam `film/.audio` terdapat rekaman sumber dalam WAV, delapan potongan VO, narasi lengkap, musik, suasana dengan efek, dan mix akhir. `Narasi.txt` menyimpan naskah dengan arahan ekspresi ElevenLabs. `roxy.json` menyimpan posisi pemisahan kalimat dan frame mulai.

## Peta dan proses

Revisi mengikuti penanda pada tiga foto di `temp234`. Sambungan kolam di hulu pintu air berpindah dari lingkaran oranye ke lingkaran hijau. Saluran menuju sungai berbelok 90° mengikuti garis merah. Pipa utama di belakang instalasi diluruskan dengan satu siku pada ujungnya. Air pada kolam yang dicentang dibuat jernih. Sump di dasar pit tetap berwarna keruh.

Delapan kolam terdiri atas lima kolam utama dan tiga kolam kecil. Sump dihitung terpisah. Tidak ada rumah di tepi sungai. Rekonstruksi mengikuti gambar dan keterangan klien. Skala, elevasi, vegetasi, warna dan detail di luar bidang foto bersifat ilustratif.

Adegan bawah air memperbesar partikel dan mempersingkat proses pembentukan serta pengendapan flok agar mekanismenya terlihat. Dasar ilustrasi PAC dapat dilihat dalam [Jurnal Teknologi Mineral dan Batubara](https://jurnal.tekmira.esdm.go.id/index.php/minerba/article/download/387/535#page=2). Narasi menyebut TSS, pH dan debit sesuai penjelasan lokasi dan [rujukan parameter SPARING dari KLHK](https://ppkl.menlhk.go.id/website/filebox/885/200306144608Permen%20LHK%20tentang%20SPARING.pdf#page=16). Film tidak menyajikan hasil uji atau menyatakan pemenuhan baku mutu.

## Rekaman final

Narator menggunakan suara Roxy dari file ElevenLabs `ver2` yang dikirim pengguna. VO02 langsung dimulai dengan “Pompa” agar penjelasan berlaku umum. Titik masuk sumber disimpan dalam `sourceStartsSeconds` di `roxy.json`. Tempo dan nada asli Roxy dipertahankan. Setiap WAV dimulai tepat pada frame yang tercantum dan menyertakan margin suara hening 50 ms sebelum ucapan. Durasi dihitung dari sampel per kanal dibagi 48.000.

| Berkas WAV | Peran | Suara | Tempo | Frame awal | Durasi (s) | Teks |
| --- | --- | --- | --- | ---: | ---: | --- |
| VO01 | Narator | Roxy | 1× | 5 | 4,170 | Ke mana air yang terkumpul di dasar tambang mengalir sebelum mencapai sungai? |
| VO02 | Narator | Roxy | 1× | 130 | 6,380 | Pompa mengalirkan air dari bak penampung, atau sump, melalui pipa menuju delapan kolam pengendapan. |
| VO03 | Narator | Roxy | 1× | 308 | 6,420 | Di instalasi pengolahan, serbuk kuning polialuminium klorida, atau PAC, dilarutkan dalam air. |
| VO04 | Narator | Roxy | 1× | 466 | 4,700 | Larutan ini diinjeksikan tepat pada kucuran pompa agar tercampur merata. |
| VO05 | Narator | Roxy | 1× | 583 | 4,200 | PAC membantu partikel halus membentuk gumpalan yang lebih mudah mengendap. |
| VO06 | Narator | Roxy | 1× | 696 | 4,930 | Saat air mengalir dari satu kolam ke kolam berikutnya, air pun berangsur jernih. |
| VO07 | Narator | Roxy | 1× | 824 | 6,770 | Di pintu air, SPARING memantau kadar padatan tersuspensi, pH, dan debit secara terus-menerus. |
| VO08 | Narator | Roxy | 1× | 992 | 3,530 | Dari titik penaatan ini, air mengalir menuju sungai. |

`sound.py` membuat musik instrumental 80 BPM, denyut motor pompa, resonansi pipa, pengaduk, aliran dan percikan air serta gelembung dengan sintesis kode. Suara angin menggunakan sampel proyek `public/audio/sfx/wind_tall_grass.mp3`. Narasi berada di tengah. Level musik dan suasana otomatis turun ketika narator berbicara.

## Merender ulang

Ekstrak arsip ke folder tersendiri. Berkas HTML dapat langsung dibuka. Untuk mengubah sumber dalam arsip, jalankan `npm install` dari akar ekstraksi. Lingkungan kerja memakai Windows, Chrome, Node.js, Three.js 0.187.0, esbuild 0.28.2, Python 3.13.3, NumPy 2.3.1, SciPy 1.16.0, Pillow, FFmpeg dan FFprobe 7.1.1. Skrip render memakai jalur instalasi Chrome di Program Files. Periksa jalur tersebut bila Chrome ada di lokasi lain.

Dari akar ekstraksi, jalankan `node mine-film/wp07/build.mjs bundle` untuk memperbarui peta. Uji integrasi `node mine-film/wp07/build.mjs check` memerlukan repositori Rigmo lengkap.

Untuk film, dari folder `mine-film/wp07/film` jalankan perintah berikut secara berurutan.

```powershell
node render.mjs full
python review.py
python export.py picture
python export.py finish
```

Periksa semua lembar S01 hingga S14 sebelum menyetujui hasil baru. Simpan catatan pemeriksaan di folder `review`, lalu jalankan `python export.py archive` untuk membuat paket baru. Audio Roxy sudah tersedia. Skrip impor opsional `listen.py` membutuhkan model lokal faster-whisper small dan sumber di `temp234`. Jika rekaman diganti, sesuaikan nama file, batas jeda dan frame mulai di `roxy.json` sesuai rekaman baru.
