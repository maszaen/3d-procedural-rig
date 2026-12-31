# Akting

Mesin film akting, untuk film biasa maupun kartun yang dilebihkan: gerak, wajah yang sering ganti, tangan berjari, dialog dengan
mulut yang mengikuti kata, latar yang hidup, dan suaranya. Pemerannya sama dengan semua film (`StickmanView`, kostum dari `src/studio/cast.ts`), yang berbeda
hanya cara menggerakkannya.

Semuanya milik aplikasi dan dipakai film mana pun lewat `rigmo/...`. Folder film hanya berisi cerita: urutan adegan, pose, kamera,
dan penempatan. Butuh gerak, benda, kesibukan, atau bunyi yang belum ada? Tambahkan ke modul di bawah, lalu pakai dari sana.
Contoh lengkap: `projects/at_first_light/skrip/jembatan/` dan `semalam/` (film biasa, luar dan dalam ruangan) dan `projects/jack_benny/skrip/kunci/` (kartun).

## Badan sungguhan atau badan karet

| | Film biasa (bawaan) | Kartun (`elastic: true` di `Stage`) |
| --- | --- | --- |
| Lengan | Panjangnya tetap, siku berbatas, selalu lewat di luar kepala, badan, dan benda padat | Memanjang seperti karet, sendi bebas |
| Tangan | Berjari: `hand(t, 'R', 'cubit', 6, { roll, flex, dev })`, lima belas bentuk di `HAND_SHAPES` | Bola tanpa jari |
| Tatapan | Sampai ke sasarannya: mata dulu, lalu kepala, lalu punggung ikut berputar | Kepala ikut sebesar `head` |
| Kaki | Kiri dan kanan bergantian, kedua telapak sempat menapak bersama. `stride: 3.2` = orang berjalan di 24 frame per detik | Langkah secepat kilat |
| Cara bergerak | `'soft'`, `pace: 1` | `'snap'`, `'pop'`, `pace: 1.4` |

Tangan yang tidak mungkin sampai (menyeberang kepala, di balik jeruji) bergeser ke sisi lengannya sendiri, tidak pernah
menembus. Benda padat ditulis sekali: `stage.solids.push(solidBox('pagar', letak, ukuran), solidRod('tiang', dari, ke, r))`.
Pagar, tiang, dan gelagar yang ada di map juga ditulis di sana. `filmRules` memeriksa seluruh badan terhadapnya.

```ts
kapten.pin('R', f(20), f(44), saku, { by: 'pinch', in: 12, out: 9 });       // yang menempel: 'palm', 'pinch' (ujung jempol dan telunjuk), 'wrist'
rekrut.pin('L', f(18), f(70), pagar, { by: 'palm' }).hand(f(18), 'L', 'genggam', 9);
prop(silverDollar, (t) => kapten.pinched('R', t, 0.019));                    // benda pipih dicubit di tepinya
stage.footsteps(kapten, 'langkah', f(0), f(90), (t) => keras(t));            // bunyi tepat saat sepatunya menapak
```

Siku yang harus berpindah sisi (dari bawah ke samping, karena jalannya tertutup badan atau meja) berputar halus selama setengah
detik, tidak meloncat. Itu otomatis untuk semua pemeran bernama.

Pergelangan dicari dengan `findGrip`, bukan ditebak:

```ts
findGrip(jack, f(12), 'R', letakSelimut, { shape: 'santai', fingers: [0.7, -0.2, -0.5], back: [0, 1, 0] })[0];
// { turn: 20, roll: 28, flex: 6, dev: 5, shaky: 4, slip: 0, off: 11 }  →  .pose(t, { re: 20 }).hand(t, 'R', 'santai', 9, { roll: 28, flex: 6, dev: 5 })
```

## Jalan, lari, mengendap

Badannya digerakkan animasi prosedural aplikasi, mesin yang sama dengan Playtest: telapak menapak dan diam, badan condong saat
dipercepat, menekuk di tikungan, dan mengerem sendiri. Itu selalu dipakai dulu. Gaya tokohnya ditulis di atasnya, bukan dari nol.

