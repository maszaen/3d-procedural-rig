/**
 * Katalog semua yang bisa dipakai ulang di Rigmo, dikumpulkan dari daftar di tempat masing-masing.
 * Hasilnya docs/katalog.md. Baca itu dulu sebelum membuat sesuatu yang baru, dan daftarkan yang baru di berkas yang
 * tertulis di tiap bagian. `npm test catalog` gagal bila ada yang belum terdaftar atau dokumennya basi.
 */
import { ASSETS, type AssetEntry } from './assets/catalog';
import { PLANTS } from './assets/plants';
import { GRAPHICS } from './graphics/clips';
import { LOOK_GROUPS, LOOK_PARAMS, type LookParam } from './look/params';
import { LOOK_PRESETS } from './look/presets';
import { BASE_MAPS } from './maps/catalog';
import type { MapElement } from './sim/customMap';
import type { Expression } from './sim/face';
import { HORSE_COATS } from './sim/horseCustomization';
import { VEHICLES } from './sim/vehicles/catalog';
import { MOODS, RECORDINGS, SOUNDS, layersOf, type Recording, type Sound } from './sound/library';
import { CAST, GESTURES } from './studio/cast';
import { BUILTIN_HORSES } from './studio/castAssets';
import { CURVE_PRESETS } from './studio/curves';
import { BODY_SHAPES, PIECE_CATS, PIECES } from './studio/wardrobeParts';

type Rows = string[][];
interface Section {
  title: string;
  /** Tempat mendaftarkan entri baru. */
  file: string;
  use: string;
  head: string[];
  rows: Rows;
}

/** Perubahan di atas base map, ditulis di `elements` map project. */
export const MAP_ELEMENTS: Record<MapElement['kind'], string> = {
  clear: 'Kosongkan kotak x, z, w, d: bangunan, properti, dan dindingnya hilang (base `town`). Lalu isi yang baru.',
  building: 'Bangunan kotak dengan pintu, jendela, atap datar atau pelana, dan papan nama.',
  wall: 'Dinding padat.',
  deck: 'Panggung setinggi h, bisa dipijak.',
  slab: 'Lantai melayang di ketinggian `top`.',
  stairs: 'Anak tangga.',
  ramp: 'Tanjakan.',
  road: 'Jalan datar di petak [x0, x1, z0, z1].',
  hill: 'Bukit landai.',
  boulder: 'Batu besar yang bisa dinaiki.',
  plant: 'Pohon atau semak dari daftar Tumbuhan, setinggi `tall` meter.',
  prop: 'Perabot luar: lamp, barrel, crate, bench, fence, wagon, tree, pine, hitch, trough, groundBench, sack, seatCrate.',
  asset: 'Benda dari daftar Benda.',
  vehicle: 'Kendaraan yang bisa dinaiki dari daftar Kendaraan.',
  glb: 'Model .glb di `public/models`, dengan skala dan arah.',
};

const EXPRESSIONS: Record<Expression, string> = {
  neutral: 'Biasa', smile: 'Senyum', excited: 'Bersemangat', smirk: 'Senyum miring', sad: 'Sedih', shock: 'Terkejut hebat',
  surprise: 'Heran', attentive: 'Menyimak', focus: 'Fokus (sedikit senyum, hindari untuk adegan tegang)', lookUp: 'Menatap ke atas',
  reading: 'Membaca', angry: 'Marah', serious: 'Serius', fear: 'Takut', tense: 'Tegang', faint: 'Pingsan',
};

