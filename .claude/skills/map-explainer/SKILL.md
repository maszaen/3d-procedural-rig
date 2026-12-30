---
name: map-explainer
description: Peta lengkap dunia "town" Rigmo Max (Wild West) — koordinat semua bangunan, jalan, jembatan, celah gang, interior, benteng Redrock, ngarai, peternakan. Baca SEBELUM menata adegan/rute/kamera agar tidak menebak posisi dan tidak membuka peta berulang kali.
---

# Map Explainer: Copper Valley (dunia dasar `town`)

Gambar tampak atas (render ortografik, atas gambar = −z, kanan = +x):
- `top_town_fort.png` — x −150…250, z −120…70, 5 px/m (kota → jembatan besar → ngarai → benteng).
- `top_town_core.png` — x −90…100, z −20…40, 12 px/m (Main Street, deretan toko, jalan tepi danau, sungai kecil).
Konversi piksel → dunia: `x = x0 + px/ppm`, `z = z0 + py/ppm`.

## Konvensi
- Satuan meter. Tanah y≈0. `y` hanya dipakai untuk menara/dek.
- **Heading** (aktor & kuda): maju = `(sin h, cos h)`.
  `0` = +z (ke arah danau) · `90` = +x (timur, ke jembatan besar/benteng) · `180` = −z (ke gereja/sisi toko "utara") · `−90` = −x (barat, ke sungai kecil/peternakan).
  Kanan aktor = `(−cos h, sin h)`. Head yaw `+` = menoleh kiri.
- Nav kuda hanya valid di `x −170…305, z −215…60`.
- Sumber kebenaran: `src/sim/town.ts`, `districts.ts`, `frontier.ts`, `world.ts` (`MAP_INFO.town.teleports`).

## Urutan geografis rute utama (timur → barat)
Benteng Redrock (z −108…−74) → gerbang selatan → **Ngarai** lurus ke +z sepanjang x 219.5 → tikungan (219.5, ~8…22) → **Jalan Redrock** z 22.5 ke barat → tanjakan timur x 178–190 → **Jembatan Besar Redrock** dek x 134–178 (y 3.2, lebar ±4) → tanjakan barat x 122–134 → **perlintasan rel** x 85.2 → **Jalan Tepi Danau** z 19–26.5 (x −64…64) di belakang deretan toko selatan → ujung barat kota x −64 → jalan ke **jembatan sungai kecil** x −80.5…−75.5 (z 0) → **Peternakan** x −146…−84.

## Main Street (kota inti)
- Main Street: x −64…64, z −6…6 (boardwalk z ±6…±8.4). Jalan silang x −5…5 dari gereja (z −84) sampai promenade (z 26.5). Oak Avenue z −44…−38.
- **Deretan "utara" (z −8.4 … −19.4, muka menghadap +z ke Main St)**
  - Barat: BANK x −15.5…−6.5 · GENERAL STORE ▣ −22.7…−15.7 · BARBER −28.9…−22.9 · GUNSMITH −35.1…−29.1 · *celah* −37.3…−35.1 · POST OFFICE −45.3…−37.3 · BUTCHER −51.5…−45.5
  - Timur: GRAND HOTEL 6.5…18.5 · TAILOR 18.7…24.7 · DOCTOR 24.9…31.9 · *celah* 31.9…34.1 · SHERIFF ▣ 34.1…42.1 · TELEGRAPH 42.3…48.3
- **Deretan "selatan" (z 8.4 … 17.4, muka menghadap −z ke Main St, punggung ke Jalan Tepi Danau)**
  - Barat: SALOON ▣ −18.5…−6.5 · BAKERY −24.7…−18.7 · MERCANTILE −31.9…−24.9 · *celah* −34.1…−31.9 · UNDERTAKER −40.1…−34.1 · THEATRE −48.3…−40.3
  - Timur: RESTAURANT 6.5…14.5 · NEWSPAPER 14.7…22.7 · PHOTOGRAPHY 22.9…28.9 · *celah* 28.9…31.1 · BOARDING HOUSE 31.1…42.1 · **STABLES (fasad) 42.3…48.3** (papan nama di (45.3, 8.3))
- Celah antar bangunan lebar ±2.2 m, tembus dari Main Street ke belakang.
- Jalan Tepi Danau z 19…26.5; promenade kayu z 26.5…30 (x ≈ −46…46); danau z ≥ 30; dermaga x 10…14 sampai z 52.
- Stasiun: peron x 72…80, rel x 85.2 (siding 90.4), kereta parkir; gudang FREIGHT (72…79, −19); rel melintas danau di atas trestle (z > 30).
- Lain: Plaza/air mancur (0, −29), Balai Kota (12, −29), Pos Pemadam ▣ (−12, −29), Sekolah ▣ (−56, −41), Rumah keluarga ▣ (−14.8, −51), Gereja (0, −80…−86), Taman x −66…−24 z −100…−64.