```ts
const pulang = travel(jack, f(10), [[2, 0], [6, 3]], { speed: 0.8, swing: 0.5, turn: 90 });      // lesu, lengan hampir diam, lalu menghadap 90 derajat
travel(jack, f(-0.5), [[-20, 127], [-55, 127]], { speed: 7.2, rolling: true, until: f(120) });    // sudah kencang di frame pertama gambarnya
travel(jack, f(0), jalur, { stance: 'sneak', speed: 1 });                                        // 'crouch' = jongkok di balik sesuatu
stage.footsteps(jack, 'langkah kayu', pulang.from, pulang.to, 0.5);                              // bunyi tepat saat sepatunya menapak
jack.pose(pulang.arrive + 4, { bend: 20 }, 18, 'soft');                                          // sikap boleh ditulis selagi berjalan
```

- Laju: 0,8 lesu, 1,35 biasa, 0,7 sampai 1 mengendap, 4 lari kecil, 7 lari sekencangnya. Boleh fungsi dari `t`.
- Tujuan di belakang punggung: ia berputar dulu di tempat. `swivel` = secepat apa, derajat per detik (90 ragu, 170 biasa, 400 kaget). Berputar saja: `travel(jack, t, [], { turn: 90 })` atau `doing(...).face(90)`.
- `x`, `z`, `yaw`, dan `hip` yang ditulis di tengah rekaman ditolak. Akhiri dulu dengan `until`, atau tulis di dekat akhirnya.
- Hadap dan letak sebelum berangkat ditulis lebih dulu di naskah, baru `travel`: ia berangkat dari pose yang sudah tertulis.
- Titik yang ditatap jangan dilewati. Kalau sasarannya pindah ke belakang, lepas tatapannya (`gaze(t, null, 0, 12)`) atau pilih titik yang lebih jauh.

## Daftar gerakan

Sebelum menganimasikan apa pun, cari di `src/sim/acting/moveList.ts` (`MOVES`). Gerakannya berpusat ke bendanya: pintu dibuka lewat
gagangnya, batu dipungut di letaknya, orang didorong di dadanya. Gerakan yang belum ada ditulis dulu di `actions.ts` memakai `bodily`,
masuk daftar, baru dipakai di film. Tiap `npm run scene` mencatat semua gerakan pemainnya di `GERAKAN.md` di folder scenenya.

`doing` menulisnya seperti kalimat. Tiap gerakan mulai saat yang sebelumnya selesai:

```ts
const j = doing(stage, jack, f(10), { steps: 'langkah kayu' });
j.go([[3.4, 1.5]]).knock(pintu.knuckles()).mark('ketuk').wait(80).pull(pintu, { to: [[1.2, 0.9], [0.1, 0.25]] }).say('j_botol').kneel();
const awal = j.when.ketuk;                                   // frame sesudah ketukannya
j.push(gerbang, { slow: 1.15 }).shut(gerbang, 'behind');     // menutup pintu tanpa berbalik
j.step({ way: 180, far: 0.25 });                             // selangkah mundur, tetap menghadap ke depan
```

- Orang hemat tenaga: menutup pintu membelakanginya (bawaan), berdiri tegak dengan lengan jatuh, berputar sejauh perlunya saja.
- Berat badan pindah lebih dulu, baru kakinya. Itu sudah ada di `travel`, `bodily`, dan semua gerakan di daftar.
- Lewat pintu atau memutari sudut meja: `tight: true` di `go`, supaya tikungannya tidak dipotong.
- `npm test moves` memeriksa semua gerakan di daftar: telapak, lutut, tangan di bendanya, dan tidak ada yang meloncat.

### Di lantai, dan merawat orang

`floorwork.ts` untuk badan yang punggungnya boleh rebah ke mana saja, `care.ts` untuk tangan yang menolong orang lain, `handiwork.ts` untuk pekerjaan tangan:

```ts
const jatuh = crumple(jack, f(90), { side: 'R', way: 180, reaching: gagang, into: sprawled({ ...TEMPAT, way: 180 }) });   // pingsan, mendarat persis di sikap itu
lieStill(jack, g(-1), sprawled({ ...TEMPAT_LAIN, way: 180 }));                                                          // sikap yang sama di tempat lain
const bangun = riseUp(jack, g(13), { coughs: [4, 28, 52] }), berdiri = standUp(jack, bangun.to);                          // batuk, berguling ke atas lututnya, berdiri
giveDrink(jack, bunga, { reach, lift, drink, done, lay, sips }); passOver(pemburu, jack, { offer, meet, give, at }); touchGently(bunga, 'R', t0, meet, t1, pipi);
```