/** Alat kode: [nama ekspor, berkas, guna]. Uji katalog memastikan berkas dan namanya masih ada. */
export const TOOLS: Array<[name: string, file: string, about: string]> = [
  ['SceneBuilder', 'src/studio/filmKit.ts', 'Menyusun scene dari kode: pemeran, gerak, akting, dialog, kuda, suara, shot kamera, slow-mo. Waktu dalam detik.'],
  ['FilmSource', 'src/studio/filmKit.ts', 'Bentuk scene dari kode yang ditulis ke folder project dengan `npm run scene`.'],
  ['registerFilmSet', 'src/studio/filmSets.ts', 'Properti, pose, dan gerak yang hanya ada di satu scene. Ditulis di projects/<project>/skrip/, dimuat saat project dibuka.'],
  ['asset', 'src/assets/catalog.ts', 'Membuat benda dari katalog di dalam film set.'],
  ['useLive', 'src/studio/ui/live.tsx', 'Panel yang menyegarkan dirinya sendiri saat playhead atau slider digeser, tanpa menghitung ulang seluruh halaman.'],
  ['inHand', 'src/studio/hands.ts', 'Yang sedang dipegang mouse. Pekerjaan yang bisa ditunda (menyimpan, memeriksa gerak) menunggu sampai dilepas, supaya slider tidak tersendat.'],
  ['BlenderScrub', 'src/studio/ui/BlenderWidgets.tsx', 'Slider dan field angka. Kepekaannya dihitung `scrub.ts` dari min, max, dan step, jadi cukup isi step sehalus yang masih terasa. Rentang mulai 0 yang ujungnya jarang dipakai: isi `soft`.'],
  ['Popup', 'src/studio/ui/Popup.tsx', 'Menu, dropdown, dan panel kecil. Tidak pernah ketutupan panel lain, menutup saat klik di luar atau Esc. `Dropdown` untuk tombolnya, `Menu` untuk daftarnya.'],
  ['openDialog', 'src/studio/ui/Dialogs.tsx', 'Jendela pertanyaan: nama, konfirmasi, pemilih map, atau isi sendiri. Bisa dibuka dari mana saja.'],
  ['saveFile', 'src/desktop.ts', 'Menyimpan dan membuka file lewat dialog sistem, atau unduhan kalau di browser.'],
  ['PARTS', 'src/studio/exchange.ts', 'Bagian project yang bisa diekspor dan diimpor sebagai file .rigmo.'],
  ['COMMANDS', 'src/studio/commands.ts', 'Yang bisa diminta AI lewat perintah `rigmo` ke aplikasi yang sedang terbuka.'],
  ['addMedia', 'src/studio/media.ts', 'Memasukkan suara ke folder project. Alamatnya ditulis `media/<file>` di data scene.'],
  ['planPath', 'src/studio/actorPath.ts', 'Jalur melengkung untuk aktor, dengan rem di tikungan.'],
  ['reachPlan', 'src/studio/performance.ts', 'Memilih tangan dan pijakan untuk meraih sebuah titik.'],
  ['transfer', 'src/studio/performance.ts', 'Mengangkat dan menaruh barang dua tangan (IK).'],
  ['attend', 'src/studio/performance.ts', 'Mata lalu kepala menoleh ke target.'],
  ['flowGlow', 'src/assets/flowGlow.ts', 'Cahaya yang merambat di sepanjang jalur, misalnya arah aliran di dalam pipa.'],
  ['tree', 'src/sim/props.ts', 'Pohon di kode map. Jenisnya mengikuti tempatnya (`kit.flora`), batangnya padat.'],
  ['bush', 'src/sim/props.ts', 'Semak di kode map, hijau atau kering.'],
  ['saguaro', 'src/sim/props.ts', 'Kaktus saguaro berusuk, 0 sampai 3 lengan.'],
  ['hedgeRow', 'src/sim/props.ts', 'Pagar tanaman yang dipangkas, sepanjang berapa pun, dengan dinding padatnya.'],
  ['timber', 'src/sim/props.ts', 'Kayu gelondong rebah: tumpukan kayu, tempat duduk api unggun, batang tumbang.'],
  ['sideWalls', 'src/sim/facade.ts', 'Dinding samping dan belakang sebuah bangunan kotak: jendela tiap lantai, pintu servis, dan talang.'],
  ['flatRoof', 'src/sim/facade.ts', 'Atap datar bertepi dengan tutup batu, palka, pipa angin, dan cerobong.'],
  ['cornice', 'src/sim/facade.ts', 'Lis atap bertopang siku di muka gedung.'],
  ['chimney', 'src/sim/facade.ts', 'Cerobong bata atau batu bertingkat dengan pipa tanah liat.'],
  ['produce', 'src/sim/props.ts', 'Peti buah atau sayur di lapak pasar.'],
  ['rockShell', 'src/sim/props.ts', 'Menyelimuti bangunan kotak dengan bongkah batu sampai tampak seperti singkapan tebing, mulutnya tetap terbuka.'],
  ['rubble', 'src/sim/props.ts', 'Gundukan batu pecah atau bijih.'],
  ['addNature', 'src/sim/grove.ts', 'Menggambar semua tumbuhan dan batu yang dicatat `Kit` di sebuah map.'],
  ['layRocks', 'src/assets/rocks.ts', 'Menggambar ribuan batu bertekstur foto: kerikil, bongkah, sampai tebing, dengan tiga tingkat rinci. Dicatat lewat `kit.rock`.'],
  ['cliff', 'src/assets/cliff.ts', 'Menjadikan bahan sebuah lereng batu sungguhan: foto batu dari tiga arah di yang curam, salju di yang landai. Bentuk medannya tetap.'],
  ['addPeaks', 'src/sim/ranges.ts', 'Pegunungan di cakrawala dari daftar puncak (`kit.peak`).'],
  ['plantForest', 'src/assets/plants.ts', 'Menggambar ribuan pohon: model rinci di dekat, gambar 64 arah di jauh, bergoyang ditiup angin menurut jam film.'],
  ['settlePlants', 'src/sim/grove.ts', 'Menyesuaikan besar pohon dengan ruang di sekitarnya: dinding, jalur kereta, dan tebing.'],
  ['cloudDeck', 'src/assets/clouds.ts', 'Lautan awan bervolume yang bisa ditembus kamera: terlihat dari atas, di dalam, dan dari bawah, disinari matahari, bergeser pelan.'],
  ['puffCloud', 'src/assets/puffs.ts', 'Asap, debu, dan serpihan dari jadwal, sama setiap diputar.'],
  ['Human', 'src/sim/acting/human.ts', 'Akting untuk pemeran mana pun: pose berantai tanpa patah, tangan berjari yang memegang benda bergerak, langkah kaki, topi, dan tatapan yang sampai ke sasarannya. Badannya sungguhan (sendi berbatas, lengan di luar kepala dan benda padat). `elastic` = badan karet kartun yang bisa meregang. Waktu dalam frame.'],
  ['clearArm', 'src/sim/acting/anatomy.ts', 'Batas badan: sudut sendi (`JOINT`), lengan yang selalu lewat di luar kepala, badan, dan benda padat (`solidBox`, `solidRod`), dan seberapa dalam satu ruas menembus (`depth`).'],
  ['HAND_SHAPES', 'src/sim/acting/handshapes.ts', 'Lima belas bentuk tangan berjari: santai, buka, rata, kepal, longgar, cengkeram, genggam, cubit, apit, tunjukkan, tunjuk, kelingking, berjanji, cakar, kait. Dipakai lewat `Human.hand`.'],
  ['findGrip', 'src/sim/acting/grip.ts', 'Mencari sudut pergelangan dan siku untuk satu pegangan yang arah jarinya wajar dan tidak gampang terbalik. Dipakai waktu menulis akting.'],
  ['HandModel', 'src/assets/hand.ts', 'Tangan berjari bergaris tinta dengan kuku, dan letak ujung jempol serta telunjuknya (`fingertips`).'],
  ['Drape', 'src/studio/drape.ts', 'Rok panjang yang jatuh mengikuti kedua kaki: berjalan, duduk, berlutut, berbaring.'],
  ['characterMaterial', 'src/sim/toon.ts', 'Bahan kulit, rambut, dan bulu kuda: shader fisika yang sama dengan bajunya, dengan warna kulit yang tetap terbaca di bayangan. Terang sisi gelapnya diatur look (`charFill`).'],
  ['storehouse', 'src/assets/storehouse.ts', 'Gudang obat benteng, lengkap luar dalam: rak botol, botol berkalung yang bisa berayun satu per satu, meja, kursi, pintu, dan lonceng bertali.'],
  ['farmhouseRoom', 'src/assets/farmhouse.ts', 'Kamar di rumah petani bunga: tempat tidur berselimut, tungku, meja lampu, bunga yang bisa layu dan gugur, pintu, tirai.'],
  ['antlerLamp', 'src/assets/camp.ts', 'Kemah pemburu: lampu bergagang tanduk, kulit binatang yang dijemur di bingkai (`hideFrame`), alas tidur bulu (`furBed`), periuk di kaki tiga (`potTripod`), daging yang digantung (`meatLine`), tumpukan kayu (`firewood`), dan kayu yang sedang diraut (`whittledStick`).'],
  ['logWall', 'src/assets/planks.ts', 'Pertukangan kayu: dinding balok dengan bukaan, lantai papan, kusen, dan daun pintu (`plankDoor`).'],
  ['swarm', 'src/assets/swarm.ts', 'Satu benda digambar ratusan kali dalam satu panggilan gambar: botol di rak, lilin, anak panah.'],
  ['stand', 'src/sim/acting/idle.ts', 'Orang yang berdiri dan benar-benar hidup: berat badan pindah kaki, melirik, wajah dan jari berubah, tidak pernah serempak dengan sebelahnya. Di berkas yang sama: seberapa cepat dan dalam seseorang bernapas (`breathe`).'],
  ['swell', 'src/sim/acting/chest.ts', 'Napas orang: hanya mesh dadanya yang mengembang dan mengempis, badannya diam. Kurva napasnya (`lungs`) sama untuk semua orang, juga yang tidur di bawah selimut (`Human.breath`).'],
  ['fallLimp', 'src/sim/acting/limp.ts', 'Orang yang terlempar lalu jatuh lemas memakai ragdoll aplikasi, tergeletak, dan bangun lagi. Kepala, wajah, dan tangannya tetap bisa ditulis di atasnya.'],
  ['crumple', 'src/sim/acting/floorwork.ts', 'Gerak di lantai: pingsan sampai tergeletak (`crumple`), sikap tergeletak yang selalu sama persis untuk menyamakan dua gambar (`sprawled`, `lieStill`), tersungkur sambil berlari (`tripDown`), bangun sambil batuk (`riseUp`), dan bahan membuat gerak lantai lain dari sikap kunci (`floorwork`).'],
  ['sit', 'src/sim/acting/postures.ts', 'Duduk di kursi setinggi berapa pun. Di berkas yang sama: berlutut (`kneel`), berbaring (`lie`), dan duduk dengan kaki di atas meja (`legsUp`).'],
  ['travel', 'src/sim/acting/travel.ts', 'Berjalan, berlari, mengendap, dan jongkok dengan animasi prosedural Playtest di film akting: menyusuri jalurnya, menekuk di tikungan, mengerem, dan berputar ke hadap yang diminta. Gaya tiap tokoh ditulis di atasnya (`speed`, `stance`, `sway`, `swing`, `low`), dan `corner` membuat pelari melambat sebelum tikungan tajam. `wayTime` menghitung lamanya, untuk mengatur siapa berangkat kapan.'],
  ['WayPath', 'src/sim/acting/wayPath.ts', 'Jalur di atas tanah yang diukur dari pangkalnya: setapak, birai, lantai gua yang luas. Letak orang, kamera, dan benda ditulis sebagai jarak, samping, dan tinggi.'],
  ['TubePath', 'src/sim/acting/tubePath.ts', 'Jalur di dalam lorong gua: jarak dari mulutnya, ke kiri, ke atas, dan titik di dindingnya (`wall`), jadi tangan dan bahu orang kena batu yang benar-benar ada.'],
  ['doing', 'src/sim/acting/doing.ts', 'Akting ditulis seperti kalimat: jalan, ketuk, buka pintu, bicara, berlutut, lempar. Tiap gerakan menunggu yang sebelumnya selesai, jadi tidak ada frame yang dihitung tangan. Momennya dinamai dengan `mark`.'],
  ['MOVES', 'src/sim/acting/moveList.ts', 'Daftar gerakan aplikasi: tiap gerakan, bendanya, variasinya, dan cara memanggilnya. Yang dipakai tiap scene tercatat sendiri di `GERAKAN.md` di folder scenenya.'],
  ['Door', 'src/sim/acting/doors.ts', 'Pintu berengsel yang dibuka dan ditutup orang lewat gagangnya: mendorong dan masuk, menarik dan keluar, menutupnya di belakang punggung, sambil berjalan keluar, atau menghadap pintu.'],
  ['kneelDown', 'src/sim/acting/actions.ts', 'Gerakan yang berpusat ke bendanya: berlutut satu kaki dulu, bangun, memungut, melempar jauh, mengetuk, mendorong orang, mendorong sambil berlari (`ram`), menyambar benda dari meja (`snatch`), terdorong, limbung di tepi, melangkahi palang, melompat turun, menautkan tangan di depan perut, selangkah mundur, duduk, dan menurunkan kaki dari meja.'],
  ['passOver', 'src/sim/acting/care.ts', 'Dua orang dan satu benda: menyerahkan lampu dari tangan ke tangan, menyuapkan minum ke orang yang berbaring (`giveDrink`), menyentuh pipi atau leher orang lain dengan ujung jari (`touchGently`), menutup mulut sendiri (`coverMouth`). Juga orang yang berjalan dalam gelap: meraba dinding (`feelWall`), bahunya kena batu (`graze`), keningnya terbentur (`conk`).'],
  ['whittle', 'src/sim/acting/handiwork.ts', 'Pekerjaan tangan orang yang duduk sendirian: meraut kayu dengan pisau. Kembaliannya letak kayu, letak pisau, dan frame tiap sayatannya.'],
  ['before', 'src/sim/acting/moves.ts', 'Sasaran tatapan di depan badan orang itu sendiri: melihat ke tangannya, ke dadanya, atau ke yang sedang ia pegang.'],
  ['turnOnSpot', 'src/sim/acting/turning.ts', 'Berputar di tempat dengan langkah orang: kaki dalam membuka, kaki luar menyusul, dan pinggulnya tetap setinggi berdiri. Dipakai `travel` waktu jalurnya kosong dan `doing(...).face(...)`.'],
  ['bodily', 'src/sim/acting/bodily.ts', 'Bahan membuat gerakan badan baru dari beberapa sikap kunci: pinggul, punggung, dan letak kedua telapak. Lutut, tumit, dan perpindahan beratnya dihitung.'],
  ['balance', 'src/sim/acting/balance.ts', 'Aturan keseimbangan orang yang berjalan dan berlari: badannya berangkat lebih dulu daripada kakinya, dan berhenti tegak tepat di atas kedua telapaknya.'],
  ['BodyTake', 'src/sim/acting/take.ts', 'Rekaman gerak seluruh badan untuk pemeran film, dipasang dengan `Human.perform`. Tatapan, wajah, dan tangan tetap ditulis di atasnya.'],
  ['single', 'src/sim/acting/framing.ts', 'Membingkai seperti film: sebut ukuran gambar dan sudutnya, letak kameranya dihitung dari pemainnya. Di berkas yang sama: lewat bahu (`over`), berdua (`two`), dan tinggi mata (`eyeLevel`).'],
  ['orbit', 'src/sim/acting/rail.ts', 'Kamera yang mengitari orang. Di berkas yang sama: nilai (`rail`) dan titik (`path`) yang meluncur mulus lewat beberapa kunci.'],
  ['Dangle', 'src/sim/acting/dangle.ts', 'Yang menggantung dan berayun sendiri dengan gravitasi dan angin: tali di antara dua titik, liontin, lentera, lonceng.'],
  ['Lever', 'src/sim/acting/platform.ts', 'Papan pengungkit yang miring dan melentur bersama orang di atasnya: jungkat-jungkit, papan loncat.'],
  ['HangRope', 'src/studio/acting/ropes.ts', 'Tali yang terikat ke orang: tali gantungan dengan jeratnya, ikatan pergelangan yang bisa dilonggarkan (`WristBonds`), benda bertali dari paku, ke tangan, sampai ke leher (`Pendant`), gerakan mengalungkannya (`putOn`), lilitan pengikat kayu (`lashing`), bekas tali yang memerah di leher (`ropeBurn`), dan menyentak benda dari kalungnya sampai talinya putus (`snapCord`).'],
  ['RopeMesh', 'src/assets/rope.ts', 'Tali pilin tiga untai yang bentuknya bisa berubah tiap frame, lilitan (`wrap`), dan simpul gantungan (`nooseKnot`).'],
  ['salute', 'src/studio/acting/drill.ts', 'Tentara: hormat, istirahat bersenjata (`orderArms`), senapan di bahu (`shoulderArms`), membidik (`aimRifle`), membawa lentera (`carryLantern`), mengisi senapan (`reload`), dan penabuh tambur (`drummer`).'],
  ['Stage', 'src/studio/acting/stage.ts', 'Panggung film akting: pemain, warga, benda, benda padat (`solids`), ucapan, bunyi, langkah kaki (`footsteps`), dan percikan satu scene, lalu menggambarnya. Film cukup menulis cerita, pose, kamera, dan penempatan.'],
  ['Lamps', 'src/studio/acting/lamps.ts', 'Lampu film satu panggung: lentera, lampu minyak, api yang berkedip (`flicker`), cahaya bulan lewat jendela beserta bayangan jerujinya (`beam`), dan cahaya lembut dari arah lensa (`fill`).'],
  ['HandLamp', 'src/studio/acting/handLamp.ts', 'Satu lampu bergagang untuk seluruh adegan: berdiri di lantai, digenggam, disodorkan, pindah tangan, dan berayun mengikuti langkah pembawanya. Letak apinya (`flame`) untuk `Lamps.glow`, lengan pembawanya `lampArm`.'],
  ['HomeSet', 'src/studio/acting/homeSet.ts', 'Rumah petani sebagai tempat bermain: pintu yang bisa dibuka orang, selimut yang ikut napas, tirai, bunga yang gugur, dan pagi yang masuk lewat celah pintu (`dawn`, `sun`).'],
  ['fineCave', 'src/studio/acting/caveSet.ts', 'Batu gua di dekat kamera film digambar ulang lebih halus di tempat dan dengan bentuk yang sama, tanpa mengubah petanya. Batu yang menggantung rendah untuk satu adegan juga di sini.'],
  ['lightCave', 'src/sim/caveLight.ts', 'Cahaya di dalam gua: sampai delapan lampu menerangi batunya, orang membuat bayangan di dinding, dan terang siang dari mulutnya bisa diatur. Dipakai lewat `Lamps` (`cave`).'],
  ['thicket', 'src/studio/acting/thicket.ts', 'Hutan yang lebih rapat di sepanjang jalur film, hanya selama panggungnya terbuka: pohon, semak, dan alang-alang di kedua sisinya, jalurnya tetap lapang.'],
  ['actingScene', 'src/studio/acting/scene.ts', 'Panggung akting jadi scene Studio: pemeran, suara, dan satu kamera per gambar panjang.'],
  ['Crowd', 'src/studio/acting/crowd.ts', 'Warga di latar yang sibuk sepanjang film dan menoleh kalau ada bunyi keras.'],
  ['juggler', 'src/studio/acting/activities.ts', 'Satu dari 25 kesibukan warga siap pakai, lengkap dengan orang, benda, dan wajahnya: sulap, banjo, dansa, balon, sapu, gosip, simpai, tangga, tong, egrang, lompat tali, kejar ayam, dan lainnya.'],
  ['Fairground', 'src/assets/fairground.ts', 'Pasar di sekitar panggung: lapak, bendera, jemuran, tiang, labu, dan burung yang berputar.'],
  ['Dialog', 'src/sim/acting/dialog.ts', 'Ucapan film kartun dari rekaman: mulut mengikuti kata, dan akting bisa ditaruh tepat di satu kata (`say`, `on`, `queue`).'],
  ['Things', 'src/sim/acting/things.ts', 'Benda lepas, benda yang menempel di kepala atau lensa, karet, dan tali lompat. Benda yang berpindah tangan, satu benda untuk seluruh film, lewat `handover`.'],
  ['betweenHands', 'src/sim/acting/moves.ts', 'Benda yang dipegang dua tangan. Di berkas yang sama: `grip`, `lasso`, `arc`, `munch`, `snore`, dan badan netral `flat`.'],
  ['run', 'src/sim/acting/run.ts', 'Lari menyusuri jalur. Di berkas yang sama: laju bertahap `pacer`, kaki berputar di tempat `wheel`, dan langkah mengancam `creep`.'],
  ['waterEntry', 'src/assets/waterEntry.ts', 'Percikan air saat kaki masuk sungai, termasuk gelombang permukaan dan tetesan.'],
  ['liftOff', 'src/sim/acting/escape.ts', 'Mengangkat jerat dari leher sendiri dengan dua tangan atau satu (`only`): dilonggarkan, lewat kepala, ditahan, lalu dilepas. Lingkaran kosongnya terkulai ke arah `drape`, misalnya ke hilir.'],
  ['sawRope', 'src/sim/acting/escape.ts', 'Menggergaji tali dengan pisau, urat demi urat, berhenti di tengah kalau diganggu. Talinya digambar `ropeCut`, pisaunya `beltKnife`.'],
  ['leapAside', 'src/sim/acting/flee.ts', 'Meloncat minggir dari yang datang. Di berkas yang sama: terhantam dari belakang (`slammed`), membekap (`muffle`), dan menggigit tangan yang membekap (`biteFree`).'],
  ['FreeBody', 'src/sim/acting/freebody.ts', 'Badan yang tidak bertumpu di lantai: tergantung, jatuh, masuk air, tenggelam, berenang, hanyut, tersentak tali, menyambar batu (`ease`). Yang ditulis tujuan ototnya, sisanya dikerjakan berat, air, dan tali. Hasilnya `BodyTake`.'],
  ['climb', 'src/sim/acting/swim.ts', 'Sikap orang di dalam air untuk `FreeBody`: berenang ke atas, gaya bebas (`crawl`), menyeberangi arus (`across`), menukik (`plunge`), menginjak air (`tread`), terguling dibawa arus (`bowled`), terbentang di ujung tali (`streamer`), melayang (`adrift`), menendang di ujung tali (`thrash`), menarik badan di tali (`hauling`), dan sentakan arusnya (`gusts`).'],
  ['RopeRun', 'src/sim/acting/ropeRun.ts', 'Tali panjang yang hidup sendiri: jatuh bersama orangnya, mengambang di arus, digulung, tersangkut di batu, ditarik. Titik mana pun bisa ditempelkan ke tangan atau benda, dan apungnya boleh beda di sepanjang talinya.'],
  ['Noose', 'src/studio/acting/noose.ts', 'Jerat di leher dengan tali yang jalannya bebas. Simpulnya berputar ke arah tarikannya, kepalan boleh ada di dalamnya, lingkarannya ikut tangan yang memegangnya (`held`), dan bisa diangkat lewat kepala (`liftOff`).'],
  ['coiled', 'src/studio/acting/coiled.ts', 'Tali yang dililitkan di lengan bawah atau di telapak, bertambah selagi digulung dan bisa meluncur keluar lewat jarinya.'],
  ['ropeCut', 'src/assets/ropeCut.ts', 'Potongan tali pilin yang putus untai demi untai: tiap untai memuntir lepas dan ujungnya berserabut. Untai terakhirnya terurai dan menipis kalau ditarik (`spin`, `strain`).'],
  ['gunfire', 'src/studio/acting/gunfire.ts', 'Senapan mesiu hitam yang meletus: kilatan di laras, asap yang menyembur lalu menggantung dan terbawa angin, sampai menutup pandangan yang menembak.'],
  ['looseHat', 'src/studio/acting/hats.ts', 'Topi yang lepas dari kepala pemakainya: jatuh, dipungut, ditepuk, dipakai lagi. Melepasnya sendiri dan menekannya ke dada: `capToChest` di berkas yang sama.'],
  ['Coin', 'src/studio/acting/coin.ts', 'Satu koin untuk seluruh film: dicubit, di atas jempol, dijentik, melayang, jatuh.'],
  ['Bolt', 'src/studio/acting/bolt.ts', 'Kuda yang kaget dan lari kencang di jalur yang ditentukan, dengan bunyi kukunya. Tali tuntunnya (`lead`) menegang di kepalan orangnya, terenggut, lalu terseret.'],
  ['WaterFx', 'src/assets/waterFx.ts', 'Yang terjadi di air selagi ada orang atau peluru di dalamnya: riak, air deras yang menumpuk dan pecah di badan yang tertahan, semburan, tetesan, gelembung, garis peluru, dan arus di dalam air yang kelihatan dari pasir, gelembung, dan daun yang hanyut lewat (`stream`).'],
  ['WetTrail', 'src/assets/wetTrail.ts', 'Orang yang basah kuyup: tetes dari siku, baju, dan rambutnya jatuh, lalu meninggalkan bercak di lantai yang menyebar. Bercaknya ikut tinggi lantainya.'],
  ['fallsCurtain', 'src/assets/fallsCurtain.ts', 'Tirai air terjun dilihat dari baliknya: lembaran air yang jatuh makin cepat, terang dari luar.'],
  ['Rapids', 'src/assets/rapids.ts', 'Air deras: buih yang memanjang menurut lajunya, ombak di depan batu, garis putih di bibir air terjun. `streak` untuk sungai yang deras tapi belum memutih. Kabutnya `fallsMist` di berkas yang sama.'],
  ['sunkenTree', 'src/assets/riverbed.ts', 'Pohon mati yang tenggelam di dasar sungai, dengan sela cabang selebar tali (`fork`) yang tidak ditembus `RopeRun` (`solid`). Ganggang yang rebah ditarik arusnya `RiverWeeds` di berkas yang sama.'],
  ['riverDepths', 'src/sim/riverDepths.ts', 'Sungai dilihat dari dalam: kabut air, berkas matahari, lumpur halus, dan muka air dari bawah. Terpasang sendiri begitu kameranya masuk ke air.'],
  ['linkPinkies', 'src/sim/acting/promise.ts', 'Dua kelingking bertemu, saling menanggapi, turun bersama lalu lepas bergantian.'],
  ['Oval', 'src/sim/acting/run.ts', 'Kejar-kejaran keliling sesuatu, diukur dalam putaran, dengan kamera pendampingnya.'],
  ['HorseActor', 'src/sim/acting/horse.ts', 'Kuda yang ikut berakting: mengunyah, mengibas lalat, kaget, menoleh, dan bergaya.'],
  ['Platform', 'src/sim/acting/platform.ts', 'Tempat berdiri yang bergoyang bersama semua di atasnya: gerobak, perahu.'],
  ['growBump', 'src/studio/acting/gags.ts', 'Lawakan siap pakai: benjol yang mengangkat topi. Di berkas yang sama: telur atau pai di muka (`stickOnFace`) dan judul yang melompat (`bouncyTitle`).'],
  ['irisOut', 'src/assets/cartoonFx.ts', 'Lingkaran penutup film bisu. Di berkas yang sama: kilau (`glint`, `twinkle`) dan sinar benda ajaib (`rays`).'],
  ['filmRules', 'src/studio/acting/rules.ts', 'Aturan film akting yang bisa diukur: gerak menyambung, pijakan, jatuh yang berat, badan tidak menembus benda padat, tatapan dan tangan sampai ke sasarannya, siku dan badan tidak meloncat satu frame, dialog, latar ramai, dan ekspresi.'],
  ['groundRule', 'src/studio/acting/rules.ts', 'Memeriksa bahwa semua orang di film berdiri di tanah map yang sebenarnya, supaya film ketahuan rusak kalau mapnya berubah.'],
  ['soundSchedule', 'src/sim/acting/schedule.ts', 'Jadwal bunyi dan ucapan film kartun, dibaca `npm run suara` (scripts/suara) untuk membuat campuran jadinya.'],
  ['Hen', 'src/sim/acting/hen.ts', 'Pemain ayam, ditulis dengan cara yang sama dengan `Human`.'],
  ['FACES', 'src/sim/acting/faces.ts', 'Ekspresi kartun: tiap rasa punya beberapa wajah (`licik.3`). Kelopak atas selalu ada, mata melotot hanya `syok`.'],
  ['Show', 'src/sim/acting/show.ts', 'Deret shot film akting beserta kameranya, satu adegan boleh diambil dari banyak sudut (`setups`). Geser panjang satu shot, sisanya ikut. `steady` untuk kamera yang berjalan bersama orangnya tanpa mengintip gambar sebelahnya.'],
  ['Channel', 'src/sim/acting/curve.ts', 'Satu nilai yang bergerak cepat ke tujuan: snap, pop, slam, dan kawan-kawan, ditambah hentakan dan gemetar.'],
  ['bodyInk', 'src/studio/bodyInk.ts', 'Garis luar badan pemeran: satu garis tipis yang rata dari bahu sampai jari, ikut menekuk di siku dan lutut. Terpasang sendiri di semua kostum.'],
  ['Bursts', 'src/assets/burst.ts', 'Percikan kartun bergaris tinta: awan debu, bintang, bulu, remah, cangkang, tetes, krim.'],
  ['Toy', 'src/assets/toy.ts', 'Membuat benda kartun dari bentuk dasar, dilebur per bahan, dengan garis tinta.'],
  ['letter', 'src/assets/letters.ts', 'Huruf western timbul untuk judul, bisa melompat satu per satu.'],
  ['recordRide', 'src/sim/rideTake.ts', 'Merekam lari kuda dan penunggangnya di jalur yang ditentukan, dengan fisika Playtest, tepat waktu di tujuannya (`chasePace`). Diputar dengan `ridePlayer`, debunya `hoofDust`, derapnya `hoofBeats`.'],
  ['poseTake', 'src/sim/poseTake.ts', 'Memutar gerak badan yang direkam terhadap tempat yang ikut bergerak, misalnya gerbong. Merekamnya dengan `packPose`.'],
  ['TakeRecorder', 'src/studio/anim/takes.ts', 'Merekam gerak dari Playtest menjadi take di timeline.'],
  ['ProceduralMove', 'src/studio/anim/proceduralMove.ts', 'Menggerakkan aktor dengan gizmo, langkahnya dihitung sendiri.'],
  ['evaluateActiveShot', 'src/studio/cameraEval.ts', 'Posisi, arah, dan lensa kamera film pada satu frame.'],
  ['Drone', 'src/sim/drone.ts', 'Drone kamera: tenaga, rem, belok, gimbal, dan bank yang halus, dengan bantuan mengunci, mengikuti, dan memutari subjek. Dikemudikan pilot (`dronePilot.ts`), atau dari kode untuk membuat klip.'],
  ['CameraTake', 'src/studio/cameraTake.ts', 'Klip gerakan kamera per frame film, mis. penerbangan drone: dihaluskan, dipotong, disambung, ikut slow-mo, dan bisa dijadikan key.'],
  ['Pen', 'src/graphics/pen.ts', 'Pena untuk grafis film: kaca gelap, kapsul, kartu, teks, garis.'],
  ['FILM_FONT', 'src/graphics/font.ts', 'Google Sans untuk semua huruf di film: grafis, subtitle, dan layar atau label alat di map.'],
  ['follow', 'src/graphics/follow.ts', 'Kartu yang mengikuti titik di dunia, dan menempel di tepi layar saat titiknya tidak terlihat.'],
  ['drawIcon', 'src/graphics/icons.ts', 'Ikon garis untuk grafis film: lokasi, air, kolam, larutan, pemantauan.'],
  ['wordTimes', 'src/graphics/caption.ts', 'Waktu tiap kata dari rekaman suara.'],
  ['registerOverlay', 'src/studio/filmOverlay.ts', 'Grafis khusus satu scene yang ditulis sebagai kode.'],
  ['scheduleNarration', 'src/sound/narration.ts', 'Jadwal kalimat narasi dengan jeda rata, tidak mendahului kejadian yang terkunci.'],
  ['filmAnimators', 'src/sim/filmAnimators.ts', 'Benda map yang bergerak menurut waktu film.'],
  ['FilmSound', 'src/sound/film.ts', 'Mencampur semua suara scene, sama di Studio dan di hasil render.'],
  ['solveExcavatorIK', 'src/sim/vehicles/excavatorIK.ts', 'Lengan excavator mengikuti titik ujung gigi bucket.'],
  ['TipPathDriver', 'src/sim/vehicles/excavatorIK.ts', 'Excavator menggali menurut jalur yang dijadwalkan.'],
  ['buildSpecTerrain', 'src/sim/worlds.ts', 'Tanah dan dinding sebuah map tanpa gambar, untuk mengukur tempat dari skrip.'],
  ['rimAt', 'src/sim/redrockReach.ts', 'Bibir lembah Sungai Redrock di potongan z mana pun. Pasangannya `channelAt` (muka air) dan `reachHeight` (tinggi tanah).'],
  ['buildRedrockBanks', 'src/sim/redrockBanks.ts', 'Mengisi tepi sungai yang dalam: batu di garis air, longsoran di lereng, alang-alang, semak, dan pohon di bibirnya.'],
  ['NavSystem', 'src/sim/nav.ts', 'Mencari jalan kaki antar titik, termasuk lantai atas dan gua.'],
  ['Locomotion', 'src/sim/locomotion.ts', 'Badan yang berjalan, berlari, melompat, dan jongkok. Sama untuk Playtest dan film.'],
  ['HorseLocomotion', 'src/sim/horseLocomotion.ts', 'Kuda dari jalan sampai gallop, rem, dan lompat.'],
  ['VehicleManager', 'src/sim/vehicles/vehicleManager.ts', 'Semua kendaraan: naik turun, pintu, gas, rem, suspensi, bak, dan lengan.'],
  ['Kit', 'src/sim/kit.ts', 'Membangun bangunan yang bentuk dan dindingnya selalu cocok.'],
  ['CaveTube', 'src/sim/caveTube.ts', 'Lorong gua dari daftar titik: belok, turun, naik, melebar. Lantai, atap, dinding, kamera, dan pencarian jalannya dari bentuk yang sama, dan ujungnya bisa dijahit ke gua lain (`sew`).'],
  ['Sinkhole', 'src/sim/sinkhole.ts', 'Lubang runtuhan terbuka ke langit dengan birai melingkar, jadi orang bisa naik dari dasar ke permukaan.'],
  ['caveGeometry', 'src/sim/caveView.ts', 'Mesh lorong gua (`tubeGrids`), sambungan (`loft`, `flange`), dan dinding lubang runtuhan (`sinkholeGeometry`).'],
  ['sunbeam', 'src/sim/caveView.ts', 'Berkas matahari yang masuk lewat sebuah lubang. Arah dan warnanya ikut look.'],
  ['sculptor', 'src/sim/caveRock.ts', 'Pahatan gua: stalaktit, pilar, tonggak kapur, dan runtuhan. Di berkas yang sama `rockMaterial`, batu yang bercahaya sendiri.'],
  ['shell', 'src/sim/interiors.ts', 'Bangunan berongga yang bisa dimasuki, beserta perabotnya.'],
  ['scatter', 'src/sim/scatter.ts', 'Ribuan benda berulang (pohon, batu) per petak: yang di luar layar dibuang, yang tampak kecil diringkas.'],
  ['mergeSiblings', 'src/sim/merge.ts', 'Melebur potongan diam bermaterial sama, misalnya bodi mobil atau gedung.'],
  ['freeTree', 'src/sim/gpu.ts', 'Melepas geometri, material, dan tekstur dari kartu grafis.'],
  ['mulberry32', 'src/sim/mathx.ts', 'Angka acak yang selalu sama untuk benih yang sama. Jangan pakai Math.random di film.'],
];

