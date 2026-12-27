# Review gerak per shot

Bekerja dari akar repo. Shot mulai 1, frame mulai 0, kedua ujung rentang termasuk.
Gunakan scene 24 fps dengan Stage dan kamera perspektif point atau rotation yang tersimpan.
Di mesin cloud dengan Chromium lokal yang ditautkan saat instalasi, jalankan
`export PLAYWRIGHT_BROWSERS_PATH=0` sebelum memakai panggung.

## Dari scan ke gambar

```sh
npm run motion -- at_first_light afl_02_semalam --shots=38-42,108 --scan --contact=jack.R.little,bunga.R.little,4522,4685,0.012
npm run motion -- at_first_light afl_02_semalam --shots=39-41 --step=6 --contact=jack.R.little,bunga.R.little,4522,4685,0.012
```

Ulangi perintah kedua dengan `--step=2`, lalu `--step=1`. Frame terakhir selalu ikut.
`--scan` menghitung semua frame tanpa menggambar. Interval hanya membatasi JPEG.
Gunakan `--shots=1,3-5`, `--shots=all` atau `--shots=tracked` (bawaan, hanya shot yang sudah punya manifest).
Profil fast memakai panggung 320×180 tanpa bayangan atau antialias. Tambahkan `--acting` untuk
640×360 dengan keduanya. Panggung tidak memuat peta lengkap, efek lensa atau suara.

Ulangi `--contact=A,B,awal,akhir,batas` untuk beberapa ukuran. Batas dalam meter.
Pilih titik seperti `jack.R.little`, dengan sisi L atau R dan bagian little, palm, index,
pinch atau wrist. Pilihan lain termasuk `jack.head`, `jack.chest`, `jack.pelvis`, `jack.LF` dan
`jack.RF`. Gunakan `hold` sebagai B untuk mengukur pergeseran dari sampel pertama dalam tiap shot.
Tokoh harus aktif sepanjang pengukuran. Pada rig elastis titik sentuh memakai pergelangan.

Inspector mengulang riwayat pada tiap cut. Baca nilai puncak, ambang, nomor frame dan jumlah
pelanggaran di `peaks`. Dua pergelangan yang sama-sama bergerak lebih dari 15 mm per frame
selama lebih dari lima frame ditandai untuk dilihat. Gerak meremas kedua tangan bisa disengaja.
Titik rig tidak mengukur permukaan kulit. Periksa siluet, arah pandang dan kontak secara visual.

## Cache dan pemutar

```sh
npm run motion:view -- renders/review-cache/at_first_light/afl_02_semalam/fast/report.json
```

Buka `preview.html` di sebelah laporan tanpa server. Panah berpindah gambar, spasi untuk
memutar atau menjeda. Tombol peringatan menuju gambar terdekat. Interval besar menahan
gambar sampai sampel berikutnya. Gunakan interval satu untuk menilai gerak penuh.
Laporan selalu mengikuti perintah terakhir sehingga sesudah scan saja perlu perintah gambar.

Di `renders/review-cache/<project>/<scene>/<profil>/`, setiap folder shot memiliki
`motion.json`. Kode dan permintaan identik dapat melewati browser. Perubahan gerak memicu
scan ulang, lalu fingerprint tiap frame menentukan JPEG yang masih cocok. Kode renderer,
aset dan kode yang menggambar tekstur memisahkan cache gambar. `--refresh` memaksa scan ulang.
Checksum diperiksa sebelum manifest atau gambar dipakai kembali. Status `new` menandai
baseline pertama, `same` berarti sama, `motion` berarti isi frame berubah, `cut` berarti
batas berubah dan `renderer` berarti dependensi visual berubah. Jalankan kembali semua shot
terkait setelah merevisi gerakan bersama.

## Lembar dari satu render

Setelah akting stabil, render sekali dengan sambungan masuk dan keluar. Gunakan berkas
dari versi scene dan rentang yang sama. Alat memeriksa rasio 16:9, laju 24 fps dan jumlah
frame, tetapi tidak bisa menyimpulkan nomor awal dari gambar MP4.

```sh
npm run film -- at_first_light afl_02_semalam --video --rentang=4401-4742 --keluar=renders/pilot
npm run film -- at_first_light afl_02_semalam --lembar --dari-video=renders/pilot/afl_02_semalam.mp4 --rentang=4401-4742 --keluar=renders/pilot/lembar
```

Periksa tiap frame berurutan per shot, lalu putar video dengan suara pada kecepatan asli.
Catat bagian yang tertutup atau meragukan. Preview panggung belum memverifikasi hasil akhir.

## Catatan pilot At First Light, Semalam

Versi 1.13.2 dengan revisi janji kelingking di atas `8ccb340`. Pemeriksaan lembar
preview fast 320×180, 24 fps, tanpa audio. Dibandingkan dengan akting sebelum revisi
menggunakan inspector yang sama.

| Shot | Frame | Frame berubah | Hasil tinjauan preview |
| --- | --- | ---: | --- |
| 38 | 4254–4401 | 0 | Scan sama. Gambar sambungan F4401 memperlihatkan Jack menunduk. |
| 39 | 4402–4499 | 75 | Bunga mengangkat tangan lebih dahulu. Jack mulai menyambut menjelang cut. |
| 40 | 4500–4593 | 94 | Jari bertemu dalam close-up. Tarikan balasan kecil dan perlu dicek lagi pada resolusi akhir. Istri Jack di luar gambar ketika kedua pergelangannya bergerak bersamaan di F4570. |
| 41 | 4594–4741 | 131 | Kedua tangan turun bersama. Bunga melepas lebih dahulu, lalu Jack menarik tangannya. |
| 42 | 4742–4847 | 0 | Scan sama. F4742 kembali ke wajah Jack. |

Seluruh 340 frame pilot dilihat berurutan pada lembar preview. Dari F4522 sampai
F4685 jarak titik rig 7,958–9,998 mm, seluruh 164 sampel di bawah 12 mm. Sebelumnya
jarak di F4685 mencapai 32,908 mm. Pemeriksaan film lengkap dengan suara, fokus,
pencahayaan dan detail kontak kulit masih terbuka. S108 hanya dipindai. Perubahan
panjang tali 0,353 m di F11840 perlu diperiksa secara visual sebelum revisi.