- Yang jatuh direncanakan di atas telapaknya yang diam: lutut, pinggul, bahu, lalu kepala. Sendinya tidak pernah menekuk lebih dari sendi manusia, dan lengannya lemas duluan.
- `sprawled` selalu sama persis untuk pilihan yang sama. Potongan gambar yang menyamakan badan di dua tempat memakai itu, bukan pose tulisan tangan.
- Selama orangnya berlutut, merangkak, atau rebah, lantainya padat bagi siku dan lengannya.
- Lampu yang dibawa: satu `HandLamp` untuk seluruh adegan (`stand`, `carry`, `at`), lengannya `lampArm`. `glare` membuat lampunya terbaca di gambar yang sangat jauh.
- Jalur panjang di peta: `WayPath` di tanah, `TubePath` di lorong. Letak orang, kamera, dan batunya ditulis `[sejauh ini, seberapa ke samping]`.

## Kamera film

Satu adegan ditulis sekali, lalu diambil dari beberapa sudut seperti syuting. Aktingnya jalan terus, hanya gambarnya yang dipotong:

```ts
const jam = (n: number) => show.find('koin').f(n);
show.shot('koin', 1966, { setups: [
  { f: 0, name: 'berdua', fstop: 5.6, cam: [two(jack, kapten, jam, 20, { size: 'waist', mm: 25 })] },
  { f: 164, name: 'jack', fstop: 2.5, cam: [{ ...single(jack, jam, 180, { f: 164, size: 'close', from: 30, mm: 60, x: -0.15 }), via: 'line' }, single(jack, jam, 180, { f: 276, size: 'close', from: 30, mm: 60, x: -0.15, tight: 1.06 })] },
  { f: 276, name: 'lewat bahu', cam: [over(jack, kapten, jam, 280, { size: 'chest' })] },
] }, (f) => { /* akting sepanjang 1966 frame */ });
```

- Ukuran: `eyes`, `face`, `close`, `chest`, `waist`, `knees`, `full`, `wide`. `from` = dari mana dilihat, 0 = tepat di depan mukanya. `x`, `y` = letak
  mukanya di layar. `tight` = merapat sedikit.
- Kamera diam, atau merayap 5 sampai 10 persen selama gambarnya. Yang bergerak orangnya. Memutar, meluncur, dan zoom hanya kalau ada alasannya.
- Kamera yang berjalan bersama orangnya: `steady(show, (t) => ...)`. Letaknya dihaluskan, dan tidak pernah mengintip gambar sebelum atau sesudahnya.
- Fokus boleh berpindah di dalam satu gambar: `focus: koin` di satu kunci, `focus: head(kapten)` di kunci berikutnya.
- Dua orang bicara: tetap di satu sisi garis di antara mereka, supaya arah pandangnya tidak pernah tertukar.
- Tempo mengikuti tempatnya. Sedih dan sunyi: 4 sampai 8 detik per gambar, ada jeda sesudah kalimat. Mengendap: menunggu lama, lalu bergerak
  sebentar. Kejar-kejaran: potongan pendek, kamera ikut lari.

## Di dalam ruangan

Ruangan ditaruh di dalam bangunan yang sudah ada di map atau di tempat kosong, lalu disinari lampunya sendiri: `new Lamps(stage, { glows: 4,
beams: 2 })`. Jumlahnya tetap sepanjang film, jadi satu lampu dipakai bergantian per shot. Kulit, rambut, dan baju memakai shader fisika
yang sama: sisi yang membelakangi lampu gelap dan bayangan jeruji jatuh di muka, tapi warna kulitnya tetap terbaca. Mata, alis, dan
mulut tidak ikut cahaya. Kalau mukanya kurang terbaca: `lamps.fill` di shot itu, atau `Character Fill` di look-nya.

Tiap shot boleh punya look sendiri: `look: shotLooks(stage, 'malam_biru', { gudang: 'bulan_ruang' })` di `scene.ts` menulisnya sebagai klip look biasa.

## Film baru