/** Yang bisa diperintahkan ke aktor dan kuda di SceneBuilder. */
export const SCENE_ACTIONS: Array<[method: string, about: string]> = [
  ['move', 'Aktor tiba di titik pada detik itu. Jarak dan waktu menentukan jalan atau lari.'],
  ['path', 'Sama, lewat jalur melengkung yang digambar.'],
  ['act', 'Pose, ekspresi, arah kepala, duduk, benda di tangan.'],
  ['say', 'Dialog dengan rekaman suara. Mulut mengikuti kerasnya suara.'],
  ['line', 'Dialog teks saja. Mulut mengikuti huruf.'],
  ['jump', 'Lompat.'],
  ['ragdoll', 'Jatuh lemas dengan dorongan, lalu bangkit.'],
  ['ride', 'Kuda menuju titik: 1.8 jalan, 3.8 trot, 7.6 gallop (m/dtk).'],
  ['horseDo', 'Kuda berdiri di kaki belakang, melompat, mengerem, jatuh, atau berhenti.'],
  ['mount', 'Naik kuda: standing, running, immediate.'],
  ['dismount', 'Turun dari kuda.'],
  ['sfx', 'Efek suara dari daftar Efek suara.'],
  ['music', 'Musik dari daftar Rekaman, mengecil saat dialog.'],
  ['ambience', 'Suasana yang diulang.'],
  ['mix', 'Satu file mix jadi untuk seluruh scene.'],
  ['shot', 'Potongan kamera baru: lensa, fokus, guncangan, dan kuncinya.'],
  ['slowmo', 'Gerak lambat. Simulasinya ikut melambat.'],
  ['insert', 'Menyisipkan waktu tanpa mengubah angka lain.'],
  ['graphic', 'Grafis dari daftar Grafis di atas gambar 3D.'],
  ['insertGraphic', 'Menyisipkan grafis layar penuh.'],
  ['bullet', 'Peluru yang bisa diikuti kamera.'],
  ['slideDoor', 'Menggeser pintu map.'],
];