## Bangunan dengan interior (▣) — SELAIN INI HANYA FASAD/BALOK PADAT
SALOON (+lantai 2), SHERIFF + penjara (+lt 2), GENERAL STORE, Rumah keluarga, Sekolah, Pos Pemadam, Gua (−56, −130), Tambang tua (45, −144), **Kandang peternakan / STABLES (−126, −2)**.
**Papan STABLES di Main Street (x 42.3…48.3) = fasad toko 6 m, tanpa ruang dalam.** Kandang cerita (S01 akhir, S02, S03) = lumbung peternakan.

## Sungai kecil & jembatan kecil
- Sungai: x −80.5…−75.5, dari z −250 sampai danau.
- Jembatan jalan (lanjutan Main Street): dek kayu x ≈ −81…−75, z −3…3.
- Jembatan setapak: z −60 (lebar 1.5).
- Jembatan utara (ke Pinecrest): z −45, dek x −82.5…−73.5, lebar 5.

## Peternakan (barat sungai, ±50 m setelah jembatan sungai)
Area x −146…−84, z −32…26. Gerbang papan RANCH di (−83.8, 0).
- Rumah peternak (−104, −12)
- **KANDANG / STABLES (lumbung merah) — INTERIOR LENGKAP** (room id `ranchBarn`, `districts.ts → barn()`):
  - Tapak x −140…−126, z −7.5…3.5; muka & pintu geser besar (3.6×3.6) menghadap **timur** di x −126, pusat z −2. Papan "STABLES" di atas.
  - Konversi lokal→dunia: `x = −126 + lz`, `z = −2 − lx` (lz 0 = muka depan, negatif = ke dalam/barat).
  - Lorong tengah z −3.75…−0.25 (lebar 3.5), lantai tanah + jerami, dari pintu (x −126) sampai pintu belakang kecil (x −140).
  - 4 bilik (dinding papan + jeruji + pintu setengah ke lorong): sisi +z (z −0.25…3.3): depan x −126.9…−130.6 (DUSTY), dalam x −130.6…−134.3 (BELLE); sisi −z (z −7.3…−3.75): depan (RANGER), dalam (ROSIE).
  - Belakang di bawah loteng (x −135.1…−139.8): ruang pelana sisi +z (3 pelana di rak, kekang, tapal kuda, peti obat; pintu dari lorong di x ≈ −139), gudang jerami bertumpuk 3 tingkat sisi −z, karung gandum, tong, pompa air + bak di dinding belakang.
  - Loteng jerami y 2.9 di atas x −135.1…−139.8, tangga di (−135.65, −1.1), pagar loteng; tumpukan jerami di loteng.
  - Tiang lorong tiap x −126.9/−130.6/−134.3/−137.2 di z −0.25 & −3.75; lentera gantung di (−128.7, −2) & (−132.4, −2) y≈3, lentera dinding dekat pintu.
  - Daun pintu geser = mesh bernama `ranchBarnDoorL` / `ranchBarnDoorR` (posisi TERBUKA, di luar dinding x −125.8, z 1.65 & −5.65); tutup = geser ke z −0.9 & −3.1.
  - Gerobak dorong & ember di dekat pintu dalam, garpu jerami, pelana di kuda-kudaan dekat belakang.
- Kandang kuda berpagar (corral) x −122…−104, z 8…22, palung (−113, 19.5), jerami
- Kincir angin (−95, −24) · kandang ayam (−114, −24) · WC (−97, −15) · gerobak (−116, 3.8) · ladang x −144…−128, z 8…24

