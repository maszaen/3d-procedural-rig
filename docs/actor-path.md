# Jalur aktor dan interaksi barang

## Mencoba di Studio

1. Di **Animate**, buka **Cast**, pilih aktor manusia lalu buka **Actor path** di panel kanan. Untuk contoh, pilih **Before the Rope → Silver Cut → West crew · Lee**. Pilih segmen **1166 → 1351f**.
2. Diagram melihat dari atas. Hijau menandai awal segmen, kanan berarti +X dan bawah berarti +Z. Radius menunjukkan jarak dari pusat ke tepi. Diagram belum menampilkan bangunan atau batas peron.
3. Klik untuk menambah titik. Titik terakhir selalu menjadi tujuan. Untuk mengganti tujuan, hapus titik terakhir lebih dulu. Gunakan **Manuver** supaya badan mengikuti arah perjalanan, atau **Body Aiming** untuk mempertahankan sudut hadap selama melangkah mundur atau menyamping.
4. Isi batas kecepatan dan sudut hadap dalam derajat. Pada **Manuver**, sudut diterapkan saat tiba. Waktu tiba mengikuti key yang dipilih. Untuk jalur tambahan, isi frame tiba sendiri. Estimasi waktu tercepat mengasumsikan lintasan kosong. Tangga, belokan sempit, dan penghalang dapat memperlambat aktor.
5. Tekan **Terapkan & simulasi**. Studio kembali ke awal segmen dan menghitung ulang gerakan. Putar melalui tujuan dan periksa pijakan, arah pandang, serta ruang untuk barang. Gunakan undo atau redo sebelum menyimpan proyek bila perlu.

Jalur tersimpan di key gerak dalam file `.rigmo`. Simulasi dan cache pose dibuat kembali saat proyek dibuka. Pada proyek bawaan, Studio memulihkan jalur hasil edit lokal berdasarkan aktor dan frame tujuan. Adegan dengan pose yang dikunci oleh kode film dapat menimpa posisi hasil simulasi selama pose itu aktif.

## Pemakaian di kode film

Contoh lengkap ada di `src/studio/beforeTheRope/s01/loading.ts`. Waktu di `SceneBuilder` dinyatakan dalam detik, koordinat dalam meter. Setiap jalur berlangsung dari key gerak sebelumnya sampai key tujuan. Untuk memberi jeda, pasang key di posisi awal sebelum memulai jalur.

- `SceneBuilder.path` menerima titik antara dalam koordinat dunia XZ. `planPath` menghitung jarak sepanjang kurva, batas kecepatan di tikungan, akselerasi dan perlambatan. `directWalk` mengirim permintaan kecepatan ke locomotion. Langkah akhir menggunakan pengendali berhenti Playtest.
- `reachPlan` memilih tangan, sudut hadap dalam radian, dan posisi kaki. Pakai hasilnya untuk mengatur jalur masuk. `stanceAt` menghitung posisi kaki untuk muatan dua tangan dari posisi dasar benda dan ukuran kedalamannya.
- `transfer` menerima posisi awal dan akhir dasar barang, arah dalam derajat, posisi pegangan lokal, dan empat waktu untuk menggenggam, selesai mengangkat, mulai menurunkan, serta melepaskan. Barang mengikuti tangan lewat IK. Bila aktor tidak mencapai posisi ambil, barang tinggal di tempat. Bila tujuan tidak terjangkau, aktor tetap membawa barang. Periksa jarak barang ke lingkungan secara visual. Perhitungan ini belum menyimulasikan berat dan tumbukan barang secara dinamis.
- `attend` mengarahkan mata lalu kepala ke target dunia setelah pose tubuh dihitung. Berikan waktu sejak pemicu dan bobot perhatian. Penempatan barang, pemicu pandangan dan ekspresi masih ditulis di kode film.

## Verifikasi

Dari root proyek, jalankan tes jalur dan jangkauan dengan Node.

```sh
node_modules/.bin/esbuild scripts/test-actor-path.ts --bundle --platform=node --outfile=/tmp/rigmo-path.cjs
node /tmp/rigmo-path.cjs
```

Untuk pengujian langsung di Vite, buka proyek bawaan Silver Cut yang belum diedit dalam Animate, jeda di frame awal dan tunggu peta selesai dimuat. Di konsol browser, jalankan dua perintah berikut. Tes menggeser playhead dan dapat menahan antarmuka selama simulasi.

```js
(await import('/scripts/test-silver-cut.ts')).result
(await import('/scripts/test-dock-motion.ts')).verifyDockMotion(window.rigmo.stage)
```

Tes kedua memeriksa frame 1056 sampai 1463 maju dan mundur, termasuk pegangan peti dan tali, posisi akhir, ruang yang diberikan Murphy, variasi gerakan kuda serta selisih posisi saat membaca cache. Periksa juga seluruh urutan frame secara visual untuk menilai tempo, ekspresi, dan bagian tubuh yang tertutup kamera.
