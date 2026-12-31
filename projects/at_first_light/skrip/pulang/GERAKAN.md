# Gerakan · 04 · Pulang

Ditulis sendiri oleh `npm run scene`, jangan diubah dengan tangan. Daftar semua gerakan yang tersedia ada di `src/sim/acting/moveList.ts`.

## Yang dipakai

| Gerakan | Berapa kali | Patokannya | Panggilan |
| --- | ---: | --- | --- |
| jalan | 20 | jalur di lantai | `travel(h, t, [[x, z]], { speed })` |
| lari | 5 | jalur di lantai | `travel(h, t, way, { speed: 9 })` |
| berputar | 1 | hadap yang dituju | `travel(h, t, [], { turn })` |
| berlutut | 2 | lantai | `kneelDown(h, t)` |
| bergeser di atas lutut | 2 | lantai | `kneeWalk(h, t, 0.22)` |
| bangun berdiri | 3 | lantai | `standUp(h, t)` |
| membuka pintu | 1 | gagang pintu | `door.push(h, t), door.pull(h, t), door.draw(h, t)` |
| menutup pintu | 1 | gagang pintu | `door.shut(h, t, 'behind')` |
| bangun dari duduk | 1 | dudukannya | `getUp(h, t)` |
| pingsan | 1 | lantai di depannya | `crumple(h, t, { side, way, reaching, into: sprawled({ x, y, z, way }) })` |
| tersungkur | 1 | lantai | `tripDown(h, t, { guard: 'L', stay })` |
| bangun dari lantai | 2 | lantai | `riseUp(h, t, { coughs, guard, to })` |
| menyerahkan | 1 | gagang bendanya | `passOver(giver, taker, { offer, meet, give, at, along })` |
| menerima | 1 | gagang bendanya | `passOver(giver, taker, { offer, meet, give, at, along })` |
| menyuapkan minum | 1 | bibir orang yang berbaring | `giveDrink(carer, child, { reach, lift, drink, done, lay, sips })` |
| menyentuh pelan | 2 | titik di badan orang lain | `touchGently(h, 'R', t0, meet, t1, at, { stroke })` |
| menutup mulutnya | 2 | mulutnya sendiri | `coverMouth(h, t0, t1)` |
| menyentak kalungnya | 1 | benda di kalungnya | `snapCord(stage, h, 'R', t)` |
| membawa lampu | 6 | gagang lampunya | `lampArm(h, 'R', t0, t1, { how: 'ahead' })` |
| meraba dinding | 2 | dinding di sampingnya | `feelWall(h, 'L', t0, t1, wall)` |
| menyenggol dinding | 1 | dinding di sampingnya | `graze(h, t, 'L')` |
| keningnya terbentur | 1 | batu atau balok yang rendah | `conk(h, t, { hand, hold })` |
| meraut kayu | 1 | kayu dan pisaunya | `whittle(h, t0, t1, { every, knife })` |

## Urut waktu

