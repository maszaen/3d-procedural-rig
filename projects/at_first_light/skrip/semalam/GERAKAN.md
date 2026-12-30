# Gerakan · 02 · Semalam

Ditulis sendiri oleh `npm run scene`, jangan diubah dengan tangan. Daftar semua gerakan yang tersedia ada di `src/sim/acting/moveList.ts`.

## Yang dipakai

| Gerakan | Berapa kali | Patokannya | Panggilan |
| --- | ---: | --- | --- |
| janji kelingking | 2 | titik pertemuan kedua jari | `linkPinkies(first, second, beat)` |
| jalan | 29 | jalur di lantai | `travel(h, t, [[x, z]], { speed })` |
| lari | 16 | jalur di lantai | `travel(h, t, way, { speed: 9 })` |
| berputar | 11 | hadap yang dituju | `travel(h, t, [], { turn })` |
| mengendap | 16 | jalur di lantai | `travel(h, t, way, { stance: 'sneak' })` |
| berlutut | 2 | lantai | `kneelDown(h, t)` |
| bergeser di atas lutut | 2 | lantai | `kneeWalk(h, t, 0.22)` |
| bangun berdiri | 1 | lantai | `standUp(h, t)` |
| memungut dari lantai | 2 | letak bendanya | `pickUp(h, t, at)` |
| melempar jauh | 1 | titik sasarannya | `throwFar(h, t, target)` |
| mengetuk | 1 | titik di pintu | `knock(h, t, at)` |
| menyambar dari meja | 1 | letak bendanya | `snatch(h, t, at, { brace })` |
| selangkah | 1 | yang dihindari atau didekatinya | `stepAside(h, t)` |
| mengalungkan | 1 | lingkaran talinya | `putOn(h, t0, { from })` |
| tangan bertaut | 1 | perutnya sendiri | `claspHands(h, t0, t1)` |
| jatuh lemas | 1 | dorongan atau tabrakannya | `fallLimp(h, t, { push: [x, y, z], rise })` |
| mendorong sambil lari | 1 | dada atau bahu orangnya | `ram(h, who, t)` |
| membuka pintu | 7 | gagang pintu | `door.push(h, t), door.pull(h, t)` |
| menutup pintu | 4 | gagang pintu | `door.shut(h, t, 'behind')` |
| menurunkan kaki dari meja | 1 | tepi mejanya | `bootsDown(h, t)` |
| duduk | 1 | bangku atau kursi di belakangnya | `j.sit({ seat })` |
| bangun dari duduk | 6 | dudukannya | `getUp(h, t)` |

## Urut waktu

