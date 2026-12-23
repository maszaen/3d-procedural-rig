# Gold Mine · Pengelolaan air limbah tambang

Versi GM03 r2.1, berbasis c646ee2 dan berkas kerja setempat. Film 3D 16:9 untuk presentasi. Durasi 45 detik dengan 1.080 frame pada 24 fps dan audio stereo 48 kHz. Judul, keterangan dan penunjuk langsung tergambar di video. Pemateri dapat berbicara di atas musik tanpa bersaing dengan narator.

## Berkas

- Gold-Mine-Air-Limbah.mp4 untuk presentasi, H.264 1920 × 1080 dengan AAC.
- Gold Mine.html membuka adegan Three.js di Chrome secara lokal. Pratinjau WebGL ini tanpa audio. Waktu persiapan geometri tiap shot bergantung pada GPU dan bisa membuat pratinjau melewati frame. Gunakan MP4 untuk melihat tempo asli.
- film.js memuat model, material, kamera, animasi, dan teks. render.mjs mengompilasi adegan dan mengekspor urutan JPEG. Keduanya memakai modul dari repo Rigmo, termasuk buildGoldMineSite di src/sim/goldMine.ts. File ini berbagi pembuat map sebelum animasi drilling & blasting. Penyuntingan dasar sump dibatasi pada instans untuk film ini.
- sound.py menghasilkan mix.wav. review.py menghasilkan lembar per shot. verify.py memeriksa MP4 dan membuat arsip bukti.
- review berisi lembar 320 × 180 per frame. Baca kiri ke kanan, atas ke bawah, berurutan menurut nomor berkas S01 hingga S07. Berkas JSON memuat SHA-256 tiap frame sumber.

## Acuan dan batas representasi

