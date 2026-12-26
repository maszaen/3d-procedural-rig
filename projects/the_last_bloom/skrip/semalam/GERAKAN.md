# Gerakan · 02 · Semalam

Ditulis sendiri oleh `npm run scene`, jangan diubah dengan tangan. Daftar semua gerakan yang tersedia ada di `src/sim/acting/moveList.ts`.

## Yang dipakai

| Gerakan | Berapa kali | Patokannya | Panggilan |
| --- | ---: | --- | --- |
| jalan | 30 | jalur di lantai | `travel(h, t, [[x, z]], { speed })` |
| lari | 11 | jalur di lantai | `travel(h, t, way, { speed: 9 })` |
| berputar | 13 | hadap yang dituju | `travel(h, t, [], { turn })` |
| mengendap | 16 | jalur di lantai | `travel(h, t, way, { stance: 'sneak' })` |
| berlutut | 2 | lantai | `kneelDown(h, t)` |
| bergeser di atas lutut | 2 | lantai | `kneeWalk(h, t, 0.22)` |
| bangun berdiri | 1 | lantai | `standUp(h, t)` |
| memungut dari lantai | 1 | letak bendanya | `pickUp(h, t, at)` |
| melempar jauh | 1 | titik sasarannya | `throwFar(h, t, target)` |
| mengetuk | 1 | titik di pintu | `knock(h, t, at)` |
| selangkah | 2 | yang dihindari atau didekatinya | `stepAside(h, t)` |
| tangan bertaut | 1 | perutnya sendiri | `claspHands(h, t0, t1)` |
| membuka pintu | 6 | gagang pintu | `door.push(h, t), door.pull(h, t)` |
| menutup pintu | 5 | gagang pintu | `door.shut(h, t, 'behind')` |
| menurunkan kaki dari meja | 1 | tepi mejanya | `bootsDown(h, t)` |
| bangun dari duduk | 5 | dudukannya | `getUp(h, t)` |

## Urut waktu