| Waktu | Frame | Kejadian | Siapa | Gerakan | Caranya |
| ---: | ---: | --- | --- | --- | --- |
| 0:02.6 | 62 | ketuk | jack | jalan | 1.0 m, paling cepat 1.0 m/dtk |
| 0:04.5 | 107 | ketuk | jack | mengetuk | 3 kali, tangan kanan |
| 0:11.6 | 279 | ketuk | jack | membuka pintu | menarik gagangnya, tangan kiri |
| 0:11.7 | 280 | ketuk | sersan | jalan | 0.4 m, paling cepat 0.3 m/dtk |
| 0:12.5 | 299 | ketuk | jack | jalan | 3.7 m, paling cepat 1.0 m/dtk |
| 0:12.9 | 309 | ketuk | jack | menutup pintu | ditarik dari luar sambil berjalan, tangan kanan |
| 0:17.5 | 420 | koin | sersan | jalan | 0.9 m, paling cepat 1.0 m/dtk |
| 0:19.4 | 465 | koin | sersan | membuka pintu | mendorong gagangnya, tangan kanan |
| 0:19.7 | 473 | koin | sersan | jalan | 7.1 m, paling cepat 1.2 m/dtk |
| 0:49.8 | 1194 | koin | jack | jalan | 2.7 m, paling cepat 0.8 m/dtk |
| 0:54.5 | 1308 | koin | jack | membuka pintu | mendorong gagangnya, tangan kanan |
| 0:55.0 | 1319 | koin | jack | jalan | 0.7 m, paling cepat 0.2 m/dtk |
| 1:03.3 | 1520 | koin | jack | jalan | 3.8 m, paling cepat 1.4 m/dtk |
| 1:07.3 | 1616 | koin | jack | berputar | ke 190 derajat |
| 1:08.3 | 1639 | koin | jack | berlutut | lutut kanan dulu, lalu dua-duanya |
| 1:41.2 | 2429 | koin | kapten | jalan | 0.7 m, paling cepat 0.3 m/dtk |
| 1:53.1 | 2714 | koin | kapten | jalan | 0.6 m, paling cepat 0.6 m/dtk |
| 1:59.7 | 2872 | koin | jack | jalan | 6.3 m, paling cepat 0.9 m/dtk |
| 2:08.9 | 3094 | rumah | jack | berputar | ke 172 derajat |
| 2:14.7 | 3232 | rumah | jack | berputar | ke 0 derajat |
| 2:15.8 | 3259 | rumah | jack | membuka pintu | mendorong gagangnya, tangan kiri |
| 2:16.1 | 3267 | rumah | jack | jalan | 1.6 m, paling cepat 0.9 m/dtk |
| 2:17.5 | 3300 | rumah | istri | bangun dari duduk | biasa |
| 2:17.6 | 3302 | rumah | jack | menutup pintu | membelakangi pintu, tangan kanan |
| 2:19.3 | 3342 | rumah | istri | berputar | ke 276 derajat |
| 2:28.8 | 3570 | rumah | istri | jalan | 1.7 m, paling cepat 0.7 m/dtk |
| 2:32.3 | 3654 | rumah | jack | jalan | 0.3 m, paling cepat 0.2 m/dtk |
| 2:33.2 | 3677 | rumah | jack | berlutut | lutut kanan dulu, lalu dua-duanya |
| 2:35.8 | 3738 | rumah | jack | bergeser di atas lutut | 23 cm maju |
| 2:46.7 | 4000 | rumah | istri | jalan | 2.4 m, paling cepat 0.6 m/dtk |
| 3:04.3 | 4424 | rumah | bunga | janji kelingking | mengajak, membalas, melemas |
| 3:06.7 | 4480 | rumah | jack | janji kelingking | menyambut, menyangga, melepas |
| 3:09.8 | 4554 | rumah | istri | tangan bertaut | saling meremas |
| 3:22.9 | 4870 | rumah | jack | bergeser di atas lutut | 24 cm mundur |
| 3:23.7 | 4889 | rumah | jack | bangun berdiri | bertumpu di kaki kiri |
| 3:25.4 | 4930 | rumah | istri | jalan | 1.0 m, paling cepat 1.3 m/dtk |
| 3:25.6 | 4935 | rumah | jack | jalan | 0.6 m, paling cepat 0.7 m/dtk |
| 3:29.7 | 5032 | rumah | istri | selangkah | 16 cm mundur |
| 3:29.8 | 5036 | rumah | jack | berputar | ke 84 derajat |
| 3:38.2 | 5236 | rumah | jack | berputar | ke 180 derajat |
| 3:39.5 | 5269 | rumah | jack | membuka pintu | menarik gagangnya, tangan kanan |
| 3:40.4 | 5289 | rumah | jack | jalan | 5.1 m, paling cepat 1.5 m/dtk |
| 3:40.8 | 5298 | rumah | jack | menutup pintu | ditarik dari luar sambil berjalan, tangan kiri |
| 3:46.1 | 5426 | rumah | penjaga | jalan | 43.2 m, paling cepat 1.0 m/dtk |
| 4:10.7 | 6016 | ngendap | jack | mengendap | 29.1 m, paling cepat 2.0 m/dtk |
| 4:29.9 | 6478 | ngendap | jack | mengendap | 2.4 m, paling cepat 0.7 m/dtk |
| 4:36.1 | 6627 | ngendap | jack | mengendap | 0.5 m, paling cepat 1.0 m/dtk |
| 4:38.9 | 6693 | ngendap | jack | memungut dari lantai | tangan kiri |
| 4:43.6 | 6806 | ngendap | jack | mengendap | 1.3 m, paling cepat 0.6 m/dtk |
| 4:47.6 | 6902 | ngendap | jack | melempar jauh | tangan kiri |
| 4:48.9 | 6934 | ngendap | jack | mengendap | 0.6 m, paling cepat 0.2 m/dtk |
| 4:54.0 | 7055 | ngendap | rekrut | bangun dari duduk | biasa |
| 4:55.3 | 7086 | ngendap | rekrut | jalan | 13.9 m, paling cepat 1.5 m/dtk |
| 4:57.5 | 7139 | ngendap | jack | mengendap | 27.5 m, paling cepat 1.7 m/dtk |
| 5:08.7 | 7409 | ngendap | menara_kiri | berputar | ke 10 derajat |
| 5:09.0 | 7415 | ngendap | rekrut | memungut dari lantai | tangan kiri |
| 5:13.8 | 7532 | ngendap | rekrut | jalan | 14.1 m, paling cepat 1.6 m/dtk |
| 5:16.3 | 7590 | ngendap | jack | mengendap | 14.2 m, paling cepat 1.5 m/dtk |
| 5:24.4 | 7785 | ngendap | rekrut | duduk | dudukan 40 cm |
| 5:26.8 | 7844 | ngendap | jack | mengendap | 9.0 m, paling cepat 1.3 m/dtk |
| 5:38.3 | 8120 | ngendap | jack | mengendap | 3.7 m, paling cepat 1.1 m/dtk |
| 5:48.2 | 8357 | ngendap | jack | mengendap | 4.0 m, paling cepat 1.0 m/dtk |
| 5:54.7 | 8513 | ngendap | jack | membuka pintu | menarik gagangnya, tangan kiri |
| 5:56.3 | 8551 | ngendap | jack | mengendap | 1.6 m, paling cepat 0.5 m/dtk |
| 5:57.2 | 8572 | curi | jack | menutup pintu | ditarik dari luar sambil berjalan, tangan kanan |
| 6:01.8 | 8682 | curi | jack | mengendap | 0.3 m, paling cepat 0.4 m/dtk |
| 6:12.5 | 8941 | curi | jack | mengendap | 0.6 m, paling cepat 0.2 m/dtk |
| 6:18.0 | 9072 | curi | jack | berputar | ke 294 derajat |
| 6:21.5 | 9156 | curi | jack | mengalungkan | tangan kiri yang memegangnya dulu |
| 6:28.2 | 9317 | curi | jack | mengendap | 0.5 m, paling cepat 0.0 m/dtk |
| 6:32.3 | 9415 | curi | jack | mengendap | 2.2 m, paling cepat 1.0 m/dtk |
| 6:45.0 | 9719 | curi | rekrut | bangun dari duduk | biasa |
| 6:46.0 | 9743 | curi | rekrut | lari | 16.0 m, paling cepat 4.2 m/dtk |
| 6:46.6 | 9759 | curi | jack | mengendap | 2.6 m, paling cepat 1.5 m/dtk |
| 6:49.1 | 9819 | curi | jack | membuka pintu | mendorong gagangnya, tangan kanan |
| 6:49.4 | 9826 | curi | jack | jalan | 1.0 m, paling cepat 1.3 m/dtk |
| 6:50.8 | 9858 | curi | dadu_muda | bangun dari duduk | terlonjak |
| 6:51.0 | 9863 | curi | dadu_tua | bangun dari duduk | terlonjak |
| 6:51.0 | 9865 | curi | jack | lari | 218.3 m, paling cepat 9.0 m/dtk |
| 6:51.5 | 9875 | curi | dadu_muda | lari | 12.3 m, paling cepat 5.2 m/dtk |
| 6:51.7 | 9880 | curi | dadu_tua | lari | 10.2 m, paling cepat 6.1 m/dtk |
| 6:51.7 | 9881 | curi | jack | mendorong sambil lari | rekrut |
| 6:52.2 | 9892 | curi | rekrut | jatuh lemas | terdorong 5.4 m/dtk, lalu bangun sendiri |
| 6:54.9 | 9957 | curi | dadu_tua | lari | 211.0 m, paling cepat 8.5 m/dtk |
| 6:54.9 | 9958 | curi | sersan | menurunkan kaki dari meja | kursi mundur 17 cm, kaki kanan dulu |
| 6:55.3 | 9967 | curi | dadu_muda | lari | 207.6 m, paling cepat 8.7 m/dtk |
| 6:55.8 | 9979 | curi | sersan | bangun dari duduk | terlonjak |
| 6:57.4 | 10017 | curi | sersan | menyambar dari meja | tangan kanan, membungkuk 76 derajat |
| 6:58.5 | 10043 | curi | rekrut | lari | 188.1 m, paling cepat 8.6 m/dtk |
| 6:58.5 | 10043 | curi | sersan | lari | 5.7 m, paling cepat 4.5 m/dtk |
| 6:59.4 | 10066 | curi | penjaga | lari | 6.8 m, paling cepat 6.9 m/dtk |
| 7:01.5 | 10117 | lari | sersan | lari | 189.0 m, paling cepat 8.6 m/dtk |
| 7:02.1 | 10130 | lari | penjaga | lari | 156.2 m, paling cepat 8.5 m/dtk |
| 7:15.0 | 10441 | lari | barat_1 | lari | 16.3 m, paling cepat 5.4 m/dtk |
| 7:15.4 | 10449 | lari | barat_2 | lari | 18.0 m, paling cepat 5.4 m/dtk |
| 7:15.5 | 10453 | lari | barat_3 | lari | 18.9 m, paling cepat 5.4 m/dtk |
| 7:27.2 | 10733 | kepung | jack | berputar | ke 90 derajat |
| 7:29.7 | 10793 | kepung | kapten | jalan | 12.9 m, paling cepat 1.2 m/dtk |
| 7:31.9 | 10846 | kepung | sersan | berputar | ke 14 derajat |
| 7:35.1 | 10922 | kepung | sersan | berputar | ke 276 derajat |
| 7:42.5 | 11099 | kepung | sersan | jalan | 6.3 m, paling cepat 1.3 m/dtk |
| 7:43.7 | 11129 | kepung | dadu_tua | jalan | 6.7 m, paling cepat 1.2 m/dtk |
| 8:04.3 | 11623 | kepung | sersan | jalan | 3.9 m, paling cepat 2.8 m/dtk |
| 8:05.5 | 11651 | kepung | dadu_tua | jalan | 2.2 m, paling cepat 1.5 m/dtk |
| 8:09.0 | 11735 | kepung | dadu_tua | jalan | 1.0 m, paling cepat 0.8 m/dtk |
| 8:13.7 | 11849 | kepung | kapten | jalan | 4.5 m, paling cepat 1.0 m/dtk |
| 8:16.2 | 11909 | kepung | penjaga | lari | 21.6 m, paling cepat 5.4 m/dtk |
| 8:16.5 | 11916 | kepung | dadu_muda | lari | 21.8 m, paling cepat 5.4 m/dtk |
