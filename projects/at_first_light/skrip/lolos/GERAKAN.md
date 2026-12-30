# Gerakan · 03 · Lolos

Ditulis sendiri oleh `npm run scene`, jangan diubah dengan tangan. Daftar semua gerakan yang tersedia ada di `src/sim/acting/moveList.ts`.

## Yang dipakai

| Gerakan | Berapa kali | Patokannya | Panggilan |
| --- | ---: | --- | --- |
| angkat jerat | 1 | lingkaran tali | `liftLoop(h, start, release, side, beam)` |
| salto mundur | 1 | tepi pijakan | `backflip(h, track, edge)` |

## Urut waktu

| Waktu | Frame | Kejadian | Siapa | Gerakan | Caranya |
| ---: | ---: | --- | --- | --- | --- |
| 0:13.4 | 321 | lolos | jack | angkat jerat | tangan kanan, menunduk |
| 0:14.2 | 340 | lolos | jack | salto mundur | rekaman satu putaran, jatuh dari tepi |