| Waktu | Frame | Kejadian | Siapa | Gerakan | Caranya |
| ---: | ---: | --- | --- | --- | --- |
| 0:02.6 | 62 | ketuk | jack | jalan | 1.0 m, paling cepat 1.0 m/dtk |
| 0:04.5 | 107 | ketuk | jack | mengetuk | 3 kali, tangan kanan |
| 0:11.6 | 279 | ketuk | jack | membuka pintu | menarik gagangnya, tangan kiri |
| 0:11.8 | 282 | ketuk | sersan | jalan | 0.4 m, paling cepat 0.3 m/dtk |
| 0:12.5 | 299 | ketuk | jack | jalan | 3.7 m, paling cepat 1.0 m/dtk |
| 0:12.9 | 309 | ketuk | jack | menutup pintu | ditarik dari luar sambil berjalan, tangan kanan |
| 0:23.8 | 570 | koin | sersan | jalan | 1.3 m, paling cepat 0.7 m/dtk |
| 0:32.8 | 788 | koin | sersan | jalan | 1.6 m, paling cepat 0.6 m/dtk |
| 0:38.0 | 912 | koin | sersan | jalan | 0.3 m, paling cepat 0.3 m/dtk |
| 0:47.6 | 1142 | koin | jack | jalan | 2.7 m, paling cepat 0.8 m/dtk |
| 0:51.5 | 1236 | koin | sersan | jalan | 1.5 m, paling cepat 0.6 m/dtk |
| 0:52.3 | 1256 | koin | jack | membuka pintu | mendorong gagangnya, tangan kanan |
| 0:52.8 | 1267 | koin | jack | jalan | 0.7 m, paling cepat 0.2 m/dtk |
| 1:01.2 | 1468 | koin | jack | jalan | 3.9 m, paling cepat 1.4 m/dtk |
| 1:05.1 | 1563 | koin | jack | berlutut | lutut kanan dulu, lalu dua-duanya |
| 1:26.2 | 2069 | koin | kapten | jalan | 0.7 m, paling cepat 0.3 m/dtk |
| 1:38.1 | 2354 | koin | kapten | jalan | 0.6 m, paling cepat 0.6 m/dtk |
| 1:44.7 | 2512 | koin | jack | jalan | 6.3 m, paling cepat 0.9 m/dtk |
| 1:53.9 | 2734 | rumah | jack | berputar | ke 172 derajat |
| 1:59.7 | 2872 | rumah | jack | berputar | ke 0 derajat |
| 2:00.8 | 2899 | rumah | jack | membuka pintu | mendorong gagangnya, tangan kiri |
| 2:01.1 | 2907 | rumah | jack | jalan | 1.5 m, paling cepat 0.9 m/dtk |
| 2:02.5 | 2940 | rumah | istri | bangun dari duduk | biasa |
| 2:03.1 | 2954 | rumah | jack | menutup pintu | membelakangi pintu, tangan kanan |
| 2:04.3 | 2982 | rumah | istri | berputar | ke 276 derajat |
| 2:13.8 | 3210 | rumah | istri | jalan | 1.7 m, paling cepat 0.7 m/dtk |
| 2:17.3 | 3294 | rumah | jack | jalan | 0.3 m, paling cepat 0.2 m/dtk |
| 2:18.2 | 3317 | rumah | jack | berlutut | lutut kanan dulu, lalu dua-duanya |
| 2:20.8 | 3378 | rumah | jack | bergeser di atas lutut | 23 cm maju |
| 2:31.7 | 3640 | rumah | istri | jalan | 2.4 m, paling cepat 0.6 m/dtk |
| 2:54.8 | 4194 | rumah | istri | tangan bertaut | saling meremas |
| 3:07.9 | 4510 | rumah | jack | bergeser di atas lutut | 24 cm mundur |
| 3:08.7 | 4529 | rumah | jack | bangun berdiri | bertumpu di kaki kiri |
| 3:10.4 | 4570 | rumah | istri | jalan | 1.0 m, paling cepat 1.3 m/dtk |
| 3:10.6 | 4575 | rumah | jack | jalan | 0.6 m, paling cepat 0.8 m/dtk |
| 3:14.7 | 4672 | rumah | istri | selangkah | 16 cm mundur |
| 3:14.8 | 4676 | rumah | jack | berputar | ke 84 derajat |
| 3:23.2 | 4876 | rumah | jack | berputar | ke 180 derajat |
| 3:24.5 | 4909 | rumah | jack | membuka pintu | menarik gagangnya, tangan kanan |
| 3:25.4 | 4929 | rumah | jack | jalan | 5.1 m, paling cepat 1.5 m/dtk |
| 3:25.8 | 4938 | rumah | jack | menutup pintu | ditarik dari luar sambil berjalan, tangan kiri |
| 3:31.1 | 5066 | rumah | penjaga | jalan | 3.3 m, paling cepat 1.0 m/dtk |
| 3:34.5 | 5147 | ngendap | penjaga | berputar | ke 260 derajat |
| 3:36.3 | 5190 | ngendap | penjaga | jalan | 6.0 m, paling cepat 1.0 m/dtk |
| 3:43.1 | 5354 | ngendap | penjaga | jalan | 6.0 m, paling cepat 1.0 m/dtk |
| 3:49.8 | 5516 | ngendap | penjaga | berputar | ke 260 derajat |
| 3:51.6 | 5559 | ngendap | penjaga | jalan | 6.0 m, paling cepat 1.0 m/dtk |
| 3:58.3 | 5720 | ngendap | jack | mengendap | 29.0 m, paling cepat 5.0 m/dtk |
| 4:01.3 | 5790 | ngendap | penjaga | jalan | 6.0 m, paling cepat 1.0 m/dtk |
| 4:08.0 | 5953 | ngendap | penjaga | berputar | ke 260 derajat |
| 4:09.8 | 5996 | ngendap | penjaga | jalan | 6.0 m, paling cepat 1.0 m/dtk |
| 4:12.1 | 6051 | ngendap | jack | berputar | ke 40 derajat |
| 4:13.1 | 6074 | ngendap | jack | memungut dari lantai | tangan kiri |
| 4:16.0 | 6145 | ngendap | jack | mengendap | 1.9 m, paling cepat 0.9 m/dtk |
| 4:18.8 | 6211 | ngendap | jack | melempar jauh | tangan kiri |
| 4:20.1 | 6243 | ngendap | jack | mengendap | 1.2 m, paling cepat 1.3 m/dtk |
| 4:22.0 | 6288 | ngendap | penjaga | berputar | ke 94 derajat |
| 4:23.3 | 6320 | ngendap | penjaga | jalan | 14.1 m, paling cepat 1.0 m/dtk |
| 4:26.5 | 6396 | ngendap | jack | mengendap | 27.1 m, paling cepat 3.5 m/dtk |
| 4:39.4 | 6705 | ngendap | jack | mengendap | 14.9 m, paling cepat 1.9 m/dtk |
| 4:48.8 | 6932 | ngendap | jack | mengendap | 9.0 m, paling cepat 1.7 m/dtk |
| 5:01.2 | 7229 | ngendap | jack | mengendap | 3.8 m, paling cepat 1.1 m/dtk |
| 5:16.6 | 7598 | ngendap | jack | mengendap | 4.0 m, paling cepat 1.1 m/dtk |
| 5:22.0 | 7727 | ngendap | jack | membuka pintu | menarik gagangnya, tangan kiri |
| 5:23.5 | 7765 | ngendap | jack | mengendap | 1.6 m, paling cepat 0.5 m/dtk |
| 5:24.4 | 7786 | curi | jack | menutup pintu | ditarik dari luar sambil berjalan, tangan kanan |
| 5:29.0 | 7896 | curi | jack | mengendap | 0.3 m, paling cepat 0.4 m/dtk |
| 5:39.8 | 8155 | curi | jack | mengendap | 0.6 m, paling cepat 0.2 m/dtk |
| 5:46.3 | 8310 | curi | jack | berputar | ke 288 derajat |
| 5:53.3 | 8478 | curi | jack | mengendap | 0.6 m, paling cepat 0.0 m/dtk |
| 5:57.3 | 8576 | curi | jack | mengendap | 2.2 m, paling cepat 1.0 m/dtk |
| 6:03.9 | 8734 | curi | jack | mengendap | 2.6 m, paling cepat 1.3 m/dtk |
| 6:07.2 | 8813 | curi | jack | membuka pintu | mendorong gagangnya, tangan kanan |
| 6:07.6 | 8823 | curi | jack | mengendap | 1.7 m, paling cepat 0.8 m/dtk |
| 6:10.1 | 8882 | curi | jack | menutup pintu | membelakangi pintu, tangan kiri |
| 6:10.8 | 8899 | curi | jack | mengendap | 28.3 m, paling cepat 1.6 m/dtk |
| 6:17.3 | 9054 | curi | sersan | menurunkan kaki dari meja | kursi mundur 17 cm, kaki kanan dulu |
| 6:19.1 | 9098 | curi | sersan | bangun dari duduk | biasa |
| 6:20.3 | 9126 | curi | sersan | jalan | 0.6 m, paling cepat 0.3 m/dtk |
| 6:28.7 | 9329 | curi | sersan | selangkah | 24 cm mundur |
| 6:29.4 | 9346 | curi | sersan | lari | 5.7 m, paling cepat 4.8 m/dtk |
| 6:30.8 | 9379 | lari | penjaga | berputar | ke 242 derajat |
| 6:31.3 | 9391 | lari | jack | lari | 188.0 m, paling cepat 9.0 m/dtk |
| 6:31.8 | 9404 | lari | rekrut | bangun dari duduk | terlonjak |
| 6:32.0 | 9408 | lari | dadu_muda | bangun dari duduk | terlonjak |
| 6:32.2 | 9413 | lari | dadu_tua | bangun dari duduk | terlonjak |
| 6:32.5 | 9421 | lari | sersan | lari | 184.4 m, paling cepat 8.6 m/dtk |
| 6:33.2 | 9437 | lari | penjaga | lari | 4.7 m, paling cepat 4.0 m/dtk |
| 6:33.7 | 9448 | lari | rekrut | lari | 172.1 m, paling cepat 8.5 m/dtk |
| 6:34.0 | 9457 | lari | dadu_muda | lari | 171.0 m, paling cepat 8.4 m/dtk |
| 6:34.5 | 9467 | lari | dadu_tua | lari | 172.7 m, paling cepat 8.3 m/dtk |
| 6:35.8 | 9500 | lari | penjaga | lari | 153.3 m, paling cepat 8.5 m/dtk |
| 6:51.3 | 9870 | lari | barat_1 | lari | 7.9 m, paling cepat 4.4 m/dtk |
| 6:51.6 | 9878 | lari | barat_2 | lari | 8.4 m, paling cepat 4.4 m/dtk |
| 6:51.8 | 9882 | lari | barat_3 | lari | 9.1 m, paling cepat 4.4 m/dtk |
| 7:01.8 | 10122 | kepung | jack | berputar | ke 90 derajat |
| 7:04.5 | 10188 | kepung | kapten | jalan | 12.9 m, paling cepat 1.1 m/dtk |
| 7:34.5 | 10908 | kepung | kapten | jalan | 4.6 m, paling cepat 1.0 m/dtk |
