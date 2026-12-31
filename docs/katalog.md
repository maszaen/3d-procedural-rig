# Katalog Rigmo

Semua yang sudah ada dan bisa dipakai lagi. Dibuat dari kode, jangan diedit tangan: `npm test catalog -- --tulis`.

Butuh sesuatu yang belum ada? Buat, lalu daftarkan di berkas yang tertulis di bagiannya supaya bisa dipakai project berikutnya.

- [Base map](#base-map) (7)
- [Perubahan map](#perubahan-map) (15)
- [Kendaraan](#kendaraan) (9)
- [Benda](#benda) (97)
- [Tumbuhan](#tumbuhan) (22)
- [Look](#look) (21)
- [Slider look](#slider-look) (42)
- [Pemeran](#pemeran) (52)
- [Potongan kostum](#potongan-kostum) (6)
- [Kuda](#kuda) (14)
- [Pose](#pose) (30)
- [Ekspresi](#ekspresi) (16)
- [Perintah scene](#perintah-scene) (22)
- [Kurva](#kurva) (14)
- [Grafis](#grafis) (9)
- [Efek suara](#efek-suara) (44)
- [Rekaman](#rekaman) (152)
- [Musik penanda](#musik-penanda) (8)
- [Alat kode](#alat-kode) (164)

## Base map

Titik awal map. Terkunci: project selalu memakai salinannya. Base map buatan user ada di folder `maps/`.

Daftar baru di `src/maps/catalog.ts`.

| Id | Nama | Isi |
| --- | --- | --- |
| `copper_valley` | Copper Valley | A frontier town in 1887 and its surroundings: Main Street, the railway with train No. 27, pine forests, the 108 m Redrock truss bridge, a canyon, a fort, the desert and Port Belle Rive. A cave behind Redrock Falls runs under the gorge and the mountains to a lonely house in the forest. |
| `wpit07` | Mine Water Treatment | A mine site with eight settling ponds, a PAC dosing plant, a sump, a compliance point and a river. The water flows. |
| `gold_mine` | Open-Pit Gold Mine | An open-pit mine with a haul road, a crusher and a plant. The pickup, haul truck and excavator can be driven. |
| `what_if` | Metro Coast | A modern metropolis: 2.4 km of highway, 64 buildings, a showroom, a mountain with a mansion, an airport and a coastline. Cars can be driven. |
| `np01` | Neuro Lab | A classical room with a pianist and a laboratory with a scientist. Inside are models of the brain, neurons and synapses. |
| `parkour` | Motion Test Arena | A motion test course: stairs, terraces, towers, boulders and moving obstacles. For playtests. |
| `rigmo_mart` | Midnight Mart | A 24-hour convenience store with its parking lot. Built entirely from `elements` data: an example of a base map without code. |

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
| `plant` | Pohon atau semak dari daftar Tumbuhan, setinggi `tall` meter. |
| `prop` | Perabot luar: lamp, barrel, crate, bench, fence, wagon, tree, pine, hitch, trough, groundBench, sack, seatCrate. |
| `asset` | Benda dari daftar Benda. |
| `vehicle` | Kendaraan yang bisa dinaiki dari daftar Kendaraan. |
| `glb` | Model .glb di `public/models`, dengan skala dan arah. |

## Kendaraan

Bisa dinaiki di map mana pun: `{ kind: 'vehicle', vehicle: 'pickup', x, z, yaw }`. Satu mesin untuk semua.

Daftar baru di `src/sim/vehicles/catalog.ts`.

| Id | Nama | Isi |
| --- | --- | --- |
| `pickup` | Pickup LV-12 | 4×4 mining pickup with a full cabin, doors and boarding steps. |
| `haul_truck` | Haul Truck HT-07 | 40 tonne mining truck. The bed raises and lowers (B / N). |
| `excavator` | Excavator EX-03 | 70 tonne excavator. The arm, bucket and cab swing can be controlled. |
| `sedan` | Kronos 2.5T Sedan | Petrol sedan. |
| `suv` | Crestwood SUV | Luxury SUV. |
| `ev` | Solaris EV Fastback | Electric car. |
| `gt` | Aurelia Grand Tourer V12 | Two-door grand tourer. |
| `nucleon_x1` | Nucleon X-1 | Nuclear-powered concept car. |
| `semi` | Semi Truck | Highway truck. |

## Benda

Di map: `{ kind: 'asset', asset: 'gold_chest', x, z }`. Di film set: `asset('gold_chest')`.

Daftar baru di `src/assets/catalog.ts`.

| Id | Nama | Kelompok | Isi |
| --- | --- | --- | --- |
| `gold_bar` | Gold Bar | Handheld | 20 cm, fits in a hand. |
| `gold_chest` | Gold Chest | Old West | Hinged wooden chest, 60 × 94 cm. The lid and padlock can move. |
| `satchel` | Leather Satchel | Handheld | Worn across the body at the hip. |
| `pocket_watch` | Pocket Watch | Handheld | 49 mm gold watch. The cover opens and the time can be set. |
| `watch_chain` | Watch Chain | Handheld | A chain that hangs between two points. |
| `lunch_pail` | Lunch Pail | Handheld | Enamel pail with a latch and a lid that opens. |
| `pay_bag` | Pay Pouch | Handheld | Canvas pouch printed with the crew name. |
| `apple` | Apple | Handheld | Red apple with a stem. |
| `stone` | Rock | Handheld | A fist-sized rock. |
| `silver_dollar` | Silver Dollar | Handheld | 38 mm coin with a raised star, lettering and a reeded edge. Pinched with `Human.pinched`. |
| `medicine_bottle` | Medicine Bottle | Handheld | Small corked glass bottle with a paper label. Hangs at the neck with `Pendant`. |
| `rifle` | Army Rifle | Old West | Single-shot rifle, barrel along +z, sights along +y. Held at rest with `orderArms`. |
| `field_drum` | Field Drum | Old West | Red army snare drum with rope tension and hoops. Played with `drummer`. |
| `drum_stick` | Drumstick | Handheld | Held at the origin, tip along +z. |
| `timber` | Squared Timber | Old West | Hewn beam along +z with grain, checks and end rings. Length and thickness can be chosen. |
| `spring_board` | Plank | Old West | Long worn plank that bends under a person. Moves with `Lever`. |
| `noose_knot` | Hanging Knot | Old West | Six wraps of thick hemp. The whole rope with its loop is `HangRope`. |
| `crate` | Cargo Crate | Old West | Plank crate that two hands can lift. |
| `water_barrel` | Water Barrel | Old West | Wooden barrel with iron hoops, filled with water. |
| `hand_truck` | Hand Truck | Old West | Two-wheeled cart for the cargo deck. |
| `rope_coil` | Rope Coil | Old West | Coiled deck rope. |
| `empty_sacks` | Sack Pile | Old West | Five empty burlap sacks. |
| `pickaxe` | Pickaxe | Old West | Pickaxe with a 90 cm wooden handle. |
| `ledger` | Ledger | Handheld | Leather-bound cash book, 21 × 27 cm. |
| `lantern` | Lantern | Old West | A lit oil lantern with its own light. |
| `oil_lamp` | Oil Lamp | Handheld | Glass chimney and a flame that can be turned down. Light it with `Lamps.glow`. |
| `open_ledger` | Open Ledger | Handheld | Large account book lying open, both pages written. |
| `inkwell` | Inkwell | Handheld | Squat glass pot of ink. |
| `nib_pen` | Nib Pen | Handheld | Held at the origin, nib along +z. |
| `papers` | Loose Papers | Handheld | A few sheets on a desk. |
| `tin_cup` | Tin Cup | Handheld | Enamel mug with a handle. |
| `spoon` | Spoon | Handheld | Pinched at the handle, bowl at the far end. |
| `last_flower` | Potted Flower | Old West | One red flower in a clay pot. It can droop and lose its petals one by one. |
| `dried_bunch` | Dried Flowers | Old West | A tied bunch that hangs from a beam. |
| `cot_bed` | Child's Bed | Old West | Wooden bed with a mattress. The quilt is a separate asset. |
| `quilt` | Patchwork Quilt | Old West | Rises and falls with the sleeper and can be pulled up. |
| `stool` | Stool | Old West | Three-legged, 40 cm. |
| `campfire` | Campfire | Old West | Ring of stones, burning logs and embers. `burn` drives the flames, `Lamps.glow` lights the scene. |
| `log_seat` | Log Seat | Old West | A cut trunk to sit on by the fire, 40 cm high. |
| `lit_window` | Lit Window | Old West | Warm window at night with shutters. `shade` moves a figure behind the glass. |
| `die` | Bone Die | Handheld | One die, 2.6 cm, with real pips. |
| `compress` | Damp Cloth | Handheld | Folded cloth for a hot forehead. |
| `night_stand` | Night Stand | Old West | Small table with one drawer. |
| `iron_stove` | Iron Stove | Old West | Pot-bellied stove with a kettle and a pipe. The fire glows through the door. |
| `rag_doll` | Rag Doll | Handheld | Red yarn hair, sits by itself. |
| `wash_basin` | Wash Basin | Handheld | Enamel bowl with a jug and a cloth. |
| `curtain` | Curtain | Old West | A short cotton curtain that breathes in the draught. |
| `stencil_crate` | Stencilled Crate | Old West | Supply crate with two printed lines and a red cross. |
| `full_sack` | Full Sack | Old West | Tied grain sack, 60 cm. |
| `clerk_chair` | Clerk's Chair | Old West | Armchair with a slatted back and a leather seat. |
| `clerk_desk` | Clerk's Desk | Old West | Plank top on two drawer pedestals, open in the middle. |
| `jail_wagon` | Jail Wagon | Old West | Barred cage on a wagon with a driver's bench. The rear door and wheels can turn, and the bars facing the camera can be hidden. |
| `hen` | Hen | Old West | White hen with moving neck, beak, wings and eyelids. Acted with `Hen`. |
| `hen_nest` | Hen Nest | Old West | Wooden crate full of straw for a brooding hen. |
| `straw_bale` | Straw Bale | Old West | Tied bale, also a seat. |
| `market_stall` | Market Stall | Street Fair | Striped awning over crates of fruit. Colors and goods can be chosen, the awning edge flutters. |
| `bunting` | Bunting | Street Fair | Eight meters of colored pennants between two points, waving. |
| `balloons` | Balloons | Street Fair | A bunch of nine balloons tied at the hand. |
| `laundry` | Clothesline | Street Fair | Washing between two posts, blowing in the wind. |
| `seesaw` | Seesaw | Street Fair | A plank on a barrel. The plank can tilt. |
| `banjo` | Banjo | Street Fair | Neck along +x, face toward +z. |
| `broom` | Broom | Street Fair | Straw broom, 1.4 m. |
| `ladder` | Ladder | Street Fair | Wooden ladder, 2.6 m. |
| `hand_fan` | Hand Fan | Street Fair | Folding fan, open. |
| `mug` | Beer Mug | Street Fair | Wooden mug with foam. |
| `hammer` | Hammer | Street Fair | Held at the origin, head up. |
| `stilt` | Stilt | Street Fair | One stilt, 1.75 m, foot step at 62 cm. |
| `candy_rack` | Candy Rack | Street Fair | Straw pole full of lollipops, carried by a street seller. |
| `hoop` | Hoop | Street Fair | Wooden rolling hoop. |
| `pie` | Cream Pie | Slapstick | In its tin, ready to throw. `splat`, `creamFace` and `lensPie` are the result. |
| `tray` | Tray | Slapstick | Round metal tray, 43 cm. |
| `pie_tower` | Pie Tower | Slapstick | Three cream pies stacked on a tray. |
| `big_key` | Big Key | Slapstick | Oversized golden key hanging from its ring, 31 cm. |
| `hand_mirror` | Hand Mirror | Slapstick | Round golden mirror, held by its handle. |
| `feather` | Feather | Slapstick | One white hen feather. |
| `egg` | Egg | Slapstick | Brown egg. `crackedEgg` opens in two. |
| `corn` | Corn Cob | Slapstick | With leaves and separate kernels. |
| `tomato` | Tomato | Slapstick | Made for throwing. |
| `lollipop` | Lollipop | Slapstick | Swirl candy on a stick, any color. |
| `parasol` | Parasol | Slapstick | Pink and cream, open. |
| `wig` | Wig | Slapstick | A tall ginger hairdo, worn in head space. |
| `rolling_pin` | Rolling Pin | Slapstick | Held in the middle. |
| `slingshot` | Slingshot | Slapstick | With its rubber band pulled back. |
| `padlock` | Padlock | Slapstick | Oversized brass lock. The shackle opens. |
| `drill_rig` | Blast Hole Drill | Mining | Tracked drill rig. The mast and drill rod can move. |
| `anfo_truck` | ANFO Truck | Mining | Explosives tanker with a charging arm. |
| `seismograph` | Seismograph Station | Mining | Ground vibration monitor on a tripod. |
| `ford_nucleon` | Ford Nucleon 1958 | Modern City | Concept car for display, cannot be driven. |
| `executive_jet` | Private Jet | Modern City | Executive jet. |
| `airliner` | Airliner | Modern City | Wide-body aircraft. |
| `jetway` | Jet Bridge | Modern City | 24 m passenger bridge. |
| `airport_tug` | Baggage Tug | Modern City | Airport tractor with baggage carts. |
| `yacht` | Superyacht 70 m | Modern City | Private cruiser with a turning radar. |
| `smartphone` | Phone | Handheld | Modern phone with a lit screen. |
| `storehouse` | Fort Storehouse | Buildings | Log building with a complete interior: shelves of medicine, bottles on pegs, desk, door and an alarm bell with a cord. |
| `farmhouse_room` | Farmhouse Bedroom | Buildings | Whitewashed room with a child's bed, stove, lamp and drying flowers. Door and curtains move. |
| `vintage_house` | Vintage House | Buildings | American wooden house with an interior, from a glb file. CC-BY-NC 4.0 (Katydid, Sketchfab): do not use it in monetized videos or client work. |

## Tumbuhan

Di map: `{ kind: 'plant', plant: 'oak', x, z, tall: 9 }`. Di kode map: `tree` dan `bush` (`src/sim/props.ts`), atau `kit.plant`. Jenis baru: `scripts/trees/species.mjs`, lalu `npm run trees`.

Daftar baru di `src/assets/plants.ts`.

| Id | Nama | Tinggi biasa | Isi |
| --- | --- | --- | --- |
| `fir` | Cemara | 10.5 m | Kerucut rapat sampai dekat tanah. Hutan gunung. |
| `pine` | Ponderosa | 12 m | Batang jingga tinggi dan bersih, jarum bergumpal. Lembah dan pinggir kota. |
| `oak` | Oak | 7 m | Tajuk bulat lebar. Taman, halaman, jalan kota. |
| `cottonwood` | Cottonwood | 8.8 m | Pohon peneduh besar di tepi sungai dan oasis. |
| `aspen` | Aspen | 8.2 m | Batang putih ramping, tajuk sempit. Cocok di tempat sempit. |
| `goldaspen` | Aspen emas | 8.2 m | Aspen musim gugur berdaun emas. |
| `cypress` | Cypress rawa | 14 m | Pangkal batang melebar beralur, berjanggut lumut. Berdiri di air. |
| `liveoak` | Live oak | 8.6 m | Dahan raksasa mendatar selebar rumah, berjanggut lumut. Pesisir selatan. |
| `bush` | Semak | 1.2 m | Semak hijau daun lebar. |
| `sage` | Semak kering | 0.9 m | Semak rendah kelabu di gurun. |
| `saguaro` | Saguaro | 3.4 m | Kaktus tinggi berusuk dan berduri. `form` 0 sampai 3 = banyak lengannya. |
| `hedge` | Pagar tanaman | 0.9 m | Sepotong 1 m, dipangkas rata. Dijajarkan searah `yaw`, `long` = panjangnya. |
| `daisy` | Bunga daisy | 0.45 m | Rumpun bunga putih berpusat kuning. |
| `susan` | Bunga susan | 0.45 m | Rumpun bunga kuning berpusat cokelat tua. |
| `cornflower` | Bunga cornflower | 0.45 m | Rumpun bunga biru. |
| `poppy` | Bunga poppy | 0.45 m | Rumpun bunga merah. |
| `reed` | Alang-alang | 1.15 m | Rumpun tinggi di tepi air, dengan bulir cokelat. |
| `wheat` | Gandum | 0.9 m | Rumpun gandum masak. Ladang. |
| `greens` | Sayuran | 0.5 m | Tanaman ladang berdaun lebar. |
| `lily` | Teratai | 0.45 m | Daun mengapung, `form` 1 berbunga. `tall` = jari-jari daun besarnya. |
| `knee` | Akar napas | 0.7 m | Tonggak akar cypress di rawa. |
| `log` | Batang rebah | 0.44 m | Kayu gelondong 2 m di sumbu x, `tall` = garis tengahnya, `long` = panjangnya dibagi 2. |

## Look

Suasana dipilih per scene di panel Look. Filter bisa jadi klip di timeline. Preset buatan user ada di folder `looks/`.

Daftar baru di `src/look/presets.ts`.

| Id | Nama | Jenis | Isi |
| --- | --- | --- | --- |
| `map` | Map Default | suasana | The map's own light with standard grading. |
| `wpit07` | Film Daylight | suasana | Film daylight: warm sun, 8K clouds, dusty air, restrained colors. |
| `ceria` | Cartoon Day | suasana | Bright and playful: blue sky, soft shadows, candy colors, toon outlines. |
| `pagi` | Misty Morning | suasana | Low sun, thick fog, soft colors. |
| `fajar` | Sunrise | suasana | Low golden sun from the east, clear mountains, toon outlines, a breath of mist. |
| `senja` | Golden Hour | suasana | Sun close to the horizon, orange sky, long shadows. |
| `mendung` | Overcast | suasana | Even light without hard shadows. |
| `malam` | Moonlit Night | suasana | Moon, stars and glowing building lights. |
| `sore` | Late Sun Indoors | suasana | Inside a wooden room at sunset: dim, warm air, glowing yard outside, toon outlines. Bring the window light with `Lamps.beam`. |
| `lampu` | Lamplit Room | suasana | Inside a house at night: warm lamplight from `Lamps`, blue dark outside the door, toon outlines. |
| `bulan_ruang` | Moonlit Room | suasana | Inside a dark building at night: blue moonlight fill, glass that glints, faces still readable, toon outlines. Bring the window moon and the lantern with `Lamps`. |
| `gua` | Cave Dark | suasana | Inside a cave with no sky and no sun: near black, a breath of cold blue so shapes stay readable, toon outlines. All light comes from `Lamps` with its `cave` option. |
| `malam_biru` | Blue Night | suasana | A clear night where faces stay readable: strong moon, blue air, toon outlines. Lanterns come from `Lamps`. |
| `subuh` | Before Dawn | suasana | The last minutes of the night: a deep blue sky going pale in the east, no sun yet, lanterns still needed. Follows Blue Night. Lanterns come from `Lamps`. |
| `netral` | Neutral | filter | Every grading control at zero. |
| `aksi` | Teal & Orange | filter | Hard contrast, blue shadows, orange highlights. |
| `tegang` | Cold Suspense | filter | Cold, faded and closed in. |
| `kenangan` | Warm Nostalgia | filter | Warm, with faded blacks and a soft glow. |
| `noir` | Film Noir | filter | High-contrast black and white. |
| `sepia` | Vintage Sepia | filter | Sepia with coarse grain. |
| `hdr` | HDR | filter | Lifted shadows, full color, sharp detail. |

## Slider look

Satu shader untuk semua look. 42 pengatur dalam 7 kelompok, semuanya bisa diberi key.

Daftar baru di `src/look/params.ts`.

| Id | Kelompok | Nama | Rentang |
| --- | --- | --- | --- |
| `sunPower` | Sun | Intensity | 0 sampai 8 |
| `sunColor` | Sun | Color | warna |
| `sunAzimuth` | Sun | Direction | -180 sampai 180 ° |
| `sunHeight` | Sun | Elevation | 2 sampai 90 ° |
| `shadow` | Sun | Shadow Strength | 0 sampai 1 |
| `shadowSoft` | Sun | Shadow Softness | 0 sampai 8 |
| `sky` | Sky | Sky | polos, cerah, awan, gradasi, malam |
| `skyPower` | Sky | Sky Brightness | 0 sampai 3 |
| `skyTint` | Sky | Sky Tint | warna |
| `skyTurn` | Sky | Sky Rotation | -180 sampai 180 ° |
| `view` | Atmosphere | View Distance | 20 sampai 12000 m |
| `fogFrom` | Atmosphere | Fog Start | 0 sampai 3000 m |
| `airColor` | Atmosphere | Fog Color | warna |
| `haze` | Atmosphere | Distance Haze | 0 sampai 1 |
| `ambient` | Ambient Light | Intensity | 0 sampai 4 |
| `ambientSky` | Ambient Light | From Above | warna |
| `ambientGround` | Ambient Light | From Ground | warna |
| `rim` | Ambient Light | Rim Light | 0 sampai 3 |
| `rimColor` | Ambient Light | Rim Color | warna |
| `rimTurn` | Ambient Light | Rim Direction | -180 sampai 180 ° |
| `rimHeight` | Ambient Light | Rim Elevation | 0 sampai 90 ° |
| `reflect` | Ambient Light | Sky Reflections | 0 sampai 3 |
| `night` | Ambient Light | Night Lights | nyala atau mati |
| `surface` | Surface | Style | kartun, realistis |
| `charFill` | Surface | Character Fill | 0 sampai 1 |
| `exposure` | Lens | Exposure | -4 sampai 4 EV |
| `tone` | Lens | Tone Curve | film, agx, netral |
| `bloom` | Lens | Bloom | 0 sampai 6 |
| `bloomFrom` | Lens | Bloom Threshold | 0.2 sampai 4 |
| `contact` | Lens | Contact Shadows | 0 sampai 3 |
| `sharpen` | Lens | Sharpness | 0 sampai 1.5 |
| `vignette` | Lens | Vignette | 0 sampai 1 |
| `grain` | Lens | Grain | 0 sampai 1 |
| `saturation` | Color Grading | Saturation | 0 sampai 2 |
| `vibrance` | Color Grading | Vibrance | -1 sampai 1.5 |
| `contrast` | Color Grading | Contrast | -2 sampai 4 |
| `hdr` | Color Grading | HDR | 0 sampai 1 |
| `fade` | Color Grading | Faded Blacks | 0 sampai 0.3 |
| `temperature` | Color Grading | Temperature | -1 sampai 1 |
| `tint` | Color Grading | Tint | -1 sampai 1 |
| `shadowCool` | Color Grading | Cool Shadows | -2 sampai 4 |
| `highWarm` | Color Grading | Warm Highlights | -2 sampai 6 |

## Pemeran

`b.actor('id', 'walt', 'Nama', x, z, arah)`. Pemeran buatan user disimpan lewat panel Cast.

Daftar baru di `src/studio/cast.ts`.

| Id | Nama | Peran | Pakaian |
| --- | --- | --- | --- |
| `walt` | Walt | Sheriff | Leather vest, brass star, cream hat |
| `eli` | Eli | Deputy | Red shirt, black vest, small badge |
| `jack` | Jack | Bandit | All black, red bandana, gun belt |
| `jb_jack` | Jack | Prisoner, the Schemer | All black, red bandana, no weapons |
| `jb_benny` | Benny | Prisoner, Always Hungry | Mustard shirt, hat pushed back, NO SHOES |
| `jb_rosa` | Rosa | Lady with a Wig | Red dress, no hair of her own |
| `jb_walt` | Walt | Sheriff, Always Asleep | Leather vest, brass star, cream hat, no gun |
| `hank` | Hank | Saddler | Leather apron with a saddle on the shoulder |
| `clara` | Clara | Rancher | Plaid shirt, jeans, brown hat |
| `mara` | Mara Quinn | Bounty Hunter | Grey duster, dark red scarf, gun belt, wide black hat |
| `abe` | Abe | Old Miner | Worn clothes, suspenders, flat hat |
| `billy` | Billy | Newsboy | Flat cap, striped shirt, shorts |
| `moe` | Moe | Bartender | White shirt, vest, bow tie |
| `rosa` | Rosa | Saloon Singer | Red dress, feather in the hair |
| `doc` | Doc | Town Doctor | Dark coat, bowler hat, glasses |
| `silas` | Silas Kane | Man in the Black Coat | Long black duster, wide preacher hat, dark red scarf |
| `vance` | Mayor Vance | Mayor of Blackwater | Silk top hat, maroon velvet vest, gold watch chain |
| `bloom_ruth` | Ruth Hale | Mother | Sage blouse and linen collar |
| `bloom_caleb` | Caleb Hale | Outlaw, 29 | Ivory work shirt, oxblood scarf and wide brim |
| `tlb_caleb` | Caleb Hale | Outlaw, 26 | Ivory work shirt, dark vest, oxblood scarf, wide brim, holster |
| `btr_billy` | Billy Hale | Stable Hand, 19 | Cream linen shirt, faded indigo vest, rust bandana, worn hat |
| `btr_cole` | Cole Baker | Outlaw, 30 | Brown dust coat, black vest, wide hat |
| `btr_murphy` | Murphy | Silver Cut Freight Deck Worker, 40s | Ochre canvas shirt, suspenders, worker hat |
| `btr_thomas` | Thomas Miller | Payroll Guard, 45 | Bottle-green uniform, brass buttons, guard cap |
| `btr_jack` | Jack Morgan | Head Payroll Guard, 38 | Dark green uniform with gold trim, star badge |
| `btr_ellis` | Ellis | Western Crew Worker | Sage shirt, leather apron |
| `btr_lee` | Lee | Western Crew Worker | Linen shirt, suspenders |
| `btr_don` | Don | Western Crew Worker | Brick-red shirt, worker hat |
| `farmer_jack` | Jack | Flower Farmer | Faded blue work shirt, sleeves rolled up, brown suspenders, no hat |
| `farmer_wife` | Jack's Wife | Flower Farmer, Mother of Bunga | Dusty rose work dress, linen apron, sleeves rolled up, low bun |
| `farmer_bunga` | Bunga | Daughter of Jack, 6 | Cream nightgown, two braids with red ribbons |
| `cave_hunter` | Hunter | Lives Alone in the Cave behind the Falls | Hide coat lined with fur, fur cap with a ringed tail |
| `redrock_captain` | Captain | Commander of Fort Redrock | Dark green coat with gold trim and shoulder boards, officer hat, cream gloves |
| `redrock_sergeant` | Sergeant | Sergeant of the Redrock Guard | Green uniform, gold sleeve stripes, guard cap |
| `redrock_private` | Private | Redrock Guard | Green uniform, white cross belts |
| `redrock_recruit` | Recruit | Youngest of the Redrock Guard | Green uniform, white cross belts |
| `redrock_veteran` | Veteran | Redrock Guard | Green uniform, white cross belts |
| `redrock_drummer` | Drummer | Drummer of the Redrock Guard | Green uniform |
| `ww_samuel` | Samuel Vale | Blackwood Foreman | Mining shirt, leather suspenders, pocket watch |
| `ww_lizzie` | Elizabeth Whitmore | Willow Valley Passenger | Torn blue dress, red ribbon, no shoes |
| `de_cole` | Cole | Planner of the Group | Blue-grey shirt, leather vest, dark brown hat |
| `de_benny` | Benny | The Talker | Mustard shirt, suspenders, hat pushed back, NO SHOES |
| `de_abe` | Abe | Big and Quiet | Brown shirt, dark vest, flat hat |
| `de_walt` | Walt | Calm Old Man | Cream shirt, brown vest, wide cream hat, bolo tie |
| `cole` | Cole | Fort Guard | Grey shirt, dark leather vest, gun belt |
| `mine_eng` | Ir. Raka | Blast Engineer | White hard hat with headlamp, reflective yellow-green high-vis vest, shoulder radio, safety boots |
| `mine_geo` | Sari | Geotechnical Engineer | White hard hat, reflective orange high-vis vest, blue-grey field shirt, safety boots |
| `mine_crew` | Budi | Blasting Specialist | Yellow hard hat with ear muffs, reflective red-orange blaster vest, work belt |
| `nw_billionaire` | Billionaire | Owner of the Grand Tourer V12 | Charcoal Italian blazer, light silk shirt, ice blue pocket square, platinum watch |
| `nw_sales` | Nucleon Consultant | Private Showroom Concierge | Modern navy suit, white shirt, blue-silver tie |
| `nw_civ_a` | Petrol Driver | Owner of the Petrol Sedan | Grey-blue bomber jacket, white T-shirt, dark jeans |
| `nw_civ_b` | EV Driver | Owner of the Electric Car | Casual slate jacket, light grey T-shirt, dark chinos |

## Potongan kostum

Dipadukan bebas di pemeran mana pun. Bentuk badan: default, chubby, muscular, female, femaleIdeal, femaleChubby.

Daftar baru di `src/studio/wardrobeParts.ts`.

| Kelompok | Potongan |
| --- | --- |
| Hat | `hat.walt` Cream Cowboy Hat (Walt) · `hat.eli` Brown Cowboy Hat (Eli) · `hat.jack` Tilted Black Cowboy Hat (Jack) · `hat.cole` Dark Wide Hat (Cole) · `hat.clara` Brown Hat with Cream Band (Clara) · `hat.caleb` Dark Brown Wide Hat (Caleb) · `hat.btr_billy` Tilted Worn Hat (Billy Hale) · `hat.btr_cole` Dark Wide Hat (Cole Baker) · `hat.murphy` Low Worker Hat (Murphy) · `hat.don` Light Low Worker Hat (Don) · `hat.ellis` Worn Hat (Ellis) · `hat.lee` Light Worn Hat (Lee) · `hat.de_cole` Dark Brown Hat (Cole, Dead Eye) · `hat.benny` Hat Pushed Back (Benny) · `hat.de_abe` Flat Hat (Abe, Dead Eye) · `hat.de_walt` Wide Cream Hat (Walt, Dead Eye) · `hat.guard` Guard Cap (Thomas) · `hat.guardChief` Head Guard Cap (Jack Morgan) · `hat.kepi` Kepi with Leather Visor · `hat.officer` Officer Hat, Gold Cord & Badge · `hat.fur` Fur Cap with a Ringed Tail · `hat.abe` Crushed Hat (Abe) · `hat.newsboy` Newsboy Cap (Billy) · `hat.bowler` Bowler Hat (Doc) · `hat.undertaker` Wide Flat Hat with Silver Band (Silas) · `hat.tophat` Silk Top Hat (Vance) · `hat.hardhatWhite` White Hard Hat with Headlamp (Ir. Raka) · `hat.hardhatYellow` Yellow Hard Hat with Headlamp (Budi) |
| Extra Hair | `hair.ruthBun` Low Bun (Ruth) · `hair.braid` Back Braid (Clara) · `hair.slick` Slick Center-Parted Hair (Moe) · `hair.rosaBun` Bun with Flower & Feather (Rosa) · `hair.sideburns` Sideburns (Samuel) · `hair.whitmore` Long Loose Hair (Elizabeth) · `hair.homeBun` Low Bun with Loose Strands (Farmer's Wife) · `hair.braids` Two Braids with Ribbons (Bunga) · `hair.executive` Slick Executive Hair (Billionaire) · `hair.casual` Modern Casual Hair |
| Outerwear | `vest` Vest (Trim Color) · `vest.velvet` Velvet Vest & White Shirt with Tie (Vance) · `duster` Open Long Dust Coat (Cole Baker) · `suspenders.work` Leather Suspenders Front & Back (Murphy) · `suspenders.lee` Suspender tipis (Lee) · `suspenders.benny` Suspenders & Buckles (Benny) · `suspenders.abe` Worn Suspenders & Pocket (Abe) · `suspenders.samuel` Brass-Button Suspenders & Cuffs (Samuel) · `apron.ellis` Work Apron (Ellis) · `apron.leather` Saddler's Leather Apron (Hank) · `apron.bar` White Bartender Apron (Moe) · `arms.bare` Bare Forearms, Rolled Cuffs · `suspenders.brown` Brown Suspenders, Crossed at the Back · `crossbelt.white` White Cross Belts & Cartridge Box · `epaulettes.gold` Gold Shoulder Boards · `stripes.sergeant` Sergeant Stripes on the Sleeves · `uniform.guard` Brass-Button Uniform Coat (Thomas) · `uniform.guardChief` Gold-Trimmed Uniform Coat (Jack Morgan) · `coat.hide` Fur-Lined Hide Coat (Hunter) · `coat.doc` Open Coat, White Shirt & Tie (Doc) · `coat.silas` Long Black Duster & Cravat (Silas) · `suit.exec` Suit with Lapels (Billionaire) · `jacket.urban` Zipped Urban Jacket · `vest.hiviz` Reflective High-Vis Vest · `pattern.plaid` Plaid Pattern (Clara) · `pattern.stripe` Blue Striped Shirt (Billy) · `dress.saloon` Full Saloon Dress (Rosa) · `dress.prairie` Long Work Dress with Apron (Farmer's Wife) · `dress.nightgown` Child's Nightgown (Bunga) · `dress.whitmore` Balloon-Sleeve Dress, Pleated Skirt (Elizabeth) |
| Neck | `collar.ruth` Linen Collar & Brooch (Ruth) · `bandana.trim` Bandana (Trim Color) · `bandana.caleb` Blood-Red Bandana (Caleb) · `bandana.rust` Bandana karat (Billy Hale) · `bandana.brown` Brown Bandana (Cole Baker) · `bandana.gold` Yellow Bandana (Eli) · `tie.bolo` Bolo Tie (Walt, Dead Eye) · `tie.bow` Bow Tie (Moe) · `tie.slim` Slim Blue-Silver Tie (Consultant) · `tab.walt` Cream Stand Collar (Walt) · `tab.murphy` Linen Collar (Murphy) |
| Belts & Weapons | `belt.caleb` Brown Belt, Gold Buckle (Caleb) · `belt.btr_billy` Worn Belt (Billy Hale) · `belt.btr_cole` Dark Belt, Steel Buckle (Cole Baker) · `belt.work` Work Belt (Murphy) · `belt.guard` Leather Guard Belt · `belt.gunmetal` Dark Belt, Silver Buckle (Cole) · `belt.western` Cowboy Belt (Walt) · `belt.jack` Black Belt, Chrome Buckle (Jack) · `belt.clara` Brown Belt (Clara) · `belt.samuel` Mining Belt (Samuel) · `belt.navy` Dark Blue Belt (Elizabeth) · `belt.silas` Black Belt, Silver Buckle (Silas) · `belt.vance` Velvet Belt, Gold Buckle (Vance) · `belt.mine` Mining Work Belt · `belt.exec` Suit Belt · `belt.urban` Casual Belt · `belt.de_abe` Brown Belt (Abe, Dead Eye) · `holster.left` Left Holster · `holster.right` Right Holster · `bandolier.jack` Cross-Body Gun Belt (Jack) · `bandolier.cole` Left Cross-Body Gun Belt (Cole) |
| Accessories | `star.sheriff` Large Sheriff Star (Walt) · `star.deputy` Small Deputy Star (Eli) · `star.chief` Head Guard Star (Jack Morgan) · `badge.guard` Brass Badge (Thomas) · `buttons.caleb` Gold Buttons (Caleb) · `pocket.btr_billy` Watch Pocket & Wooden Buttons (Billy Hale) · `saddle.shoulder` Saddle on the Shoulder (Hank) · `bag.news` Newspaper Bag (Billy) · `garters.moe` Red Sleeve Garters (Moe) · `glasses.round` Round Gold Glasses (Doc) · `watch.doc` Straight Watch Chain (Doc) · `watch.vance` Curved Gold Watch Chain (Vance) · `watch.samuel` Pocket Watch Chain (Samuel) · `glasses.safety` Safety Glasses · `earmuffs.mine` Ear Muffs (Budi) · `radio.shoulder` Shoulder Radio · `pocketsquare.exec` Pocket Square & Platinum Watch (Billionaire) |

## Kuda

`b.horse('id', 'Nama', 'bay', x, z, arah)`. Pelana, surai, dan ekor diatur di panel Cast.

Daftar baru di `src/sim/horseCustomization.ts`.

| Bulu | Nama | Kuda siap pakai |
| --- | --- | --- |
| `chestnut` | Chestnut Frontier | Blaze, Copper, Nora's Horse |
| `bay` | Blood Bay | Jack's Horse, Cole's Horse |
| `buckskin` | Mustang Buckskin (Dun) | Dusty |
| `palomino` | Golden Palomino | Benny's Horse |
| `cremello` | Ivory Cremello | Belle |
| `grulla` | Silver Grulla (Dun Stripe) | Mara's Horse |
| `dappleGray` | Dapple Grey | Ghost, Walt's Horse |
| `pintoTobiano` | Tobiano Paint (Chestnut & White) | Dusty (pinto) |
| `pintoPiebald` | Charcoal Piebald (Dark Grey & White) | Shadow |
| `pintoOvero` | Frame Overo (Buckskin & White) | Overo Horse |
| `appaloosaBlanket` | Appaloosa Spotted Blanket | Blanket Appaloosa Horse |
| `appaloosaLeopard` | Leopard Appaloosa | Ranger |
| `strawberryRoan` | Strawberry Roan | Rosie |
| `blueRoan` | Blue Roan | Hank's Horse, Abe's Horse |

## Pose

`b.act('id', detik, 'point', 'serious')`.

Daftar baru di `src/studio/cast.ts`.

| Id | Gerak |
| --- | --- |
| `idle` | Relaxed |
| `wave` | Waving |
| `point` | Pointing |
| `listen` | Listening |
| `cheer` | Celebrating |
| `fold` | Hands in Front |
| `hips` | Hands on Hips |
| `draw` | Ready to Draw |
| `tip` | Touching the Hat |
| `talk` | Explaining |
| `shrug` | Shrugging |
| `handsUp` | Hands Up |
| `hold` | Holding |
| `handshake` | Interactive Handshake |
| `inspect` | Examining a Clue |
| `lantern` | Raising a Lantern |
| `whisper` | Whispering a Secret |
| `shockBack` | Startled |
| `badge` | Showing a Coin or Badge |
| `sneak` | Sneaking (crouched, holding the bag) |
| `aim` | Aiming a Gun (in the saddle: back right) |
| `aimFwd` | Aiming a Gun Forward (from the saddle) |
| `doorPull` | Pulling a Sliding Door (both hands on the edge, body leaning) |
| `eat` | Eating (a bite now and then, chewing) |
| `coin` | Playing with a Coin (toss and catch) |
| `brush` | Brushing a Horse |
| `hoof` | Checking a Horse Leg (crouched, holding a front leg) |
| `feed` | Feeding a Horse (hand at its mouth) |
| `doze` | Lying Down (hands on the stomach, legs stretched) |
| `squat` | Cowboy Squat (arms resting on the knees) |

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
| `judul` | Title Card | A small glass card in the center: title and subtitle. | judul, ket, y, besar |
| `layar` | Title Screen | A plain screen with large text that replaces the 3D picture. | judul, ket, latar, besar |
| `label` | Text Capsule | One short line in a capsule, such as a place name. | isi, x, y, besar, titik, warna |
| `waktu` | Time Caption | Plain words without a box, such as the time of the scene. Fades in and out softly. | isi, x, y, besar |
| `pin` | 3D Callout | A small card with a line to an object, a cast member or a point in the world. It moves along with it. | judul, ket, ke, x, y, z, geserX, geserY, warna |
| `lokasi` | Location Popup | A place name with an icon and a line to one point. While the point is off screen, only the card stays at the edge, on the side where the point is. | judul, ikon, ke, x, y, z, arah, garis, cincin, besar, warna |
| `panel` | Panel data | A large number that counts up, a safe limit, a status and a row of metrics. | judul, tempat, nilai, satuan, ket, batas, ketBatas, status, metrik, y, warna |
| `hitung` | Countdown | A large thin number that drops every second, with a caption capsule above it. | dari, ket, y, warna |
| `caption` | Caption per kata | Dialogue in groups of 3 to 5 words, with a yellow capsule on the word being spoken. Replaces plain subtitles. | y, siapa |

## Efek suara

`b.sfx(detik, 'gunshot', 0.9, 'caleb')`. Derap kuda berbunyi sendiri menurut lajunya.

Daftar baru di `src/sound/library.ts`.

| Id | Nama | Sumber |
| --- | --- | --- |
| `gunshot` | Revolver Shot | rekaman |
| `rifle` | Echoing Shot | rekaman |
| `gunCock` | Revolver Cock | rekaman |
| `horseWhinny` | Horse Whinny | rekaman |
| `snort` | Horse Snort | rekaman |
| `doorSlam` | Door Slam | rekaman |
| `barnDoor` | Barn Door | rekaman |
| `impact` | Impact or Fall | rekaman |
| `trainWhistle` | Steam Train Whistle | sintesis |
| `thunder` | Thunder or Dynamite | sintesis |
| `punch` | Punch | sintesis |
| `chime` | Town Bell | sintesis |
| `bell` | Bel | sintesis |
| `whistle` | Whistle | sintesis |
| `click` | Click | sintesis |
| `tap` | Knock | sintesis |
| `slideWhistle` | Slide Whistle | rekaman |
| `slideWhistleUp` | Slide Whistle Up | rekaman |
| `boing` | Boing | rekaman |
| `splat` | Pie Splat | rekaman |
| `eggSplat` | Egg Splat | rekaman |
| `corkPop` | Cork Pop | rekaman |
| `bubblePop` | Bubble Pop | rekaman |
| `rubberSnap` | Rubber Snap | rekaman |
| `rubberStretch` | Rubber Stretch | rekaman |
| `squeak` | Long Squeak | rekaman |
| `ting` | Sparkle Ting | rekaman |
| `choir` | Heavenly Choir | rekaman |
| `dizzy` | Dizzy Birds | rekaman |
| `drumRoll` | Drum Roll | rekaman |
| `pileUp` | Pile-Up Crash | rekaman |
| `gulp` | Big Gulp | rekaman |
| `kiss` | Kiss | rekaman |
| `slap` | Slap | rekaman |
| `highFive` | High Five | rekaman |
| `bodyThud` | Body Thud | rekaman |
| `bellyFlop` | Belly Flop | rekaman |
| `barsGong` | Jail Bars Gong | rekaman |
| `cageSlam` | Cage Door Slam | rekaman |
| `padlock` | Padlock Click | rekaman |
| `whoosh` | Whoosh | rekaman |
| `henCluck` | Hen Clucking | rekaman |
| `henStartled` | Hen, Startled | rekaman |
| `henAngry` | Hen, Angry | rekaman |

## Rekaman

`b.music(0, 60, 'showdown')` atau `b.ambience(0, 60, 'crickets')`. Berkasnya di `public/audio`.

Daftar baru di `src/sound/library.ts`.

| Id | Nama | Panjang | Isi |
| --- | --- | --- | --- |
| `revolver` | Revolver Shot | 3 dtk | .357 Magnum up close. |
| `rifle` | Rifle Shot | 1.2 dtk | Echoes through the valley. |
| `gun_cock` | Revolver Cock | 0.3 dtk | The hammer is pulled back. |
| `door_slam` | Wooden Door Slam | 4.3 dtk | One slam with room echo. |
| `barn_door` | Barn Door | 36.6 dtk | A heavy wooden door slides and creaks. |
| `neigh_long` | Long Whinny | 8.7 dtk | A restless horse. |
| `neigh` | Whinny | 3.1 dtk | A single whinny. |
| `snort` | Horse Snort | 0.7 dtk | A single snort. |
| `hoof_walk` | Horse Walking | 47.1 dtk | Steps on a trail, loops well. |
| `hoof_trot` | Horse Trotting | 13.9 dtk | Medium hoofbeats, loops well. |
| `hoof_gallop` | Horse Galloping | 13 dtk | Fast hoofbeats on dirt, loops well. |
| `steps_gravel` | Footsteps on Gravel | 1:32 | A person walking. |
| `run_grass` | Running on Grass | 19.9 dtk | A person running through tall grass. |
| `wind_grass` | Prairie Wind | 1:25 | Wind over tall grass. |
| `crickets` | Countryside Night | 4:59 | Crickets. |
| `crowd` | Restaurant Crowd | 2:44 | People talking in a small room. BigSoundBank.com, CC0. |
| `cowboy_sting` | Cowboy Stings | 26.1 dtk | A few short western accents. Kevin MacLeod (incompetech.com), CC BY 4.0: credit him in the video description. |
| `in_the_west` | In The West | 23.1 dtk | A short western theme. Kevin MacLeod (incompetech.com), CC BY 4.0: credit him in the video description. |
| `pale_rider` | Pale Rider | 27.7 dtk | Tense, lonely, short. Kevin MacLeod (incompetech.com), CC BY 4.0: credit him in the video description. |
| `showdown` | Showdown | 1:13 | Tension before a duel. Kevin MacLeod (incompetech.com), CC BY 4.0: credit him in the video description. |
| `western_streets` | Western Streets | 1:36 | A frontier town street, relaxed. Kevin MacLeod (incompetech.com), CC BY 4.0: credit him in the video description. |
| `smoking_gun` | Smoking Gun | 3:08 | A confident western, 88 bpm. Kevin MacLeod (incompetech.com), CC BY 4.0: credit him in the video description. |
| `crossing_the_chasm` | Crossing the Chasm | 3:17 | A grand orchestral build, 100 bpm. Kevin MacLeod (incompetech.com), CC BY 4.0: credit him in the video description. |
| `lost_frontier` | Lost Frontier | 4:25 | Wide and epic. Kevin MacLeod (incompetech.com), CC BY 4.0: credit him in the video description. |
| `slide_whistle` | Slide Whistle Down | 1.7 dtk | A falling whistle for anything that drops. Generated with ElevenLabs on a paid plan. |
| `slide_whistle_up` | Slide Whistle Up | 1.4 dtk | A rising whistle for a jump or a throw. Generated with ElevenLabs on a paid plan. |
| `boing` | Spring Boing | 1 dtk | A short wobbling spring. Generated with ElevenLabs on a paid plan. |
| `pie_splat` | Pie Splat | 1.6 dtk | A thick cream pie lands on a face. Generated with ElevenLabs on a paid plan. |
| `egg_splat` | Egg Splat | 1.8 dtk | A raw egg cracks and splatters. Generated with ElevenLabs on a paid plan. |
| `cork_pop` | Cork Pop | 0.6 dtk | One loud hollow pop. Generated with ElevenLabs on a paid plan. |
| `bubble_pop` | Bubble Pop | 0.2 dtk | A tiny wet pop. Generated with ElevenLabs on a paid plan. |
| `rubber_snap` | Rubber Snap | 1.5 dtk | A thick rubber band snaps back. Generated with ElevenLabs on a paid plan. |
| `rubber_stretch` | Rubber Stretch | 4.6 dtk | Rubber creaks tighter and tighter. Generated with ElevenLabs on a paid plan. |
| `squeak_long` | Long Squeak | 3.7 dtk | Skin slides down smooth metal. Generated with ElevenLabs on a paid plan. |
| `sparkle_ting` | Sparkle Ting | 1.5 dtk | One bright shimmering glint. Generated with ElevenLabs on a paid plan. |
| `choir` | Heavenly Choir | 2.7 dtk | A choir sings one bright chord. Generated with ElevenLabs on a paid plan. |
| `dizzy_birds` | Dizzy Birds | 2.7 dtk | Little birds circle a bumped head. Generated with ElevenLabs on a paid plan. |
| `spinning_top` | Spinning Top | 2 dtk | Whirls up fast, then slows down. Generated with ElevenLabs on a paid plan. |
| `drum_roll` | Snare Drum Roll | 3.5 dtk | Builds up, then stops dead. Generated with ElevenLabs on a paid plan. |
| `pile_up` | Pile-Up Crash | 2.7 dtk | People and pots tumble together. Generated with ElevenLabs on a paid plan. |
| `rubber_chicken` | Rubber Chicken | 2.4 dtk | One long squeaky wheeze. Generated with ElevenLabs on a paid plan. |
| `gulp` | Big Gulp | 1.3 dtk | Something big is swallowed. Generated with ElevenLabs on a paid plan. |
| `lick` | Wet Lick | 0.8 dtk | One big slurp. Generated with ElevenLabs on a paid plan. |
| `kiss` | Kiss Smack | 0.4 dtk | One loud kiss. Generated with ElevenLabs on a paid plan. |
| `slap` | Cheek Slap | 0.2 dtk | One sharp smack. Generated with ElevenLabs on a paid plan. |
| `high_five` | High Five | 1 dtk | Two hands meet. Generated with ElevenLabs on a paid plan. |
| `neck_cracks` | Neck Cracks | 1.6 dtk | Two crunchy joints. Generated with ElevenLabs on a paid plan. |
| `stomach_growl` | Stomach Growl | 4.4 dtk | A long hungry rumble. Generated with ElevenLabs on a paid plan. |
| `snore` | Old Man Snoring | 3.8 dtk | A rattling breath in, a whistle out. Generated with ElevenLabs on a paid plan. |
| `whistling` | Innocent Whistling | 4.8 dtk | People whistle as if nothing happened. Generated with ElevenLabs on a paid plan. |
| `munching` | Corn Munching | 5 dtk | Fast crunchy chewing, loops well. Generated with ElevenLabs on a paid plan. |
| `body_thud` | Body Thud on Wood | 0.5 dtk | A heavy fall on planks. Generated with ElevenLabs on a paid plan. |
| `belly_flop` | Belly Flop | 1.2 dtk | A body lands flat on dry dirt. Generated with ElevenLabs on a paid plan. |
| `boot_scrapes` | Boot Scrapes | 3.6 dtk | Soles scrape on a door mat. Generated with ElevenLabs on a paid plan. |
| `crowd_stomp` | Crowd Stomp | 1.3 dtk | Everyone steps at once. Generated with ElevenLabs on a paid plan. |
| `crowd_gasp` | Crowd Gasp | 1.7 dtk | A small crowd gasps together. Generated with ElevenLabs on a paid plan. |
| `mob_running` | Angry Mob Running | 10 dtk | Shouts and fast steps on dirt, loops well. Generated with ElevenLabs on a paid plan. |
| `gasp` | Man Gasping | 0.8 dtk | One sharp frightened breath in. Generated with ElevenLabs on a paid plan. |
| `scared_breathing` | Scared Breathing | 8 dtk | Shaky breaths through the nose, loops well. Generated with ElevenLabs on a paid plan. |
| `scared_breathing_slow` | Scared Breathing, Slow | 7.7 dtk | Longer trembling breaths, held in. Generated with ElevenLabs on a paid plan. |
| `boots_bridge` | Boots on a Wooden Bridge | 10.3 dtk | Slow heavy steps on hollow planks. Generated with ElevenLabs on a paid plan. |
| `heels_snap` | Boot Heels Snap | 0.4 dtk | A soldier snaps to attention. Generated with ElevenLabs on a paid plan. |
| `boot_stomp` | Boot Stomp on a Plank | 1.3 dtk | One hard stomp, the plank rattles. Generated with ElevenLabs on a paid plan. |
| `coat_pocket` | Coat Pocket | 1.6 dtk | A gloved hand digs in a wool pocket. Generated with ElevenLabs on a paid plan. |
| `child_coughs` | Child Coughing | 2.4 dtk | Three weak coughs in a quiet room. Generated with ElevenLabs on a paid plan. |
| `child_cough_tired` | Child Coughing, Tired | 4 dtk | Two small coughs and a shaky breath. Generated with ElevenLabs on a paid plan. |
| `man_panting` | Man Panting | 14.4 dtk | Out of breath after a run, loops well. Generated with ElevenLabs on a paid plan. |
| `sleeper_snort` | Sleeper Snorting | 3.4 dtk | A big man snorts, half awake, and sinks back. Generated with ElevenLabs on a paid plan. |
| `run_wood_bridge` | Running on a Wooden Bridge | 7.7 dtk | One man in boots, fast steps on hollow planks. Generated with ElevenLabs on a paid plan. |
| `market` | Market Crowd | 28 dtk | A friendly open-air market, loops well. Generated with ElevenLabs on a paid plan. |
| `river_falls` | River and Waterfall | 30 dtk | A wide river with a big fall behind it, loops well. Generated with ElevenLabs on a paid plan. |
| `wind_gust` | Wind Gust | 3 dtk | One gust rises, whistles past and is gone. Generated with ElevenLabs on a paid plan. |
| `fort_evening` | Fort at Evening | 30 dtk | A quiet army yard, far voices, light wind, loops well. Generated with ElevenLabs on a paid plan. |
| `stove_fire` | Stove Fire | 30 dtk | A small fire crackles inside an iron stove, loops well. Generated with ElevenLabs on a paid plan. |
| `hen_cluck` | Hen Clucking | 3.8 dtk | Three soft curious clucks. Generated with ElevenLabs on a paid plan. |
| `hen_startled` | Hen, Startled | 1.4 dtk | One sudden squawk. Generated with ElevenLabs on a paid plan. |
| `hen_angry` | Hen, Angry | 2.4 dtk | A burst of squawks and wing flaps. Generated with ElevenLabs on a paid plan. |
| `hen_attack` | Hen, Attacking | 5.9 dtk | Rapid screeching and flapping. Generated with ElevenLabs on a paid plan. |
| `hen_burp` | Hen Burp | 0.8 dtk | A tiny cartoon burp. Generated with ElevenLabs on a paid plan. |
| `hen_sigh` | Hen Sigh | 2.3 dtk | A long relieved breath with a soft cluck. Generated with ElevenLabs on a paid plan. |
| `horse_raspberry` | Horse Raspberry | 1.8 dtk | A loud wet blow through the lips. Generated with ElevenLabs on a paid plan. |
| `bars_gong` | Jail Bars Gong | 2.6 dtk | A body slams into thick iron bars. Generated with ElevenLabs on a paid plan. |
| `bars_rattle` | Jail Bars Rattle | 2.8 dtk | Cage bars shaken by hand. Generated with ElevenLabs on a paid plan. |
| `cage_slam` | Cage Door Slam | 1.6 dtk | An iron cage door shuts hard. Generated with ElevenLabs on a paid plan. |
| `gate_creak` | Iron Gate Creak | 5 dtk | A rusty gate swings open. Generated with ElevenLabs on a paid plan. |
| `gate_kick` | Gate Kick | 1.6 dtk | A boot kicks an iron gate open. Generated with ElevenLabs on a paid plan. |
| `padlock` | Padlock Click | 1.2 dtk | An old padlock springs open. Generated with ElevenLabs on a paid plan. |
| `key_rattle` | Key Rattling in a Box | 1.9 dtk | A small key shaken inside wood. Generated with ElevenLabs on a paid plan. |
| `steam_hiss` | Steam Hiss | 3 dtk | A kettle lets off steam. Generated with ElevenLabs on a paid plan. |
| `whoosh` | Fast Whoosh | 1.2 dtk | A heavy thing flies past. Generated with ElevenLabs on a paid plan. |
| `plank_creak` | Plank Creak | 3.9 dtk | An old plank bends under a man. Generated with ElevenLabs on a paid plan. |
| `plank_creak_long` | Plank Creak, Long | 4.5 dtk | Slow groaning wood that ends in cracks. Generated with ElevenLabs on a paid plan. |
| `rope_strain` | Rope Strain | 2.8 dtk | A thick rope pulls tight. Generated with ElevenLabs on a paid plan. |
| `rope_creaks` | Rope Creaks | 3.1 dtk | Twisted fibers creak under a load. Generated with ElevenLabs on a paid plan. |
| `rope_slip` | Rope Slipping | 2.8 dtk | A thin rope slides through a knot. Generated with ElevenLabs on a paid plan. |
| `knot_picking` | Knot Picking | 3.9 dtk | Fingernails tug at a tight knot. Generated with ElevenLabs on a paid plan. |
| `knot_tugs` | Knot Tugs | 5.1 dtk | Short dry pulls on a knot. Generated with ElevenLabs on a paid plan. |
| `coin_flick` | Coin Flick | 3.4 dtk | A silver coin rings as it spins in the air. Generated with ElevenLabs on a paid plan. |
| `coin_catch` | Coin Catch | 0.6 dtk | A coin lands in a glove. Generated with ElevenLabs on a paid plan. |
| `coin_turning` | Coin Turning | 3.7 dtk | A coin rolls between gloved fingers. Generated with ElevenLabs on a paid plan. |
| `coin_set_down` | Coin Set Down | 0.8 dtk | A silver coin is laid on a thick table. Generated with ElevenLabs on a paid plan. |
| `coin_slide` | Coin Sliding on Wood | 3 dtk | Pushed slowly over a table top. Generated with ElevenLabs on a paid plan. |
| `coin_spin` | Coin Spinning on the Floor | 6.7 dtk | Drops on planks, rings and spins itself flat. Generated with ElevenLabs on a paid plan. |
| `bottles_clink` | Hanging Bottles Clinking | 4.9 dtk | Small glass bottles swing against each other. Generated with ElevenLabs on a paid plan. |
| `bottle_peg` | Bottle off a Peg | 3 dtk | Lifted very carefully, one tiny clink. Generated with ElevenLabs on a paid plan. |
| `glass_taps` | Glass Taps and One Drop | 2.6 dtk | Two taps on a bottle, then a drop in a spoon. Generated with ElevenLabs on a paid plan. |
| `pen_scratch` | Nib Pen Writing | 10.7 dtk | A steel nib scratches on thick paper. Generated with ElevenLabs on a paid plan. |
| `door_creak_slow` | Door Creak, Slow | 7.7 dtk | A plank door is opened as quietly as it can be. Generated with ElevenLabs on a paid plan. |
| `cabin_door` | Cabin Door | 5.5 dtk | The latch lifts and a small wooden door swings. Generated with ElevenLabs on a paid plan. |
| `door_latch` | Door Latch | 1.2 dtk | An iron latch drops into place. Generated with ElevenLabs on a paid plan. |
| `chair_falls` | Chair Falling Over | 2.2 dtk | A wooden chair tips back and bangs down. Generated with ElevenLabs on a paid plan. |
| `alarm_bell` | Alarm Bell | 9.3 dtk | An iron bell rung by hand, fast and urgent. Generated with ElevenLabs on a paid plan. |
| `rifles_cocked` | Rifles Cocked | 1.9 dtk | Two old rifles come up and are cocked. Generated with ElevenLabs on a paid plan. |
| `rifle_cocked` | Rifle Cocked | 1.7 dtk | One heavy metallic clack. Generated with ElevenLabs on a paid plan. |
| `lantern_squeak` | Lantern Squeak | 10.7 dtk | A wire handle squeaks with every step. Generated with ElevenLabs on a paid plan. |
| `field_drum` | Field Drum Hits | 10.4 dtk | Four slow strokes on an old army drum. Generated with ElevenLabs on a paid plan. |
| `market_morning` | Market Morning | 48 dtk | A cheerful frontier market waking up. Generated with ElevenLabs on a paid plan. |
| `sneaky_plan` | Sneaky Plan | 1:30 | Tiptoeing mischief, light and curious. Generated with ElevenLabs on a paid plan. |
| `rubber_tension` | Rubber Tension | 40 dtk | A comic pull that keeps getting tighter. Generated with ElevenLabs on a paid plan. |
| `silly_romance` | Silly Romance | 32 dtk | Love at first sight, with a wink. Generated with ElevenLabs on a paid plan. |
| `egg_battle` | Egg Battle | 45 dtk | A playful fight, quick and bouncy. Generated with ElevenLabs on a paid plan. |
| `freedom_parade` | Freedom Parade | 55 dtk | A proud, happy march. Generated with ElevenLabs on a paid plan. |
| `angry_mob` | Angry Mob | 30 dtk | Heavy steps coming closer. Generated with ElevenLabs on a paid plan. |
| `wild_chase` | Wild Chase | 1:15 | A breathless cartoon chase. Generated with ElevenLabs on a paid plan. |
| `cozy_relief` | Cozy Relief | 45 dtk | Safe at last, soft and warm. Generated with ElevenLabs on a paid plan. |
| `dawn_dread` | Dawn Dread | 57.5 dtk | A low drone with a slow uneasy pulse, ends on one held note. Generated with ElevenLabs on a paid plan. |
| `bedside_lullaby` | Bedside Lullaby | 29.2 dtk | A slow sad piano, a cello joins underneath. Generated with ElevenLabs on a paid plan. |
| `night_sneak` | Night Sneak | 24.1 dtk | Low plucked bass on tiptoe, long silences. Generated with ElevenLabs on a paid plan. |
| `dice_throw` | Dice Shaken and Thrown | 7 dtk | Two bone dice in cupped hands, then on a plank, two takes. Generated with ElevenLabs on a paid plan. |
| `skid_wood` | Boots Skidding on Planks | 2.5 dtk | A runner brakes hard on a sandy wooden bridge. Generated with ElevenLabs on a paid plan. |
| `run_dirt` | Sprint on Dirt | 6 dtk | One man in boots, about five steps a second. Generated with ElevenLabs on a paid plan. |
| `sneak_sand` | Sneaking on Sand | 18.1 dtk | Slow careful steps on sand and fine gravel, two takes. Generated with ElevenLabs on a paid plan. |
| `slipper_steps` | Slipper Steps | 7 dtk | Soft slow steps on old floor boards. Generated with ElevenLabs on a paid plan. |
| `knees_drop` | Dropping to the Knees | 4 dtk | Both knees hit a wooden floor, two takes. Generated with ElevenLabs on a paid plan. |
| `held_tears` | Holding Back Tears | 12 dtk | A man breathes shakily, sniffs and swallows, two takes. Generated with ElevenLabs on a paid plan. |
| `men_laughing` | Men Laughing by a Fire | 24 dtk | Low chuckles and murmurs from a distance, no words. Generated with ElevenLabs on a paid plan. |
| `nicker` | Soft Nicker | 6 dtk | A calm horse answers a gentle hand, two takes. Generated with ElevenLabs on a paid plan. |
| `door_knocks` | Three Knocks | 3 dtk | Knuckles on a heavy plank door, heard from inside. Generated with ElevenLabs on a paid plan. |
| `desk_slam` | Palm on a Desk | 3 dtk | A flat hand slams a heavy desk, things on it rattle. Generated with ElevenLabs on a paid plan. |
| `stone_on_barrel` | Pebble on a Barrel | 4 dtk | A thrown pebble hits an empty barrel and rolls away. Generated with ElevenLabs on a paid plan. |
| `struggle_plank` | Struggle on a Plank | 8 dtk | Boots scrape and stumble on a board that gives and creaks. Generated with ElevenLabs on a paid plan. |
| `above_clouds` | Wind above the Clouds | 25 dtk | Wide high air with slow swells, no ground sounds. Generated with ElevenLabs on a paid plan. |
| `campfire` | Campfire at Night | 22 dtk | Small fire outdoors, soft pops, loops well. Generated with ElevenLabs on a paid plan. |
| `storeroom_night` | Dark Storeroom | 24 dtk | Wind against plank walls and ticking wood, loops well. Generated with ElevenLabs on a paid plan. |
| `bridge_wind` | Wind in a Steel Bridge | 26 dtk | Low hollow moaning high above a river, loops well. Generated with ElevenLabs on a paid plan. |
| `gust_long` | Gust into a Room | 5 dtk | A gust builds up for two seconds and dies down. Generated with ElevenLabs on a paid plan. |
| `bridge_chase` | Bridge Chase | 14.6 dtk | Galloping low strings and drums, no pause to breathe. Generated with ElevenLabs on a paid plan. |
| `begging_cello` | Begging Cello | 46 dtk | One close cello, broken phrases with long silences. Generated with ElevenLabs on a paid plan. |
| `bedside_guitar` | Bedside Guitar | 44 dtk | A slow lullaby on nylon strings, ends on one long chord. Generated with ElevenLabs on a paid plan. |
| `stealth_heartbeat` | Stealth Heartbeat | 1:18 | A low drone and a muffled slow heartbeat, never lets go. Generated with ElevenLabs on a paid plan. |
| `night_road` | Night Road | 1:00 | Sad and always moving on: plucked bass alone, then a cello, then full strings, one warm last chord. 75 bpm. Generated with ElevenLabs on a paid plan. |
| `low_strings_surrounded` | Surrounded | 54 dtk | Heavy low strings, a lonely cello joins after half a minute. Generated with ElevenLabs on a paid plan. |

## Musik penanda

Musik buatan mesin untuk mengira tempo. Diam begitu scene punya musik sungguhan.

Daftar baru di `src/sound/library.ts`.

| Id | Nama | Tempo |
| --- | --- | --- |
| `frontier` | Frontier, calm | 84 bpm |
| `ranch` | Ranch, warm | 96 bpm |
| `chase` | Chase | 144 bpm |
| `mystery` | Mystery | 72 bpm |
| `saloon` | Saloon, ceria | 112 bpm |
| `mine` | Mine, tense | 66 bpm |
| `climax` | Climax | 152 bpm |
| `epilogue` | Ending | 78 bpm |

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
| `Popup` | `src/studio/ui/Popup.tsx` | Menu, dropdown, dan panel kecil. Tidak pernah ketutupan panel lain, menutup saat klik di luar atau Esc. `Dropdown` untuk tombolnya, `Menu` untuk daftarnya. |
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
| `tree` | `src/sim/props.ts` | Pohon di kode map. Jenisnya mengikuti tempatnya (`kit.flora`), batangnya padat. |
| `bush` | `src/sim/props.ts` | Semak di kode map, hijau atau kering. |
| `saguaro` | `src/sim/props.ts` | Kaktus saguaro berusuk, 0 sampai 3 lengan. |
| `hedgeRow` | `src/sim/props.ts` | Pagar tanaman yang dipangkas, sepanjang berapa pun, dengan dinding padatnya. |
| `timber` | `src/sim/props.ts` | Kayu gelondong rebah: tumpukan kayu, tempat duduk api unggun, batang tumbang. |
| `sideWalls` | `src/sim/facade.ts` | Dinding samping dan belakang sebuah bangunan kotak: jendela tiap lantai, pintu servis, dan talang. |
| `flatRoof` | `src/sim/facade.ts` | Atap datar bertepi dengan tutup batu, palka, pipa angin, dan cerobong. |
| `cornice` | `src/sim/facade.ts` | Lis atap bertopang siku di muka gedung. |
| `chimney` | `src/sim/facade.ts` | Cerobong bata atau batu bertingkat dengan pipa tanah liat. |
| `produce` | `src/sim/props.ts` | Peti buah atau sayur di lapak pasar. |
| `rockShell` | `src/sim/props.ts` | Menyelimuti bangunan kotak dengan bongkah batu sampai tampak seperti singkapan tebing, mulutnya tetap terbuka. |
| `rubble` | `src/sim/props.ts` | Gundukan batu pecah atau bijih. |
| `addNature` | `src/sim/grove.ts` | Menggambar semua tumbuhan dan batu yang dicatat `Kit` di sebuah map. |
| `layRocks` | `src/assets/rocks.ts` | Menggambar ribuan batu bertekstur foto: kerikil, bongkah, sampai tebing, dengan tiga tingkat rinci. Dicatat lewat `kit.rock`. |
| `cliff` | `src/assets/cliff.ts` | Menjadikan bahan sebuah lereng batu sungguhan: foto batu dari tiga arah di yang curam, salju di yang landai. Bentuk medannya tetap. |
| `addPeaks` | `src/sim/ranges.ts` | Pegunungan di cakrawala dari daftar puncak (`kit.peak`). |
| `plantForest` | `src/assets/plants.ts` | Menggambar ribuan pohon: model rinci di dekat, gambar 64 arah di jauh, bergoyang ditiup angin menurut jam film. |
| `settlePlants` | `src/sim/grove.ts` | Menyesuaikan besar pohon dengan ruang di sekitarnya: dinding, jalur kereta, dan tebing. |
| `cloudDeck` | `src/assets/clouds.ts` | Lautan awan bervolume yang bisa ditembus kamera: terlihat dari atas, di dalam, dan dari bawah, disinari matahari, bergeser pelan. |
| `puffCloud` | `src/assets/puffs.ts` | Asap, debu, dan serpihan dari jadwal, sama setiap diputar. |
| `Human` | `src/sim/acting/human.ts` | Akting untuk pemeran mana pun: pose berantai tanpa patah, tangan berjari yang memegang benda bergerak, langkah kaki, topi, dan tatapan yang sampai ke sasarannya. Badannya sungguhan (sendi berbatas, lengan di luar kepala dan benda padat). `elastic` = badan karet kartun yang bisa meregang. Waktu dalam frame. |
| `clearArm` | `src/sim/acting/anatomy.ts` | Batas badan: sudut sendi (`JOINT`), lengan yang selalu lewat di luar kepala, badan, dan benda padat (`solidBox`, `solidRod`), dan seberapa dalam satu ruas menembus (`depth`). |
| `HAND_SHAPES` | `src/sim/acting/handshapes.ts` | Lima belas bentuk tangan berjari: santai, buka, rata, kepal, longgar, cengkeram, genggam, cubit, apit, tunjukkan, tunjuk, kelingking, berjanji, cakar, kait. Dipakai lewat `Human.hand`. |
| `findGrip` | `src/sim/acting/grip.ts` | Mencari sudut pergelangan dan siku untuk satu pegangan yang arah jarinya wajar dan tidak gampang terbalik. Dipakai waktu menulis akting. |
| `HandModel` | `src/assets/hand.ts` | Tangan berjari bergaris tinta dengan kuku, dan letak ujung jempol serta telunjuknya (`fingertips`). |
| `Drape` | `src/studio/drape.ts` | Rok panjang yang jatuh mengikuti kedua kaki: berjalan, duduk, berlutut, berbaring. |
| `characterMaterial` | `src/sim/toon.ts` | Bahan kulit, rambut, dan bulu kuda: shader fisika yang sama dengan bajunya, dengan warna kulit yang tetap terbaca di bayangan. Terang sisi gelapnya diatur look (`charFill`). |
| `storehouse` | `src/assets/storehouse.ts` | Gudang obat benteng, lengkap luar dalam: rak botol, botol berkalung yang bisa berayun satu per satu, meja, kursi, pintu, dan lonceng bertali. |
| `farmhouseRoom` | `src/assets/farmhouse.ts` | Kamar di rumah petani bunga: tempat tidur berselimut, tungku, meja lampu, bunga yang bisa layu dan gugur, pintu, tirai. |
| `antlerLamp` | `src/assets/camp.ts` | Kemah pemburu: lampu bergagang tanduk, kulit binatang yang dijemur di bingkai (`hideFrame`), alas tidur bulu (`furBed`), periuk di kaki tiga (`potTripod`), daging yang digantung (`meatLine`), tumpukan kayu (`firewood`), dan kayu yang sedang diraut (`whittledStick`). |
| `logWall` | `src/assets/planks.ts` | Pertukangan kayu: dinding balok dengan bukaan, lantai papan, kusen, dan daun pintu (`plankDoor`). |
| `swarm` | `src/assets/swarm.ts` | Satu benda digambar ratusan kali dalam satu panggilan gambar: botol di rak, lilin, anak panah. |
| `stand` | `src/sim/acting/idle.ts` | Orang yang berdiri dan benar-benar hidup: berat badan pindah kaki, melirik, wajah dan jari berubah, tidak pernah serempak dengan sebelahnya. Di berkas yang sama: seberapa cepat dan dalam seseorang bernapas (`breathe`). |
| `swell` | `src/sim/acting/chest.ts` | Napas orang: hanya mesh dadanya yang mengembang dan mengempis, badannya diam. Kurva napasnya (`lungs`) sama untuk semua orang, juga yang tidur di bawah selimut (`Human.breath`). |
| `fallLimp` | `src/sim/acting/limp.ts` | Orang yang terlempar lalu jatuh lemas memakai ragdoll aplikasi, tergeletak, dan bangun lagi. Kepala, wajah, dan tangannya tetap bisa ditulis di atasnya. |
| `crumple` | `src/sim/acting/floorwork.ts` | Gerak di lantai: pingsan sampai tergeletak (`crumple`), sikap tergeletak yang selalu sama persis untuk menyamakan dua gambar (`sprawled`, `lieStill`), tersungkur sambil berlari (`tripDown`), bangun sambil batuk (`riseUp`), dan bahan membuat gerak lantai lain dari sikap kunci (`floorwork`). |
| `sit` | `src/sim/acting/postures.ts` | Duduk di kursi setinggi berapa pun. Di berkas yang sama: berlutut (`kneel`), berbaring (`lie`), dan duduk dengan kaki di atas meja (`legsUp`). |
| `travel` | `src/sim/acting/travel.ts` | Berjalan, berlari, mengendap, dan jongkok dengan animasi prosedural Playtest di film akting: menyusuri jalurnya, menekuk di tikungan, mengerem, dan berputar ke hadap yang diminta. Gaya tiap tokoh ditulis di atasnya (`speed`, `stance`, `sway`, `swing`, `low`), dan `corner` membuat pelari melambat sebelum tikungan tajam. `wayTime` menghitung lamanya, untuk mengatur siapa berangkat kapan. |
| `WayPath` | `src/sim/acting/wayPath.ts` | Jalur di atas tanah yang diukur dari pangkalnya: setapak, birai, lantai gua yang luas. Letak orang, kamera, dan benda ditulis sebagai jarak, samping, dan tinggi. |
| `TubePath` | `src/sim/acting/tubePath.ts` | Jalur di dalam lorong gua: jarak dari mulutnya, ke kiri, ke atas, dan titik di dindingnya (`wall`), jadi tangan dan bahu orang kena batu yang benar-benar ada. |
| `doing` | `src/sim/acting/doing.ts` | Akting ditulis seperti kalimat: jalan, ketuk, buka pintu, bicara, berlutut, lempar. Tiap gerakan menunggu yang sebelumnya selesai, jadi tidak ada frame yang dihitung tangan. Momennya dinamai dengan `mark`. |
| `MOVES` | `src/sim/acting/moveList.ts` | Daftar gerakan aplikasi: tiap gerakan, bendanya, variasinya, dan cara memanggilnya. Yang dipakai tiap scene tercatat sendiri di `GERAKAN.md` di folder scenenya. |
| `Door` | `src/sim/acting/doors.ts` | Pintu berengsel yang dibuka dan ditutup orang lewat gagangnya: mendorong dan masuk, menarik dan keluar, menutupnya di belakang punggung, sambil berjalan keluar, atau menghadap pintu. |
| `kneelDown` | `src/sim/acting/actions.ts` | Gerakan yang berpusat ke bendanya: berlutut satu kaki dulu, bangun, memungut, melempar jauh, mengetuk, mendorong orang, mendorong sambil berlari (`ram`), menyambar benda dari meja (`snatch`), terdorong, limbung di tepi, melangkahi palang, melompat turun, menautkan tangan di depan perut, selangkah mundur, duduk, dan menurunkan kaki dari meja. |
| `passOver` | `src/sim/acting/care.ts` | Dua orang dan satu benda: menyerahkan lampu dari tangan ke tangan, menyuapkan minum ke orang yang berbaring (`giveDrink`), menyentuh pipi atau leher orang lain dengan ujung jari (`touchGently`), menutup mulut sendiri (`coverMouth`). Juga orang yang berjalan dalam gelap: meraba dinding (`feelWall`), bahunya kena batu (`graze`), keningnya terbentur (`conk`). |
| `whittle` | `src/sim/acting/handiwork.ts` | Pekerjaan tangan orang yang duduk sendirian: meraut kayu dengan pisau. Kembaliannya letak kayu, letak pisau, dan frame tiap sayatannya. |
| `before` | `src/sim/acting/moves.ts` | Sasaran tatapan di depan badan orang itu sendiri: melihat ke tangannya, ke dadanya, atau ke yang sedang ia pegang. |
| `turnOnSpot` | `src/sim/acting/turning.ts` | Berputar di tempat dengan langkah orang: kaki dalam membuka, kaki luar menyusul, dan pinggulnya tetap setinggi berdiri. Dipakai `travel` waktu jalurnya kosong dan `doing(...).face(...)`. |
| `bodily` | `src/sim/acting/bodily.ts` | Bahan membuat gerakan badan baru dari beberapa sikap kunci: pinggul, punggung, dan letak kedua telapak. Lutut, tumit, dan perpindahan beratnya dihitung. |
| `balance` | `src/sim/acting/balance.ts` | Aturan keseimbangan orang yang berjalan dan berlari: badannya berangkat lebih dulu daripada kakinya, dan berhenti tegak tepat di atas kedua telapaknya. |
| `BodyTake` | `src/sim/acting/take.ts` | Rekaman gerak seluruh badan untuk pemeran film, dipasang dengan `Human.perform`. Tatapan, wajah, dan tangan tetap ditulis di atasnya. |
| `single` | `src/sim/acting/framing.ts` | Membingkai seperti film: sebut ukuran gambar dan sudutnya, letak kameranya dihitung dari pemainnya. Di berkas yang sama: lewat bahu (`over`), berdua (`two`), dan tinggi mata (`eyeLevel`). |
| `orbit` | `src/sim/acting/rail.ts` | Kamera yang mengitari orang. Di berkas yang sama: nilai (`rail`) dan titik (`path`) yang meluncur mulus lewat beberapa kunci. |
| `Dangle` | `src/sim/acting/dangle.ts` | Yang menggantung dan berayun sendiri dengan gravitasi dan angin: tali di antara dua titik, liontin, lentera, lonceng. |
| `Lever` | `src/sim/acting/platform.ts` | Papan pengungkit yang miring dan melentur bersama orang di atasnya: jungkat-jungkit, papan loncat. |
| `HangRope` | `src/studio/acting/ropes.ts` | Tali yang terikat ke orang: tali gantungan dengan jeratnya, ikatan pergelangan yang bisa dilonggarkan (`WristBonds`), benda bertali dari paku, ke tangan, sampai ke leher (`Pendant`), gerakan mengalungkannya (`putOn`), lilitan pengikat kayu (`lashing`), bekas tali yang memerah di leher (`ropeBurn`), dan menyentak benda dari kalungnya sampai talinya putus (`snapCord`). |
| `RopeMesh` | `src/assets/rope.ts` | Tali pilin tiga untai yang bentuknya bisa berubah tiap frame, lilitan (`wrap`), dan simpul gantungan (`nooseKnot`). |
| `salute` | `src/studio/acting/drill.ts` | Tentara: hormat, istirahat bersenjata (`orderArms`), senapan di bahu (`shoulderArms`), membidik (`aimRifle`), membawa lentera (`carryLantern`), mengisi senapan (`reload`), dan penabuh tambur (`drummer`). |
| `Stage` | `src/studio/acting/stage.ts` | Panggung film akting: pemain, warga, benda, benda padat (`solids`), ucapan, bunyi, langkah kaki (`footsteps`), dan percikan satu scene, lalu menggambarnya. Film cukup menulis cerita, pose, kamera, dan penempatan. |
| `Lamps` | `src/studio/acting/lamps.ts` | Lampu film satu panggung: lentera, lampu minyak, api yang berkedip (`flicker`), cahaya bulan lewat jendela beserta bayangan jerujinya (`beam`), dan cahaya lembut dari arah lensa (`fill`). |
| `HandLamp` | `src/studio/acting/handLamp.ts` | Satu lampu bergagang untuk seluruh adegan: berdiri di lantai, digenggam, disodorkan, pindah tangan, dan berayun mengikuti langkah pembawanya. Letak apinya (`flame`) untuk `Lamps.glow`, lengan pembawanya `lampArm`. |
| `HomeSet` | `src/studio/acting/homeSet.ts` | Rumah petani sebagai tempat bermain: pintu yang bisa dibuka orang, selimut yang ikut napas, tirai, bunga yang gugur, dan pagi yang masuk lewat celah pintu (`dawn`, `sun`). |
| `fineCave` | `src/studio/acting/caveSet.ts` | Batu gua di dekat kamera film digambar ulang lebih halus di tempat dan dengan bentuk yang sama, tanpa mengubah petanya. Batu yang menggantung rendah untuk satu adegan juga di sini. |
| `lightCave` | `src/sim/caveLight.ts` | Cahaya di dalam gua: sampai delapan lampu menerangi batunya, orang membuat bayangan di dinding, dan terang siang dari mulutnya bisa diatur. Dipakai lewat `Lamps` (`cave`). |
| `thicket` | `src/studio/acting/thicket.ts` | Hutan yang lebih rapat di sepanjang jalur film, hanya selama panggungnya terbuka: pohon, semak, dan alang-alang di kedua sisinya, jalurnya tetap lapang. |
| `actingScene` | `src/studio/acting/scene.ts` | Panggung akting jadi scene Studio: pemeran, suara, dan satu kamera per gambar panjang. |
| `Crowd` | `src/studio/acting/crowd.ts` | Warga di latar yang sibuk sepanjang film dan menoleh kalau ada bunyi keras. |
| `juggler` | `src/studio/acting/activities.ts` | Satu dari 25 kesibukan warga siap pakai, lengkap dengan orang, benda, dan wajahnya: sulap, banjo, dansa, balon, sapu, gosip, simpai, tangga, tong, egrang, lompat tali, kejar ayam, dan lainnya. |
| `Fairground` | `src/assets/fairground.ts` | Pasar di sekitar panggung: lapak, bendera, jemuran, tiang, labu, dan burung yang berputar. |
| `Dialog` | `src/sim/acting/dialog.ts` | Ucapan film kartun dari rekaman: mulut mengikuti kata, dan akting bisa ditaruh tepat di satu kata (`say`, `on`, `queue`). |
| `Things` | `src/sim/acting/things.ts` | Benda lepas, benda yang menempel di kepala atau lensa, karet, dan tali lompat. Benda yang berpindah tangan, satu benda untuk seluruh film, lewat `handover`. |
| `betweenHands` | `src/sim/acting/moves.ts` | Benda yang dipegang dua tangan. Di berkas yang sama: `grip`, `lasso`, `arc`, `munch`, `snore`, dan badan netral `flat`. |
| `run` | `src/sim/acting/run.ts` | Lari menyusuri jalur. Di berkas yang sama: laju bertahap `pacer`, kaki berputar di tempat `wheel`, dan langkah mengancam `creep`. |
| `waterEntry` | `src/assets/waterEntry.ts` | Percikan air saat kaki masuk sungai, termasuk gelombang permukaan dan tetesan. |
| `liftOff` | `src/sim/acting/escape.ts` | Mengangkat jerat dari leher sendiri dengan dua tangan atau satu (`only`): dilonggarkan, lewat kepala, ditahan, lalu dilepas. Lingkaran kosongnya terkulai ke arah `drape`, misalnya ke hilir. |
| `sawRope` | `src/sim/acting/escape.ts` | Menggergaji tali dengan pisau, urat demi urat, berhenti di tengah kalau diganggu. Talinya digambar `ropeCut`, pisaunya `beltKnife`. |
| `leapAside` | `src/sim/acting/flee.ts` | Meloncat minggir dari yang datang. Di berkas yang sama: terhantam dari belakang (`slammed`), membekap (`muffle`), dan menggigit tangan yang membekap (`biteFree`). |
| `FreeBody` | `src/sim/acting/freebody.ts` | Badan yang tidak bertumpu di lantai: tergantung, jatuh, masuk air, tenggelam, berenang, hanyut, tersentak tali, menyambar batu (`ease`). Yang ditulis tujuan ototnya, sisanya dikerjakan berat, air, dan tali. Hasilnya `BodyTake`. |
| `climb` | `src/sim/acting/swim.ts` | Sikap orang di dalam air untuk `FreeBody`: berenang ke atas, gaya bebas (`crawl`), menyeberangi arus (`across`), menukik (`plunge`), menginjak air (`tread`), terguling dibawa arus (`bowled`), terbentang di ujung tali (`streamer`), melayang (`adrift`), menendang di ujung tali (`thrash`), menarik badan di tali (`hauling`), dan sentakan arusnya (`gusts`). |
| `RopeRun` | `src/sim/acting/ropeRun.ts` | Tali panjang yang hidup sendiri: jatuh bersama orangnya, mengambang di arus, digulung, tersangkut di batu, ditarik. Titik mana pun bisa ditempelkan ke tangan atau benda, dan apungnya boleh beda di sepanjang talinya. |
| `Noose` | `src/studio/acting/noose.ts` | Jerat di leher dengan tali yang jalannya bebas. Simpulnya berputar ke arah tarikannya, kepalan boleh ada di dalamnya, lingkarannya ikut tangan yang memegangnya (`held`), dan bisa diangkat lewat kepala (`liftOff`). |
| `coiled` | `src/studio/acting/coiled.ts` | Tali yang dililitkan di lengan bawah atau di telapak, bertambah selagi digulung dan bisa meluncur keluar lewat jarinya. |
| `ropeCut` | `src/assets/ropeCut.ts` | Potongan tali pilin yang putus untai demi untai: tiap untai memuntir lepas dan ujungnya berserabut. Untai terakhirnya terurai dan menipis kalau ditarik (`spin`, `strain`). |
| `gunfire` | `src/studio/acting/gunfire.ts` | Senapan mesiu hitam yang meletus: kilatan di laras, asap yang menyembur lalu menggantung dan terbawa angin, sampai menutup pandangan yang menembak. |
| `looseHat` | `src/studio/acting/hats.ts` | Topi yang lepas dari kepala pemakainya: jatuh, dipungut, ditepuk, dipakai lagi. Melepasnya sendiri dan menekannya ke dada: `capToChest` di berkas yang sama. |
| `Coin` | `src/studio/acting/coin.ts` | Satu koin untuk seluruh film: dicubit, di atas jempol, dijentik, melayang, jatuh. |
| `Bolt` | `src/studio/acting/bolt.ts` | Kuda yang kaget dan lari kencang di jalur yang ditentukan, dengan bunyi kukunya. Tali tuntunnya (`lead`) menegang di kepalan orangnya, terenggut, lalu terseret. |
| `WaterFx` | `src/assets/waterFx.ts` | Yang terjadi di air selagi ada orang atau peluru di dalamnya: riak, air deras yang menumpuk dan pecah di badan yang tertahan, semburan, tetesan, gelembung, garis peluru, dan arus di dalam air yang kelihatan dari pasir, gelembung, dan daun yang hanyut lewat (`stream`). |
| `WetTrail` | `src/assets/wetTrail.ts` | Orang yang basah kuyup: tetes dari siku, baju, dan rambutnya jatuh, lalu meninggalkan bercak di lantai yang menyebar. Bercaknya ikut tinggi lantainya. |
| `fallsCurtain` | `src/assets/fallsCurtain.ts` | Tirai air terjun dilihat dari baliknya: lembaran air yang jatuh makin cepat, terang dari luar. |
| `Rapids` | `src/assets/rapids.ts` | Air deras: buih yang memanjang menurut lajunya, ombak di depan batu, garis putih di bibir air terjun. `streak` untuk sungai yang deras tapi belum memutih. Kabutnya `fallsMist` di berkas yang sama. |
| `sunkenTree` | `src/assets/riverbed.ts` | Pohon mati yang tenggelam di dasar sungai, dengan sela cabang selebar tali (`fork`) yang tidak ditembus `RopeRun` (`solid`). Ganggang yang rebah ditarik arusnya `RiverWeeds` di berkas yang sama. |
| `riverDepths` | `src/sim/riverDepths.ts` | Sungai dilihat dari dalam: kabut air, berkas matahari, lumpur halus, dan muka air dari bawah. Terpasang sendiri begitu kameranya masuk ke air. |
| `linkPinkies` | `src/sim/acting/promise.ts` | Dua kelingking bertemu, saling menanggapi, turun bersama lalu lepas bergantian. |
| `Oval` | `src/sim/acting/run.ts` | Kejar-kejaran keliling sesuatu, diukur dalam putaran, dengan kamera pendampingnya. |
| `HorseActor` | `src/sim/acting/horse.ts` | Kuda yang ikut berakting: mengunyah, mengibas lalat, kaget, menoleh, dan bergaya. |
| `Platform` | `src/sim/acting/platform.ts` | Tempat berdiri yang bergoyang bersama semua di atasnya: gerobak, perahu. |
| `growBump` | `src/studio/acting/gags.ts` | Lawakan siap pakai: benjol yang mengangkat topi. Di berkas yang sama: telur atau pai di muka (`stickOnFace`) dan judul yang melompat (`bouncyTitle`). |
| `irisOut` | `src/assets/cartoonFx.ts` | Lingkaran penutup film bisu. Di berkas yang sama: kilau (`glint`, `twinkle`) dan sinar benda ajaib (`rays`). |
| `filmRules` | `src/studio/acting/rules.ts` | Aturan film akting yang bisa diukur: gerak menyambung, pijakan, jatuh yang berat, badan tidak menembus benda padat, tatapan dan tangan sampai ke sasarannya, siku dan badan tidak meloncat satu frame, dialog, latar ramai, dan ekspresi. |
| `groundRule` | `src/studio/acting/rules.ts` | Memeriksa bahwa semua orang di film berdiri di tanah map yang sebenarnya, supaya film ketahuan rusak kalau mapnya berubah. |
| `soundSchedule` | `src/sim/acting/schedule.ts` | Jadwal bunyi dan ucapan film kartun, dibaca `npm run suara` (scripts/suara) untuk membuat campuran jadinya. |
| `Hen` | `src/sim/acting/hen.ts` | Pemain ayam, ditulis dengan cara yang sama dengan `Human`. |
| `FACES` | `src/sim/acting/faces.ts` | Ekspresi kartun: tiap rasa punya beberapa wajah (`licik.3`). Kelopak atas selalu ada, mata melotot hanya `syok`. |
| `Show` | `src/sim/acting/show.ts` | Deret shot film akting beserta kameranya, satu adegan boleh diambil dari banyak sudut (`setups`). Geser panjang satu shot, sisanya ikut. `steady` untuk kamera yang berjalan bersama orangnya tanpa mengintip gambar sebelahnya. |
| `Channel` | `src/sim/acting/curve.ts` | Satu nilai yang bergerak cepat ke tujuan: snap, pop, slam, dan kawan-kawan, ditambah hentakan dan gemetar. |
| `bodyInk` | `src/studio/bodyInk.ts` | Garis luar badan pemeran: satu garis tipis yang rata dari bahu sampai jari, ikut menekuk di siku dan lutut. Terpasang sendiri di semua kostum. |
| `Bursts` | `src/assets/burst.ts` | Percikan kartun bergaris tinta: awan debu, bintang, bulu, remah, cangkang, tetes, krim. |
| `Toy` | `src/assets/toy.ts` | Membuat benda kartun dari bentuk dasar, dilebur per bahan, dengan garis tinta. |
| `letter` | `src/assets/letters.ts` | Huruf western timbul untuk judul, bisa melompat satu per satu. |
| `recordRide` | `src/sim/rideTake.ts` | Merekam lari kuda dan penunggangnya di jalur yang ditentukan, dengan fisika Playtest, tepat waktu di tujuannya (`chasePace`). Diputar dengan `ridePlayer`, debunya `hoofDust`, derapnya `hoofBeats`. |
| `poseTake` | `src/sim/poseTake.ts` | Memutar gerak badan yang direkam terhadap tempat yang ikut bergerak, misalnya gerbong. Merekamnya dengan `packPose`. |
| `TakeRecorder` | `src/studio/anim/takes.ts` | Merekam gerak dari Playtest menjadi take di timeline. |
| `ProceduralMove` | `src/studio/anim/proceduralMove.ts` | Menggerakkan aktor dengan gizmo, langkahnya dihitung sendiri. |
| `evaluateActiveShot` | `src/studio/cameraEval.ts` | Posisi, arah, dan lensa kamera film pada satu frame. |
| `Drone` | `src/sim/drone.ts` | Drone kamera: tenaga, rem, belok, gimbal, dan bank yang halus, dengan bantuan mengunci, mengikuti, dan memutari subjek. Dikemudikan pilot (`dronePilot.ts`), atau dari kode untuk membuat klip. |
| `CameraTake` | `src/studio/cameraTake.ts` | Klip gerakan kamera per frame film, mis. penerbangan drone: dihaluskan, dipotong, disambung, ikut slow-mo, dan bisa dijadikan key. |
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
| `rimAt` | `src/sim/redrockReach.ts` | Bibir lembah Sungai Redrock di potongan z mana pun. Pasangannya `channelAt` (muka air) dan `reachHeight` (tinggi tanah). |
| `buildRedrockBanks` | `src/sim/redrockBanks.ts` | Mengisi tepi sungai yang dalam: batu di garis air, longsoran di lereng, alang-alang, semak, dan pohon di bibirnya. |
| `NavSystem` | `src/sim/nav.ts` | Mencari jalan kaki antar titik, termasuk lantai atas dan gua. |
| `Locomotion` | `src/sim/locomotion.ts` | Badan yang berjalan, berlari, melompat, dan jongkok. Sama untuk Playtest dan film. |
| `HorseLocomotion` | `src/sim/horseLocomotion.ts` | Kuda dari jalan sampai gallop, rem, dan lompat. |
| `VehicleManager` | `src/sim/vehicles/vehicleManager.ts` | Semua kendaraan: naik turun, pintu, gas, rem, suspensi, bak, dan lengan. |
| `Kit` | `src/sim/kit.ts` | Membangun bangunan yang bentuk dan dindingnya selalu cocok. |
| `CaveTube` | `src/sim/caveTube.ts` | Lorong gua dari daftar titik: belok, turun, naik, melebar. Lantai, atap, dinding, kamera, dan pencarian jalannya dari bentuk yang sama, dan ujungnya bisa dijahit ke gua lain (`sew`). |
| `Sinkhole` | `src/sim/sinkhole.ts` | Lubang runtuhan terbuka ke langit dengan birai melingkar, jadi orang bisa naik dari dasar ke permukaan. |
| `caveGeometry` | `src/sim/caveView.ts` | Mesh lorong gua (`tubeGrids`), sambungan (`loft`, `flange`), dan dinding lubang runtuhan (`sinkholeGeometry`). |
| `sunbeam` | `src/sim/caveView.ts` | Berkas matahari yang masuk lewat sebuah lubang. Arah dan warnanya ikut look. |
| `sculptor` | `src/sim/caveRock.ts` | Pahatan gua: stalaktit, pilar, tonggak kapur, dan runtuhan. Di berkas yang sama `rockMaterial`, batu yang bercahaya sendiri. |
| `shell` | `src/sim/interiors.ts` | Bangunan berongga yang bisa dimasuki, beserta perabotnya. |
| `scatter` | `src/sim/scatter.ts` | Ribuan benda berulang (pohon, batu) per petak: yang di luar layar dibuang, yang tampak kecil diringkas. |
| `mergeSiblings` | `src/sim/merge.ts` | Melebur potongan diam bermaterial sama, misalnya bodi mobil atau gedung. |
| `freeTree` | `src/sim/gpu.ts` | Melepas geometri, material, dan tekstur dari kartu grafis. |
| `mulberry32` | `src/sim/mathx.ts` | Angka acak yang selalu sama untuk benih yang sama. Jangan pakai Math.random di film. |
