# Gerakan · 03 · Lolos

Ditulis sendiri oleh `npm run scene`, jangan diubah dengan tangan. Daftar semua gerakan yang tersedia ada di `src/sim/acting/moveList.ts`.

## Yang dipakai

| Gerakan | Berapa kali | Patokannya | Panggilan |
| --- | ---: | --- | --- |
| angkat jerat | 1 | lingkaran talinya | `liftOff(h, { start, clear, out, letGo, rope })` |
| tergantung di tali | 2 | lubang di baloknya | `new FreeBody({ ties: [{ joint: 'neck', to, length }] }), thrash(t, q), kickOnce(t, q, at)` |
| jatuh ke air | 1 | muka airnya | `body.record(t, n, (t, q) => { q.lock = 1 })` |
| berenang ke atas | 1 | arah kepalanya | `climb(t, q, body, { hard })` |
| menginjak air | 1 | muka airnya | `tread(t, q, { hard })` |
| menyelam | 1 | muka airnya | `plunge(n, q, body, { yaw, steep, flat, down }), sweep(t, q)` |
| berenang gaya bebas | 1 | arah kepalanya | `crawl(t, q, body, { rate, hard })` |
| terguling dibawa arus | 2 | arusnya | `bowled(u, q, { yaw, turns, roll }), gusts([t, …])` |
| berenang ke tepi | 1 | arah tepinya | `across(t, q, body, { way, lean, hard })` |
| menyambar pegangan di arus | 2 | batu atau akarnya | `body.o.ties = [{ joint: 'R', to, length }], h.pin('R', t, t1, at)` |
| tertahan di tali | 1 | tempat talinya tersangkut | `body.o.ties = [{ joint: 'neck', to, length }], streamer(q, body, to, lean)` |
| menarik badan di tali | 1 | talinya | `hauling(t0, t1, pulls, far, reach, only)` |
| membidik | 4 | sasarannya | `aimRifle(stage, h, from, to, at, up)` |
| mengisi senapan | 4 | kunci senapan dan tas pelurunya | `reload(h, aim, t, { slow, clumsy })` |
| memotong tali | 1 | titik di talinya dan arahnya | `sawRope(h, { at, along, strokes, from, to, deep }, world)` |
| menarik tangan dari ikatan | 1 | ikatan di pergelangannya | `bonds.slipOut('right', t)` |
| meloncat minggir | 9 | titik mendaratnya | `leapAside(h, t, [x, z], { turn, high, reel, drop })` |
| terhantam dari belakang | 1 | tepi rendah di depannya | `slammed(h, t, { L, R })` |
| membekap | 1 | mulut orangnya | `muffle(h, who, 'R', t0, t1)` |
| menggigit tangan | 1 | tangan yang membekapnya | `biteFree(h, holder, 'R', t)` |
| jalan | 7 | jalur di lantai | `travel(h, t, [[x, z]], { speed })` |
| lari | 9 | jalur di lantai | `travel(h, t, way, { speed: 9 })` |
| berputar | 3 | hadap yang dituju | `travel(h, t, [], { turn })` |
| berlutut | 1 | lantai | `kneelDown(h, t)` |
| bangun berdiri | 2 | lantai | `standUp(h, t)` |
| memungut dari lantai | 1 | letak bendanya | `pickUp(h, t, at)` |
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
| 1:28.9 | 2133 | disuruh | rekrut | jalan | 4.9 m, paling cepat 1.3 m/dtk |
| 1:29.2 | 2141 | disuruh | kapten | jalan | 2.6 m, paling cepat 1.0 m/dtk |
| 1:35.4 | 2289 | pisaunya menempel | rekrut | memotong tali | 3 kali menggergaji |
| 1:53.4 | 2721 | satu helai | jack | tergantung di tali | napasnya habis, meronta |
| 1:54.9 | 2757 | meronta | sersan | berputar | ke 352 derajat |
| 1:59.2 | 2861 | meronta | jack | jatuh ke air | lima belas meter, kaki duluan, talinya di belakang |
| 1:59.8 | 2875 | jatuh | kapten | lari | 2.4 m, paling cepat 3.1 m/dtk |
| 1:60.0 | 2879 | jatuh | rekrut | selangkah | 53 cm ke samping |
| 2:00.0 | 2881 | jatuh | sersan | lari | 3.8 m, paling cepat 3.6 m/dtk |
| 2:00.3 | 2887 | jatuh | prajurit_0 | lari | 6.6 m, paling cepat 3.8 m/dtk |
| 2:00.5 | 2892 | jatuh | prajurit_1 | lari | 8.3 m, paling cepat 4.0 m/dtk |
| 2:00.7 | 2897 | jatuh | prajurit_2 | lari | 9.5 m, paling cepat 4.2 m/dtk |
| 2:00.9 | 2902 | jatuh | prajurit_3 | lari | 5.7 m, paling cepat 4.4 m/dtk |
| 2:02.6 | 2942 | diseret | jack | terguling dibawa arus | sekali putar ke belakang |
| 2:09.2 | 3100 | ke cahaya | jack | berenang ke atas | dayungan dua tangan, terdorong tiap sentakan |
| 2:15.1 | 3242 | muncul | jack | menginjak air | baru muncul, kehabisan napas |
| 2:18.5 | 3324 | muncul | istri | bangun berdiri | bertumpu di kaki kiri |
| 2:18.5 | 3324 | muncul | penjaga_barat_2 | jalan | 0.4 m, paling cepat 0.2 m/dtk |
| 2:18.6 | 3327 | muncul | penjaga_barat | jalan | 0.4 m, paling cepat 0.2 m/dtk |
| 2:28.6 | 3566 | salvo | prajurit_0 | membidik | condong lewat pagar, ke air |
| 2:28.7 | 3568 | salvo | jack | menyelam | kepala duluan, menjauh dari peluru, lalu mendatar |
| 2:28.7 | 3569 | salvo | prajurit_2 | membidik | condong lewat pagar, ke air |
| 2:30.4 | 3610 | menyelam | prajurit_1 | membidik | condong lewat pagar, ke air |
| 2:31.1 | 3627 | menyelam | prajurit_3 | membidik | condong lewat pagar, ke air |
| 2:34.3 | 3704 | menyelam | jack | tertahan di tali | lehernya, badannya terbentang di arus |
| 2:36.8 | 3764 | asapnya | prajurit_0 | mengisi senapan | satu peluru dari tas di pinggangnya |
| 2:36.8 | 3764 | asapnya | prajurit_1 | mengisi senapan | satu peluru dari tas di pinggangnya |
| 2:36.8 | 3764 | asapnya | prajurit_2 | mengisi senapan | satu peluru dari tas di pinggangnya |
| 2:36.8 | 3764 | asapnya | prajurit_3 | mengisi senapan | satu peluru dari tas di pinggangnya |
| 2:40.5 | 3852 | melepas jerat | jack | menarik badan di tali | satu tangan, yang pertama gagal |
| 2:42.8 | 3908 | melepas jerat | jack | angkat jerat | satu tangan, lewat kepala |
| 2:45.0 | 3960 | melepas jerat | jack | terguling dibawa arus | jeratnya lepas, mundur menjauh dari talinya |
| 2:47.1 | 4010 | ke tepi | jack | berenang ke tepi | sekuat tenaga menyeberangi arus |
| 2:52.2 | 4132 | ke tepi | jack | menyambar pegangan di arus | batu di tepi, satu tangan, terlepas |
| 3:23.6 | 4886 | melawan | jack | berenang gaya bebas | menjauh dari air terjun, kalah |
| 3:29.8 | 5036 | batu terakhir | jack | menyambar pegangan di arus | batu terakhir di bibirnya |
