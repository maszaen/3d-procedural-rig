# Gerakan · 04 · Pulang

Ditulis sendiri oleh `npm run scene`, jangan diubah dengan tangan. Daftar semua gerakan yang tersedia ada di `src/sim/acting/moveList.ts`.

## Yang dipakai

| Gerakan | Berapa kali | Patokannya | Panggilan |
| --- | ---: | --- | --- |
| jalan | 9 | jalur di lantai | `travel(h, t, [[x, z]], { speed })` |
| lari | 1 | jalur di lantai | `travel(h, t, way, { speed: 9 })` |
| berputar | 1 | hadap yang dituju | `travel(h, t, [], { turn })` |
| bangun berdiri | 2 | lantai | `standUp(h, t)` |
| bangun dari duduk | 1 | dudukannya | `getUp(h, t)` |

## Urut waktu

| Waktu | Frame | Kejadian | Siapa | Gerakan | Caranya |
| ---: | ---: | --- | --- | --- | --- |
| 0:00.5 | 13 | bangun | jack | bangun dari lantai | tersentak sambil batuk, sampai berlutut |
| 0:10.3 | 248 | bangun | jack | bangun berdiri | bertumpu di kaki kiri |
| 0:11.8 | 283 | bangun | jack | lari | 33.3 m, paling cepat 3.1 m/dtk |
| 0:23.4 | 561 | masuk | jack | meraba dinding | tangan kiri, sambil berjalan |
| 0:23.4 | 562 | masuk | jack | jalan | 16.5 m, paling cepat 2.3 m/dtk |
| 0:27.4 | 658 | meraba | jack | menyenggol dinding | bahu kiri |
| 0:28.5 | 684 | meraba | jack | meraba dinding | tangan kiri, sambil berjalan |
| 0:30.8 | 740 | meraba | jack | jalan | 6.4 m, paling cepat 2.2 m/dtk |
| 0:32.6 | 783 | kening | jack | keningnya terbentur | terhentak ke belakang, lalu memegang keningnya |
| 0:34.9 | 837 | kening | jack | jalan | 1.1 m, paling cepat 1.9 m/dtk |
| 0:35.9 | 862 | kening | jack | jalan | 5.5 m, paling cepat 2.6 m/dtk |
| 0:37.8 | 906 | tersungkur | jack | tersungkur | lututnya habis sambil berlari, tangan kanan menahan, yang lain melindungi dadanya |
| 0:43.5 | 1044 | tersungkur | jack | bangun dari lantai | satu tangan melindungi dadanya, sampai berlutut |
| 0:45.6 | 1095 | tersungkur | jack | bangun berdiri | bertumpu di kaki kanan |
| 0:47.5 | 1139 | tersungkur | jack | jalan | 0.9 m, paling cepat 1.8 m/dtk |
| 0:48.4 | 1162 | tersungkur | jack | jalan | 10.2 m, paling cepat 2.6 m/dtk |
| 0:53.9 | 1293 | cahaya | pemburu | meraut kayu | pisau di tangan kanan |
| 0:53.9 | 1294 | cahaya | jack | jalan | 4.5 m, paling cepat 2.1 m/dtk |
| 0:58.5 | 1405 | kemah | pemburu | bangun dari duduk | biasa |
| 1:00.0 | 1440 | kemah | pemburu | jalan | 3.3 m, paling cepat 0.9 m/dtk |
| 1:14.9 | 1798 | kemah | pemburu | menyerahkan | disodorkan dengan gagangnya, dilepas sesudah digenggam |
| 1:15.9 | 1821 | kemah | jack | menerima | tangannya menyusul di gagang yang sama |
| 1:18.7 | 1888 | kemah | jack | jalan | 9.9 m, paling cepat 2.9 m/dtk |
| 1:19.8 | 1914 | kemah | pemburu | berputar | ke 84 derajat |