const range = (p: LookParam) =>
  p.kind === 'number' ? `${p.min} sampai ${p.max}${p.unit ? ' ' + p.unit : ''}` : p.kind === 'choice' ? p.options.map((o) => o.id).join(', ') : p.kind === 'color' ? 'warna' : 'nyala atau mati';
const clock = (sec: number) => (sec < 60 ? `${sec} dtk` : `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`);
const from = <T>(o: Record<string, T>, row: (id: string, v: T) => string[]): Rows => Object.entries(o).map(([id, v]) => ['`' + id + '`', ...row(id, v)]);

export const SECTIONS: Section[] = [
  {
    title: 'Base map', file: 'src/maps/catalog.ts', head: ['Id', 'Nama', 'Isi'],
    use: 'Titik awal map. Terkunci: project selalu memakai salinannya. Base map buatan user ada di folder `maps/`.',
    rows: BASE_MAPS.map((m) => [`\`${m.id}\``, m.name, m.about]),
  },
  {
    title: 'Perubahan map', file: 'src/sim/customMap.ts', head: ['Jenis', 'Guna'],
    use: 'Isi `elements` di map project. Meter, `yaw` dalam derajat. Mengubah rumah dummy jadi rumah asli = `clear` petaknya, lalu taruh yang baru.',
    rows: from(MAP_ELEMENTS, (_id, about) => [about]),
  },
  {
    title: 'Kendaraan', file: 'src/sim/vehicles/catalog.ts', head: ['Id', 'Nama', 'Isi'],
    use: "Bisa dinaiki di map mana pun: `{ kind: 'vehicle', vehicle: 'pickup', x, z, yaw }`. Satu mesin untuk semua.",
    rows: from(VEHICLES, (_id, v) => [v.label, v.about]),
  },
  {
    title: 'Benda', file: 'src/assets/catalog.ts', head: ['Id', 'Nama', 'Kelompok', 'Isi'],
    use: "Di map: `{ kind: 'asset', asset: 'gold_chest', x, z }`. Di film set: `asset('gold_chest')`.",
    rows: from(ASSETS as Record<string, AssetEntry>, (_id, a) => [a.name, a.group, a.license ? `${a.about} ${a.license}` : a.about]),
  },
  {
    title: 'Tumbuhan', file: 'src/assets/plants.ts', head: ['Id', 'Nama', 'Tinggi biasa', 'Isi'],
    use: "Di map: `{ kind: 'plant', plant: 'oak', x, z, tall: 9 }`. Di kode map: `tree` dan `bush` (`src/sim/props.ts`), atau `kit.plant`. Jenis baru: `scripts/trees/species.mjs`, lalu `npm run trees`.",
    rows: from(PLANTS, (_id, p) => [p.name, `${p.tall} m`, p.about]),
  },
  {
    title: 'Look', file: 'src/look/presets.ts', head: ['Id', 'Nama', 'Jenis', 'Isi'],
    use: 'Suasana dipilih per scene di panel Look. Filter bisa jadi klip di timeline. Preset buatan user ada di folder `looks/`.',
    rows: LOOK_PRESETS.map((l) => [`\`${l.id}\``, l.name, l.kind, l.about]),
  },
  {
    title: 'Slider look', file: 'src/look/params.ts', head: ['Id', 'Kelompok', 'Nama', 'Rentang'],
    use: `Satu shader untuk semua look. ${LOOK_PARAMS.length} pengatur dalam ${LOOK_GROUPS.length} kelompok, semuanya bisa diberi key.`,
    rows: LOOK_PARAMS.map((p) => [`\`${p.id}\``, p.group, p.label, range(p)]),
  },
  {
    title: 'Pemeran', file: 'src/studio/cast.ts', head: ['Id', 'Nama', 'Peran', 'Pakaian'],
    use: "`b.actor('id', 'walt', 'Nama', x, z, arah)`. Pemeran buatan user disimpan lewat panel Cast.",
    rows: CAST.map((c) => [`\`${c.id}\``, c.name, c.role, c.outfit]),
  },
  {
    title: 'Potongan kostum', file: 'src/studio/wardrobeParts.ts', head: ['Kelompok', 'Potongan'],
    use: `Dipadukan bebas di pemeran mana pun. Bentuk badan: ${BODY_SHAPES.map((b) => b.id).join(', ')}.`,
    rows: PIECE_CATS.map((c) => [c.label, Object.entries(PIECES).filter(([, p]) => p.cat === c.id).map(([id, p]) => `\`${id}\` ${p.label}`).join(' · ')]),
  },
  {
    title: 'Kuda', file: 'src/sim/horseCustomization.ts', head: ['Bulu', 'Nama', 'Kuda siap pakai'],
    use: "`b.horse('id', 'Nama', 'bay', x, z, arah)`. Pelana, surai, dan ekor diatur di panel Cast.",
    rows: from(HORSE_COATS as Record<string, { label: string }>, (id, c) => [c.label, BUILTIN_HORSES.flatMap((h) => (h.kind === 'horse' && h.coat === id ? [h.name] : [])).join(', ')]),
  },
  { title: 'Pose', file: 'src/studio/cast.ts', head: ['Id', 'Gerak'], use: "`b.act('id', detik, 'point', 'serious')`.", rows: from(GESTURES, (_id, g) => [g]) },
  { title: 'Ekspresi', file: 'src/sim/face.ts', head: ['Id', 'Wajah'], use: 'Dipakai di `b.act`.', rows: from(EXPRESSIONS, (_id, e) => [e]) },
  { title: 'Perintah scene', file: 'src/studio/filmKit.ts', head: ['Nama', 'Guna'], use: 'Fungsi `SceneBuilder`. Semua waktu dalam detik.', rows: SCENE_ACTIONS.map(([m, about]) => [`\`b.${m}\``, about]) },
  {
    title: 'Kurva', file: 'src/studio/curves.ts', head: ['Id', 'Nama'],
    use: 'Transisi antar key, sama untuk kamera, gerak, dan look. Kurva sendiri dibuat di Graph Editor.',
    rows: CURVE_PRESETS.map((c) => [`\`${c.id}\``, c.label]),
  },
  {
    title: 'Grafis', file: 'src/graphics/clips.ts', head: ['Id', 'Nama', 'Isi', 'Isian'],
    use: "Dari baris Grafis di timeline, atau `b.graphic(2, 5, 'judul', { judul: 'Copper Valley' })`.",
    rows: GRAPHICS.map((g) => [`\`${g.id}\``, g.label, g.about, g.fields.map((f) => f.id).join(', ')]),
  },
  {
    title: 'Efek suara', file: 'src/sound/library.ts', head: ['Id', 'Nama', 'Sumber'],
    use: "`b.sfx(detik, 'gunshot', 0.9, 'caleb')`. Derap kuda berbunyi sendiri menurut lajunya.",
    rows: from(SOUNDS, (id, s) => [s.name, layersOf(id as Sound).length ? 'rekaman' : 'sintesis']),
  },
  {
    title: 'Rekaman', file: 'src/sound/library.ts', head: ['Id', 'Nama', 'Panjang', 'Isi'],
    use: "`b.music(0, 60, 'showdown')` atau `b.ambience(0, 60, 'crickets')`. Berkasnya di `public/audio`.",
    rows: from(RECORDINGS as Record<string, Recording>, (_id, r) => [r.name, clock(r.sec), r.license ? `${r.about} ${r.license}` : r.about]),
  },
  { title: 'Musik penanda', file: 'src/sound/library.ts', head: ['Id', 'Nama', 'Tempo'], use: 'Musik buatan mesin untuk mengira tempo. Diam begitu scene punya musik sungguhan.', rows: from(MOODS, (_id, m) => [m.name, `${m.bpm} bpm`]) },
  { title: 'Alat kode', file: 'src/catalog.ts', head: ['Nama', 'Berkas', 'Guna'], use: 'Cek di sini sebelum menulis fungsi baru.', rows: TOOLS.map(([name, file, about]) => [`\`${name}\``, `\`${file}\``, about]) },
];

export function catalogMarkdown(): string {
  const anchor = (t: string) => t.toLowerCase().replace(/ /g, '-');
  const cell = (s: string) => s.replace(/\|/g, '\\|');
  const out = [
    '# Katalog Rigmo',
    '',
    'Semua yang sudah ada dan bisa dipakai lagi. Dibuat dari kode, jangan diedit tangan: `npm test catalog -- --tulis`.',
    '',
    'Butuh sesuatu yang belum ada? Buat, lalu daftarkan di berkas yang tertulis di bagiannya supaya bisa dipakai project berikutnya.',
    '',
    ...SECTIONS.map((s) => `- [${s.title}](#${anchor(s.title)}) (${s.rows.length})`),
  ];
  for (const s of SECTIONS) {
    out.push('', `## ${s.title}`, '', s.use, '', `Daftar baru di \`${s.file}\`.`, '');
    out.push(`| ${s.head.join(' | ')} |`, `| ${s.head.map(() => '---').join(' | ')} |`);
    for (const r of s.rows) out.push(`| ${r.map(cell).join(' | ')} |`);
  }
  return out.join('\n') + '\n';
}
