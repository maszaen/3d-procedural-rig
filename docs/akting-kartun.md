# Akting

Mesin film akting, untuk film biasa maupun kartun yang dilebihkan: gerak, wajah yang sering ganti, tangan berjari, dialog dengan
mulut yang mengikuti kata, latar yang hidup, dan suaranya. Pemerannya sama dengan semua film (`StickmanView`, kostum dari `src/studio/cast.ts`), yang berbeda
hanya cara menggerakkannya.

Semuanya milik aplikasi dan dipakai film mana pun lewat `rigmo/...`. Folder film hanya berisi cerita: urutan adegan, pose, kamera,
dan penempatan. Butuh gerak, benda, kesibukan, atau bunyi yang belum ada? Tambahkan ke modul di bawah, lalu pakai dari sana.
Contoh lengkap: `projects/the_last_bloom/skrip/jembatan/` dan `semalam/` (film biasa, luar dan dalam ruangan) dan `projects/jack_benny/skrip/kunci/` (kartun).

## Badan sungguhan atau badan karet

| | Film biasa (bawaan) | Kartun (`elastic: true` di `Stage`) |
| --- | --- | --- |
| Lengan | Panjangnya tetap, siku berbatas, selalu lewat di luar kepala, badan, dan benda padat | Memanjang seperti karet, sendi bebas |
| Tangan | Berjari: `hand(t, 'R', 'cubit', 6, { roll, flex, dev })`, dua belas bentuk di `HAND_SHAPES` | Bola tanpa jari |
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
| Tentara | `studio/acting/drill` | `salute`, `orderArms` (senapan di samping kaki), `aimRifle` (siap sampai membidik), `carryLantern`, `drummer` |
| Lampu dan ruangan | `studio/acting/lamps` | `Lamps`: `glow` (lentera, lampu, api), `beam` (bulan lewat jendela, dengan bayangan jerujinya), `fill` (cahaya lembut dari arah lensa), `flicker` |
| Gerak jadi | `sim/acting/moves` | `flat`, `head`, `wave`, `wobble`, `arc`, `swoop`, `lasso`, `grip`, `betweenHands`, `munch`, `snore` |
| Lari sungguhan | `sim/acting/gait` | `sprint(jack, dari, sampai, jalur, { arms })`: telapak menapak dan diam, badan melayang di antara dua langkah. `steps` untuk bunyinya |
| Lari kartun dan kejar-kejaran | `sim/acting/run` | `run`, `runHen`, `wheel` (kaki berputar di tempat), `loop`, `pacer` (laju bertahap), `Oval` (keliling sesuatu, dengan kamera pendamping), `creep` |
| Dialog | `sim/acting/dialog` | `say`, `queue` (ucapan berurutan), `on` (frame saat satu kata terucap), `secs`, `lend` (suara untuk warga) |
| Benda | `sim/acting/things` | `prop` (lepas), `wear` (di kepala), `onLens` (di lensa), `band` (karet), `swing` (tali lompat) |
| Warga | `studio/acting/crowd`, `activities` | 25 kesibukan siap pakai: sulap, banjo, dansa, balon, sapu, gosip, simpai, tangga, tong, egrang, lompat tali, bersulang, kejar ayam, dan lainnya. Menoleh kalau ada bunyi di `loud` |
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
- Sasaran `gaze` tidak boleh dihitung dari badan tokoh yang sama, misalnya benda yang ia pegang. Pakai titik tetap.
- Noda dan benjol ditaruh di rambut atau dahi supaya mata dan mulut tetap terbaca.
- Tokoh yang tidak main diparkir di x 60. Panggung menyembunyikannya.
- `Crowd` dibuat sesudah semua adegan ditulis, karena warganya mendengar bunyi dari seluruh film. `stage.open()` paling akhir.
- Titik yang dikembalikan fungsi letak selalu vektor baru, jangan satu vektor yang sama yang diubah-ubah.
- `part()` mengembalikan titik dunia, kamera dan tatapan memakai ruang set: bungkus dengan `inSet(...)`. `headAt()` sudah ruang set.
- Tangan yang terbalik atau terlepas sebentar biasanya ada di tepi batas sendi: sasarannya terlalu dekat badan atau terlalu jauh.
  Geser badannya, lalu cari lagi dengan `findGrip`.
- `sprint` yang membuka sebuah shot dimulai di `f(0)`. Jalurnya memutari sudut meja dengan jarak satu langkah, dan lajunya naik pelan
  supaya langkah pertamanya pendek.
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

## Memeriksa

```bash
npm run akting -- <project> <scene> 100-220:5 400-460:1   # lembar frame film di panggung kosong, 0,15 detik per frame
npm run akting -- <project> <scene> raih:12 sundul:9        # per nama adegan
npm run akting -- <project> <scene> 100-220 --mata=x,y,z,tx,ty,tz,mm/x,y,z,tx,ty,tz,mm   # dari satu atau beberapa kamera sendiri
npm run akting -- <project> <scene> --daftar              # nama dan letak semua adegan
npm run akting -- <project> <scene> --cek                 # muka yang terpotong atau tertutup, per shot
npm run akting -- --wajah                                 # semua wajah
```

`stage.open()` mendaftarkan filmnya ke panggung kosong ini. Panggung kosong hanya untuk gerak, wajah, dan framing. Cahaya, latar, dan keramaian tetap dilihat di map sungguhan dengan `npm run film`. Aksi cepat dilihat
semua framenya, sisanya paling jarang tiap 12 frame (0,5 detik).
