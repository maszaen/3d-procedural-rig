/**
 * Daftar semua gerakan yang bisa dipakai lagi, dan catatan gerakan tiap pemain di satu scene. Setiap kali satu gerakan dipanggil,
 * ia mencatat dirinya sendiri, jadi tiap scene punya daftar geraknya tanpa ditulis tangan (`npm run scene` menulisnya).
 */
import type * as T from 'three';
import type { Human } from './human';

export interface Move { id: string; /** benda patokannya */ by: string; variants: string; call: string }
/** Tambahkan di sini setiap membuat gerakan baru. */
export const MOVES: Move[] = [
  { id: 'angkat jerat', by: 'lingkaran talinya', variants: 'pelan atau cepat, dua tangan atau satu, ditahan di depan dada, dilepas ke tarikan talinya', call: 'liftOff(h, { start, clear, out, letGo, rope })' },
  { id: 'tergantung di tali', by: 'lubang di baloknya', variants: 'menendang lalu lemas, pura-pura mati lalu meronta, kepalannya di dalam jerat, talinya memuntir badannya', call: "new FreeBody({ ties: [{ joint: 'neck', to, length }] }), thrash(t, q), kickOnce(t, q, at)" },
  { id: 'jatuh ke air', by: 'muka airnya', variants: 'kaki duluan dan lurus, mencari pijakan di udara, lemas sesudah masuk', call: 'body.record(t, n, (t, q) => { q.lock = 1 })' },
  { id: 'berenang ke atas', by: 'arah kepalanya', variants: 'tenang, sekuat tenaga, kehabisan napas', call: 'climb(t, q, body, { hard })' },
  { id: 'menginjak air', by: 'muka airnya', variants: 'tenang, panik, tangannya di bawah', call: 'tread(t, q, { hard })' },
  { id: 'menyelam', by: 'muka airnya', variants: 'kepala duluan lalu mendatar, seberapa curam, kaki duluan dengan mendorong air ke atas', call: 'plunge(n, q, body, { yaw, steep, flat, down }), sweep(t, q)' },
  { id: 'berenang gaya bebas', by: 'arah kepalanya', variants: 'melawan arus, melemah', call: 'crawl(t, q, body, { rate, hard })' },
  { id: 'terguling dibawa arus', by: 'arusnya', variants: 'sekali putar ke belakang, sambil miring, tersentak-sentak', call: 'bowled(u, q, { yaw, turns, roll }), gusts([t, …])' },
  { id: 'berenang ke tepi', by: 'arah tepinya', variants: 'sekuat tenaga menyeberangi arus, melemah', call: 'across(t, q, body, { way, lean, hard })' },
  { id: 'menyambar pegangan di arus', by: 'batu atau akarnya', variants: 'satu tangan, tertahan sebentar lalu terlepas', call: "body.o.ties = [{ joint: 'R', to, length }], h.pin('R', t, t1, at)" },
  { id: 'menggulung tali', by: 'tali yang mengapung', variants: 'dililit di lengan bawah, di telapak', call: "coiled(stage, h, 'L', much), RopeRun" },
  { id: 'tertahan di tali', by: 'tempat talinya tersangkut', variants: 'di leher, terbentang di arus seperti bendera, tangannya mencari talinya', call: "body.o.ties = [{ joint: 'neck', to, length }], streamer(q, body, to, lean)" },
  { id: 'menarik badan di tali', by: 'talinya', variants: 'tangan demi tangan, satu tangan saja, berapa kali tarikan', call: 'hauling(t0, t1, pulls, far, reach, only)' },
  { id: 'merebahkan diri ke arus', by: 'arusnya', variants: 'mundur dengan tangan terbuka', call: 'body.record(...), q.tip = [0, -56]' },
  { id: 'membidik', by: 'sasarannya', variants: 'berdiri, condong lewat pagar, ke langit, dari menyilang di dada', call: 'aimRifle(stage, h, from, to, at, up)' },
  { id: 'mengisi senapan', by: 'kunci senapan dan tas pelurunya', variants: 'tenang, gemetar', call: 'reload(h, aim, t, { slow, clumsy })' },
  { id: 'melepas topi', by: 'pinggir topinya', variants: 'tangan mana, pelan atau cepat, ditekan ke dada', call: "capToChest(stage, h, 'rekrut', t, { side, out })" },
  { id: 'menginjak', by: 'benda di lantai', variants: 'tali, papan', call: 'travel(h, t, way, { floor })' },
  { id: 'mencengkeram tepi', by: 'batu atau tepi lantai di atasnya', variants: 'satu tangan, meleset dulu, dua tangan', call: "h.pin('R', t, t1, at).hand(t, 'R', 'cakar')" },
  { id: 'memotong tali', by: 'titik di talinya dan arahnya', variants: 'berapa kali menggergaji, berhenti di tengah, urat demi urat', call: 'sawRope(h, { at, along, strokes, from, to, deep }, world)' },
  { id: 'menarik tangan dari ikatan', by: 'ikatan di pergelangannya', variants: 'tangan mana, pelan atau dipaksa', call: "bonds.slipOut('right', t)" },
  { id: 'meloncat minggir', by: 'titik mendaratnya', variants: 'ke samping, ke depan, mundur, turun dari peti, terhuyung sesudahnya', call: 'leapAside(h, t, [x, z], { turn, high, reel, drop })' },
  { id: 'terhantam dari belakang', by: 'tepi rendah di depannya', variants: 'terdorong jauh atau dekat, satu tangan masih meraih sesuatu', call: 'slammed(h, t, { L, R })' },
  { id: 'membekap', by: 'mulut orangnya', variants: 'tangan mana, sampai kapan', call: "muffle(h, who, 'R', t0, t1)" },
  { id: 'menggigit tangan', by: 'tangan yang membekapnya', variants: 'tangan mana yang digigit', call: "biteFree(h, holder, 'R', t)" },
  { id: 'janji kelingking', by: 'titik pertemuan kedua jari', variants: 'mengajak, menyambut, membalas, melepas', call: 'linkPinkies(first, second, beat)' },
  { id: 'jalan', by: 'jalur di lantai', variants: 'lesu, biasa, tergesa, melenggok, sambil menatap sesuatu, berbalik dulu', call: 'travel(h, t, [[x, z]], { speed })' },
  { id: 'lari', by: 'jalur di lantai', variants: 'lari kecil 4, kencang 7, sekuat tenaga 9 m/dtk, sudah berlari sejak frame pertama, mengerem di ujungnya', call: 'travel(h, t, way, { speed: 9 })' },
  { id: 'berputar', by: 'hadap yang dituju', variants: 'ragu, biasa, kaget', call: 'travel(h, t, [], { turn })' },
  { id: 'mengendap', by: 'jalur di lantai', variants: 'lutut menekuk, jongkok rendah', call: "travel(h, t, way, { stance: 'sneak' })" },
  { id: 'berlutut', by: 'lantai', variants: 'satu lutut dulu lalu dua, setengah berlutut, duduk di atas tumit, lemas, maju atau mundur', call: 'kneelDown(h, t)' },
  { id: 'bergeser di atas lutut', by: 'lantai', variants: 'maju, mundur, pelan', call: 'kneeWalk(h, t, 0.22)' },
  { id: 'bangun berdiri', by: 'lantai', variants: 'dari dua lutut, dari satu lutut, sambil mundur dari tempat tidur atau meja', call: 'standUp(h, t)' },
  { id: 'memungut dari lantai', by: 'letak bendanya', variants: 'tangan terdekat, kembali berdiri, tetap jongkok', call: 'pickUp(h, t, at)' },
  { id: 'melempar jauh', by: 'titik sasarannya', variants: 'pelan, sekuat tenaga, tangan kiri atau kanan', call: 'throwFar(h, t, target)' },
  { id: 'mengetuk', by: 'titik di pintu', variants: 'berapa kali, cepat, keras', call: 'knock(h, t, at)' },
  { id: 'menyambar dari meja', by: 'letak bendanya', variants: 'tangan mana, tangan lain menahan di tepi meja, cepat atau pelan', call: 'snatch(h, t, at, { brace })' },
  { id: 'mendorong', by: 'punggung, dada, atau lengan orangnya', variants: 'dari belakang, berhadapan, dua tangan, satu tangan, pelan, keras', call: 'shove(h, who, t)' },
  { id: 'selangkah', by: 'yang dihindari atau didekatinya', variants: 'mundur, menyamping, maju, tenang atau tergesa', call: 'stepAside(h, t)' },
  { id: 'mengalungkan', by: 'lingkaran talinya', variants: 'dari paku atau dari tangan, tangan mana yang memegang dulu', call: 'putOn(h, t0, { from })' },
  { id: 'tangan bertaut', by: 'perutnya sendiri', variants: 'di perut, di dada, saling meremas', call: 'claspHands(h, t0, t1)' },
  { id: 'terdorong', by: 'arah dorongannya', variants: 'ke depan, mundur, ke samping, menolak', call: 'stumble(h, t)' },
  { id: 'jatuh lemas', by: 'dorongan atau tabrakannya', variants: 'didorong, ditabrak, dari berdiri atau sambil lari, tergeletak, atau bangun sendiri sesudahnya. Ragdoll aplikasi', call: 'fallLimp(h, t, { push: [x, y, z], rise })' },
  { id: 'mendorong sambil lari', by: 'dada atau bahu orangnya', variants: 'dua tangan, tanpa berhenti berlari', call: 'ram(h, who, t)' },
  { id: 'limbung di tepi', by: 'arah jurangnya', variants: 'di belakang, di depan, di samping, sedikit atau nyaris jatuh', call: 'teeter(h, t, { way: 180 })' },
  { id: 'melangkahi palang', by: 'jarak dan tinggi palangnya', variants: 'kaki kiri atau kanan dulu, pelan', call: 'stepOver(h, t, { ahead, high })' },
  { id: 'melompat turun', by: 'tinggi tepinya', variants: 'sejauh apa mendaratnya, kaki mana dulu', call: 'hopDown(h, t, { drop })' },
  { id: 'membuka pintu', by: 'gagang pintu', variants: 'mendorong dan masuk, menarik dan keluar, membukakan dari dalam', call: 'door.push(h, t), door.pull(h, t), door.draw(h, t)' },
  { id: 'menutup pintu', by: 'gagang pintu', variants: 'membelakangi pintu (bawaan), ditarik sambil berjalan keluar, menghadap pintu', call: "door.shut(h, t, 'behind')" },
  { id: 'menurunkan kaki dari meja', by: 'tepi mejanya', variants: 'kursinya terdorong mundur, kaki kiri atau kanan dulu, pelan', call: 'bootsDown(h, t)' },
  { id: 'duduk', by: 'bangku atau kursi di belakangnya', variants: 'tinggi dudukan mana pun, bungkuk sesudahnya', call: 'j.sit({ seat })' },
  { id: 'bangun dari duduk', by: 'dudukannya', variants: 'biasa, terlonjak', call: 'getUp(h, t)' },
  { id: 'pingsan', by: 'lantai di depannya', variants: 'rebah ke kanan atau ke kiri, sambil menjangkau sesuatu, berakhir tepat di sikap yang diminta', call: 'crumple(h, t, { side, way, reaching, into: sprawled({ x, y, z, way }) })' },
  { id: 'tergeletak', by: 'lantai', variants: 'miring ke kanan atau ke kiri, sikapnya selalu sama persis', call: 'lieStill(h, t, sprawled({ x, y, z, way, side }))' },
  { id: 'tersungkur', by: 'lantai', variants: 'sambil berlari, satu tangan melindungi dadanya, terseret, lama di lantai, mukanya terangkat', call: "tripDown(h, t, { guard: 'L', stay })" },
  { id: 'bangun dari lantai', by: 'lantai', variants: 'tersentak sambil batuk, satu tangan melindungi dadanya, sampai berlutut atau berdiri, pelan', call: 'riseUp(h, t, { coughs, guard, to })' },
  { id: 'menyerahkan', by: 'gagang bendanya', variants: 'tangan mana, digenggam berdua dulu sebelum dilepas', call: 'passOver(giver, taker, { offer, meet, give, at, along })' },
  { id: 'menerima', by: 'gagang bendanya', variants: 'tangan mana, menyusul di gagang yang sama', call: 'passOver(giver, taker, { offer, meet, give, at, along })' },
  { id: 'menyuapkan minum', by: 'bibir orang yang berbaring', variants: 'tangan mana yang memegang botolnya, berapa teguk', call: 'giveDrink(carer, child, { reach, lift, drink, done, lay, sips })' },
  { id: 'menyentuh pelan', by: 'titik di badan orang lain', variants: 'pipi, leher, lengan, diam atau mengelus', call: "touchGently(h, 'R', t0, meet, t1, at, { stroke })" },
  { id: 'menutup mulutnya', by: 'mulutnya sendiri', variants: 'dua tangan bertumpuk, satu tangan', call: 'coverMouth(h, t0, t1)' },
  { id: 'menyentak kalungnya', by: 'benda di kalungnya', variants: 'tangan mana, ke arah mana ditariknya', call: "snapCord(stage, h, 'R', t)" },
  { id: 'membawa lampu', by: 'gagang lampunya', variants: 'di samping pinggul, terangkat di depannya', call: "lampArm(h, 'R', t0, t1, { how: 'ahead' })" },
  { id: 'meraba dinding', by: 'dinding di sampingnya', variants: 'tangan mana, sambil berjalan', call: "feelWall(h, 'L', t0, t1, wall)" },
  { id: 'menyenggol dinding', by: 'dinding di sampingnya', variants: 'bahu mana, pelan atau keras', call: "graze(h, t, 'L')" },
  { id: 'keningnya terbentur', by: 'batu atau balok yang rendah', variants: 'tangan mana yang memegang keningnya, sebentar atau lama', call: 'conk(h, t, { hand, hold })' },
  { id: 'meraut kayu', by: 'kayu dan pisaunya', variants: 'tangan mana yang memegang pisau, secepat apa', call: 'whittle(h, t0, t1, { every, knife })' },
];

