# Gerakan · 01 · Jembatan

Ditulis sendiri oleh `npm run scene`, jangan diubah dengan tangan. Daftar semua gerakan yang tersedia ada di `src/sim/acting/moveList.ts`.

## Yang dipakai

| Gerakan | Berapa kali | Patokannya | Panggilan |
| --- | ---: | --- | --- |
| jalan | 4 | jalur di lantai | `travel(h, t, [[x, z]], { speed })` |
| mendorong | 4 | punggung, dada, atau lengan orangnya | `shove(h, who, t)` |
| terdorong | 4 | arah dorongannya | `stumble(h, t)` |
| limbung di tepi | 1 | arah jurangnya | `teeter(h, t, { way: 180 })` |
| melangkahi palang | 1 | jarak dan tinggi palangnya | `stepOver(h, t, { ahead, high })` |
| melompat turun | 1 | tinggi tepinya | `hopDown(h, t, { drop })` |

## Urut waktu

| Waktu | Frame | Kejadian | Siapa | Gerakan | Caranya |
| ---: | ---: | --- | --- | --- | --- |
| 0:09.9 | 237 | dorong | sersan | mendorong | jack, di dada, dua tangan |
| 0:10.3 | 246 | dorong | jack | terdorong | 30 cm mundur |
| 0:13.8 | 331 | dorong | sersan | mendorong | jack, di dada, dua tangan |
| 0:14.2 | 340 | dorong | jack | terdorong | 32 cm mundur |
| 0:19.0 | 457 | dorong | sersan | mendorong | jack, di dada, dua tangan |
| 0:19.4 | 466 | dorong | jack | terdorong | 21 cm mundur |
| 0:21.3 | 511 | dorong | sersan | mendorong | jack, di dada, dua tangan |
| 0:21.7 | 520 | dorong | jack | terdorong | 22 cm mundur |
| 0:22.9 | 550 | dorong | jack | limbung di tepi | jurang di belakangnya |
| 0:23.4 | 562 | dorong | sersan | jalan | 0.4 m, paling cepat 0.7 m/dtk |
| 0:26.3 | 631 | dorong | sersan | jalan | 1.0 m, paling cepat 0.8 m/dtk |
| 0:28.6 | 687 | dorong | sersan | melangkahi palang | setinggi 46 cm, kaki kiri dulu |
| 0:29.8 | 716 | dorong | pemberat | melompat turun | dari 62 cm |
| 0:30.3 | 728 | dorong | sersan | jalan | 1.6 m, paling cepat 1.0 m/dtk |
| 0:31.4 | 754 | dorong | pemberat | jalan | 7.4 m, paling cepat 1.3 m/dtk |