## PINECREST — kota pegunungan kayu (lereng barat peternakan) · `src/sim/pinecrest.ts`
- Akses: ujung barat Main Street (x −64) → jalur hutan barat x −70…−67 ke utara → **jembatan sungai utara** z −45 (dek x −82.5…−73.5) → **Jalan Utara Peternakan** z −47…−43 (x −150…−82.5) → **gerbang kayu PINECREST** (−150, −45).
- Bukit dasar `PINE_HILL` (−265, −112) rx125 rz95 h18 (landai ±8°). Tinggi tanah: gerbang 0 · alun-alun bawah 0 · tikungan jembatan ≈2.8 · teras tengah ≈5.9 · puncak/lodge ≈12–14.
- Jalan utama berkelok `PINE_ROAD` = titik kendali kurva Catmull-Rom sentripetal (`pineCurve`), dirender sebagai MESH PITA menerus
  (`pinecrestSurfaces.ts`: inti 5.8 m bertekstur alur roda + bahu memudar 1.6 m; tinggi verteks = raycast ke mesh bukit yang dirender):
  (−150,−45) → (−166,−41) → (−186,−34) → **alun-alun bawah (−205,−32)** (sumur beratap, palung, papan pengumuman) → (−221,−39) →
  (−232,−53) → putaran balik (−226,−66) → (−208,−73) → (−191,−82) → putaran (−197,−95) → **lodge di puncak (−216,−101)**.
  Jalan utama TIDAK menyeberangi sungai. Bangunan otomatis dimundurkan dari kurva jalan/sungai (`frameBeside`/`frameClear`).
  Pagar kayu hanya di sisi luar tikungan yang menurun; lampu tiap ±24 m.
- Bangunan (gaya: kabin gelondong, chalet berbalkon berfondasi batu, papan nama gantung; semua tanpa interior):
  - Teras bawah: TRADING POST (chalet), BLACKSMITH (bengkel terbuka), POST & TELEGRAPH (kabin), BAKERY (kabin), DOCTOR (chalet).
  - Teras tengah: BATHHOUSE, kapel kayu bermenara lonceng (sisi luar tikungan), SHERIFF (chalet batu), OUTFITTER, kabin.
  - Teras atas: ASSAY (kabin), kabin-kabin; **PINECREST LODGE** 3 lantai + 2 sayap kabin + tiang bendera di (−220, −112).
  - 6 kabin tersebar di lereng.
- **Sungai gunung** `PINE_STREAM` (−238,−122) → (−241,−100) → (−247,−80) → (−247,−61) → (−243,−45) → (−237,−31) → … → danau (−248, 30),
  di BARAT tikungan tajam jalan. Alur benar-benar CEKUNG: `Terrain.addChannel` (fisika: `heightAt` dikurangi `carveAt`, platform box
  tidak) + tanah/bukit dilubangi shader (discard) + mesh tebing/dasar/air. Penampang `PINE_CH`: dasar datar ±2.2 m, bibir ±4.3 m,
  dalam 1.1 m, air 0.55 m di atas dasar (lebar muka air ±6.3 m).
- **Penggergajian** di tepi BARAT sungai dekat (−238, −27) (dihitung dari kurva sungai, `placeSawmill`): kincir undershot di tengah
  alur, poros masuk gudang, muka gudang menghadap hilir; **jalan cabang** dari jalan utama → **jembatan gerobak** tegak lurus aliran
  (14 m di hilir kincir, dek 4 × ±11 m, kepala jembatan batu) → halaman gudang (`PINE_SPURS`). **Kolam gelondong** (−252, 2).
- **Akses bangunan**: lantai = tanah muka depan + 0.25 (sisi lereng terbenam ≤ 0.6 m), anak tangga otomatis (`frontSteps`, ≤ ±1.3 m);
  penempatan menolak tapak yang menabrak jalan/sungai/bangunan lain atau terlalu curam. Tiap pintu (`PINE_DOORS`, 23) punya
  **jalan setapak** (`PINE_PATHS`) hasil A* nav (jarak bebas 0.7 m) ke jalan/cabang terdekat; menyeberang sungai lewat **jembatan
  papan** tegak lurus aliran. Inspeksi di preview: `globalThis.__pinecrest` = { doors, paths }.
- Hutan pinus lebat mengelilingi kota. Nav kota x −330…305.
- Peternakan **berpagar keliling** (x −146…−84, z −32…26); satu-satunya jalan masuk = gerbang RANCH x −84 (tiang z ±3.4).

## Jalan Redrock, jembatan besar, ngarai
- Jalan z 22.5 ±2.5 dari x 64 ke timur.
- **Sejak Copper Valley 6** (project yang memakai `copper_valley@6` ke atas; `src/sim/redrockReach.ts` sumber angkanya): sungainya di dasar lembah, muka air
  y −14.28 di jembatan, lebar 62 m, dalam 11.5 m. Bibir lembahnya `rimAt(z)`, penampang airnya `channelAt(z)`, tinggi tanahnya `reachHeight(x, z)`.
- **Jembatan Besar Redrock (6+)**: dek x 102…210, **y 0.12**, z 19.15…25.85 (pagar di z ±3.35 dari 22.5), rangka baja x 120…192, gapura berpapan REDROCK 1887 dan
  lampu di x 129 & 183, pilar batu di x 120 & 192. Celah pagar untuk papan hukuman x 148.5…150 di sisi selatan.
