# Gerakan · 03 · Lolos

Ditulis sendiri oleh `npm run scene`, jangan diubah dengan tangan. Daftar semua gerakan yang tersedia ada di `src/sim/acting/moveList.ts`.

## Yang dipakai

| Gerakan | Berapa kali | Patokannya | Panggilan |
| --- | ---: | --- | --- |
| angkat jerat | 1 | lingkaran talinya | `liftOff(h, { start, clear, out, letGo, rope })` |
| tergantung di tali | 1 | lubang di baloknya | `new FreeBody({ ties: [{ joint: 'neck', to, length }] }), thrash(t, q), kickOnce(t, q, at)` |
| jatuh ke air | 1 | muka airnya | `body.record(t, n, (t, q) => { q.lock = 1 })` |
| berenang ke atas | 1 | arah kepalanya | `climb(t, q, body, { hard })` |
| menginjak air | 1 | muka airnya | `tread(t, q, { hard })` |
| menyelam | 1 | muka airnya | `sweep(t, q)` |
| berenang gaya bebas | 1 | arah kepalanya | `crawl(t, q, body, { rate, hard })` |
| menggulung tali | 1 | tali yang mengapung | `coiled(stage, h, 'L', much), RopeRun` |
| tertahan di tali | 1 | tempat talinya tersangkut | `body.o.ties = [{ joint: 'neck', to, length }]` |
| menarik badan di tali | 1 | talinya | `hauling(t0, t1, pulls, far, reach, only)` |
| merebahkan diri ke arus | 1 | arusnya | `body.record(...), q.tip = [0, -56]` |
| membidik | 4 | sasarannya | `aimRifle(stage, h, from, to, at, up)` |
| mengisi senapan | 4 | kunci senapan dan tas pelurunya | `reload(h, aim, t, { slow, clumsy })` |
| melepas topi | 1 | pinggir topinya | `capToChest(stage, h, 'rekrut', t, { side, out })` |
| menginjak | 1 | benda di lantai | `travel(h, t, way, { floor })` |
| mencengkeram tepi | 1 | batu atau tepi lantai di atasnya | `h.pin('R', t, t1, at).hand(t, 'R', 'cakar')` |
| memotong tali | 1 | titik di talinya dan arahnya | `sawRope(h, { at, along, strokes, from, to, deep }, world)` |
| menarik tangan dari ikatan | 1 | ikatan di pergelangannya | `bonds.slipOut('right', t)` |
| meloncat minggir | 9 | titik mendaratnya | `leapAside(h, t, [x, z], { turn, high, reel, drop })` |
| terhantam dari belakang | 1 | tepi rendah di depannya | `slammed(h, t, { L, R })` |
| membekap | 1 | mulut orangnya | `muffle(h, who, 'R', t0, t1)` |
| menggigit tangan | 1 | tangan yang membekapnya | `biteFree(h, holder, 'R', t)` |
| jalan | 12 | jalur di lantai | `travel(h, t, [[x, z]], { speed })` |
| lari | 9 | jalur di lantai | `travel(h, t, way, { speed: 9 })` |
| berputar | 3 | hadap yang dituju | `travel(h, t, [], { turn })` |
| berlutut | 2 | lantai | `kneelDown(h, t)` |
| bangun berdiri | 2 | lantai | `standUp(h, t)` |
| memungut dari lantai | 2 | letak bendanya | `pickUp(h, t, at)` |
| mendorong | 1 | punggung, dada, atau lengan orangnya | `shove(h, who, t)` |
| selangkah | 1 | yang dihindari atau didekatinya | `stepAside(h, t)` |

## Urut waktu

