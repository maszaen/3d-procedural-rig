# Gold Mine · Settling Pond W.Pit 07

## Membuka peta

Buka **W.Pit-07.html** di Chrome atau Edge dengan WebGL 2. Semua model dan material ada di dalam file itu. Halaman hanya menampilkan peta. Tunggu beberapa saat saat pertama dibuka agar kontur, pepohonan dan detail alat selesai dibangun.

Seret dengan tombol kiri untuk memutar dan tombol kanan untuk menggeser. Gunakan roda mouse untuk zoom. Klik dua kali objek untuk memindahkan pusat putaran ke situ. Tekan **Home** untuk kembali ke denah. Salinan setiap tampilan ada di folder **views**.

| Tombol | Gambar | Lokasi |
| --- | --- | --- |
| 0 | [Denah](views/0.jpg) | Orientasi mengikuti gambar udara dari klien |
| 1 | [Kawasan](views/1.jpg) | Pit, sump, pipa, kolam dan sungai |
| 2 | [Kolam](views/2.jpg) | Lima kolam besar dan tiga kolam kecil di bagian atas |
| 3 | [Pompa](views/3.jpg) | Ponton, pipa isap, tambatan dan pipa keluar |
| 4 | [Instalasi](views/4.jpg) | Dua tandon merah, drum biru, dua bak, palet dan lampu tenaga surya |
| 5 | [Injeksi](views/5.jpg) | Larutan PAC bertemu langsung dengan kucuran utama |
| 6 | [Tanggul](views/6.jpg) | Contoh saluran antarkolam di bawah jembatan pendek |
| 7 | [Pintu air](views/7.jpg) | Sembilan pipa penutup dalam bak beton dan pagar hitam kuning |
| 8 | [SPARING](views/8.jpg) | Dudukan sensor, kabel dan papan ukur di titik penaatan |
| 9 | [Hilir](views/9.jpg) | Saluran keluar menyatu dengan sungai |
| - | [Keluaran pintu air](views/10.jpg) | Tiga kucuran dari sisi hilir |
| = | [Pencampur](views/11.jpg) | Motor pengaduk, katup, pompa transfer dan serbuk PAC kuning |

## Dasar rekonstruksi

Kontur delapan kolam, tepi pit, letak sump, jalur pipa dan instalasi mengikuti kedua gambar udara di `temp123`. Posisi ponton mengikuti tanda ungu. Pipa melewati jalur biru dan berakhir di lokasi bertanda oranye. Titik keluar ada di ujung kolam sempit bagian atas, dekat tanda hijau. Bentuk instalasi, pipa penutup, pintu air dan sensor memakai lima foto detail dan penjelasan di `whatsappchat.md`. Tanda warna pada referensi hanya dipakai sebagai acuan posisi.

- Lima kolam utama terdiri dari dua kolam tegak di bagian bawah dan tiga kolam memanjang di tengah. Tiga kolam kecil di atas melengkapi total delapan. Sump dihitung terpisah.
- Pesan klien menyebut delapan kolam sekaligus “A, B, 1–8”. Penamaan resmi tiap kolam belum jelas. Angka pada pipa penutup mengikuti foto peralatan.
- Sambungan yang tertutup pepohonan, arah aliran rinci, konstruksi jembatan, skala, beda elevasi, dan lanskap di luar foto adalah perkiraan visual. Peta ini belum memakai data survei.
- Tepi sungai dibuat berhutan tanpa rumah. Kata “hujan” pada chat ditafsirkan sebagai “hutan”. Tidak ada efek cuaca pada peta.
- Air dan busa dimodelkan dalam keadaan statis. Warna air bersifat ilustratif. SPARING mewakili pemantauan TSS, pH, dan debit tanpa menampilkan nilai pengukuran.

## Rigmo

Di versi proyek yang sudah memuat kode W.Pit 07, pilih **Gold Mine · Settling Pond W.Pit 07** atau buka **W.Pit-07.rigmo**. File ini menyimpan pengenal map, lima lokasi teleportasi dan sebelas kamera perspektif. Geometri dibuat oleh modul di `src/sim/wPit07`. Versi Rigmo lama yang belum mengenali pengenal map ini memerlukan pembaruan kode. Untuk melihat peta di komputer lain cukup bawa file HTML.

Timeline dibiarkan kosong. Peta Gold Mine sebelumnya dan video lama tetap terpisah.

## Pemeriksaan dan pembuatan ulang

Dari direktori utama proyek Windows yang sudah dilengkapi dependensi dan Chrome, jalankan `node mine-film/wp07/build.mjs check` untuk memeriksa sambungan dan membuat ulang file Rigmo. Pemeriksaan ini membaca kembali proyek, menguji 97 posisi sepanjang setiap saluran, memeriksa elevasi jembatan di medan Rigmo serta mengecek jumlah tandon, pipa penutup dan unit SPARING.

Jalankan `node mine-film/wp07/build.mjs full` untuk membuat ulang HTML dan 12 gambar statis. Mode `bundle` hanya membuat HTML.