Foto lapangan [Sari dkk., gambar 2–4](https://ejurnal.itats.ac.id/jasmet/article/viewFile/5031/3458#page=5) menjadi acuan air yang keruh, tepian tanah terbuka, sump memanjang dan pompa di ponton. [Studi Pit Jamrud](https://ophiolite.uho.ac.id/index.php/journal/article/view/47) menjelaskan letak sump dan variasi dimensinya. [Kajian di Morowali](https://repository.unsri.ac.id/97554/1/PERENCANAAN_TEKNIS_SISTEM_PENYALIRAN_TAMBANG_BIJIH.pdf) memberi contoh rangkaian selang isap dan pipa HDPE menuju pengendapan. Foto dan model dari luar tidak dimasukkan ke film.

Pit Gold Mine memiliki lantai pada elevasi −15,5 m. Permukaan air sump ada di −16,46 m. Dasarnya mencapai −19,95 m. Dua parit menurun menuju sisi utara dan barat daya. Ponton ada di x 33, z 0. Selang melintasi garis air dan berakhir di elevasi −17,01 m. Jalur pipa mencapai inlet x 120,35, z 1,06. Permukaan kolam ada di −0,64 m. Keran drum di x 119,8 dan z 3 berada di atas air. Saluran keluaran mengarah ke sungai di elevasi −1,29 m.

Dimensi, perlengkapan pemiring sak, bentuk kolam, kabinet pemantauan, warna air dan permukiman merupakan pilihan ilustratif. Acuan klien hanya dua catatan suara. Belum ada gambar kerja, foto fasilitas klien, identitas bahan atau hasil uji. Angka 25 kg adalah berat kemasan. Durasi pengendapan dipercepat untuk presentasi dan penampang diperbesar agar partikel terlihat. Visual tidak menentukan dosis, kapasitas pompa atau kelayakan pembuangan di lokasi nyata.

## Pemeriksaan gerak dan gambar

Rentang di bawah inklusif, mulai dari nol. Seluruh frame dilihat pada lembar berurutan dari render produksi, dengan pembesaran tambahan pada bagian yang perlu diperiksa. Tidak ada tokoh berbicara, trek subtitle terpisah atau gerak bibir.

| Shot | Frame | Aksi, temuan dan hasil pemeriksaan ulang |
|---|---|---|
| 01 | 0000–0143 | Kamera dari pit ke sump. Genangan oval awal mengaburkan perbedaan keduanya. Medan asli kini memuat cekungan berlereng, garis air mengikuti galian dan dua parit masuk. Label PIT dipudarkan lebih awal supaya titiknya tidak keluar gambar. Semua frame diperiksa ulang. |
| 02 | 0144–0287 | Kamera mendekat ke pompa ponton. Area teks semula menutup selang. Jarak dan arah kamera diubah. Selang kini terlihat menembus permukaan air. Semua frame diperiksa ulang. |
| 03 | 0288–0431 | Panah bergerak ke kanan sepanjang jalur HDPE hingga inlet. Lintasan dinaikkan di kedua lereng dan batu yang menghalangi jalur dibersihkan. Sambungan di bibir pit terlihat. Semua frame diperiksa ulang. |
| 04 | 0432–0599 | Kemasan terbaca sebelum dudukan berputar. Kamera dimundurkan agar ujung sak tetap di dalam gambar. Bubuk jatuh di sebelah poros pengaduk lalu warna larutan berubah. Semua frame diperiksa ulang. |
| 05 | 0600–0719 | Tuas berputar, kemudian larutan jatuh terpisah dari air keruh di pipa utama. Kamera diturunkan agar percikan terlihat di atas teks. Semua frame diperiksa ulang. |
| 06 | 0720–0911 | Penampang memperlihatkan partikel turun ke dasar dan lapisan atas semakin jernih. Lapisan air tembus pandang ditambah agar volume kolam terbaca. Semua frame diperiksa ulang. |
| 07 | 0912–1079 | Dari saluran keluar dan titik pantau ke rumah di tepi sungai. Pohon awal menutup kamera saat mundur. Jalur pandang dibuka dan dinding samping saluran direndahkan. Semua frame diperiksa ulang. |

## Audio

Musik orisinal 80 BPM, piano elektrik dan perkusi sintetis. Hujan dan tetesan mulai pada pembuka, mesin masuk menjelang detik 6, gemuruh pipa mengikuti gerak kamera, sak berputar pada detik 18, bubuk jatuh mulai detik 19,3, dan keran membuka menjelang detik 26. Suara air mereda untuk penampang dan meningkat kembali saat sungai tampak. Satu sampel angin dari public/audio/sfx/wind_tall_grass.mp3 digunakan sebagai latar. Selebihnya sintesis NumPy dan SciPy dengan seed tetap per bunyi. Tidak ada TTS atau potongan suara pribadi. Setelah mendengar campuran pertama, level desis dan motor diturunkan. WAV berisi 2.160.000 sampel per kanal pada 48 kHz. Loudness WAV sekitar −16,8 LUFS dengan true peak −3,8 dBTP.

## Reproduksi

Dari folder mine-film di repo dengan dependensi Node terpasang, Chrome Windows, Python, NumPy, SciPy, Pillow dan FFmpeg di PATH, jalankan berurutan.

```powershell
node render.mjs full
python sound.py
python review.py
ffmpeg -y -framerate 24 -start_number 0 -i frames/%d.jpg -i mix.wav -c:v libx264 -threads 4 -preset veryfast -crf 15 -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -vf "scale=in_range=full:out_range=limited:out_color_matrix=bt709" -c:a aac -b:a 224k -metadata title="Gold Mine | Pengelolaan Air Limbah Tambang" -movflags +faststart Gold-Mine-Air-Limbah.mp4
python verify.py
```

Untuk perubahan satu shot, misalnya shot 1, jalankan node render.mjs full 1 dan python review.py 1, lalu enkode, periksa ulang shot terdampak dan sambungannya, dan jalankan verifikasi. Perubahan elemen bersama perlu dirender dan diperiksa ulang untuk semua shot yang memakainya.

Build Vite berhasil. Pemeriksaan tsc --noEmit repo melaporkan tiga masalah di src/studio/episode1DustRed.ts dan src/studio/sumbuTerakhir20m.ts yang tidak disunting untuk produksi ini.

## Hasil ekspor

FFprobe membaca durasi gambar dan audio 45,000 detik. Seluruh 1.080 timestamp sesuai 24 fps. Dekode FFmpeg dengan -re mencapai 45 detik pada 1,01× tanpa frame terlewat atau berulang. Audio hasil ekspor didengar pada kecepatan asli. Korelasi mono hasil dekode dengan sumber 0,9994. Pemeriksaan visual menggunakan lembar frame dan pembesaran, sedangkan uji tempo video menggunakan dekode waktu nyata. Antarmuka tidak menampilkan pemutaran video dan audio secara bersamaan untuk pemeriksaan langsung. 
