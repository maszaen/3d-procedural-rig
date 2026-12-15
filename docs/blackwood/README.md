# Dead or Alive? Preferably Alive.

Rigmo Studio • Wild West • 60 detik • 24 fps • 2.39∶1

Di **Studio**, pilih **Wild West** lalu buka proyek **Dead or Alive? · 01–03 · The Red Ribbon**. Pilih **Viewfinder**, aktifkan **Rendered**, lalu tekan Play. Pintasan **Dead or Alive? Preferably Alive. · Scenes 01–03** juga membuka proyek ini di Wild West. Proyek lama `ww01_s01` tetap tersedia.

Kalau pernah menyunting kamera versi set lama, impor berkas pembuka Wild West yang baru untuk meninjau kamera bawaan. Simpan dulu hasil suntingan sendiri. Studio mempertahankan kamera yang ditandai sebagai hasil edit pengguna saat memuat ulang paket.

| Waktu | Frame | Lokasi di Wild West | Yang bisa diperiksa |
| --- | ---: | --- | --- |
| 00:00 | 0 | Jembatan Copper Valley | Sorot lampu gerbong, peluit dan judul Willow Valley, 1897. |
| 00:10 | 240 | Pos penjaga di Karst Timur | Tangan pada kunci, kaki Samuel yang lemas, perpindahan buku dan pita merah. |
| 00:43 | 1032 | Pertemuan tiga lorong dan tepi sungai | Lari dari lorong timur, kaki tergelincir, ayunan lentera di atas air dan langkah setelah pulih. |

## Struktur proyek

- Ketiga bagian tersambung di satu timeline. Di `src/studio/blackwoodPack.ts` terdapat dua aktor terdaftar, kunci gerak, pose, target tangan dan kaki, tujuh dialog bahasa Inggris, serta 17 kamera. Gunakan timeline Rigmo untuk mengubah gerak dan kamera. Waktu peralihan properti dan teks layar mengikuti detik film yang ditetapkan di kode.
- Samuel dan Lizzie memakai rig, wajah, sistem kostum, dan lokomosi yang sama dengan karakter Wild West. Kunci gerak panjang yang hanya berselisih satu frame berada di titik potong kamera sehingga aktor dapat pindah antarbagian gua. Kuda belum muncul di tiga bagian naskah ini.
- Waktu kereta mengikuti jadwal Copper Valley. Perubahan permanen di pos penjaga berupa sel kayu dan batas tabrakannya di samping kurungan besi. Saat film aktif, buku dan pita mengikuti pose tangan yang sudah dievaluasi. Lentera menerangi batu kapur dan memberi pantulan pada permukaan basah. Langit, pencahayaan dan properti film dinonaktifkan saat masuk Playtest atau proyek lain.
- Audio berisi suasana dan efek suara. Dialog memakai takarir sambil menunggu rekaman suara. MP3 tersedia di `public/audio/blackwood/opening.mp3`. Untuk membuat ulang audio, jalankan `python scripts/blackwood-sound.py` dengan NumPy, SciPy dan FFmpeg.

## Pengujian

Di tab pengembangan Vite, jalankan `await import('/scripts/test-blackwood.ts')` dari konsol. Pengujian memeriksa berkas Rigmo setelah disimpan dan dibaca kembali, aktor, titik pijakan, sasaran tangan pada kunci, potongan kamera, jadwal kereta, takarir, dan berkas audio. Gunakan `scripts/test-karst.ts` dan `scripts/test-wild-west.ts` untuk menguji medan dan rute. Petunjuknya ada di awal tiap berkas.