```ts
// panggung.ts · tempat dan pemain. Letak relatif ke titik nol panggung, +z ke penonton.
export const stage = new Stage<LineId>({ id: 'id_scene', origin: [-1.5, 0, 1.6], pace: 1.4, lines: LINES });
export const { show, bursts, cue } = stage, { say, queue, on, secs, beat } = stage.dialog, { prop, wear, onLens, band } = stage.things;
export const rani = stage.person('rani', { look: 'clara', x: 0, z: 0, yaw: 0 }), hen = stage.hen('ayam', { x: 2, y: 0, z: 0, yaw: -90 });

// a_buka.ts · adegan
show.shot('halo', 60, { cam: [{ f: 0, eye: [0, 1.7, 5], at: head(rani), mm: 35 }] }, (f) => {
  rani.pose(f(-0.5), { ...flat, x: 0, z: 0, yaw: 10 }, 1, 'cut').look(f(4), 'senang.2');
  say(f(6), 'r_halo'); cue(f(on(6, 'r_halo', 1)), 'ting');
});

// pasar.ts · latar, sesudah semua adegan
const crowd = new Crowd(stage, { loud: ['gong'], focus: [0, 1.6, 0] });
juggler(crowd, { id: 'tukang_jeruk', look: 'btr_ellis', wear: { shirt: '#4f9d6b' }, seed: 21 }, { x: -2, z: -4 });

// set.ts · benda khusus film, lalu dibuka
stage.add((set) => { const box = crate().group; set.add(box); return (t) => { box.rotation.y = t * 0.01; }; });
stage.open();

// scene.ts · isi scene di Studio, ditulis `npm run scene`
export default { project: 'project', title: 'Judul', map: 'copper_valley', look: 'ceria', build: () => actingScene(stage, { name: '01 · Halo', actors: { rani: 'Rani' }, audio: 'media/halo.mp3' }) } satisfies FilmSource;
```

`skrip/index.ts` project-nya mengimpor `set.ts`. Pasang `filmRules(stage)` di sebuah uji (contohnya `scripts/test-jack-benny.ts`).

