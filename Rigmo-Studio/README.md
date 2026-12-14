# Rigmo Studio

![Pratinjau animasi buku kaca Rigmo Studio](preview.gif)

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