| Waktu | Frame | Kejadian | Siapa | Gerakan | Caranya |
| ---: | ---: | --- | --- | --- | --- |
| 0:39.8 | 955 | nama | penjaga_barat | membekap | istri |
| 0:42.6 | 1022 | gigit | istri | menggigit tangan | penjaga_barat |
| 0:42.8 | 1027 | gigit | istri | mendorong | penjaga_barat_2, di dada, satu tangan |
| 0:43.2 | 1036 | gigit | penjaga_barat_2 | meloncat minggir | 1.2 m |
| 0:43.7 | 1048 | gigit | istri | lari | 22.6 m, paling cepat 6.6 m/dtk |
| 0:44.4 | 1066 | bedil | penjaga_barat_2 | lari | 21.4 m, paling cepat 7.4 m/dtk |
| 0:46.1 | 1106 | masih di atas | penjaga_barat | lari | 22.4 m, paling cepat 6.4 m/dtk |
| 0:47.0 | 1128 | kudanya lepas | perawat | meloncat minggir | 1.1 m |
| 0:47.7 | 1145 | kudanya lepas | prajurit_1 | jalan | 2.4 m, paling cepat 2.4 m/dtk |
| 0:48.3 | 1159 | kudanya lepas | prajurit_0 | meloncat minggir | 1.0 m |
| 0:48.6 | 1166 | derap | penabuh | meloncat minggir | 1.3 m |
| 0:48.7 | 1169 | derap | rekrut | meloncat minggir | 0.9 m |
| 0:49.0 | 1177 | derap | prajurit_2 | meloncat minggir | 0.9 m |
| 0:49.1 | 1179 | derap | istri | berlutut | lutut kanan dulu, lalu dua-duanya |
| 0:49.3 | 1183 | bubar | prajurit_3 | meloncat minggir | 1.1 m |
| 0:49.5 | 1189 | bubar | prajurit_1 | meloncat minggir | 2.8 m |
| 0:50.3 | 1208 | bubar | kapten | terhantam dari belakang | terdorong 0.4 m, bertumpu di tepi |
| 0:52.9 | 1270 | lima belas meter | prajurit_1 | jalan | 2.2 m, paling cepat 1.4 m/dtk |
| 1:02.1 | 1491 | tarik | jack | menarik tangan dari ikatan | jempol dilipat ke telapak, satu tangan keluar |
| 1:07.2 | 1613 | angkat | sersan | meloncat minggir | 1.1 m |
| 1:07.6 | 1622 | angkat | jack | tergantung di tali | kepalannya di dalam jerat, menendang, lalu diam |
| 1:13.9 | 1773 | mati | kapten | bangun berdiri | bertumpu di kaki kiri |
| 1:14.0 | 1775 | mati | sersan | berputar | ke 150 derajat |
| 1:18.5 | 1885 | mati | kapten | jalan | 1.0 m, paling cepat 1.1 m/dtk |
| 1:20.5 | 1933 | topi | kapten | memungut dari lantai | tangan kanan |
| 1:23.1 | 1994 | topi | kapten | berputar | ke 72 derajat |
| 1:29.0 | 2135 | disuruh | rekrut | jalan | 7.3 m, paling cepat 1.3 m/dtk |
| 1:30.4 | 2169 | disuruh | kapten | jalan | 2.6 m, paling cepat 1.0 m/dtk |
| 1:35.5 | 2291 | sepanjang tali | rekrut | memotong tali | 4 kali menggergaji |
| 1:53.5 | 2723 | jangan gerak | sersan | berputar | ke 326 derajat |
| 1:59.2 | 2861 | dia masih | jack | jatuh ke air | lima belas meter, kaki duluan, talinya di belakang |
| 1:59.8 | 2875 | jatuh | kapten | lari | 2.4 m, paling cepat 3.1 m/dtk |
| 1:60.0 | 2879 | jatuh | rekrut | selangkah | 57 cm ke samping |
| 2:00.0 | 2881 | jatuh | sersan | lari | 5.2 m, paling cepat 3.5 m/dtk |
| 2:00.3 | 2887 | jatuh | prajurit_0 | lari | 6.6 m, paling cepat 3.8 m/dtk |
| 2:00.5 | 2892 | jatuh | prajurit_1 | lari | 8.3 m, paling cepat 4.0 m/dtk |
| 2:00.7 | 2897 | jatuh | prajurit_2 | lari | 9.5 m, paling cepat 4.2 m/dtk |
| 2:00.9 | 2902 | jatuh | prajurit_3 | lari | 5.7 m, paling cepat 4.4 m/dtk |
| 2:17.7 | 3304 | ke cahaya | jack | berenang ke atas | dayungan dua tangan, talinya terseret |
| 2:21.8 | 3402 | muncul | jack | menginjak air | baru muncul, kehabisan napas |
| 2:25.9 | 3502 | muncul | istri | bangun berdiri | bertumpu di kaki kiri |
| 2:25.9 | 3502 | muncul | penjaga_barat_2 | jalan | 0.4 m, paling cepat 0.2 m/dtk |
| 2:26.0 | 3505 | muncul | penjaga_barat | jalan | 0.4 m, paling cepat 0.2 m/dtk |
| 2:36.0 | 3744 | salvo | prajurit_0 | membidik | condong lewat pagar, ke air |
| 2:36.1 | 3746 | salvo | jack | menyelam | mendorong air ke atas, menghindari peluru |
| 2:36.1 | 3747 | salvo | prajurit_2 | membidik | condong lewat pagar, ke air |
| 2:37.9 | 3789 | peluru di dalam air | prajurit_1 | membidik | condong lewat pagar, ke air |
| 2:38.5 | 3804 | peluru di dalam air | prajurit_3 | membidik | condong lewat pagar, ke air |
| 2:42.6 | 3902 | asapnya | prajurit_0 | mengisi senapan | satu peluru dari tas di pinggangnya |
| 2:42.6 | 3902 | asapnya | prajurit_1 | mengisi senapan | satu peluru dari tas di pinggangnya |
| 2:42.6 | 3902 | asapnya | prajurit_2 | mengisi senapan | satu peluru dari tas di pinggangnya |
| 2:42.6 | 3902 | asapnya | prajurit_3 | mengisi senapan | satu peluru dari tas di pinggangnya |
| 3:00.6 | 4334 | menggulung talinya | jack | menggulung tali | tangan demi tangan, dililitkan di lengan bawah |
| 3:22.0 | 4848 | melawan | jack | berenang gaya bebas | melawan arus, kalah |
| 3:31.4 | 5074 | tertahan | jack | tertahan di tali | lehernya, kakinya lewat bibir |
| 3:36.6 | 5199 | tertahan | kapten | jalan | 6.4 m, paling cepat 1.3 m/dtk |
| 3:41.5 | 5317 | dapat juga | kapten | menginjak | tali yang tersampir di batu |
| 3:46.5 | 5435 | dapat juga | kapten | memungut dari lantai | tangan kanan |
| 4:01.6 | 5798 | sejengkal | jack | menarik badan di tali | satu tangan menarik, satu tangan menahan jeratnya |
| 4:14.3 | 6104 | lepas jerat | jack | angkat jerat | dua tangan, lewat kepala |
| 4:17.2 | 6172 | lepas jerat | jack | merebahkan diri ke arus | tangannya terbuka |
| 4:21.7 | 6280 | lingkaran kosong | istri | jalan | 0.4 m, paling cepat 0.2 m/dtk |
| 4:21.9 | 6286 | lingkaran kosong | penjaga_barat | jalan | 1.2 m, paling cepat 1.2 m/dtk |
| 4:21.9 | 6286 | lingkaran kosong | penjaga_barat_2 | jalan | 2.4 m, paling cepat 1.2 m/dtk |
| 4:26.4 | 6394 | senapan turun | rekrut | melepas topi | diangkat lewat kepala, ditekan ke dada |
| 4:29.2 | 6460 | senapan turun | istri | berlutut | lutut kanan dulu, lalu dua-duanya |
| 4:34.4 | 6586 | tidak ada yang selamat | kapten | jalan | 3.7 m, paling cepat 1.2 m/dtk |
| 4:38.2 | 6676 | batu basah | jack | mencengkeram tepi | satu tangan menghantam batu, meleset, lalu menahan |