- Sejak versi 7 tepinya berisi (`src/sim/redrockBanks.ts`): hutan di bibir barat, pohon jarang di bibir timur, longsoran batu, semak, alang-alang di garis air.
- Project lama (`@5` ke bawah): dek x 134…178, y 3.2, sungai x 140…172, tanjakan 12 m tiap sisi.
- Ngarai: x 219.5 ±2.5, dari tikungan (z ~22) ke utara (−z) sampai gerbang benteng z −74. Dinding mesa di kedua sisi.
- Batu besar (padat): (215.4, 6) · (224.1, −9) · (223.0, −17) · (215.1, −35) · (223.4, −47).

## Benteng Redrock
- Palisade x 202.5…236.5, z −108…−74. Gerbang di dinding selatan (z −74) x 216…223; papan FORT REDROCK (219.5, −73.7).
- Menara gerbang (214.1, −74.2) & (224.9, −74.2), platform y 5.8.
- Pos komando: frame (212, −100), muka ke +z; teras z −100…−97.7, x 208.5…215.5, tiang teras x 208.63 & 215.37; pintu x 212.
- Pagar halaman z −95, x 206.5…217.5 (celah gerbang 211.05…212.95); pagar samping x 206.5 & 217.5 (z −99.8…−95).
- Tiang tambat kuda (216.6, −93.6), panjang 6 (ditambahkan untuk S01).
- Sumur (228, −82) (bikin nav memutar) · palung (210, −81) · tiang bendera (222, −104).

## Fakta garis pandang (sudah diuji)
- Jalan Tepi Danau lurus & sejajar Jalan Redrock: siapa pun di jalan itu **terlihat dari tanjakan barat jembatan & perlintasan rel** sampai ±130 m. Penutup hanya celah antar bangunan deretan selatan (punggung bangunan z 17.4) atau masuk interior.
- Dari Main Street, celah x 28.9…31.1 terlihat tembus lurus (mulutnya di z ±8.4).

## Waktu tempuh (kuda gallop 7.6 m/s)
Gerbang benteng (z −74) → tikungan ngarai (z 8) 82 m ≈ 11 s · tikungan → kaki tanjakan timur (x 190) 35 m ≈ 4.6 s · tanjakan+dek+tanjakan x 190→122 68 m ≈ 9 s · x 122 → perlintasan rel (85) 37 m ≈ 5 s · rel → x 33 (belakang BOARDING HOUSE) 52 m ≈ 7 s · x 33 → jembatan sungai (x −78) 111 m ≈ 15 s · jembatan sungai → lumbung (−126) 48 m ≈ 6.3 s.

## Selatan rel, jurang, dan gua
Teleport lengkap (Willow Bend, Karst Timur, Granite City, Port Belle Rive, dan lainnya) ada di `MAP_INFO.town.teleports`
(`src/sim/world.ts`) dan muncul di pemilih tempat di Playtest. Gua: `docs/karst-timur/README.md`.

**Air Terjun Redrock** tepat di hilir jembatan besar: bibirnya di z 58 (31 m dari tepi dek), jatuh 160 m sampai z 94. Sungainya menyempit dari 32 m di
bawah jembatan jadi 7 m di bibir. Orang yang hanyut dari jembatan selalu berakhir di sini, jadi tepi sungai di hilir jembatan bukan jalan kabur: dari dek
semuanya kelihatan sampai ±130 m.
- **Birai di balik air terjun** x 149…163, z 57…62.6, lantai y −21.7 (versi 5 ke bawah: −6.6). Tertutup bibir sungai dari jembatan. Mulut lorong menghadap selatan di z ±56.
- **Lorong turun** (`falls`, 699 m) → dinding barat gua Karst Timur di z 339, y −270 → Pillar Hall → **lorong naik** (`climb`, 690 m) dari z 482, y −315.
- **Sky Hole** (152, 792), jari-jari 20 m, dasar y −39, birai melingkar naik dari timur laut lewat utara, barat, selatan, keluar di sisi tenggara (170, 804).
- **Forest Homestead** (150, 1046): rumah sendirian di hutan balik Granite Pass, muka menghadap utara (−z), kebun bunga z 1010…1040, ayunan timur, sumur
  barat, jalan setapak ke utara sampai z 922. 1.024 m dari jembatan.

## Gambar baru
`node scripts/map-thumbs.mjs copper_valley` memotret map ini. Untuk tampak atas, tambah sudut pandang di `VIEWS`: kamera
tinggi menghadap ke bawah dengan focal panjang. Koordinat bangunan bisa diambil dari `buildSpecTerrain(...).solids` lewat
`npm run ts` (contoh di `rigmo-film-director/reference/verification.md`).
