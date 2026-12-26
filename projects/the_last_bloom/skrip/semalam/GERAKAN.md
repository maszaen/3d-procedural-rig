# Gerakan · 02 · Semalam

Ditulis sendiri oleh `npm run scene`, jangan diubah dengan tangan. Daftar semua gerakan yang tersedia ada di `src/sim/acting/moveList.ts`.

## Yang dipakai

| Gerakan | Berapa kali | Patokannya | Panggilan |
| --- | ---: | --- | --- |
| jalan | 28 | jalur di lantai | `travel(h, t, [[x, z]], { speed })` |
| lari | 11 | jalur di lantai | `travel(h, t, way, { speed: 9 })` |
| berputar | 14 | hadap yang dituju | `travel(h, t, [], { turn })` |
| mengendap | 16 | jalur di lantai | `travel(h, t, way, { stance: 'sneak' })` |
| berlutut | 2 | lantai | `kneelDown(h, t)` |
| bergeser di atas lutut | 2 | lantai | `kneeWalk(h, t, 0.22)` |
| bangun berdiri | 1 | lantai | `standUp(h, t)` |
| memungut dari lantai | 1 | letak bendanya | `pickUp(h, t, at)` |
| melempar jauh | 1 | titik sasarannya | `throwFar(h, t, target)` |
| mengetuk | 1 | titik di pintu | `knock(h, t, at)` |
| selangkah | 2 | yang dihindari atau didekatinya | `stepAside(h, t)` |
| tangan bertaut | 1 | perutnya sendiri | `claspHands(h, t0, t1)` |
| membuka pintu | 7 | gagang pintu | `door.push(h, t), door.pull(h, t)` |
| menutup pintu | 5 | gagang pintu | `door.shut(h, t, 'behind')` |
| menurunkan kaki dari meja | 1 | tepi mejanya | `bootsDown(h, t)` |
| bangun dari duduk | 5 | dudukannya | `getUp(h, t)` |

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
| 0:47.6 | 1142 | koin | jack | jalan | 2.7 m, paling cepat 0.8 m/dtk |
| 0:52.3 | 1256 | koin | jack | membuka pintu | mendorong gagangnya, tangan kanan |
| 0:52.8 | 1267 | koin | jack | jalan | 0.7 m, paling cepat 0.2 m/dtk |
| 1:01.2 | 1468 | koin | jack | jalan | 3.8 m, paling cepat 1.4 m/dtk |
| 1:05.2 | 1564 | koin | jack | berputar | ke 190 derajat |
| 1:06.1 | 1587 | koin | jack | berlutut | lutut kanan dulu, lalu dua-duanya |
| 1:27.2 | 2093 | koin | kapten | jalan | 0.7 m, paling cepat 0.3 m/dtk |
| 1:39.1 | 2378 | koin | kapten | jalan | 0.6 m, paling cepat 0.6 m/dtk |
| 1:45.7 | 2536 | koin | jack | jalan | 6.3 m, paling cepat 0.9 m/dtk |
| 1:54.9 | 2758 | rumah | jack | berputar | ke 172 derajat |
| 2:00.7 | 2896 | rumah | jack | berputar | ke 0 derajat |
| 2:01.8 | 2923 | rumah | jack | membuka pintu | mendorong gagangnya, tangan kiri |
| 2:02.1 | 2931 | rumah | jack | jalan | 1.6 m, paling cepat 0.9 m/dtk |
| 2:03.5 | 2964 | rumah | istri | bangun dari duduk | biasa |
| 2:03.6 | 2966 | rumah | jack | menutup pintu | membelakangi pintu, tangan kanan |
| 2:05.3 | 3006 | rumah | istri | berputar | ke 276 derajat |
| 2:14.8 | 3234 | rumah | istri | jalan | 1.7 m, paling cepat 0.7 m/dtk |
| 2:18.3 | 3318 | rumah | jack | jalan | 0.3 m, paling cepat 0.2 m/dtk |
| 2:19.2 | 3341 | rumah | jack | berlutut | lutut kanan dulu, lalu dua-duanya |
| 2:21.8 | 3402 | rumah | jack | bergeser di atas lutut | 23 cm maju |
| 2:32.7 | 3664 | rumah | istri | jalan | 2.4 m, paling cepat 0.6 m/dtk |
| 2:55.8 | 4218 | rumah | istri | tangan bertaut | saling meremas |
| 3:08.9 | 4534 | rumah | jack | bergeser di atas lutut | 24 cm mundur |
| 3:09.7 | 4553 | rumah | jack | bangun berdiri | bertumpu di kaki kiri |
| 3:11.4 | 4594 | rumah | istri | jalan | 1.0 m, paling cepat 1.3 m/dtk |
| 3:11.6 | 4599 | rumah | jack | jalan | 0.6 m, paling cepat 0.7 m/dtk |
| 3:15.7 | 4696 | rumah | istri | selangkah | 16 cm mundur |
| 3:15.8 | 4700 | rumah | jack | berputar | ke 84 derajat |
| 3:24.2 | 4900 | rumah | jack | berputar | ke 180 derajat |
| 3:25.5 | 4933 | rumah | jack | membuka pintu | menarik gagangnya, tangan kanan |
| 3:26.4 | 4953 | rumah | jack | jalan | 5.1 m, paling cepat 1.5 m/dtk |
| 3:26.8 | 4962 | rumah | jack | menutup pintu | ditarik dari luar sambil berjalan, tangan kiri |
| 3:32.1 | 5090 | rumah | penjaga | jalan | 3.3 m, paling cepat 1.0 m/dtk |
| 3:35.5 | 5171 | ngendap | penjaga | berputar | ke 260 derajat |
| 3:37.3 | 5214 | ngendap | penjaga | jalan | 6.0 m, paling cepat 1.0 m/dtk |
| 3:44.1 | 5378 | ngendap | penjaga | jalan | 6.0 m, paling cepat 1.0 m/dtk |
| 3:50.8 | 5540 | ngendap | penjaga | berputar | ke 260 derajat |
| 3:52.6 | 5583 | ngendap | penjaga | jalan | 6.0 m, paling cepat 1.0 m/dtk |
| 3:59.3 | 5744 | ngendap | jack | mengendap | 29.0 m, paling cepat 5.0 m/dtk |
| 4:02.3 | 5814 | ngendap | penjaga | jalan | 6.0 m, paling cepat 1.0 m/dtk |
| 4:09.0 | 5977 | ngendap | penjaga | berputar | ke 260 derajat |
| 4:10.8 | 6020 | ngendap | penjaga | jalan | 6.0 m, paling cepat 1.0 m/dtk |
| 4:13.1 | 6075 | ngendap | jack | berputar | ke 40 derajat |
| 4:14.1 | 6098 | ngendap | jack | memungut dari lantai | tangan kiri |
| 4:16.8 | 6164 | ngendap | jack | mengendap | 1.9 m, paling cepat 0.9 m/dtk |
| 4:19.6 | 6230 | ngendap | jack | melempar jauh | tangan kiri |
| 4:20.9 | 6262 | ngendap | jack | mengendap | 1.2 m, paling cepat 1.3 m/dtk |
| 4:22.8 | 6307 | ngendap | penjaga | berputar | ke 94 derajat |
| 4:24.1 | 6339 | ngendap | penjaga | jalan | 14.1 m, paling cepat 1.0 m/dtk |
| 4:27.3 | 6415 | ngendap | jack | mengendap | 27.1 m, paling cepat 3.5 m/dtk |
| 4:40.2 | 6724 | ngendap | jack | mengendap | 14.9 m, paling cepat 1.9 m/dtk |
| 4:49.6 | 6951 | ngendap | jack | mengendap | 9.0 m, paling cepat 1.7 m/dtk |
| 5:02.0 | 7248 | ngendap | jack | mengendap | 3.8 m, paling cepat 1.1 m/dtk |
| 5:17.4 | 7617 | ngendap | jack | mengendap | 4.0 m, paling cepat 1.1 m/dtk |
| 5:22.8 | 7746 | ngendap | jack | membuka pintu | menarik gagangnya, tangan kiri |
| 5:24.3 | 7784 | ngendap | jack | mengendap | 1.6 m, paling cepat 0.5 m/dtk |
| 5:25.2 | 7805 | curi | jack | menutup pintu | ditarik dari luar sambil berjalan, tangan kanan |
| 5:29.8 | 7915 | curi | jack | mengendap | 0.3 m, paling cepat 0.4 m/dtk |
| 5:40.6 | 8174 | curi | jack | mengendap | 0.6 m, paling cepat 0.2 m/dtk |
| 5:47.0 | 8329 | curi | jack | berputar | ke 288 derajat |
| 5:54.0 | 8497 | curi | jack | mengendap | 0.6 m, paling cepat 0.0 m/dtk |
| 5:58.1 | 8595 | curi | jack | mengendap | 2.2 m, paling cepat 1.0 m/dtk |
| 6:04.7 | 8753 | curi | jack | mengendap | 2.6 m, paling cepat 1.3 m/dtk |
| 6:08.0 | 8832 | curi | jack | membuka pintu | mendorong gagangnya, tangan kanan |
| 6:08.4 | 8842 | curi | jack | mengendap | 1.7 m, paling cepat 0.8 m/dtk |
| 6:10.9 | 8901 | curi | jack | menutup pintu | membelakangi pintu, tangan kiri |
| 6:11.6 | 8918 | curi | jack | mengendap | 28.3 m, paling cepat 1.6 m/dtk |
| 6:18.0 | 9073 | curi | sersan | menurunkan kaki dari meja | kursi mundur 17 cm, kaki kanan dulu |
| 6:19.9 | 9117 | curi | sersan | bangun dari duduk | biasa |
| 6:21.0 | 9145 | curi | sersan | jalan | 0.6 m, paling cepat 0.3 m/dtk |
| 6:29.5 | 9348 | curi | sersan | selangkah | 24 cm mundur |
| 6:30.2 | 9365 | curi | sersan | lari | 5.7 m, paling cepat 4.8 m/dtk |
| 6:31.6 | 9398 | lari | penjaga | berputar | ke 242 derajat |
| 6:32.1 | 9410 | lari | jack | lari | 188.0 m, paling cepat 9.0 m/dtk |
| 6:32.6 | 9423 | lari | rekrut | bangun dari duduk | terlonjak |
| 6:32.8 | 9427 | lari | dadu_muda | bangun dari duduk | terlonjak |
| 6:33.0 | 9432 | lari | dadu_tua | bangun dari duduk | terlonjak |
| 6:33.3 | 9440 | lari | sersan | lari | 184.4 m, paling cepat 8.6 m/dtk |
| 6:34.0 | 9456 | lari | penjaga | lari | 4.7 m, paling cepat 4.0 m/dtk |
| 6:34.5 | 9467 | lari | rekrut | lari | 172.1 m, paling cepat 8.5 m/dtk |
| 6:34.8 | 9476 | lari | dadu_muda | lari | 171.0 m, paling cepat 8.4 m/dtk |
| 6:35.3 | 9486 | lari | dadu_tua | lari | 172.7 m, paling cepat 8.3 m/dtk |
| 6:36.6 | 9519 | lari | penjaga | lari | 153.3 m, paling cepat 8.5 m/dtk |
| 6:52.0 | 9889 | lari | barat_1 | lari | 7.9 m, paling cepat 4.4 m/dtk |
| 6:52.4 | 9897 | lari | barat_2 | lari | 8.4 m, paling cepat 4.4 m/dtk |
| 6:52.5 | 9901 | lari | barat_3 | lari | 9.1 m, paling cepat 4.4 m/dtk |
| 7:02.5 | 10141 | kepung | jack | berputar | ke 90 derajat |
| 7:05.3 | 10207 | kepung | kapten | jalan | 12.9 m, paling cepat 1.1 m/dtk |
| 7:35.3 | 10927 | kepung | kapten | jalan | 4.6 m, paling cepat 1.0 m/dtk |
