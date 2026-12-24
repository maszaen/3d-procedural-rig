# Katalog Rigmo

Semua yang sudah ada dan bisa dipakai lagi. Dibuat dari kode, jangan diedit tangan: `npm test catalog -- --tulis`.

Butuh sesuatu yang belum ada? Buat, lalu daftarkan di berkas yang tertulis di bagiannya supaya bisa dipakai project berikutnya.

- [Base map](#base-map) (7)
- [Perubahan map](#perubahan-map) (14)
- [Kendaraan](#kendaraan) (9)
- [Benda](#benda) (28)
- [Look](#look) (13)
- [Slider look](#slider-look) (41)
- [Pemeran](#pemeran) (38)
- [Potongan kostum](#potongan-kostum) (6)
- [Kuda](#kuda) (14)
- [Pose](#pose) (30)
- [Ekspresi](#ekspresi) (16)
- [Perintah scene](#perintah-scene) (22)
- [Kurva](#kurva) (14)
- [Grafis](#grafis) (8)
- [Efek suara](#efek-suara) (16)
- [Rekaman](#rekaman) (24)
- [Musik penanda](#musik-penanda) (8)
- [Alat kode](#alat-kode) (45)

## Base map

Titik awal map. Terkunci: project selalu memakai salinannya. Base map buatan user ada di folder `maps/`.

Daftar baru di `src/maps/catalog.ts`.

| Id | Nama | Isi |
| --- | --- | --- |
| `copper_valley` | Copper Valley | Kota koboi 1887 dan sekitarnya: Main Street, rel dan kereta No. 27, jembatan, ngarai, benteng, gurun, Port Belle Rive. |
| `wpit07` | W.Pit 07 | Tambang dengan delapan kolam pengendapan, instalasi PAC, sump, titik penaatan, dan sungai. Air mengalir. |
| `gold_mine` | Gold Mine | Tambang terbuka dengan jalan angkut, crusher, dan pabrik. Pickup, haul truck, dan excavator bisa dikendarai. |
| `what_if` | What If | Kota metropolis modern: tol 2,4 km, 64 gedung, showroom, gunung dan mansion, bandara, pesisir. Mobil bisa dikendarai. |
| `np01` | NP01 | Ruang klasik dengan pianis dan laboratorium dengan ilmuwan. Di dalamnya ada model otak, neuron, dan sinaps. |
| `parkour` | Parkour | Arena uji gerak: tangga, teras, menara, batu, dan rintangan bergerak. Untuk playtest. |
| `rigmo_mart` | Rigmo Mart | Minimarket 24 jam dan parkirannya. Seluruhnya dari data `elements`: contoh membuat base map tanpa kode. |

## Perubahan map

Isi `elements` di map project. Meter, `yaw` dalam derajat. Mengubah rumah dummy jadi rumah asli = `clear` petaknya, lalu taruh yang baru.

Daftar baru di `src/sim/customMap.ts`.

| Jenis | Guna |
| --- | --- |
| `clear` | Kosongkan kotak x, z, w, d: bangunan, properti, dan dindingnya hilang (base `town`). Lalu isi yang baru. |
| `building` | Bangunan kotak dengan pintu, jendela, atap datar atau pelana, dan papan nama. |
| `wall` | Dinding padat. |
| `deck` | Panggung setinggi h, bisa dipijak. |
| `slab` | Lantai melayang di ketinggian `top`. |
| `stairs` | Anak tangga. |
| `ramp` | Tanjakan. |
| `road` | Jalan datar di petak [x0, x1, z0, z1]. |
| `hill` | Bukit landai. |
| `boulder` | Batu besar yang bisa dinaiki. |
| `prop` | Perabot luar: lamp, barrel, crate, bench, fence, wagon, tree, pine, hitch, trough, groundBench, sack, seatCrate. |
| `asset` | Benda dari daftar Benda. |
| `vehicle` | Kendaraan yang bisa dinaiki dari daftar Kendaraan. |
| `glb` | Model .glb di `public/models`, dengan skala dan arah. |

## Kendaraan

Bisa dinaiki di map mana pun: `{ kind: 'vehicle', vehicle: 'pickup', x, z, yaw }`. Satu mesin untuk semua.

Daftar baru di `src/sim/vehicles/catalog.ts`.

| Id | Nama | Isi |
| --- | --- | --- |
| `pickup` | Pickup LV-12 | Pickup 4×4 tambang. Kabin, pintu, dan jalur naik lengkap. |
| `haul_truck` | Haul Truck HT-07 | Truk tambang 40 ton. Bak bisa naik turun (B / N). |
| `excavator` | Excavator EX-03 | Excavator 70 ton. Lengan, bucket, dan putaran kabin bisa dikendalikan. |
| `sedan` | Kronos 2.5T Sedan | Sedan bensin. |
| `suv` | Crestwood SUV | SUV mewah. |
| `ev` | Solaris EV Fastback | Mobil listrik. |
| `gt` | Aurelia Grand Tourer V12 | Grand tourer dua pintu. |
| `nucleon_x1` | Nucleon X-1 | Mobil konsep tenaga nuklir. |
| `semi` | Truk gandeng | Truk jalan raya. |

## Benda

Di map: `{ kind: 'asset', asset: 'gold_chest', x, z }`. Di film set: `asset('gold_chest')`.

Daftar baru di `src/assets/catalog.ts`.

| Id | Nama | Kelompok | Isi |
| --- | --- | --- | --- |
| `gold_bar` | Batang emas | Genggam | 20 cm, bisa digenggam. |
| `gold_chest` | Peti emas | Barat lama | Peti kayu berengsel, 60 × 94 cm. Tutup dan gemboknya bisa digerakkan. |
| `satchel` | Tas kulit | Genggam | Tas selempang pinggul. |
| `pocket_watch` | Jam saku | Genggam | Jam emas 49 mm. Tutup bisa dibuka, jam bisa diatur. |
| `watch_chain` | Rantai jam | Genggam | Rantai yang melengkung antara dua titik. |
| `lunch_pail` | Kotak makan | Genggam | Kotak enamel dengan pengait dan tutup yang bisa dibuka. |
| `pay_bag` | Kantong upah | Genggam | Kantong kanvas bertulisan nama regu. |
| `apple` | Apel | Genggam | Apel merah dengan tangkai. |
| `stone` | Batu | Genggam | Batu segenggam. |
| `crate` | Peti kargo | Barat lama | Peti papan yang bisa diangkat dua tangan. |
| `water_barrel` | Tong air | Barat lama | Tong kayu bersimpai besi berisi air. |
| `hand_truck` | Troli barang | Barat lama | Troli dua roda untuk dek muat. |
| `rope_coil` | Gulungan tali | Barat lama | Tali dek yang digulung. |
| `empty_sacks` | Tumpukan karung | Barat lama | Lima karung goni kosong. |
| `pickaxe` | Beliung | Barat lama | Beliung bergagang kayu 90 cm. |
| `ledger` | Buku besar | Genggam | Buku kas bersampul kulit, 21 × 27 cm. |
| `lantern` | Lentera | Barat lama | Lentera minyak yang menyala, dengan cahaya sendiri. |
| `drill_rig` | Mesin bor lubang ledak | Tambang | Rig bor beroda rantai. Menara dan batang bor bisa digerakkan. |
| `anfo_truck` | Truk pengisi ANFO | Tambang | Truk tangki bahan peledak dengan lengan pengisi. |
| `seismograph` | Stasiun seismograf | Tambang | Alat ukur getaran tanah pada tripod. |
| `ford_nucleon` | Ford Nucleon 1958 | Kota modern | Mobil konsep pajangan, tidak bisa dikendarai. |
| `executive_jet` | Jet pribadi | Kota modern | Jet eksekutif. |
| `airliner` | Pesawat penumpang | Kota modern | Pesawat berbadan lebar. |
| `jetway` | Garbarata | Kota modern | Jembatan penumpang 24 m. |
| `airport_tug` | Penarik bagasi | Kota modern | Traktor bandara dengan gerobak bagasi. |
| `yacht` | Superyacht 70 m | Kota modern | Kapal pesiar pribadi dengan radar berputar. |
| `smartphone` | Ponsel | Genggam | Ponsel modern dengan layar menyala. |
| `vintage_house` | Rumah vintage | Bangunan | Rumah kayu Amerika dengan interior, dari file glb. CC-BY-NC 4.0 (Katydid, Sketchfab): jangan dipakai di video yang dimonetisasi atau kerja klien. |

## Look

Suasana dipilih per scene di panel Look. Filter bisa jadi klip di timeline. Preset buatan user ada di folder `looks/`.

Daftar baru di `src/look/presets.ts`.

| Id | Nama | Jenis | Isi |
| --- | --- | --- | --- |
| `map` | Bawaan map | suasana | Cahaya asli map dengan pewarnaan standar. |
| `wpit07` | W.Pit 07 | suasana | Siang film: matahari hangat, awan 8K, udara berdebu, warna tertahan. |
| `pagi` | Pagi berkabut | suasana | Matahari rendah, kabut tebal, warna lembut. |
| `senja` | Senja | suasana | Matahari hampir terbenam, langit jingga, bayangan panjang. |
| `mendung` | Mendung | suasana | Cahaya rata tanpa bayangan tajam. |
| `malam` | Malam bulan | suasana | Bulan, bintang, dan lampu bangunan menyala. |
| `netral` | Tanpa filter | filter | Semua pewarnaan netral. |
| `aksi` | Aksi | filter | Kontras keras, bayangan kebiruan, sorotan jingga. |
| `tegang` | Tegang | filter | Dingin, pudar, dan sempit. |
| `kenangan` | Kenangan | filter | Hangat, hitam pudar, dan berpendar. |
| `noir` | Hitam putih | filter | Film noir berkontras tinggi. |
| `sepia` | Foto tua | filter | Sepia dengan butiran kasar. |
| `hdr` | HDR | filter | Bagian gelap terangkat, warna penuh, detail tajam. |

## Slider look

Satu shader untuk semua look. 41 pengatur dalam 7 kelompok, semuanya bisa diberi key.

Daftar baru di `src/look/params.ts`.

| Id | Kelompok | Nama | Rentang |
| --- | --- | --- | --- |
| `sunPower` | Matahari | Terang | 0 sampai 8 |
| `sunColor` | Matahari | Warna | warna |
| `sunAzimuth` | Matahari | Arah | -180 sampai 180 ° |
| `sunHeight` | Matahari | Tinggi | 2 sampai 90 ° |
| `shadow` | Matahari | Gelap bayangan | 0 sampai 1 |
| `shadowSoft` | Matahari | Lembut bayangan | 0 sampai 8 |
| `sky` | Langit | Langit | polos, cerah, awan, gradasi, malam |
| `skyPower` | Langit | Terang langit | 0 sampai 3 |
| `skyTint` | Langit | Warna langit | warna |
| `skyTurn` | Langit | Putar langit | -180 sampai 180 ° |
| `view` | Udara | Jarak pandang | 20 sampai 12000 m |
| `fogFrom` | Udara | Kabut mulai dari | 0 sampai 3000 m |
| `airColor` | Udara | Warna kabut | warna |
| `haze` | Udara | Kabut jauh | 0 sampai 1 |
| `ambient` | Cahaya sekitar | Terang | 0 sampai 4 |
| `ambientSky` | Cahaya sekitar | Dari atas | warna |
| `ambientGround` | Cahaya sekitar | Dari tanah | warna |
| `rim` | Cahaya sekitar | Cahaya belakang | 0 sampai 3 |
| `rimColor` | Cahaya sekitar | Warna belakang | warna |
| `rimTurn` | Cahaya sekitar | Arah belakang | -180 sampai 180 ° |
| `rimHeight` | Cahaya sekitar | Tinggi belakang | 0 sampai 90 ° |
| `reflect` | Cahaya sekitar | Pantulan langit | 0 sampai 3 |
| `night` | Cahaya sekitar | Lampu malam | nyala atau mati |
| `surface` | Permukaan | Gaya | kartun, realistis |
| `exposure` | Lensa | Pencahayaan | -4 sampai 4 EV |
| `tone` | Lensa | Kurva cahaya | film, agx, netral |
| `bloom` | Lensa | Bloom | 0 sampai 6 |
| `bloomFrom` | Lensa | Ambang bloom | 0.2 sampai 4 |
| `contact` | Lensa | Bayangan lipatan | 0 sampai 3 |
| `sharpen` | Lensa | Ketajaman | 0 sampai 1.5 |
| `vignette` | Lensa | Vinyet | 0 sampai 1 |
| `grain` | Lensa | Grain | 0 sampai 1 |
| `saturation` | Filter warna | Saturasi | 0 sampai 2 |
| `vibrance` | Filter warna | Vibrance | -1 sampai 1.5 |
| `contrast` | Filter warna | Kontras | -2 sampai 4 |
| `hdr` | Filter warna | HDR | 0 sampai 1 |
| `fade` | Filter warna | Hitam pudar | 0 sampai 0.3 |
| `temperature` | Filter warna | Suhu | -1 sampai 1 |
| `tint` | Filter warna | Tint | -1 sampai 1 |
| `shadowCool` | Filter warna | Bayangan dingin | -2 sampai 4 |
| `highWarm` | Filter warna | Sorotan hangat | -2 sampai 6 |

## Pemeran

`b.actor('id', 'walt', 'Nama', x, z, arah)`. Pemeran buatan user disimpan lewat panel Cast.

Daftar baru di `src/studio/cast.ts`.

| Id | Nama | Peran | Pakaian |
| --- | --- | --- | --- |
| `walt` | Walt | Sheriff | Rompi kulit, bintang kuningan, topi krem |
| `eli` | Eli | Deputi | Kemeja merah, rompi hitam, lencana kecil |
| `jack` | Jack | Bandit | Serba hitam, bandana merah, sabuk peluru |
| `hank` | Hank | Tukang pelana | Celemek kulit dan pelana di bahu |
| `clara` | Clara | Peternak | Kemeja kotak, jins, topi cokelat |
| `mara` | Mara Quinn | Pemburu bayaran | Duster kelabu, syal merah tua, sabuk peluru, topi hitam lebar |
| `abe` | Abe | Penambang tua | Baju lusuh, suspender, topi kempis |
| `billy` | Billy | Loper koran | Topi pet, kemeja garis, celana pendek |
| `moe` | Moe | Bartender | Kemeja putih, rompi, dasi kupu-kupu |
| `rosa` | Rosa | Penyanyi saloon | Gaun merah, bulu di rambut |
| `doc` | Doc | Dokter kota | Jas gelap, topi bowler, kacamata |
| `silas` | Silas Kane | Pria Berjubah Hitam | Jubah duster hitam panjang, topi pendeta lebar, syal merah tua |
| `vance` | Mayor Vance | Walikota Blackwater | Topi tinggi sutra, rompi beludru marun, rantai jam emas |
| `bloom_ruth` | Ruth Hale | Mother | Sage blouse and linen collar |
| `bloom_caleb` | Caleb Hale | Outlaw, 29 | Ivory work shirt, oxblood scarf and wide brim |
| `tlb_caleb` | Caleb Hale | Outlaw, 26 | Ivory work shirt, dark vest, oxblood scarf, wide brim, holster |
| `btr_billy` | Billy Hale | Pegawai istal, 19 | Kemeja linen krem, rompi indigo pudar, bandana karat, topi lusuh |
| `btr_cole` | Cole Baker | Perampok, 30 | Mantel debu cokelat, rompi hitam, topi lebar |
| `btr_murphy` | Murphy | Pekerja dek muat Silver Cut, 40-an | Kemeja kanvas oker, suspender, topi pekerja |
| `btr_thomas` | Thomas Miller | Pengawal pengiriman upah, 45 | Seragam hijau botol, kancing kuningan, topi pengawal |
| `btr_jack` | Jack Morgan | Kepala pengawal pengiriman upah, 38 | Seragam hijau gelap berlis emas, lencana bintang |
| `btr_ellis` | Ellis | Pekerja regu barat | Kemeja sage, celemek kulit |
| `btr_lee` | Lee | Pekerja regu barat | Kemeja linen, suspender |
| `btr_don` | Don | Pekerja regu barat | Kemeja bata, topi pekerja |
| `ww_samuel` | Samuel Vale | Mandor Blackwood | Kemeja tambang, suspender kulit, arloji saku |
| `ww_lizzie` | Elizabeth Whitmore | Penumpang Willow Valley | Gaun biru robek, pita merah, tanpa sepatu |
| `de_cole` | Cole | Perencana rombongan | Kemeja kelabu-biru, rompi kulit, topi cokelat tua |
| `de_benny` | Benny | Si bawel | Kemeja mustard, suspender, topi didorong ke belakang, TANPA SEPATU |
| `de_abe` | Abe | Badan besar, pendiam | Kemeja cokelat, rompi gelap, topi pipih |
| `de_walt` | Walt | Pria tua yang tenang | Kemeja krem, rompi cokelat, topi lebar krem, dasi bolo |
| `cole` | Cole | Penjaga benteng | Kemeja kelabu, rompi kulit gelap, sabuk peluru |
| `mine_eng` | Ir. Raka | Blast Engineer | Helm proyek putih ber-headlamp, rompi high-vis kuning-hijau reflektif, radio bahu, sepatu safety |
| `mine_geo` | Sari | Geotechnical Engineer | Helm proyek putih, rompi high-vis oranye reflektif, kemeja lapangan biru-abu, sepatu safety |
| `mine_crew` | Budi | Blasting Specialist | Helm kuning + earmuff pelindung telinga, rompi blaster merah-oranye reflektif, sabuk kerja |
| `nw_billionaire` | Triliuner | Pemilik Grand Tourer V12 | Jas blazer Italia charcoal, kemeja sutra terang, saputangan saku biru es, jam tangan platinum |
| `nw_sales` | Konsultan Nucleon | Private Showroom Concierge | Setelan jas navy modern, kemeja putih, dasi biru-perak |
| `nw_civ_a` | Pengemudi Bensin | Pemilik Sedan Bensin | Jaket bomber abu-biru urban, kaus putih, celana denim gelap |
| `nw_civ_b` | Pengemudi EV | Pemilik Mobil Listrik | Jaket kasual slate, kaus abu terang, celana chino gelap |

## Potongan kostum

Dipadukan bebas di pemeran mana pun. Bentuk badan: default, chubby, muscular, female, femaleIdeal, femaleChubby.

Daftar baru di `src/studio/wardrobeParts.ts`.

| Kelompok | Potongan |
| --- | --- |
| Topi | `hat.walt` Topi koboi krem (Walt) · `hat.eli` Topi koboi cokelat (Eli) · `hat.jack` Topi koboi hitam miring (Jack) · `hat.cole` Topi lebar gelap (Cole) · `hat.clara` Topi cokelat berpita krem (Clara) · `hat.caleb` Topi lebar cokelat tua (Caleb) · `hat.btr_billy` Topi lusuh miring (Billy Hale) · `hat.btr_cole` Topi lebar gelap (Cole Baker) · `hat.murphy` Topi pekerja rendah (Murphy) · `hat.don` Topi pekerja rendah terang (Don) · `hat.ellis` Topi lusuh (Ellis) · `hat.lee` Topi lusuh terang (Lee) · `hat.de_cole` Topi cokelat tua (Cole, Dead Eye) · `hat.benny` Topi didorong ke belakang (Benny) · `hat.de_abe` Topi pipih (Abe, Dead Eye) · `hat.de_walt` Topi lebar krem (Walt, Dead Eye) · `hat.guard` Topi pet pengawal (Thomas) · `hat.guardChief` Topi pet kepala pengawal (Jack Morgan) · `hat.abe` Topi kempis (Abe) · `hat.newsboy` Topi pet loper (Billy) · `hat.bowler` Topi bowler (Doc) · `hat.undertaker` Topi datar lebar berpita perak (Silas) · `hat.tophat` Topi tinggi sutra (Vance) · `hat.hardhatWhite` Helm proyek putih ber-headlamp (Ir. Raka) · `hat.hardhatYellow` Helm proyek kuning ber-headlamp (Budi) |
| Rambut tambahan | `hair.ruthBun` Sanggul rendah (Ruth) · `hair.braid` Kepang belakang (Clara) · `hair.slick` Rambut klimis belah tengah (Moe) · `hair.rosaBun` Sanggul, bunga & bulu (Rosa) · `hair.sideburns` Cambang (Samuel) · `hair.whitmore` Rambut panjang terurai (Elizabeth) · `hair.executive` Rambut klimis eksekutif (Triliuner) · `hair.casual` Rambut kasual modern |
| Baju luar | `vest` Rompi (warna lis) · `vest.velvet` Rompi beludru & kemeja putih berdasi (Vance) · `duster` Mantel debu panjang terbuka (Cole Baker) · `suspenders.work` Suspender kulit depan-belakang (Murphy) · `suspenders.lee` Suspender tipis (Lee) · `suspenders.benny` Suspender & gesper (Benny) · `suspenders.abe` Suspender lusuh & kantong (Abe) · `suspenders.samuel` Suspender berkancing kuningan & manset (Samuel) · `apron.ellis` Celemek kerja (Ellis) · `apron.leather` Celemek kulit tukang pelana (Hank) · `apron.bar` Celemek putih bartender (Moe) · `uniform.guard` Jas seragam berkancing kuningan (Thomas) · `uniform.guardChief` Jas seragam berlis emas (Jack Morgan) · `coat.doc` Jas terbuka, kemeja putih & dasi (Doc) · `coat.silas` Jubah duster hitam panjang & cravat (Silas) · `suit.exec` Setelan jas berlapel (Triliuner) · `jacket.urban` Jaket urban beritsleting · `vest.hiviz` Rompi high-vis reflektif · `pattern.plaid` Motif kotak-kotak (Clara) · `pattern.stripe` Kemeja garis biru (Billy) · `dress.saloon` Gaun saloon mengembang (Rosa) · `dress.whitmore` Gaun lengan balon, rok berlipit (Elizabeth) |
| Leher | `collar.ruth` Kerah linen & bros (Ruth) · `bandana.trim` Bandana (warna lis) · `bandana.caleb` Bandana merah darah (Caleb) · `bandana.rust` Bandana karat (Billy Hale) · `bandana.brown` Bandana cokelat (Cole Baker) · `bandana.gold` Bandana kuning (Eli) · `tie.bolo` Dasi bolo (Walt, Dead Eye) · `tie.bow` Dasi kupu-kupu (Moe) · `tie.slim` Dasi ramping biru-perak (Konsultan) · `tab.walt` Kerah tegak krem (Walt) · `tab.murphy` Kerah linen (Murphy) |
| Sabuk & senjata | `belt.caleb` Sabuk cokelat, gesper emas (Caleb) · `belt.btr_billy` Sabuk lusuh (Billy Hale) · `belt.btr_cole` Sabuk gelap, gesper baja (Cole Baker) · `belt.work` Sabuk kerja (Murphy) · `belt.guard` Sabuk kulit pengawal · `belt.gunmetal` Sabuk gelap, gesper perak (Cole) · `belt.western` Sabuk koboi (Walt) · `belt.jack` Sabuk hitam, gesper krom (Jack) · `belt.clara` Sabuk cokelat (Clara) · `belt.samuel` Sabuk tambang (Samuel) · `belt.navy` Sabuk biru tua (Elizabeth) · `belt.silas` Sabuk hitam, gesper perak (Silas) · `belt.vance` Sabuk beludru, gesper emas (Vance) · `belt.mine` Sabuk kerja tambang · `belt.exec` Ikat pinggang jas · `belt.urban` Ikat pinggang kasual · `belt.de_abe` Sabuk cokelat (Abe, Dead Eye) · `holster.left` Sarung pistol kiri · `holster.right` Sarung pistol kanan · `bandolier.jack` Sabuk peluru menyilang (Jack) · `bandolier.cole` Sabuk peluru menyilang kiri (Cole) |
| Aksesoris | `star.sheriff` Bintang sheriff besar (Walt) · `star.deputy` Bintang deputi kecil (Eli) · `star.chief` Bintang kepala pengawal (Jack Morgan) · `badge.guard` Lencana kuningan (Thomas) · `buttons.caleb` Kancing emas (Caleb) · `pocket.btr_billy` Kantong jam & kancing kayu (Billy Hale) · `saddle.shoulder` Pelana di bahu (Hank) · `bag.news` Tas koran selempang (Billy) · `garters.moe` Gelang lengan merah (Moe) · `glasses.round` Kacamata bulat emas (Doc) · `watch.doc` Rantai jam lurus (Doc) · `watch.vance` Rantai jam saku emas melengkung (Vance) · `watch.samuel` Rantai arloji saku (Samuel) · `glasses.safety` Kacamata safety · `earmuffs.mine` Pelindung telinga (Budi) · `radio.shoulder` Radio HT di bahu · `pocketsquare.exec` Saputangan saku & jam platinum (Triliuner) |

## Kuda

`b.horse('id', 'Nama', 'bay', x, z, arah)`. Pelana, surai, dan ekor diatur di panel Cast.

Daftar baru di `src/sim/horseCustomization.ts`.

| Bulu | Nama | Kuda siap pakai |
| --- | --- | --- |
| `chestnut` | Chestnut Frontier | Blaze, Copper, Kuda Nora |
| `bay` | Blood Bay | Kuda Jack, Kuda Cole |
| `buckskin` | Mustang Buckskin (Dun) | Dusty |
| `palomino` | Golden Palomino | Kuda Benny |
| `cremello` | Ivory Cremello | Belle |
| `grulla` | Silver Grulla (Dun Stripe) | Kuda Mara |
| `dappleGray` | Dapple Grey | Ghost, Kuda Walt |
| `pintoTobiano` | Tobiano Paint (Chestnut & White) | Dusty (pinto) |
| `pintoPiebald` | Charcoal Piebald (Dark Grey & White) | Shadow |
| `pintoOvero` | Frame Overo (Buckskin & White) | Kuda overo |
| `appaloosaBlanket` | Appaloosa Spotted Blanket | Kuda appaloosa selimut |
| `appaloosaLeopard` | Leopard Appaloosa | Ranger |
| `strawberryRoan` | Strawberry Roan | Rosie |
| `blueRoan` | Blue Roan | Kuda Hank, Kuda Abe |

## Pose

`b.act('id', detik, 'point', 'serious')`.

Daftar baru di `src/studio/cast.ts`.

| Id | Gerak |
| --- | --- |
| `idle` | Santai |
| `wave` | Melambai |
| `point` | Menunjuk |
| `listen` | Mendengar |
| `cheer` | Selebrasi |
| `fold` | Tangan di depan |
| `hips` | Tangan di pinggang |
| `draw` | Siap cabut pistol |
| `tip` | Sentuh topi |
| `talk` | Menjelaskan |
| `shrug` | Angkat bahu |
| `handsUp` | Angkat tangan |
| `hold` | Memegang |
| `handshake` | Jabat tangan interaktif |
| `inspect` | Memeriksa petunjuk |
| `lantern` | Angkat lentera |
| `whisper` | Berbisik rahasia |
| `shockBack` | Tersentak kaget |
| `badge` | Tunjukkan koin/lencana |
| `sneak` | Mengendap (jongkok, dekap tas) |
| `aim` | Membidik pistol (di pelana: ke belakang-kanan) |
| `aimFwd` | Membidik pistol ke depan (dari pelana) |
| `doorPull` | Menarik pintu geser (dua tangan di tepi daun pintu, badan condong) |
| `eat` | Makan (gigit sesekali, mengunyah) |
| `coin` | Main koin (lempar-tangkap) |
| `brush` | Menyikat kuda |
| `hoof` | Memeriksa kaki kuda (jongkok, pegang kaki depan) |
| `feed` | Menyuapi kuda (tangan ke mulut kuda) |
| `doze` | Tidur-tiduran (tangan bertaut di perut, kaki selonjor) |
| `squat` | Jongkok gaya koboi (lengan bertumpu di lutut) |

## Ekspresi

Dipakai di `b.act`.

Daftar baru di `src/sim/face.ts`.

| Id | Wajah |
| --- | --- |
| `neutral` | Biasa |
| `smile` | Senyum |
| `excited` | Bersemangat |
| `smirk` | Senyum miring |
| `sad` | Sedih |
| `shock` | Terkejut hebat |
| `surprise` | Heran |
| `attentive` | Menyimak |
| `focus` | Fokus (sedikit senyum, hindari untuk adegan tegang) |
| `lookUp` | Menatap ke atas |
| `reading` | Membaca |
| `angry` | Marah |
| `serious` | Serius |
| `fear` | Takut |
| `tense` | Tegang |
| `faint` | Pingsan |

## Perintah scene

Fungsi `SceneBuilder`. Semua waktu dalam detik.

Daftar baru di `src/studio/filmKit.ts`.

| Nama | Guna |
| --- | --- |
| `b.move` | Aktor tiba di titik pada detik itu. Jarak dan waktu menentukan jalan atau lari. |
| `b.path` | Sama, lewat jalur melengkung yang digambar. |
| `b.act` | Pose, ekspresi, arah kepala, duduk, benda di tangan. |
| `b.say` | Dialog dengan rekaman suara. Mulut mengikuti kerasnya suara. |
| `b.line` | Dialog teks saja. Mulut mengikuti huruf. |
| `b.jump` | Lompat. |
| `b.ragdoll` | Jatuh lemas dengan dorongan, lalu bangkit. |
| `b.ride` | Kuda menuju titik: 1.8 jalan, 3.8 trot, 7.6 gallop (m/dtk). |
| `b.horseDo` | Kuda berdiri di kaki belakang, melompat, mengerem, jatuh, atau berhenti. |
| `b.mount` | Naik kuda: standing, running, immediate. |
| `b.dismount` | Turun dari kuda. |
| `b.sfx` | Efek suara dari daftar Efek suara. |
| `b.music` | Musik dari daftar Rekaman, mengecil saat dialog. |
| `b.ambience` | Suasana yang diulang. |
| `b.mix` | Satu file mix jadi untuk seluruh scene. |
| `b.shot` | Potongan kamera baru: lensa, fokus, guncangan, dan kuncinya. |
| `b.slowmo` | Gerak lambat. Simulasinya ikut melambat. |
| `b.insert` | Menyisipkan waktu tanpa mengubah angka lain. |
| `b.graphic` | Grafis dari daftar Grafis di atas gambar 3D. |
| `b.insertGraphic` | Menyisipkan grafis layar penuh. |
| `b.bullet` | Peluru yang bisa diikuti kamera. |
| `b.slideDoor` | Menggeser pintu map. |

## Kurva

Transisi antar key, sama untuk kamera, gerak, dan look. Kurva sendiri dibuat di Graph Editor.

Daftar baru di `src/studio/curves.ts`.

| Id | Nama |
| --- | --- |
| `hold` | Hold (Instant Cut) |
| `linear` | Linear |
| `sineInOut` | Sine In-Out |
| `sineOut` | Sine Out |
| `sineIn` | Sine In |
| `smoothPath` | Smooth Path (Spline) |
| `cubicInOut` | Cubic In-Out |
| `cubicOut` | Cubic Out |
| `cubicIn` | Cubic In |
| `quartOut` | Quart Out (Brake) |
| `expoOut` | Expo Out (Whip Stop) |
| `expoInOut` | Expo In-Out |
| `expoIn` | Expo In (Whip Start) |
| `backOut` | Overshoot (Handheld) |

## Grafis

Dari baris Grafis di timeline, atau `b.graphic(2, 5, 'judul', { judul: 'Copper Valley' })`.

Daftar baru di `src/graphics/clips.ts`.

| Id | Nama | Isi | Isian |
| --- | --- | --- | --- |
| `judul` | Kartu judul | Kartu kaca kecil di tengah: judul dan keterangan. | judul, ket, y, besar |
| `layar` | Layar judul | Layar polos dengan tulisan besar, menggantikan gambar 3D. | judul, ket, latar, besar |
| `label` | Kapsul teks | Satu baris pendek dalam kapsul, misalnya nama tempat. | isi, x, y, besar, titik, warna |
| `pin` | Penunjuk 3D | Kartu kecil bergaris ke benda, pemeran, atau titik di dunia. Ikut bergerak bersamanya. | judul, ket, ke, x, y, z, geserX, geserY, warna |
| `lokasi` | Popup lokasi | Nama tempat berikon yang bergaris ke satu titik. Saat titiknya di luar layar, kartunya saja yang menempel di tepi, di sisi letaknya. | judul, ikon, ke, x, y, z, arah, garis, cincin, besar, warna |
| `panel` | Panel data | Angka besar yang naik, batas aman, status, dan baris metrik. | judul, tempat, nilai, satuan, ket, batas, ketBatas, status, metrik, y, warna |
| `hitung` | Hitung mundur | Angka tipis besar yang berkurang tiap detik, dengan kapsul keterangan di atasnya. | dari, ket, y, warna |
| `caption` | Caption per kata | Dialog tampil 3 sampai 5 kata, kata yang sedang diucapkan berkapsul kuning. Menggantikan subtitle biasa. | y, siapa |

## Efek suara

`b.sfx(detik, 'gunshot', 0.9, 'caleb')`. Derap kuda berbunyi sendiri menurut lajunya.

Daftar baru di `src/sound/library.ts`.

| Id | Nama | Sumber |
| --- | --- | --- |
| `gunshot` | Tembakan revolver | rekaman |
| `rifle` | Tembakan bergema | rekaman |
| `gunCock` | Kokang revolver | rekaman |
| `horseWhinny` | Ringkikan kuda | rekaman |
| `snort` | Dengus kuda | rekaman |
| `doorSlam` | Banting pintu | rekaman |
| `barnDoor` | Pintu kandang | rekaman |
| `impact` | Benturan atau jatuh | rekaman |
| `trainWhistle` | Peluit kereta uap | sintesis |
| `thunder` | Guntur atau dinamit | sintesis |
| `punch` | Pukulan | sintesis |
| `chime` | Lonceng kota | sintesis |
| `bell` | Bel | sintesis |
| `whistle` | Siulan | sintesis |
| `click` | Klik | sintesis |
| `tap` | Ketuk | sintesis |

## Rekaman

`b.music(0, 60, 'showdown')` atau `b.ambience(0, 60, 'crickets')`. Berkasnya di `public/audio`.

Daftar baru di `src/sound/library.ts`.

| Id | Nama | Panjang | Isi |
| --- | --- | --- | --- |
| `revolver` | Tembakan revolver | 3 dtk | Magnum .357 dari dekat. |
| `rifle` | Tembakan senapan | 1.2 dtk | Bergema di lembah. |
| `gun_cock` | Kokang revolver | 0.3 dtk | Palu ditarik. |
| `door_slam` | Pintu kayu dibanting | 4.3 dtk | Satu bantingan dengan gema ruangan. |
| `barn_door` | Pintu kandang | 36.6 dtk | Pintu kayu berat digeser dan berderit. |
| `neigh_long` | Ringkikan panjang | 8.7 dtk | Kuda gelisah. |
| `neigh` | Ringkikan | 3.1 dtk | Satu ringkikan. |
| `snort` | Dengus kuda | 0.7 dtk | Satu dengusan. |
| `hoof_walk` | Kuda berjalan | 47.1 dtk | Langkah di jalan setapak, bisa diulang. |
| `hoof_trot` | Kuda trot | 13.9 dtk | Derap sedang, bisa diulang. |
| `hoof_gallop` | Kuda gallop | 13 dtk | Derap kencang di tanah, bisa diulang. |
| `steps_gravel` | Langkah di kerikil | 1:32 | Orang berjalan. |
| `run_grass` | Lari di rumput | 19.9 dtk | Orang berlari di rumput tinggi. |
| `wind_grass` | Angin padang | 1:25 | Suasana angin di rumput tinggi. |
| `crickets` | Malam pedesaan | 4:59 | Suasana jangkrik. |
| `crowd` | Keramaian restoran | 2:44 | Suasana orang mengobrol di ruangan kecil. BigSoundBank.com, CC0. |
| `cowboy_sting` | Cowboy Stings | 26.1 dtk | Beberapa aksen koboi pendek. Kevin MacLeod (incompetech.com), CC BY 4.0: cantumkan kredit di deskripsi video. |
| `in_the_west` | In The West | 23.1 dtk | Tema barat singkat. Kevin MacLeod (incompetech.com), CC BY 4.0: cantumkan kredit di deskripsi video. |
| `pale_rider` | Pale Rider | 27.7 dtk | Tegang, sepi, singkat. Kevin MacLeod (incompetech.com), CC BY 4.0: cantumkan kredit di deskripsi video. |
| `showdown` | Showdown | 1:13 | Tegang menjelang duel. Kevin MacLeod (incompetech.com), CC BY 4.0: cantumkan kredit di deskripsi video. |
| `western_streets` | Western Streets | 1:36 | Jalan kota koboi, santai. Kevin MacLeod (incompetech.com), CC BY 4.0: cantumkan kredit di deskripsi video. |
| `smoking_gun` | Smoking Gun | 3:08 | Barat yang percaya diri, 88 bpm. Kevin MacLeod (incompetech.com), CC BY 4.0: cantumkan kredit di deskripsi video. |
| `crossing_the_chasm` | Crossing the Chasm | 3:17 | Orkestra megah yang membangun, 100 bpm. Kevin MacLeod (incompetech.com), CC BY 4.0: cantumkan kredit di deskripsi video. |
| `lost_frontier` | Lost Frontier | 4:25 | Luas dan epik. Kevin MacLeod (incompetech.com), CC BY 4.0: cantumkan kredit di deskripsi video. |

## Musik penanda

Musik buatan mesin untuk mengira tempo. Diam begitu scene punya musik sungguhan.

Daftar baru di `src/sound/library.ts`.

| Id | Nama | Tempo |
| --- | --- | --- |
| `frontier` | Perbatasan, tenang | 84 bpm |
| `ranch` | Peternakan, hangat | 96 bpm |
| `chase` | Kejar-kejaran | 144 bpm |
| `mystery` | Misteri | 72 bpm |
| `saloon` | Saloon, ceria | 112 bpm |
| `mine` | Tambang, menegangkan | 66 bpm |
| `climax` | Puncak | 152 bpm |
| `epilogue` | Penutup | 78 bpm |

## Alat kode

Cek di sini sebelum menulis fungsi baru.

Daftar baru di `src/catalog.ts`.

| Nama | Berkas | Guna |
| --- | --- | --- |
| `SceneBuilder` | `src/studio/filmKit.ts` | Menyusun scene dari kode: pemeran, gerak, akting, dialog, kuda, suara, shot kamera, slow-mo. Waktu dalam detik. |
| `FilmSource` | `src/studio/filmKit.ts` | Bentuk scene dari kode yang ditulis ke folder project dengan `npm run scene`. |
| `registerFilmSet` | `src/studio/filmSets.ts` | Properti, pose, dan gerak yang hanya ada di satu scene. Ditulis di projects/<project>/skrip/, dimuat saat project dibuka. |
| `asset` | `src/assets/catalog.ts` | Membuat benda dari katalog di dalam film set. |
| `useLive` | `src/studio/ui/live.tsx` | Panel yang menyegarkan dirinya sendiri saat playhead atau slider digeser, tanpa menghitung ulang seluruh halaman. |
| `inHand` | `src/studio/hands.ts` | Yang sedang dipegang mouse. Pekerjaan yang bisa ditunda (menyimpan, memeriksa gerak) menunggu sampai dilepas, supaya slider tidak tersendat. |
| `BlenderScrub` | `src/studio/ui/BlenderWidgets.tsx` | Slider dan field angka. Kepekaannya dihitung `scrub.ts` dari min, max, dan step, jadi cukup isi step sehalus yang masih terasa. Rentang mulai 0 yang ujungnya jarang dipakai: isi `soft`. |
| `openDialog` | `src/studio/ui/Dialogs.tsx` | Jendela pertanyaan: nama, konfirmasi, pemilih map, atau isi sendiri. Bisa dibuka dari mana saja. |
| `saveFile` | `src/desktop.ts` | Menyimpan dan membuka file lewat dialog sistem, atau unduhan kalau di browser. |
| `PARTS` | `src/studio/exchange.ts` | Bagian project yang bisa diekspor dan diimpor sebagai file .rigmo. |
| `COMMANDS` | `src/studio/commands.ts` | Yang bisa diminta AI lewat perintah `rigmo` ke aplikasi yang sedang terbuka. |
| `addMedia` | `src/studio/media.ts` | Memasukkan suara ke folder project. Alamatnya ditulis `media/<file>` di data scene. |
| `planPath` | `src/studio/actorPath.ts` | Jalur melengkung untuk aktor, dengan rem di tikungan. |
| `reachPlan` | `src/studio/performance.ts` | Memilih tangan dan pijakan untuk meraih sebuah titik. |
| `transfer` | `src/studio/performance.ts` | Mengangkat dan menaruh barang dua tangan (IK). |
| `attend` | `src/studio/performance.ts` | Mata lalu kepala menoleh ke target. |
| `flowGlow` | `src/assets/flowGlow.ts` | Cahaya yang merambat di sepanjang jalur, misalnya arah aliran di dalam pipa. |
| `puffCloud` | `src/assets/puffs.ts` | Asap, debu, dan serpihan dari jadwal, sama setiap diputar. |
| `bakeRide` | `projects/the_last_bloom/skrip/gold_run/ride.ts` | Contoh merekam lari kuda dengan fisika Playtest menjadi data scene. |
| `stuntPose` | `projects/the_last_bloom/skrip/gold_run/stunt.ts` | Contoh aksi badan yang dihitung sekali lalu diputar dari rekaman. |
| `TakeRecorder` | `src/studio/anim/takes.ts` | Merekam gerak dari Playtest menjadi take di timeline. |
| `ProceduralMove` | `src/studio/anim/proceduralMove.ts` | Menggerakkan aktor dengan gizmo, langkahnya dihitung sendiri. |
| `evaluateActiveShot` | `src/studio/cameraEval.ts` | Posisi, arah, dan lensa kamera film pada satu frame. |
| `Pen` | `src/graphics/pen.ts` | Pena untuk grafis film: kaca gelap, kapsul, kartu, teks, garis. |
| `FILM_FONT` | `src/graphics/font.ts` | Google Sans untuk semua huruf di film: grafis, subtitle, dan layar atau label alat di map. |
| `follow` | `src/graphics/follow.ts` | Kartu yang mengikuti titik di dunia, dan menempel di tepi layar saat titiknya tidak terlihat. |
| `drawIcon` | `src/graphics/icons.ts` | Ikon garis untuk grafis film: lokasi, air, kolam, larutan, pemantauan. |
| `wordTimes` | `src/graphics/caption.ts` | Waktu tiap kata dari rekaman suara. |
| `registerOverlay` | `src/studio/filmOverlay.ts` | Grafis khusus satu scene yang ditulis sebagai kode. |
| `scheduleNarration` | `src/sound/narration.ts` | Jadwal kalimat narasi dengan jeda rata, tidak mendahului kejadian yang terkunci. |
| `filmAnimators` | `src/sim/filmAnimators.ts` | Benda map yang bergerak menurut waktu film. |
| `FilmSound` | `src/sound/film.ts` | Mencampur semua suara scene, sama di Studio dan di hasil render. |
| `solveExcavatorIK` | `src/sim/vehicles/excavatorIK.ts` | Lengan excavator mengikuti titik ujung gigi bucket. |
| `TipPathDriver` | `src/sim/vehicles/excavatorIK.ts` | Excavator menggali menurut jalur yang dijadwalkan. |
| `buildSpecTerrain` | `src/sim/worlds.ts` | Tanah dan dinding sebuah map tanpa gambar, untuk mengukur tempat dari skrip. |
| `NavSystem` | `src/sim/nav.ts` | Mencari jalan kaki antar titik, termasuk lantai atas dan gua. |
| `Locomotion` | `src/sim/locomotion.ts` | Badan yang berjalan, berlari, melompat, dan jongkok. Sama untuk Playtest dan film. |
| `HorseLocomotion` | `src/sim/horseLocomotion.ts` | Kuda dari jalan sampai gallop, rem, dan lompat. |
| `VehicleManager` | `src/sim/vehicles/vehicleManager.ts` | Semua kendaraan: naik turun, pintu, gas, rem, suspensi, bak, dan lengan. |
| `Kit` | `src/sim/kit.ts` | Membangun bangunan yang bentuk dan dindingnya selalu cocok. |
| `shell` | `src/sim/interiors.ts` | Bangunan berongga yang bisa dimasuki, beserta perabotnya. |
| `scatter` | `src/sim/scatter.ts` | Ribuan benda berulang (pohon, batu) per petak: yang di luar layar dibuang, yang tampak kecil diringkas. |
| `mergeSiblings` | `src/sim/merge.ts` | Melebur potongan diam bermaterial sama, misalnya bodi mobil atau gedung. |
| `freeTree` | `src/sim/gpu.ts` | Melepas geometri, material, dan tekstur dari kartu grafis. |
| `mulberry32` | `src/sim/mathx.ts` | Angka acak yang selalu sama untuk benih yang sama. Jangan pakai Math.random di film. |