| Waktu | Frame | Kejadian | Siapa | Gerakan | Caranya |
| ---: | ---: | --- | --- | --- | --- |
| 0:00.5 | 13 | bangun | jack | bangun dari lantai | tersentak sambil batuk, sampai berlutut |
| 0:10.3 | 248 | bangun | jack | bangun berdiri | bertumpu di kaki kiri |
| 0:11.8 | 283 | bangun | jack | lari | 33.4 m, paling cepat 3.1 m/dtk |
| 0:23.4 | 562 | masuk | jack | jalan | 16.6 m, paling cepat 2.3 m/dtk |
| 0:23.4 | 562 | masuk | jack | meraba dinding | tangan kiri, sambil berjalan |
| 0:27.4 | 658 | meraba | jack | menyenggol dinding | bahu kiri |
| 0:28.5 | 684 | meraba | jack | meraba dinding | tangan kiri, sambil berjalan |
| 0:30.8 | 740 | meraba | jack | jalan | 6.4 m, paling cepat 2.2 m/dtk |
| 0:32.6 | 783 | kening | jack | keningnya terbentur | terhentak ke belakang, lalu memegang keningnya |
| 0:34.9 | 837 | kening | jack | jalan | 1.1 m, paling cepat 1.9 m/dtk |
| 0:35.9 | 862 | kening | jack | jalan | 5.5 m, paling cepat 2.6 m/dtk |
| 0:37.8 | 906 | tersungkur | jack | tersungkur | lututnya habis sambil berlari, tangan kanan menahan, yang lain melindungi dadanya |
| 0:43.8 | 1050 | tersungkur | jack | bangun dari lantai | satu tangan melindungi dadanya, sampai berlutut |
| 0:45.9 | 1101 | tersungkur | jack | bangun berdiri | bertumpu di kaki kanan |
| 0:47.7 | 1145 | tersungkur | jack | jalan | 0.5 m, paling cepat 1.8 m/dtk |
| 0:48.4 | 1162 | tersungkur | jack | jalan | 10.2 m, paling cepat 2.6 m/dtk |
| 0:53.9 | 1294 | cahaya | jack | jalan | 4.5 m, paling cepat 2.1 m/dtk |
| 0:53.9 | 1294 | cahaya | pemburu | meraut kayu | pisau di tangan kanan |
| 0:58.5 | 1405 | kemah | pemburu | bangun dari duduk | biasa |
| 1:00.0 | 1440 | kemah | pemburu | jalan | 3.3 m, paling cepat 0.9 m/dtk |
| 1:14.9 | 1798 | kemah | pemburu | menyerahkan | disodorkan dengan gagangnya, dilepas sesudah digenggam |
| 1:15.9 | 1821 | kemah | jack | menerima | tangannya menyusul di gagang yang sama |
| 1:18.7 | 1888 | kemah | jack | jalan | 9.9 m, paling cepat 2.9 m/dtk |
| 1:19.8 | 1914 | kemah | pemburu | berputar | ke 84 derajat |
| 1:23.1 | 1994 | kemah | jack | lari | 12.5 m, paling cepat 3.2 m/dtk |
| 1:23.1 | 1994 | kemah | jack | membawa lampu | tangan kanan, terangkat di depannya |
| 1:26.9 | 2086 | terang | jack | lari | 20.9 m, paling cepat 3.6 m/dtk |
| 1:26.9 | 2086 | terang | jack | membawa lampu | tangan kanan, di samping pinggulnya |
| 1:32.7 | 2224 | balairung | jack | jalan | 11.0 m, paling cepat 2.7 m/dtk |
| 1:32.7 | 2224 | balairung | jack | membawa lampu | tangan kanan, di samping pinggulnya |
| 1:36.7 | 2320 | naik | jack | jalan | 16.1 m, paling cepat 2.9 m/dtk |
| 1:36.7 | 2320 | naik | jack | membawa lampu | tangan kanan, di samping pinggulnya |
| 1:42.2 | 2452 | langit | jack | lari | 22.2 m, paling cepat 3.7 m/dtk |
| 1:42.2 | 2452 | langit | jack | membawa lampu | tangan kanan, di samping pinggulnya |
| 1:48.1 | 2594 | hutan | jack | lari | 33.9 m, paling cepat 3.8 m/dtk |
| 1:48.1 | 2594 | hutan | jack | membawa lampu | tangan kanan, di samping pinggulnya |
| 1:51.1 | 2666 | jendela | istri | membuka pintu | membukakan dari dalam, tangan kanan |
| 1:52.2 | 2693 | jendela | istri | jalan | 0.7 m, paling cepat 0.8 m/dtk |
| 1:54.4 | 2745 | pintu | istri | menutup mulutnya | dua tangan bertumpuk |
| 1:55.0 | 2760 | pintu | istri | jalan | 0.8 m, paling cepat 1.2 m/dtk |
| 1:58.0 | 2832 | rumah | istri | menutup pintu | membelakangi pintu, tangan kanan |
| 1:59.1 | 2858 | rumah | jack | berlutut | lutut kanan dulu, lalu dua-duanya |
| 1:59.5 | 2867 | rumah | istri | jalan | 0.7 m, paling cepat 0.7 m/dtk |
| 2:01.3 | 2910 | rumah | jack | bergeser di atas lutut | 23 cm maju |
| 2:05.5 | 3012 | rumah | jack | menyentak kalungnya | tangan kanan, talinya putus di tengkuk |
| 2:09.3 | 3103 | rumah | jack | menyuapkan minum | kepalanya disangga dari belakang, botolnya dimiringkan sedikit demi sedikit |
| 2:09.7 | 3112 | rumah | istri | menutup mulutnya | dua tangan bertumpuk |
| 2:26.6 | 3518 | rumah | istri | jalan | 1.2 m, paling cepat 0.8 m/dtk |
| 2:27.9 | 3550 | rumah | bunga | menyentuh pelan | ujung jari tangan kanan |
| 2:34.2 | 3700 | rumah | istri | menyentuh pelan | ujung jari tangan kiri |
| 2:37.8 | 3786 | rumah | istri | jalan | 2.5 m, paling cepat 1.2 m/dtk |
| 2:44.3 | 3942 | rumah | istri | jalan | 1.3 m, paling cepat 0.8 m/dtk |
| 2:49.7 | 4072 | rumah | jack | bergeser di atas lutut | 24 cm mundur |
| 2:50.3 | 4087 | rumah | jack | bangun berdiri | bertumpu di kaki kiri |
| 2:51.6 | 4118 | rumah | istri | jalan | 0.9 m, paling cepat 0.9 m/dtk |
| 2:52.0 | 4128 | rumah | jack | jalan | 1.3 m, paling cepat 1.0 m/dtk |
| 2:55.8 | 4218 | rumah | jack | pingsan | rebah ke sisi kanan, satu lengan terulur |
| 2:56.0 | 4223 | rumah | istri | jalan | 1.3 m, paling cepat 2.1 m/dtk |
| 2:57.8 | 4266 | rumah | istri | berlutut | lutut kanan dulu, lalu dua-duanya |