/**
 * Tangan memegang titik yang bergerak: mulai meraih di `reach`, tepat di sana dari `from` sampai `to`, lalu melepas selama `out` frame.
 */
export function touchAt(h: Human, side: 'L' | 'R', reach: number, from: number, to: number, at: (t: number) => T.Vector3, o: { out?: number; by?: 'palm' | 'pinch' | 'index'; space?: 'set' | 'world' } = {}) {
  const out = o.out ?? 9;
  return h.pin(side, reach, to + out, at, { in: Math.max(1, from - reach), out, by: o.by ?? 'palm', space: o.space });
}

/** Gerakan yang dilakukan seorang pemain: frame, gerakannya, dan caranya. */
export const deeds = new WeakMap<Human, Array<{ t: number; id: string; how: string }>>();
export function note(h: Human, t: number, id: string, how = '') {
  const list = deeds.get(h) ?? [];
  if (!list.length) deeds.set(h, list);
  list.push({ t, id, how });
}

/** Panggung yang gerakannya mau dicatat: pemain, warga, dan jam filmnya. */
interface Played { show: { film(t: number): number; length: number; shotAt(t: number): { name: string } }; people?: Record<string, Human>; extras?: Array<{ h: Human }> }
/** Catatan semua gerakan di satu scene, urut waktu, sebagai Markdown. `npm run scene` menulisnya ke folder skripnya. */
export function moveRecord(title: string, stage: Played) {
  const all = [...Object.values(stage.people ?? {}), ...(stage.extras ?? []).map((e) => e.h)].flatMap((h) => (deeds.get(h) ?? []).filter((d) => d.t >= 0 && d.t < stage.show.length).map((d) => ({ ...d, who: h.id, f: Math.round(stage.show.film(d.t)) }))).sort((a, b) => a.f - b.f || a.who.localeCompare(b.who));
  if (!all.length) return null;
  const clock = (f: number) => `${Math.floor(f / 1440)}:${((f / 24) % 60).toFixed(1).padStart(4, '0')}`, used = MOVES.filter((m) => all.some((d) => d.id === m.id));
  return [
    `# Gerakan · ${title}`, '', 'Ditulis sendiri oleh `npm run scene`, jangan diubah dengan tangan. Daftar semua gerakan yang tersedia ada di `src/sim/acting/moveList.ts`.', '',
    '## Yang dipakai', '', '| Gerakan | Berapa kali | Patokannya | Panggilan |', '| --- | ---: | --- | --- |',
    ...used.map((m) => `| ${m.id} | ${all.filter((d) => d.id === m.id).length} | ${m.by} | \`${m.call.replace(/\|/g, '\\|')}\` |`), '',
    '## Urut waktu', '', '| Waktu | Frame | Kejadian | Siapa | Gerakan | Caranya |', '| ---: | ---: | --- | --- | --- | --- |',
    ...all.map((d) => `| ${clock(d.f)} | ${d.f} | ${stage.show.shotAt(d.t).name} | ${d.who} | ${d.id} | ${d.how} |`), '',
  ].join('\n');
}
