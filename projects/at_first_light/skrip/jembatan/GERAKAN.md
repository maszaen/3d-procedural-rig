# Gerakan · 01 · Jembatan

Ditulis sendiri oleh `npm run scene`, jangan diubah dengan tangan. Daftar semua gerakan yang tersedia ada di `src/sim/acting/moveList.ts`.

## Yang dipakai

| Gerakan | Berapa kali | Patokannya | Panggilan |
| --- | ---: | --- | --- |
| jalan | 1 | jalur di lantai | `travel(h, t, [[x, z]], { speed })` |
| berputar | 1 | hadap yang dituju | `travel(h, t, [], { turn })` |
| mendorong | 1 | punggung, dada, atau lengan orangnya | `shove(h, who, t)` |
| selangkah | 13 | yang dihindari atau didekatinya | `stepAside(h, t)` |
| terdorong | 1 | arah dorongannya | `stumble(h, t)` |
| melompat turun | 1 | tinggi tepinya | `hopDown(h, t, { drop })` |

## Urut waktu

| Waktu | Frame | Kejadian | Siapa | Gerakan | Caranya |
| ---: | ---: | --- | --- | --- | --- |
| 0:21.0 | 504 | dorong | rekrut | mendorong | jack, di dada, dua tangan |
| 0:21.4 | 513 | dorong | jack | terdorong | 42 cm mundur |
| 0:26.4 | 633 | dorong | jack | selangkah | 20 cm mundur |
| 0:27.1 | 651 | dorong | rekrut | berputar | ke 90 derajat |
| 0:27.8 | 667 | dorong | jack | selangkah | 20 cm mundur |
| 0:28.3 | 678 | dorong | rekrut | melompat turun | dari 62 cm |
| 0:29.3 | 703 | dorong | jack | selangkah | 18 cm mundur |
| 0:29.8 | 714 | dorong | rekrut | jalan | 3.3 m, paling cepat 0.9 m/dtk |
| 0:31.7 | 761 | dorong | jack | selangkah | 20 cm mundur |
| 0:33.2 | 796 | dorong | jack | selangkah | 19 cm mundur |
| 0:34.7 | 833 | dorong | jack | selangkah | 18 cm mundur |
| 0:37.5 | 899 | dorong | jack | selangkah | 20 cm mundur |
| 0:39.0 | 935 | dorong | jack | selangkah | 15 cm mundur |
| 0:41.2 | 989 | dorong | jack | selangkah | 15 cm mundur |
| 0:55.6 | 1334 | jack | rekrut | selangkah | 19 cm ke samping |
| 1:08.6 | 1647 | hormat | rekrut | selangkah | 34 cm ke samping |
| 1:15.9 | 1821 | koin | rekrut | selangkah | 44 cm ke samping |
| 1:21.3 | 1951 | diam | rekrut | selangkah | 28 cm ke samping |
