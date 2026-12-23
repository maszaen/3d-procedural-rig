# Rigmo Studio

![Pratinjau animasi buku kaca Rigmo Studio](preview.gif)

## Outro dengan VO

Pakai [Rigmo-Studio-Outro.mp4](Rigmo-Studio-Outro.mp4) untuk penutup video. Versi ini memakai gambar asli 1080p 60 fps, efek suara stereo baru, dan rekaman “Rigmo Studio” dari ElevenLabs. Durasi 5,2 detik.

Untuk menyunting suara, gunakan [mix WAV 24-bit](Rigmo-Studio-Outro.wav) atau dua trek terpisah [VO](outro-audio/VO.wav) dan [efek suara](outro-audio/SFX.wav). Keduanya dimulai pada frame nol dan sudah sinkron. Matikan suara MP4 bila memakai WAV di editor agar audio tidak diputar ganda.

Untuk membuat ulang versi ini, letakkan MP3 American Bass asli dan video senyap di samping [outro.py](outro.py). Pasang FFmpeg, NumPy dan SciPy, lalu jalankan `python outro.py`. Skrip menulis ulang file outro dan kedua trek audio. [Catatan sinkronisasi dan pemeriksaan](outro-review/Catatan.md).

## Versi awal

Unduh video 1080p 60 fps [dengan suara](Rigmo-Studio-Sound.mp4?raw=true) atau [tanpa suara](Rigmo-Studio.mp4?raw=true). Pratinjau GIF di atas diperkecil dan senyap.

[Unduh HTML mandiri](Rigmo-Studio.html?raw=true) · [Unduh kode sumber lengkap dalam ZIP](Rigmo-Studio-source.zip?raw=true)

Animasi pembuka 5,2 detik dengan tujuh lembar kaca 3D. Buka Rigmo-Studio.html di browser dengan WebGL 2. Klik layar atau tekan Spasi untuk memutar ulang. HTML ini mandiri dan senyap. Rigmo-Studio.wav berisi suara stereo opsional yang dimulai di detik nol.

## Mengubah animasi

Edit intro.js. Array tips menentukan posisi ujung setiap lembar pada pose akhir. Fungsi draw mengatur durasi gerak dan cahaya. glassFragment mengatur tampilan kaca secara artistik. lettering mengatur sapuan tulisan dan pembesaran terakhir. Huruf dibentuk dengan jalur vektor tanpa font eksternal.

Gunakan Node.js 20 atau lebih baru untuk memperbarui HTML.

    npm install
    npm run build

## Membuat video

Pasang Python 3 dan FFmpeg dengan libx264. Jalankan dari folder ini.

    python -m pip install playwright
    python -m playwright install chromium
    python render.py

Proses ini menghasilkan MP4 H.264 berukuran 1920 × 1080 pada 60 fps. Jika berkas WAV ada, skrip juga membuat salinan dengan suara AAC stereo. Pindahkan hasil lama sebelum merender lagi karena FFmpeg dijalankan dengan opsi -n. Jika menggunakan Chromium yang sudah terpasang, arahkan variabel lingkungan CHROME_BIN ke program tersebut.

## Suara

File WAV sudah siap digunakan. Untuk mengubah komposisi dan membuat ulang WAV, edit sound.py, lalu jalankan perintah berikut.

    python -m pip install numpy scipy
    python sound.py

Three.js disertakan dengan lisensi MIT. Lihat Three-LICENSE.txt.