| Butuh | Modul (`rigmo/…`) | Isinya |
| --- | --- | --- |
| Panggung | `studio/acting/stage` | `Stage`: pemain, benda, ucapan, bunyi, percikan, dan gambarnya tiap frame. `platform()` = tempat berdiri yang bergoyang |
| Adegan dan kamera | `sim/acting/show` | `Show`: deret adegan, kamera, tempo, tanda waktu. `calm` untuk kamera yang mengikuti dengan tenang |
| Pemain | `sim/acting/human`, `hen`, `horse` | `Human`, `Hen` (`gape` = paruh menganga), `HorseActor`: kuda yang mengunyah, mengibas, kaget, menoleh |
| Wajah | `sim/acting/faces` | `FACES`, namanya `rasa.nomor` |
| Tangan dan sendi | `sim/acting/handshapes`, `anatomy` | `HAND_SHAPES`, batas sendi `JOINT`, benda padat `solidBox` dan `solidRod` |
| Mencari pegangan | `sim/acting/grip` | `findGrip`: sudut siku dan pergelangan yang wajar dan tidak gampang terbalik untuk satu pegangan |
| Duduk, berlutut, berbaring | `sim/acting/postures` | `sit`, `kneel`, `lie`, `legsUp` (kaki di atas meja). Dihitung dari tinggi dudukannya, jadi pinggul dan telapak tepat di tempatnya |
| Diam yang hidup | `sim/acting/idle` | `stand` (berdiri, melirik, pindah tumpuan), `breathe` (napas yang kelihatan) |
| Kamera meluncur | `sim/acting/rail` | `orbit` (mengitari orang), `path` (titik lewat beberapa kunci), `rail` (nilai) |
| Tali dan ayunan | `studio/acting/ropes`, `sim/acting/dangle` | `HangRope`, `WristBonds`, `Pendant`, `lashing`, dan `Dangle` untuk yang menggantung apa saja |
| Papan pengungkit | `sim/acting/platform` | `stage.lever(...)`: miring dan melentur bersama orang di atasnya |
| Tentara | `studio/acting/drill` | `salute`, `orderArms` (senapan di samping kaki), `shoulderArms` (di bahu), `aimRifle` (siap sampai membidik), `carryLantern`, `drummer` |
| Lampu dan ruangan | `studio/acting/lamps` | `Lamps`: `glow` (lentera, lampu, api), `beam` (bulan lewat jendela, dengan bayangan jerujinya), `fill` (cahaya lembut dari arah lensa), `flicker` |
| Gerak jadi | `sim/acting/moves` | `flat`, `head`, `wave`, `wobble`, `arc`, `swoop`, `lasso`, `grip`, `betweenHands`, `munch`, `snore` |
| Gerakan jadi | `sim/acting/moveList`, `actions`, `doors` | `MOVES` = daftarnya: berlutut, memungut, melempar, mengetuk, mendorong orang, pintu, melangkahi palang, kaki turun dari meja |
| Akting seperti kalimat | `sim/acting/doing` | `doing(stage, jack, dari).go(…).knock(…).pull(pintu)`: tiap gerakan menunggu yang sebelumnya |
| Gerakan badan baru | `sim/acting/bodily`, `balance` | Beberapa sikap kunci jadi satu gerakan yang seimbang |
| Jalan, lari, mengendap | `sim/acting/travel` | `travel(jack, dari, jalur, { speed, stance, turn, sway, swing })`: animasi prosedural Playtest. `steps`, `arrive`, `to` untuk bunyi dan akting sesudahnya |
| Membingkai | `sim/acting/framing` | `single` (satu orang), `over` (lewat bahu), `two` (berdua), `eyeLevel` (tinggi mata) |
| Lari kartun dan kejar-kejaran | `sim/acting/run` | `run`, `runHen`, `wheel` (kaki berputar di tempat), `loop`, `pacer` (laju bertahap), `Oval` (keliling sesuatu, dengan kamera pendamping), `creep` |
| Dialog | `sim/acting/dialog` | `say`, `queue` (ucapan berurutan), `on` (frame saat satu kata terucap), `secs`, `lend` (suara untuk warga) |
| Benda | `sim/acting/things` | `prop` (lepas), `wear` (di kepala), `onLens` (di lensa), `band` (karet), `swing` (tali lompat) |
| Warga | `studio/acting/crowd`, `activities` | 25 kesibukan siap pakai: sulap, banjo, dansa, balon, sapu, gosip, simpai, tangga, tong, egrang, lompat tali, bersulang, kejar ayam, dan lainnya. Menoleh kalau ada bunyi di `loud` |
| Kemah dan pos jaga malam | `assets/campProps` | `campfire`, `logSeat`, `die` (dadu), `litWindow` (jendela menyala, ada bayangan orang lewat) |
| Tempat ramai | `assets/fairground` | `Fairground`: lapak, bendera, jemuran, tiang, labu, kawanan burung |
| Lawakan | `studio/acting/gags` | `growBump` (benjol), `stickOnFace` (telur, pai), `bouncyTitle` (judul melompat) |
| Efek gambar | `assets/burst`, `cartoonFx` | Percikan, `glint` dan `twinkle` (kilau), `rays` (sinar), `irisOut` (lingkaran penutup) |
| Benda kartun | `assets/slapstick`, `fair`, `letters`, `toy` | Pai, telur, wig, kunci besar, bir, palu, huruf timbul, dan alat membuat yang baru |
| Studio | `studio/acting/scene` | `actingScene`: pemeran dan satu kamera Studio per gambar panjang |
| Suara | `scripts/suara` | Lihat bawah |
| Pemeriksa | `studio/acting/rules` | `filmRules`: mata, gerak, pijakan, jatuh, dialog, latar, dan ekspresi |

## Menulis satu shot

Ada dua jam. Akting ditulis dalam **frame akting**, `f(12)` = frame ke-12 adegan itu, jadi panjang satu adegan bisa digeser
dan semua sesudahnya ikut. Gambar dan suara berjalan dalam **frame film** (24 per detik). `pace: 1.4` berarti satu frame
akting lamanya 1,4 frame film. `show.film(t)` dan `show.script(T)` menerjemahkan bolak-balik, `show.sec(n)` = lamanya n frame
akting dalam detik film.

```ts
show.shot('raih', 94, { cam: [{ f: 0, eye: [2, 1.9, 5], at: [0, 1.6, 0], mm: 35, via: 'out' }, { f: 94, eye: [1.4, 1.8, 4], at: [0.4, 1.6, 0], mm: 40 }] }, (f) => {
  jack.pose(f(-0.5), { x: 0, z: 0, yaw: 90, hip: 0.9 }, 1, 'cut').look(f(-0.5), 'licik.1', 1, {}, 'cut').gaze(f(-0.5), kunci, 0.6, 0.1);
  jack.pose(f(4), { hip: 0.8, bend: -12, R: [0.1, 0.1, -0.5] }, 4).look(f(4), 'ngeden.1');   // ancang-ancang
  jack.pose(f(9), { hip: 0.96, bend: 30, sq: 0.1 }, 3, 'pop').pin('R', f(9), f(60), kunci); // jangkau, tangan menempel
  jack.look(f(14), 'ngeden.3').look(f(20), 'ngeden.2').kick(f(20), 'hr', 8);                // satu rasa, tiga wajah
});
```

