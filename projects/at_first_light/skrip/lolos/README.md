# At First Light · 03 · Lolos

Animasi kerja `afl_03_lolos` di Copper Valley 6, fajar. 445 frame pada 24 fps, 18,54 detik. [Naskah](../NASKAH.md) · [Catatan penyutradaraan](../RENCANA-03-LOLOS.md) · [Gerakan](GERAKAN.md).

| Shot | Frame inklusif | Aksi |
| --- | --- | --- |
| 1 | 0–77 | Potong langsung ke ujung papan di Redrock. Jack menunduk. |
| 2 | 78–150 | Tatapannya beralih dari botol obat ke arah jembatan. |
| 3 | 151–233 | Kapten memberi perintah di F164. Sersan melihat ke sepatu yang menahan papan. |
| 4 | 234–268 | Jack mengulur simpul di belakang punggung. |
| 5 | 269–305 | Kapten menjentikkan koin di F301. Tatapan para prajurit terangkat. |
| 6 | 306–339 | Pergelangan kanan lolos. Tangan mengangkat jerat mulai F321 dan melepaskannya di F338. |
| 7 | 340–444 | Jack rebah dari papan. Kaki lepas antara F388 dan F389. Satu salto mundur. Kedua sepatu masuk air di F425. |

## Salto

Gerak mengikuti mode 1× Tekuk dari `Stickman backflip high diving.html` pada 15 m, dengan kekuatan kaki dan lengan 100%. Mode ini menjalankan `planLazy`. Tubuh berputar dari ujung sepatu tanpa lonjakan ke atas. Pusat massa bergerak bebas selama 1,514 detik. Jack mulai melipat pada F410 dan membuka pada F419. Kamera mengikuti pusat massa dan melebar mendekati permukaan. Posisinya sedikit serong agar pilar terpisah dari siluet Jack.

`terjun.json` menyimpan posisi dan sudut absolut pada 24 fps. Sampel diambil dari rekaman 500 Hz memakai aturan pembulatan fungsi `at(t)` dengan t = 3,521 + (f − 425) / 24 detik. F445 adalah sampel tambahan untuk interpolasi. Delapan segmen sumber dipetakan ke rig Jack. Torso tunggal mengikuti arah gabungan pinggang dan dada. Selisih panjang kaki dikoreksi pada posisi pinggul agar ujung sepatu tetap menyentuh papan dan air pada waktunya.

| Besaran dari simulasi 72 kg | Nilai |
| --- | --- |
| Waktu lepas dan waktu kontak | 2,007 dan 3,521 s |
| Kecepatan horizontal dan vertikal saat lepas | +1,453 dan −2,245 m/s |
| Momentum sudut awal | 27,666 kg m²/s |
| Laju saat masuk air | 16,826 m/s |
| Galat orientasi yang dilaporkan simulator | 0,186° |

## Redrock di Copper Valley 6

Ketiga scene memakai `map_copper_valley` di dunia `town_v6`. Dek setinggi 12 cm dari jalan lama membentang sepanjang 108 m di z = 22,5 m, dari x = 102 ke 210 m. Rangka baja Parker memiliki delapan panel 9 m antara dua pilar. Setiap bentang pendek di tepi ditumpu terpisah. Tiang gantungan hanya muncul di adegan eksekusi. Di bawahnya sungai selebar 64 m dengan kedalaman 11,5 m. Dasar dipahat dari elevasi asli sampai ke ambang air terjun. Jalur masuk gua turun mengikuti bibir air terjun. Ketinggian 15 m diukur dari permukaan papan setelah lendutan sampai muka air di tempat Jack masuk.

Lokasi **Great Redrock Bridge** di daftar teleport membawa kamera ke tengah dek. Tekstur Poly Haven, sumber dan lisensinya ada di `public/textures/crossing`. Dunia `town` tetap tersedia bagi project sebelum versi 6.

## Suara kerja

Hanya kapten yang bicara. “Begitu jatuh, turun.” Berkas `media/lolos-dialog.mp3` memakai suara sementara eSpeak NG bahasa Indonesia (m3). Ganti dengan Silas seperti di Jembatan dan sesuaikan waktu serta kurva mulut di `ucapan.json` sebelum mix final. Belum ada ID suara ElevenLabs yang terverifikasi di proyek.

Mix `media/lolos.mp3` memakai rekaman angin, sungai dan napas dari pustaka proyek, isyarat gerak, serta percikan dari derau tersaring di `suara.py`. Tidak ada musik, bunyi tali putus, tangkapan koin atau tembakan.

## Produksi

Jalankan dari akar repo dengan dependensi mixer proyek terpasang.

```sh
npm run scene -- at_first_light/lolos
npm run suara -- at_first_light/lolos projects/at_first_light/media/lolos.mp3
npm test at-first-light -- --adegan=lolos
npm run motion -- at_first_light afl_03_lolos --shots=all --step=1
npm run film -- at_first_light afl_03_lolos --video --rentang=340-444 --lebar=384 --keluar=renders/salto-map
```