| Cara bergerak | Rasa |
| --- | --- |
| `snap` (bawaan) | Cepat, lewat sedikit, tenang |
| `pop`, `flop` | Lewat banyak, bergoyang lama |
| `slam` | Makin kencang lalu berhenti mendadak: benturan |
| `wind` | Mundur dulu baru maju |
| `soft`, `line`, `cut` | Halus, rata, langsung |

`kick` menambah satu hentakan, `layer` menambah rumus, `tremble` membuat gemetar, `hop` melompat, `fidget` gelisah kecil
selagi menunggu, `talk` menggerakkan mulut menurut bentuk hurufnya.

## Tempo dan kamera panjang

| Pilihan adegan | Gunanya |
| --- | --- |
| `join: true` | Menyambung ke adegan sebelumnya tanpa potongan. Kamera berputar atau zoom ke kejadian berikutnya |
| `wait: [[31, 1.2]]` | Menahan pose di frame akting 31 selama 1,2 detik film, supaya kejadiannya sempat dimengerti |
| `tempo: [[35, 41, 4]]` | Gerak lambat 4 kali di antara dua frame itu |
| `pace: 1.8` | Seluruh adegan memakai laju sendiri |
| `cam` | Kunci `{ f, eye, at, mm, via }`. Yang tidak ditulis sama dengan sebelumnya. `add` = frame akting sesudah `f`, untuk kunci di dalam `wait` |

`eye` dan `at` boleh berupa fungsi dari `t`: kameranya mengikuti benda atau kepala. `calm(titik, 4)` membuatnya tenang.
`npm run scene ... --kamera` menulis semuanya sebagai kunci Studio biasa, satu kamera per gambar panjang.

`surface: (x, z, on) => tinggi` di `stage.person` memberi pijakan (contohnya `wagonSurface`). Telapak, ujung sepatu, dan tangan tidak pernah turun di bawahnya, juga
di tengah jatuh, duduk, atau berguling.

## Yang sering salah

- Pose pembuka sesudah potongan ditulis di `f(-0.5)` dengan `'cut'`. Kalau di `f(-1)`, frame terakhir shot sebelumnya ikut melompat.
  Tangan, kepala, langkah, topi, dan lompatan yang masih bergerak berhenti di potongan itu.
- `layer` yang selesai bersama shot berakhir di `f(panjang) - 0.1`.
- Tangan yang sudah memegang sesuatu sejak frame pertama: `pin(..., f(-0.5), ..., { in: 0 })`. Yang dimulai lebih awal menarik tangannya di gambar sebelumnya.
- Sasaran `gaze` tidak boleh dihitung dari badan tokoh yang sama, misalnya benda yang ia pegang. Pakai titik tetap.
- Noda dan benjol ditaruh di rambut atau dahi supaya mata dan mulut tetap terbaca.
- Tokoh yang tidak main diparkir di x 60. Panggung menyembunyikannya.
- `Crowd` dibuat sesudah semua adegan ditulis, karena warganya mendengar bunyi dari seluruh film. `stage.open()` paling akhir.
- Titik yang dikembalikan fungsi letak selalu vektor baru, jangan satu vektor yang sama yang diubah-ubah.
- `part()` mengembalikan titik dunia, kamera dan tatapan memakai ruang set: bungkus dengan `inSet(...)`. `headAt()` sudah ruang set.
- Tangan yang terbalik atau terlepas sebentar biasanya ada di tepi batas sendi: sasarannya terlalu dekat badan atau terlalu jauh.
  Geser badannya, lalu cari lagi dengan `findGrip`.
- Tangan yang harus sampai jauh (mengambil koin di seberang meja): badannya ikut membungkuk dan berputar (`bend`, `twist`, `oz`), jangan cuma tangannya.
- Jari yang loncat padahal telapaknya diam: sikunya pindah sisi. Beri `re` atau `le` di posenya supaya ia tetap di satu sisi.
- Kaki yang turun dari meja diangkat dan ditarik dulu, baru turun. Kalau langsung, betisnya lewat di dalam meja.
- `layer` dengan `set: true` menutupi posenya. Sebelum lapisannya habis, taruh posenya di tempat yang sama supaya orangnya tidak melompat balik.
- Mata tidak boleh terpejam di frame pertama sebuah gambar. Kedipan sendiri sudah menjauhi potongan, `blink` yang ditulis tangan juga harus.

## Aturan mata

Kelopak atas selalu tergambar. Rasa dibedakan lewat tinggi dan miring kelopak, kelopak bawah, alis, arah lirik, dan mulut.
Mata melotot hanya ada di keluarga `syok`, untuk kejadian yang benar-benar mengagetkan, paling lama sepuluh frame.
`npm test acting` memeriksa wajahnya, `npm test body` memeriksa badan, tangan, dan talinya, `filmRules` memeriksa filmnya.

## Suara

Tiap `cue(frame, nama)` dan `say(frame, id)` di naskah masuk jadwal suara, jadi mengubah panjang adegan ikut menggeser suaranya.

```bash
python scripts/suara/ucapan.py <rekaman> media/<film>-dialog.mp3 <ucapan.json> [atur.json]   # rekaman tokoh jadi satu berkas dan gerak mulut
npm run suara -- <project>/<film> <keluar.mp3> [folder lapisan]                    # jadwal, lalu ucapan, efek, musik, dan suasana
```

Arti tiap nama bunyi ada di `ISYARAT` (`scripts/suara/campur.py`): rekaman dari `public/audio`, atau sintesis dari
`scripts/suara/efek.py`. Bunyi baru ditambahkan di sana supaya film berikutnya memakainya juga. Yang khusus satu film (musik tiap
adegan, siapa lebih keras, `ride` untuk mengangkat kata yang diucapkan pelan) ditulis di `suara.py` di folder filmnya, isinya cukup
beberapa baris.

Untuk film biasa: suasana dengan `m.bed('suasana', nama, [[frame, kuat], …], even=True)` (semua rekaman disamakan kerasnya, 0,2 sampai 0,4
sudah cukup), musik jauh di bawah ucapan (kuat 0,2 sampai 0,5), dan `m.finish(-17, duck=8, back=0.9)` supaya musiknya tidak memompa di
antara kalimat. Hening juga bunyi: di saat paling tegang suasananya diturunkan, bukan musiknya dinaikkan.

## Memeriksa

```bash
npm run akting -- <project> <scene> 100-220:5 400-460:1   # lembar frame film di panggung kosong, 0,15 detik per frame
npm run akting -- <project> <scene> raih:12 sundul:9        # per nama adegan
npm run akting -- <project> <scene> 100-220 --mata=x,y,z,tx,ty,tz,mm/x,y,z,tx,ty,tz,mm   # dari satu atau beberapa kamera sendiri
npm run akting -- <project> <scene> --daftar              # nama dan letak semua adegan
npm run akting -- <project> <scene> --cek                 # muka yang terpotong atau tertutup, per shot
npm run akting -- --wajah                                 # semua wajah
```

`npm test at-first-light` (atau uji filmnya sendiri dengan `filmRules`) menangkap yang tidak kelihatan di lembar: badan yang meloncat satu
frame, tangan yang tidak sampai ke pegangannya, tatapan yang meleset, dan badan yang menembus benda.

`stage.open()` mendaftarkan filmnya ke panggung kosong ini. Panggung kosong hanya untuk gerak, wajah, dan framing. Cahaya, latar, dan keramaian tetap dilihat di map sungguhan dengan `npm run film`. Aksi cepat dilihat
semua framenya, sisanya paling jarang tiap 12 frame (0,5 detik).

## Tinjau gerak per shot

Gunakan [panduan review gerak](review-gerak.md) untuk memeriksa semua frame secara numerik,
mengisi preview bertahap dan membaca lembar dari video yang sudah jadi.
Untuk janji dua tokoh, panggil `linkPinkies(first, second, beat)` dari `rigmo/sim/acting/promise`.
Tentukan titik pertemuan di ruang set, sumbu pemisah, arah pendekatan serta sudut siku dan
pergelangan masing-masing. Waktu `offer`, `meet`, `reply`, `lower` dan `release` memakai
waktu skrip. Jangan menumpuk pin lain pada tangan yang sama selama gerakan.
