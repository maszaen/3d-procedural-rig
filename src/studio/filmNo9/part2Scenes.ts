/**
 * part2Scenes.ts — Babak 6 s/d 10 Film Orisinal YouTube Long-Form "NO. 9 TO NOWHERE" (10m 50s / 15.600 Frame @ 24 FPS).
 *
 * Melanjutkan cerita utuh menuju klimaks & penutup sinematik di 5 lokasi nyata lainnya pada peta `town`:
 *   • SC06 (10:50–13:00): Red Saloon 2 Lantai & Running Two-Hand Vault Mount di Main Street
 *   • SC07 (13:00–15:10): Api Unggun Hutan Utara & Tambang Emas Tua
 *   • SC08 (15:10–17:20): Gua Kristal Rahasia & Kejaran Gallop Maut (14-Partikel Horse Ragdoll + Front-First Get-Up!)
 *   • SC09 (17:20–19:30): Peradilan Main Street (Moving Canter Front-Slide Dismount) & Penjara Kantor Sheriff
 *   • SC10 (19:30–21:40): Dermaga Danau, Kapal Uap & Grand Sunset Crane Finale (Total 21:40!)
 */
import type { RigmoProject } from '../rigmoFormat';
import { SceneBuilder } from './filmBuilder';

/* ═══════════════════════ SC06 (10:50–13:00 · 130s): RAHASIA LANTAI DUA RED SALOON ═══════════════════════ */
function buildScene06Saloon(): RigmoProject {
  const s = new SceneBuilder({
    id: 'no9_sc06_saloon',
    title: 'SC06 · Rahasia Lantai Dua Red Saloon (Saloon & Vault Mount · 10:50–13:00)',
    summary:
      'Di lantai 2 Red Saloon, Doc menyatukan dua potongan peta Abe dan mengungkap rahasia Gua Kristal. Saat Jack & Silas mendobrak masuk, Clara melakukan Running Two-Hand Vault Mount ke Blaze di Main Street!',
    durationSec: 130,
    audioMood: 'saloon',
    workEye: [-6.0, 5.2, 1.5],
    workTarget: [-12.5, 2.2, 8.5],
  });

  // Lantai 1 Red Saloon: y = 0.3, x ∈ [-18, -7], z ∈ [8.8, 16.5]; Balkon Lantai 2: y = 3.46, z = 7.4
  s.addActor({ id: 'moe', character: 'moe', name: 'Moe (Bartender)', x: -15.2, z: 12.6, y: 0.3, heading: 90, pose: 'hold', expression: 'neutral' })
    .addActor({ id: 'rosa', character: 'rosa', name: 'Rosa', x: -13.6, z: 7.4, y: 3.46, heading: 180, pose: 'talk', expression: 'focus' })
    .addActor({ id: 'doc', character: 'doc', name: 'Doc', x: -12.2, z: 7.4, y: 3.46, heading: -165, pose: 'inspect', expression: 'reading' })
    .addActor({ id: 'abe', character: 'abe', name: 'Abe', x: -10.8, z: 7.4, y: 3.46, heading: -135, pose: 'listen', expression: 'sad' })
    .addActor({ id: 'clara', character: 'clara', name: 'Clara', x: -12.5, z: 7.35, y: 3.46, heading: 180, pose: 'listen', expression: 'focus' })
    .addActor({ id: 'jack', character: 'jack', name: 'Jack', x: -12.5, z: 4.0, y: 0, heading: 0, pose: 'idle', expression: 'angry' })
    .addActor({ id: 'silas', character: 'silas', name: 'Silas Kane', x: -10.8, z: 3.6, y: 0, heading: 0, pose: 'fold', expression: 'smirk' })
    .addHorse({ id: 'blaze', name: 'Blaze', coat: 'chestnut', x: -10.2, z: 1.8, y: 0, heading: 90 });

  // ── 0s–44s: Balkon lantai 2 Red Saloon — Doc menyatukan dua potongan peta Abe & mengungkap lokasi Gua Kristal!
  s.pose('doc', 3.0, 'badge', 'surprise')
    .line('doc', 3.5, 'Lihat garis koordinat tinta ini, Clara! Ini bukan cuma peta tambang—ini peta Piagam Pendirian Kota 1899!')
    .pose('rosa', 10.5, 'whisper', 'focus')
    .line('rosa', 11.0, 'Tadi di Taman Air Mancur, Walikota Vance keceplosan menyebut Gua Kristal di utara hutan!')
    .pose('abe', 17.5, 'talk', 'sad')
    .line('abe', 18.0, 'Benar... mendiang ayahku mengunci Piagam Asli kota di peti kuningan dalam Gua Kristal agar tak dirampas sindikat!')
    .pose('clara', 25.0, 'point', 'focus')
    .line('clara', 25.5, 'Kalau kita bawa Piagam Asli itu ke hadapan Sheriff Walt dan seluruh warga, Vance tidak bisa berkutik lagi!')
    .pose('doc', 32.5, 'talk', 'smile')
    .line('doc', 33.0, 'Ambil catatan sandi ini! Aku dan Rosa akan memperlambat Walikota Vance di kota.')
    .pose('rosa', 39.0, 'shockBack', 'shock')
    .line('rosa', 39.5, 'Gawat—lihat ke bawah! Jack dan Silas baru saja berhenti di depan pintu Red Saloon!')

    // ── 44s–84s: Jack & Silas membanting pintu masuk lantai 1 Saloon -> Moe mengulur waktu dengan gaya tenang!
    .sound(45.0, 'doorSlam', 0.95)
    .move('jack', 52, -12.5, 11.8, -50, 0.3)
    .move('silas', 53, -11.2, 12.2, -70, 0.3)
    .pose('jack', 52.5, 'draw', 'angry')
    .line('jack', 53.0, 'Bartender! Di mana penambang tua dan perempuan peternak itu bersembunyi?!')
    .pose('moe', 58.5, 'shrug', 'smile')
    .line('moe', 59.0, 'Di sini cuma ada susu hangat, kopi pahit, dan pria berbandana yang baru jatuh di peron stasiun.')
    .pose('silas', 65.5, 'point', 'angry')
    .line('silas', 66.0, 'Jangan buang waktu, Jack! Aku dengar suara langkah sepatu bot di balkon lantai atas!')
    .pose('jack', 71.5, 'point', 'angry')
    .line('jack', 72.0, 'Awas kau, Bartender! Naik ke atas—jangan sampai mereka kabur lewat jalan depan!')
    .move('jack', 82, -11.5, 15.6, 180, 0.3)
    .move('silas', 83, -13.0, 15.6, 180, 0.3)

    // ── 84s–130s: CLARA LARI KELUAR SALOON -> RUNNING TWO-HAND VAULT MOUNT KE BLAZE YANG MULAI BERJALAN -> BELOK KE CHURCH STREET!
    .move('clara', 85, -14.8, 4.2, 105, 0)
    .move('abe', 86, -15.8, 7.2, 180, 0.3)
    .line('clara', 86.0, 'Pak Abe, ikut Rosa lewat pintu samping! Aku duluan ke Gua Kristal ambil jalannya—HYAA, BLAZE!!')
    .sound(88.5, 'whistle', 0.95)
    // Clara berlari penuh ke arah Blaze (x=-10.2, z=1.8) + trigger RUNNING VAULT MOUNT (mode = 'running')!
    .move('clara', 91.0, -10.8, 2.5, 78, 0)
    .mount('clara', 'blaze', 89.6, 'running')
    .sound(91.2, 'horseWhinny', 0.85)
    .horseMove('blaze', 96.5, 0.5, 0.8, 6.2, { directVelocity: true, spur: true })
    .horseMove('blaze', 103.5, 0.2, -32.0, 8.6, { directVelocity: true, spur: true })
    .move('jack', 102, -12.5, 5.2, 90, 0)
    .pose('jack', 103.0, 'shockBack', 'angry')
    .line('jack', 103.5, 'DIA LOMPAT NAIK SAMBIL LARI?! Cepat panggil kuda kita—kejar ke arah utara Church Street!!')
    .move('silas', 107, -11.2, 5.6, 90, 0)
    .pose('silas', 108.0, 'point', 'focus')
    .line('silas', 108.5, 'Tenang, Jack. Kita tahu persis jalan pintas ke Tambang Tua dan Gua Kristal. Mereka masuk perangkap!')
    .horseMove('blaze', 114.0, 0.2, -62.0, 9.2, { directVelocity: true, spur: true })
    .line('clara', 116.0, 'Terus, Blaze! Lewat Alun-Alun dan Gereja lurus ke hutan utara!')
    .horseAction('blaze', 126.5, 'stop');

  s.addShot({
    id: 'cam01',
    label: '01 · Establishing Balkon Lantai 2 Red Saloon',
    startSec: 0,
    endSec: 17.5,
    eye: [-12.5, 4.6, 0.2],
    target: [-12.4, 4.5, 7.4],
    toEye: [-10.2, 4.8, 2.2],
    toTarget: [-12.4, 4.5, 7.4],
    focal: 42,
    toFocal: 52,
    aperture: 0.4,
  })
    .addShot({
      id: 'cam02',
      label: '02 · Close-Up Diskusi Peta Gua Kristal di Balkon',
      startSec: 17.5,
      endSec: 44.0,
      eye: [-15.8, 4.9, 2.6],
      aimMode: 'lookActor',
      actorId: 'clara',
      actorBone: 'head',
      toEye: [-9.5, 4.9, 2.4],
      focal: 54,
      aperture: 0.45,
    })
    .addShot({
      id: 'cam03',
      label: '03 · Interior Lantai 1 Red Saloon — Moe Menahan Jack & Silas',
      startSec: 44.0,
      endSec: 71.0,
      eye: [-9.2, 1.95, 15.2],
      target: [-13.6, 1.5, 12.0],
      toEye: [-10.0, 1.85, 14.6],
      toTarget: [-13.2, 1.5, 12.2],
      focal: 34,
      shakeAtSec: [{ sec: 45.0, amp: 0.45, freq: 11 }],
    })
    .addShot({
      id: 'cam04',
      label: '04 · Jack & Silas Bergegas ke Tangga Belakang',
      startSec: 71.0,
      endSec: 84.5,
      eye: [-14.2, 1.9, 10.2],
      aimMode: 'lookActor',
      actorId: 'jack',
      actorBone: 'chest',
      toEye: [-12.8, 2.0, 11.4],
      focal: 32,
    })
    .addShot({
      id: 'cam05',
      label: '05 · HERO ACTION: Running Two-Hand Vault Mount Clara ke Blaze!',
      startSec: 84.5,
      endSec: 101.0,
      eye: [-6.5, 2.1, 6.2],
      aimMode: 'lookActor',
      actorId: 'clara',
      actorBone: 'chest',
      toEye: [-3.2, 2.2, 5.2],
      focal: 36,
      smoothness: 0.22,
    })
    .addShot({
      id: 'cam06',
      label: '06 · Reaksi Murka Jack & Silas di Depan Saloon',
      startSec: 101.0,
      endSec: 113.5,
      eye: [-8.2, 1.9, 1.8],
      aimMode: 'lookActor',
      actorId: 'jack',
      actorBone: 'head',
      toEye: [-9.2, 1.95, 2.4],
      focal: 46,
      aperture: 0.45,
    })
    .addShot({
      id: 'cam07',
      label: '07 · Tracking Gallop Clara Menembus Church Street ke Utara',
      startSec: 113.5,
      endSec: 130.0,
      eye: [5.5, 2.4, -30.0],
      aimMode: 'followActor',
      actorId: 'blaze',
      actorBone: 'chest',
      followOffset: [4.6, 2.1, 4.8],
      toFollowOffset: [5.8, 3.2, 6.5],
      focal: 34,
      smoothness: 0.24,
    });

  return s.build();
}

/* ═══════════════════════ SC07 (13:00–15:10 · 130s): API UNGGUN & TAMBANG EMAS TUA ═══════════════════════ */
function buildScene07Mine(): RigmoProject {
  const s = new SceneBuilder({
    id: 'no9_sc07_mine',
    title: 'SC07 · Api Unggun & Tambang Emas Tua (Camp & Old Mine · 13:00–15:10)',
    summary:
      'Hank & Billy membuntuti pasokan dinamit Silas dari Perkemahan Utara hingga ke dalam Terowongan Tambang Emas Tua. Bentrokan pecah—Silas terhempas ragdoll di atas rel lori tambang!',
    durationSec: 130,
    audioMood: 'mine',
    workEye: [41.5, 4.5, -134.5],
    workTarget: [45.0, 1.4, -145.5],
  });

  // Awal di Campfire (5, -150), lalu potong adegan ke Old Gold Mine (45, -144..-154)!
  s.addActor({ id: 'hank', character: 'hank', name: 'Hank', x: 8.4, z: -148.5, heading: -115, pose: 'inspect', expression: 'focus' })
    .addActor({ id: 'billy', character: 'billy', name: 'Billy', x: 7.4, z: -146.8, heading: -155, pose: 'listen', expression: 'surprise' })
    .addActor({ id: 'silas', character: 'silas', name: 'Silas Kane', x: 45.2, z: -138.0, heading: 180, pose: 'fold', expression: 'smirk' })
    .addHorse({ id: 'dusty', name: 'Dusty', coat: 'buckskin', x: 39.2, z: -139.2, heading: -90 });

  // ── 0s–30s: Perkemahan Hutan Utara (CAMP = 5, -150) — Hank & Billy menemukan jejak peti dinamit!
  s.pose('hank', 2.0, 'inspect', 'focus')
    .line('hank', 3.5, 'Api unggun ini masih hangat, Billy. Dan lihat cap di peti kayu itu—bertuliskan "TAMBANG TIMUR".')
    .pose('billy', 11.0, 'point', 'surprise')
    .line('billy', 11.5, 'Itu stempel gudang kargo Stasiun No. 9! Mereka menumpuk dinamit di perkemahan ini!')
    .pose('hank', 18.5, 'talk', 'angry')
    .line('hank', 19.0, 'Vance bukan cuma mau mencuri tambang—dia mau meledakkan mulut terowongan setelah emasnya dipindah!')
    .move('hank', 28, 12.5, -147.0, 90)
    .move('billy', 28, 11.5, -146.0, 90)
    .line('billy', 24.5, 'Cepat, Pak Hank! Tambang Tua cuma beberapa puluh meter di balik bukit timur!')

    // ── 31s–74s: CUT LOKASI KE TAMBANG EMAS TUA (MINE = 45, -144, interior z ∈ [-154, -145])!
    // Reposisi instan saat cut kamera (dist > 8.5m dalam <= 2 frame -> reset bersih di halaman Tambang Tua!)
    .move('hank', 31.2, 44.4, -141.6, 180)
    .move('billy', 31.2, 45.7, -141.0, 180)
    .move('hank', 42, 44.2, -146.8, 180)
    .move('billy', 43, 45.8, -146.5, 180)
    .pose('billy', 43.5, 'shockBack', 'surprise')
    .line('billy', 44.0, 'WAAAH!! Lihat lori di tengah rel itu, Pak Hank—penuh bongkahan emas murni!!')
    .pose('hank', 50.0, 'inspect', 'angry')
    .line('hank', 50.5, 'Dan di dinding sebelah kiri itu... peti dinamit merah siap sumbu. Benar dugaanku!')
    // Silas Kane melangkah masuk memblokir mulut portal kayu Tambang (45, -143.2)!
    .move('silas', 58, 45.0, -143.6, 180)
    .pose('silas', 58.5, 'draw', 'smirk')
    .line('silas', 58.8, 'Pemandangan yang indah, bukan? Sayangnya kalian tidak diundang masuk ke ruang kerja kami.')
    .pose('hank', 65.0, 'hips', 'angry')
    .line('hank', 65.5, 'Silas Kane! Kau pikir seluruh warga kota bakal diam kalau tambang ini kau ledakkan?!')
    .pose('silas', 71.0, 'talk', 'smirk')
    .line('silas', 71.5, 'Begitu Kereta No. 9 berangkat membawa emas ini, tidak akan ada lagi yang peduli soal tambang tua.')

    // ── 74s–130s: KONFRONTASI & RAGDOLL SILAS DI REL LORI TAMBANG -> Hank & Billy lari keluar -> STANDING MOUNT Dusty!
    .line('hank', 76.5, 'Billy, menyingkir ke kanan! Aku beri dia satu pelajaran gaya tukang pelana!!')
    .move('billy', 80, 46.2, -141.2, 0)
    .move('hank', 80.5, 44.8, -144.3, 0)
    .sound(80.8, 'impact', 1.0)
    .sound(81.0, 'thunder', 0.55)
    .ragdoll('silas', 80.8, [0.5, 1.35, 5.2], true, [0, 0.4, 0])
    .line('silas', 82.0, 'AGHHH!! Kau berani mendorongku ke rel besi?!')
    .line('billy', 86.0, 'Keren sekali, Pak Hank! Ayo cepat lari ke Dusty sebelum dia bangkit!')
    .move('hank', 93, 41.2, -139.6, -90)
    .move('hank', 96.5, 39.2, -138.62, -165)
    .move('billy', 94, 41.8, -137.8, -90)
    .sound(96.5, 'horseWhinny', 0.85)
    .mount('hank', 'dusty', 97.2, 'standing')
    .line('hank', 100.5, 'Billy, tunggu di pinggir jalur kota dan beritahu Sheriff Walt soal dinamit di tambang ini!')
    .pose('billy', 105.0, 'wave', 'smile')
    .line('billy', 105.5, 'Siap, Pak Hank! Hati-hati—Silas sudah berdiri lagi di pintu tambang!')
    .pose('silas', 104.0, 'point', 'angry')
    .line('silas', 109.5, 'Larilah sesukamu! Jack sudah menunggu Clara di depan Gua Kristal!')
    .horseMove('dusty', 107.0, 22.0, -139.5, 6.8, { directVelocity: true, spur: true })
    .horseMove('dusty', 117.0, 4.0, -139.5, 8.2, { directVelocity: true, spur: true })
    .line('hank', 114.5, 'Gua Kristal?! Pegangan, Dusty—kita harus menyusul Clara sekarang juga!!')
    .horseAction('dusty', 127.0, 'stop');

  s.addShot({
    id: 'cam01',
    label: '01 · Establishing Api Unggun Perkemahan Hutan Utara',
    startSec: 0,
    endSec: 16.0,
    eye: [12.5, 2.8, -144.0],
    target: [6.8, 1.2, -149.0],
    toEye: [10.6, 1.9, -145.6],
    toTarget: [7.6, 1.3, -148.0],
    focal: 34,
  })
    .addShot({
      id: 'cam02',
      label: '02 · Close-Up Peti Dinamit & Keputusan Menuju Tambang',
      startSec: 16.0,
      endSec: 31.0,
      eye: [11.2, 1.85, -149.2],
      aimMode: 'lookActor',
      actorId: 'hank',
      actorBone: 'head',
      toEye: [14.5, 2.2, -145.0],
      focal: 42,
    })
    .addShot({
      id: 'cam03',
      label: '03 · Portal Kayu Tambang Emas Tua ("MINE")',
      startSec: 31.0,
      endSec: 44.5,
      eye: [42.0, 2.6, -137.0],
      aimMode: 'lookActor',
      actorId: 'hank',
      actorBone: 'chest',
      toEye: [43.8, 2.0, -140.5],
      focal: 32,
    })
    .addShot({
      id: 'cam04',
      label: '04 · Cutaway Interior Terowongan Tambang & Lori Emas',
      startSec: 44.5,
      endSec: 57.5,
      eye: [45.0, 1.95, -143.2],
      target: [45.0, 1.2, -148.8],
      toEye: [44.6, 1.85, -144.0],
      toTarget: [45.0, 1.25, -148.5],
      focal: 28,
    })
    .addShot({
      id: 'cam05',
      label: '05 · Silas Kane Memblokir Portal Tambang',
      startSec: 57.5,
      endSec: 76.0,
      eye: [45.6, 1.75, -147.6],
      aimMode: 'lookActor',
      actorId: 'silas',
      actorBone: 'chest',
      toEye: [45.4, 1.8, -147.0],
      focal: 44,
      aperture: 0.45,
    })
    .addShot({
      id: 'cam06',
      label: '06 · Bentrokan & Ragdoll Silas Terhempas ke Rel Besi!',
      startSec: 76.0,
      endSec: 91.5,
      eye: [48.2, 2.1, -139.0],
      aimMode: 'lookActor',
      actorId: 'silas',
      actorBone: 'pelvis',
      toEye: [47.4, 1.95, -136.5],
      focal: 34,
      shakeAtSec: [{ sec: 80.8, amp: 0.72, freq: 14 }],
    })
    .addShot({
      id: 'cam07',
      label: '07 · Hero Standing Stirrup Mount Hank ke Dusty',
      startSec: 91.5,
      endSec: 109.5,
      eye: [36.4, 2.0, -135.2],
      aimMode: 'lookActor',
      actorId: 'hank',
      actorBone: 'chest',
      toEye: [36.8, 2.1, -136.8],
      focal: 40,
    })
    .addShot({
      id: 'cam08',
      label: '08 · Tracking Canter Hank Memacu ke Barat Menuju Gua Kristal',
      startSec: 109.5,
      endSec: 130.0,
      eye: [24.0, 2.4, -134.0],
      aimMode: 'followActor',
      actorId: 'dusty',
      actorBone: 'chest',
      followOffset: [-4.4, 2.1, 4.6],
      toFollowOffset: [-5.6, 2.8, 5.8],
      focal: 32,
      smoothness: 0.24,
    });

  return s.build();
}

/* ═══════════════════════ SC08 (15:10–17:20 · 130s): GUA KRISTAL & KEJARAN GALLOP MAUT ═══════════════════════ */
function buildScene08CaveChase(): RigmoProject {
  const s = new SceneBuilder({
    id: 'no9_sc08_cave_chase',
    title: 'SC08 · Gua Kristal & Kejaran Gallop Maut (14-Partikel Horse Ragdoll · 15:10–17:20)',
    summary:
      'Clara & Abe mengambil Piagam Asli 1899 di dalam Gua Kristal. Kejaran Gallop kecepatan penuh pecah di jalur hutan barat hingga kuda Jack (Shadow) jatuh 14-partikel ragdoll lalu bangkit 5-fase front-first!',
    durationSec: 130,
    audioMood: 'climax',
    workEye: [-52.0, 3.8, -121.0],
    workTarget: [-56.0, 1.4, -132.0],
  });

  // Gua Kristal CAVE = (-56, -130), bukaan pintu (-55.7, -130), interior z ∈ [-138.2, -131.2], peti harta (-56.6, -139.0)
  // Jalur Hutan Barat lurus mulus: x = -68.5, z = -123.5 -> -15 (108 meter terbuka!)
  s.addActor({ id: 'clara', character: 'clara', name: 'Clara', x: -55.4, z: -135.8, y: 0.03, heading: 180, pose: 'inspect', expression: 'surprise' })
    .addActor({ id: 'abe', character: 'abe', name: 'Abe', x: -56.9, z: -136.4, y: 0.03, heading: 155, pose: 'badge', expression: 'smile' })
    .addActor({ id: 'jack', character: 'jack', name: 'Jack', x: -67.8, z: -120.0, heading: 90, pose: 'idle', expression: 'angry' })
    .addHorse({ id: 'blaze', name: 'Blaze', coat: 'chestnut', x: -57.2, z: -125.0, heading: -90 })
    .addHorse({ id: 'shadow', name: 'Shadow', coat: 'pintoPiebald', x: -67.8, z: -120.0, heading: 90, initialRider: 'jack' });

  // ── 0s–38s: Di dalam Gua Kristal bercahaya — Abe menyerahkan Piagam Asli 1899 kepada Clara!
  s.pose('abe', 2.0, 'badge', 'smile')
    .line('abe', 3.5, 'Ini dia, Clara! Peti kuningan ayahku masih utuh—Piagam Asli Pendirian Kota Blackwater 1899!')
    .pose('clara', 10.5, 'inspect', 'surprise')
    .line('clara', 11.0, 'Tanda tangan seluruh pendiri kota ada di sini... berarti seluruh tanah lembah dan tambang milik rakyat, bukan Vance!')
    .pose('abe', 18.0, 'handshake', 'smile')
    .pose('clara', 18.0, 'handshake', 'smile')
    .line('abe', 18.5, 'Bawa ini langsung ke Sheriff Walt di tengah Main Street. Aku sudah terlalu tua untuk menunggang kencang.')
    .pose('clara', 25.5, 'talk', 'focus')
    .line('clara', 26.0, 'Aku berjanji, Pak Abe. Sebelum matahari tenggelam, semua kebohongan Vance berakhir hari ini!')
    .move('clara', 37, -55.7, -129.0, 0, 0.03)
    .move('abe', 39, -56.0, -131.5, 0, 0.03)

    // ── 38s–62s: Keluar mulut gua -> Jack sudah menghadang di ujung barat clearing! Clara naik Blaze & tancap gas ke Jalur Hutan Barat!
    .sound(39.0, 'horseWhinny', 0.9)
    .horseMove('shadow', 38.0, -63.0, -123.5, 4.0)
    .line('jack', 40.5, 'Berhenti di situ, Clara! Berikan gulungan kertas itu atau kau takkan keluar dari lembah ini!')
    .move('clara', 45.5, -57.2, -124.42, 165, 0)
    .line('clara', 44.0, 'Coba saja ambil kalau bisa mengejar Blaze!!')
    .mount('clara', 'blaze', 46.2, 'standing')
    .pose('abe', 49.0, 'wave', 'shock')
    .line('abe', 49.5, 'Hati-hati, Clara! Jalur hutan barat penuh batu di tepi tebing!')
    // Clara memacu Blaze belok ke Jalur Hutan Barat (-68.5, -123.5) lalu GALLOP PENUH lurus ke selatan!
    .horseMove('blaze', 52.5, -68.5, -122.0, 7.6, { directVelocity: true, spur: true })
    .horseMove('shadow', 54.0, -68.5, -121.0, 8.2, { directVelocity: true, spur: true })
    .line('jack', 57.0, 'HYAA!! Shadow, habisi jaraknya—jangan biarkan dia mencapai Main Street!!')

    // ── 62s–92s: KEJARAN GALLOP PENUH 11.2 m/s SEPANJANG JALUR HUTAN BARAT (-68.5, z = -115 -> -30)!
    .horseMove('blaze', 60.0, -68.5, -75.0, 10.6, { directVelocity: true, spur: true })
    .horseMove('shadow', 61.5, -67.6, -70.0, 11.4, { directVelocity: true, spur: true })
    .line('clara', 66.0, 'Ayo Blaze!! Lurus terus—gerbang utara kota sudah kelihatan di ujung pepohonan!!')
    .horseAction('blaze', 73.0, 'jump')
    .line('clara', 73.5, 'LOMPAT, BLAZE!!')
    .horseMove('blaze', 76.5, -68.5, -18.0, 11.2, { directVelocity: true, spur: true })
    .horseMove('shadow', 77.5, -67.8, -28.0, 11.6, { directVelocity: true, spur: true })
    .line('jack', 82.0, 'Kena kau! Aku salip dari sisi kiri—WHOA!! AWAS BATU BESAR!!')

    // ── 88s–130s: KLIMAKS TABRAKAN — SHADOW 14-PARTIKEL HORSE RAGDOLL + EJEKSI JACK 360° RAGDOLL -> BANGUN 5-FASE FRONT-FIRST KUDA & BIOMEKANIS MANUSIA!
    .sound(88.5, 'impact', 1.0)
    .sound(88.7, 'horseWhinny', 0.95)
    .horseAction('shadow', 88.5, 'ragdoll', -0.25, -0.96)
    .line('jack', 90.0, 'AARGHHH!!')
    .line('clara', 95.5, 'Shadow!! Kau baik-baik saja?! ...Dia mulai berdiri lagi—syukurlah!')
    // Shadow otomatis melewati fase ragdoll -> 5-phase front-first get-up (~90s..104s), Jack bangun biomekanis!
    .line('jack', 107.0, 'Ukh... bahuku... Shadow, maafkan aku, kawan. Aku memaksamu terlalu keras...')
    .pose('jack', 112.0, 'hips', 'sad')
    .line('jack', 114.5, 'Sudahlah... Clara sudah sampai kota. Semua permainan Vance sudah tamat.')
    .horseAction('blaze', 118.0, 'stop');

  s.addShot({
    id: 'cam01',
    label: '01 · Interior Gua Kristal — Penemuan Peti Piagam 1899',
    startSec: 0,
    endSec: 18.0,
    eye: [-54.4, 1.85, -132.2],
    target: [-56.2, 1.25, -136.8],
    toEye: [-54.8, 1.75, -133.2],
    toTarget: [-56.2, 1.35, -136.4],
    focal: 30,
    aperture: 0.4,
  })
    .addShot({
      id: 'cam02',
      label: '02 · Jabat Tangan Emosional Abe & Clara di Gua Kristal',
      startSec: 18.0,
      endSec: 36.5,
      eye: [-54.2, 1.75, -134.8],
      aimMode: 'lookActor',
      actorId: 'clara',
      actorBone: 'head',
      toEye: [-54.6, 1.85, -131.8],
      focal: 44,
      aperture: 0.45,
    })
    .addShot({
      id: 'cam03',
      label: '03 · Mulut Gua — Jack Menghadang & Clara Naik Blaze',
      startSec: 36.5,
      endSec: 54.5,
      eye: [-52.8, 2.3, -122.2],
      aimMode: 'lookActor',
      actorId: 'clara',
      actorBone: 'chest',
      toEye: [-59.5, 2.4, -120.5],
      focal: 34,
    })
    .addShot({
      id: 'cam04',
      label: '04 · High-Speed Side Tracking — Dual Gallop Jalur Hutan!',
      startSec: 54.5,
      endSec: 71.0,
      eye: [-63.5, 2.1, -110.0],
      aimMode: 'followActor',
      actorId: 'blaze',
      actorBone: 'chest',
      followOffset: [4.8, 1.9, 4.2],
      toFollowOffset: [4.2, 2.1, -4.0],
      focal: 30,
      smoothness: 0.2,
    })
    .addShot({
      id: 'cam05',
      label: '05 · Horse Jump Blaze & Kejaran Maut Jack',
      startSec: 71.0,
      endSec: 86.5,
      eye: [-63.8, 2.0, -78.0],
      aimMode: 'followActor',
      actorId: 'shadow',
      actorBone: 'chest',
      followOffset: [4.2, 1.95, 5.0],
      toFollowOffset: [3.8, 1.8, -3.5],
      focal: 34,
      smoothness: 0.2,
    })
    .addShot({
      id: 'cam06',
      label: '06 · KLIMAKS: 14-Partikel Horse Ragdoll Shadow & Ejeksi Jack!',
      startSec: 86.5,
      endSec: 109.5,
      eye: [-62.5, 2.3, -55.0],
      aimMode: 'followActor',
      actorId: 'shadow',
      actorBone: 'chest',
      followOffset: [4.8, 2.1, 4.2],
      toFollowOffset: [4.2, 1.75, 3.6],
      focal: 35,
      smoothness: 0.28,
      shakeAtSec: [{ sec: 88.5, amp: 0.85, freq: 15 }],
    })
    .addShot({
      id: 'cam07',
      label: '07 · Shadow Bangkit 5-Fase Front-First & Jack Menyerah',
      startSec: 109.5,
      endSec: 130.0,
      eye: [-64.0, 2.0, -45.0],
      aimMode: 'followActor',
      actorId: 'jack',
      actorBone: 'chest',
      followOffset: [3.8, 1.7, 3.8],
      toFollowOffset: [5.4, 2.8, 5.2],
      focal: 40,
      toFocal: 30,
    });

  return s.build();
}

/* ═══════════════════════ SC09 (17:20–19:30 · 130s): PERADILAN MAIN STREET & PENJARA SHERIFF ═══════════════════════ */
function buildScene09Showdown(): RigmoProject {
  const s = new SceneBuilder({
    id: 'no9_sc09_showdown',
    title: 'SC09 · Peradilan Main Street & Penjara Sheriff (Canter Dismount · 17:20–19:30)',
    summary:
      'Clara memacu ke Main Street dan turun dari Canter (Moving Front-Slide Dismount 1.0x!) menyerahkan Piagam Asli 1899 di depan seluruh kota. Walikota Vance & Silas dijebloskan ke sel besi Sheriff!',
    durationSec: 130,
    audioMood: 'climax',
    workEye: [28.0, 5.5, 8.5],
    workTarget: [36.0, 1.6, -5.0],
  });

  // Kantor Sheriff: center x = 38.1, pintu x = 38.1 z = -8.4, interior sel besi x ∈ [34.7, 41.5], z ∈ [-18.4, -8.8], y = 0.3
  s.addActor({ id: 'clara', character: 'clara', name: 'Clara', x: -24.0, z: 0.8, heading: 90, pose: 'idle', expression: 'focus' })
    .addActor({ id: 'walt', character: 'walt', name: 'Sheriff Walt', x: 35.5, z: -2.2, heading: -90, pose: 'hips', expression: 'focus' })
    .addActor({ id: 'eli', character: 'eli', name: 'Deputi Eli', x: 37.8, z: -3.2, heading: -95, pose: 'idle', expression: 'focus' })
    .addActor({ id: 'vance', character: 'vance', name: 'Mayor Vance', x: 39.2, z: -0.6, heading: -110, pose: 'fold', expression: 'smirk' })
    .addActor({ id: 'silas', character: 'silas', name: 'Silas Kane', x: 40.8, z: 0.4, heading: -115, pose: 'idle', expression: 'angry' })
    .addActor({ id: 'doc', character: 'doc', name: 'Doc', x: 33.4, z: 2.2, heading: 25, pose: 'listen', expression: 'focus' })
    .addActor({ id: 'rosa', character: 'rosa', name: 'Rosa', x: 31.8, z: 2.8, heading: 40, pose: 'listen', expression: 'focus' })
    .addActor({ id: 'hank', character: 'hank', name: 'Hank', x: 29.8, z: -3.4, heading: 105, pose: 'hips', expression: 'angry' })
    .addActor({ id: 'billy', character: 'billy', name: 'Billy', x: 31.2, z: -3.8, heading: 120, pose: 'wave', expression: 'smile' })
    .addHorse({ id: 'blaze', name: 'Blaze', coat: 'chestnut', x: -24.0, z: 0.8, heading: 90, initialRider: 'clara' });

  // ── 0s–26s: Clara memacu Canter sepanjang Main Street lalu MOVING CANTER FRONT-SLIDE DISMOUNT (1.0x inersia murni -> lari)!
  s.horseMove('blaze', 0.5, 32.0, 0.4, 6.8, { directVelocity: true, spur: true })
    .line('billy', 3.5, 'LIHAT SEMUA!! KAK CLARA DATANG MEMBAWA PIAGAM ASLI DARI GUA KRISTAL!!')
    .dismount('clara', 'blaze', 8.2, { variant: 'front_slide', hasThrottle: true, isBraking: false })
    .horseAction('blaze', 11.2, 'stop')
    .move('clara', 17.5, 33.6, -1.5, 78)
    .pose('clara', 18.0, 'badge', 'focus')
    .line('clara', 17.8, 'SHERIFF WALT!! Ini Piagam Asli Kota 1899—bertanda tangan para pendiri Blackwater!')

    // ── 26s–78s: Pengungkapan besar di hadapan seluruh warga kota (Doc, Rosa, Hank, Billy bersaksi -> Vance terpojok!)
    .move('walt', 23, 34.8, -1.8, -80)
    .pose('walt', 23.5, 'inspect', 'surprise')
    .line('walt', 24.5, 'Stempel negara bagian asli... tanah lembah dan Tambang Timur adalah hak milik seluruh warga kota!')
    .pose('vance', 31.5, 'shrug', 'angry')
    .line('vance', 32.0, 'Kertas palsu!! Sheriff, tangkap mereka semua sebelum investor Kereta No. 9 tiba!')
    .move('rosa', 37, 34.4, 0.8, 55)
    .move('doc', 38, 35.6, 1.2, 35)
    .pose('rosa', 37.5, 'point', 'angry')
    .line('rosa', 38.0, 'Aku dan Doc mendengar sendiri pengakuanmu di Air Mancur Taman Kota, Walikota Vance!')
    .pose('doc', 45.0, 'badge', 'focus')
    .line('doc', 45.5, 'Dan catatan kimia tinta ini seratus persen cocok dengan buku arsip kota tahun 1899!')
    .pose('hank', 52.0, 'point', 'angry')
    .line('hank', 52.5, 'Plus aku dan Billy memergoki Silas menimbun peti dinamit dan emas curian di Tambang Timur!')
    .pose('silas', 59.0, 'draw', 'angry')
    .line('silas', 59.5, 'Cukup omong kosongnya! Vance, kita pergi ke stasiun sekarang—tidak ada yang berani menghalangi!')
    .pose('walt', 65.5, 'badge', 'angry')
    .sound(65.5, 'chime', 0.8)
    .line('walt', 66.0, 'Lepaskan tanganmu dari sabuk, Silas Kane! Atas nama hukum Blackwater, kalian berdua ditahan!')
    .pose('vance', 72.5, 'handsUp', 'shock')
    .pose('silas', 73.5, 'handsUp', 'angry')
    .line('vance', 73.0, 'Kalian membuat kesalahan besar... konsorsium rel akan menuntut seluruh kota ini!')

    // ── 78s–130s: Eli menggiring Vance & Silas masuk ke dalam Sel Besi Kantor Sheriff (x = 38.1, z = -14.2, y = 0.3) -> Selebrasi warga!
    .line('walt', 79.5, 'Biar pengadilan yang bicara. Eli, masukkan kedua tamu penting ini ke sel besi!')
    .pose('eli', 83.5, 'tip', 'smile')
    .line('eli', 84.0, 'Dengan senang hati, Sheriff! Silakan jalan lurus ke dalam, Pak Walikota—tidak usah melompat!')
    .move('vance', 92, 38.1, -7.2, 180, 0.3)
    .move('vance', 100, 38.1, -13.6, 0, 0.3)
    .move('silas', 93, 38.6, -7.4, 180, 0.3)
    .move('silas', 101, 39.2, -13.4, 0, 0.3)
    .move('eli', 95, 37.6, -7.2, 180, 0.3)
    .move('eli', 103, 37.6, -11.4, 180, 0.3)
    .sound(102.5, 'doorSlam', 0.95)
    .line('eli', 103.5, 'KLIK! Pintu sel besi terkunci rapat!')
    // Di luar Main Street: warga bersorak, Walt berjabat tangan dengan Clara, Billy melompat gembira!
    .pose('walt', 110.0, 'handshake', 'smile')
    .pose('clara', 110.0, 'handshake', 'smile')
    .pose('hank', 111.0, 'cheer', 'smile')
    .pose('rosa', 111.5, 'cheer', 'smile')
    .pose('doc', 112.0, 'tip', 'smile')
    .jump('billy', 113.0, { height: 0.55, power: 0.9 })
    .sound(113.5, 'chime', 0.9)
    .line('walt', 111.0, 'Kota ini berutang besar padamu, Clara—dan pada kuda hebatmu itu.')
    .line('clara', 118.5, 'Kita semua melakukannya bersama, Sheriff. Ayo temui Pak Tua Abe di Dermaga sebelum senja habis!');

  s.addShot({
    id: 'cam01',
    label: '01 · HERO ACTION: Canter Main Street & Moving Front-Slide Dismount!',
    startSec: 0,
    endSec: 17.5,
    eye: [24.0, 2.1, 6.2],
    aimMode: 'followActor',
    actorId: 'clara',
    actorBone: 'chest',
    followOffset: [4.2, 1.85, 4.8],
    toFollowOffset: [3.2, 1.75, 4.4],
    focal: 34,
    smoothness: 0.22,
  })
    .addShot({
      id: 'cam02',
      label: '02 · Penyerahan Piagam Asli 1899 ke Sheriff Walt',
      startSec: 17.5,
      endSec: 36.5,
      eye: [34.5, 1.85, 3.6],
      target: [35.5, 1.45, -1.6],
      toEye: [36.2, 1.8, 3.2],
      toTarget: [36.4, 1.45, -1.4],
      focal: 44,
      aperture: 0.4,
    })
    .addShot({
      id: 'cam03',
      label: '03 · Kesaksian Rosa, Doc & Hank Mempojokkan Vance',
      startSec: 36.5,
      endSec: 58.5,
      eye: [41.5, 1.9, -4.5],
      aimMode: 'lookActor',
      actorId: 'rosa',
      actorBone: 'chest',
      toEye: [38.0, 1.95, 4.2],
      focal: 38,
    })
    .addShot({
      id: 'cam04',
      label: '04 · Sheriff Walt Mengangkat Lencana Menangkap Vance & Silas',
      startSec: 58.5,
      endSec: 83.0,
      eye: [31.2, 1.75, -1.8],
      aimMode: 'lookActor',
      actorId: 'vance',
      actorBone: 'head',
      toEye: [32.8, 1.85, 2.2],
      focal: 46,
      aperture: 0.45,
    })
    .addShot({
      id: 'cam05',
      label: '05 · Menggiring Walikota Vance & Silas Masuk Kantor Sheriff',
      startSec: 83.0,
      endSec: 96.5,
      eye: [34.2, 2.2, -3.5],
      aimMode: 'lookActor',
      actorId: 'vance',
      actorBone: 'chest',
      toEye: [36.5, 2.0, -5.5],
      focal: 34,
    })
    .addShot({
      id: 'cam06',
      label: '06 · Interior Bata Sel Besi Kantor Sheriff — Pintu Terkunci!',
      startSec: 96.5,
      endSec: 108.5,
      eye: [35.4, 1.9, -10.2],
      target: [38.4, 1.4, -13.4],
      toEye: [35.8, 1.85, -10.6],
      toTarget: [38.2, 1.45, -13.0],
      focal: 32,
      shakeAtSec: [{ sec: 102.5, amp: 0.4, freq: 12 }],
    })
    .addShot({
      id: 'cam07',
      label: '07 · Selebrasi Warga & Jabat Tangan Kemenangan di Main Street',
      startSec: 108.5,
      endSec: 130.0,
      eye: [35.5, 2.2, 5.4],
      target: [33.4, 1.5, -1.5],
      toEye: [39.0, 3.8, 8.2],
      toTarget: [33.5, 1.5, -1.2],
      focal: 36,
      toFocal: 28,
    });

  return s.build();
}

/* ═══════════════════════ SC10 (19:30–21:40 · 130s): SENJA DI DERMAGA & KERETA NO. 9 ═══════════════════════ */
function buildScene10Epilogue(): RigmoProject {
  const s = new SceneBuilder({
    id: 'no9_sc10_epilogue',
    title: 'SC10 · Senja di Dermaga & Kereta No. 9 (Finale · 19:30–21:40)',
    summary:
      'Penutup hangat di Dermaga Danau & Kapal Uap: Abe mewariskan hasil tambang untuk Sekolah & Peternakan, Billy membunyikan bel dermaga, Clara menaiki Blaze & memacu menyongsong senja!',
    durationSec: 130,
    audioMood: 'epilogue',
    workEye: [2.0, 5.5, 42.0],
    workTarget: [12.0, 1.8, 36.0],
  });

  // Promenade kayu z ∈ [26.5, 30], Dermaga kayu x ∈ [10, 14], z ∈ [30, 52], y = 0.3; Jalan Waterfront z = 22.8, y = 0
  s.addActor({ id: 'abe', character: 'abe', name: 'Abe', x: 12.0, z: 38.5, y: 0.3, heading: 180, pose: 'idle', expression: 'smile' })
    .addActor({ id: 'clara', character: 'clara', name: 'Clara', x: 11.4, z: 36.2, y: 0.3, heading: 15, pose: 'talk', expression: 'smile' })
    .addActor({ id: 'hank', character: 'hank', name: 'Hank', x: 12.9, z: 36.6, y: 0.3, heading: -20, pose: 'listen', expression: 'smile' })
    .addActor({ id: 'billy', character: 'billy', name: 'Billy', x: 10.7, z: 39.8, y: 0.3, heading: 125, pose: 'cheer', expression: 'smile' })
    .addActor({ id: 'rosa', character: 'rosa', name: 'Rosa', x: 13.1, z: 33.4, y: 0.3, heading: -15, pose: 'idle', expression: 'smile' })
    .addActor({ id: 'doc', character: 'doc', name: 'Doc', x: 11.2, z: 33.0, y: 0.3, heading: 25, pose: 'fold', expression: 'smile' })
    .addActor({ id: 'walt', character: 'walt', name: 'Sheriff Walt', x: 11.8, z: 30.8, y: 0.3, heading: 5, pose: 'hips', expression: 'smile' })
    .addActor({ id: 'eli', character: 'eli', name: 'Deputi Eli', x: 13.2, z: 30.6, y: 0.3, heading: -10, pose: 'idle', expression: 'smile' })
    .addHorse({ id: 'blaze', name: 'Blaze', coat: 'chestnut', x: 6.8, z: 23.4, y: 0, heading: 90 })
    .addHorse({ id: 'dusty', name: 'Dusty', coat: 'buckskin', x: 2.2, z: 23.6, y: 0, heading: 80 });

  // ── 0s–52s: Dialog hangat di Dermaga Danau di samping Kapal Uap
  s.sound(2.0, 'bell', 0.75)
    .pose('abe', 3.5, 'badge', 'smile')
    .line('abe', 4.0, 'Piagam 1899 sudah kembali ke ruang arsip Balai Kota. Mulai besok, hasil Tambang Timur dipakai membangun Sekolah dan Peternakan.')
    .pose('hank', 12.5, 'handshake', 'smile')
    .pose('abe', 12.5, 'handshake', 'smile')
    .line('hank', 13.0, 'Terima kasih, Pak Tua Abe. Pagar lumbung yang rusak akhirnya bisa kuganti kayu ek baru!')
    .pose('billy', 20.5, 'wave', 'smile')
    .line('billy', 21.0, 'Dan koranku besok pagi pasti laku keras! Judulnya: "KERETA NO. 9 BERANGKAT TANPA WALIKOTA!"')
    .pose('doc', 28.5, 'talk', 'smile')
    .line('doc', 29.0, 'Hahaha, judul yang sangat akurat, Billy. Rosa, sepertinya malam ini Red Saloon bakal penuh lagu gembira.')
    .pose('rosa', 36.0, 'wave', 'smile')
    .line('rosa', 36.5, 'Tentu saja, Doc! Minuman pertama gratis dari Moe untuk semua orang yang menyelamatkan kota hari ini!')
    .sound(43.5, 'trainWhistle', 0.9)
    .pose('walt', 44.5, 'tip', 'smile')
    .line('walt', 45.0, 'Dengar itu... Kereta No. 9 akhirnya berangkat meninggalkan stasiun—kosong tanpa membawa satu keping pun tanah kita.')

    // ── 52s–86s: Clara berpamitan, berjalan tenang sepanjang Dermaga menuju Blaze di Promenade -> STANDING STIRRUP MOUNT!
    .pose('clara', 53.0, 'wave', 'smile')
    .line('clara', 53.5, 'Aku pulang duluan ke Peternakan Barat, semuanya. Blaze sudah tak sabar berlari di padang rumput!')
    .move('clara', 63, 11.6, 28.0, -145, 0.3)
    .move('clara', 71, 6.8, 22.82, 15, 0)
    .line('abe', 62.0, 'Jaga baik-baik kuda hebatmu itu, Clara! Pintu lembah ini selalu punya nama kalian berdua!')
    .sound(72.0, 'horseWhinny', 0.8)
    .mount('clara', 'blaze', 72.6, 'standing')
    .pose('walt', 76.0, 'tip', 'smile')
    .pose('eli', 76.5, 'cheer', 'smile')
    .pose('hank', 77.0, 'wave', 'smile')
    .pose('billy', 77.5, 'wave', 'smile')
    .pose('rosa', 78.0, 'wave', 'smile')
    .line('billy', 77.5, 'SAMPAI JUMPA BESOK, KAK CLARA!!')

    // ── 84s–130s: GRAND SUNSET FINALE — Clara memacu Blaze menyusur tepi danau ke timur -> Crane Pull-Back Megah!
    .horseMove('blaze', 83.5, 42.0, 22.6, 5.6, { directVelocity: true, spur: true })
    .line('clara', 86.0, 'Ayo, Blaze! Jalan kita masih panjang... tapi hari ini, kita pulang sebagai pemenang!')
    .horseMove('blaze', 96.0, 68.0, 22.4, 7.2, { directVelocity: true })
    .sound(106.0, 'chime', 0.85)
    .sound(118.0, 'trainWhistle', 0.55)
    .line('abe', 109.0, 'NO. 9 TO NOWHERE — Sebuah Film Orisinal Rigmo Max. Terima kasih telah menonton!')
    .horseAction('blaze', 124.0, 'stop');

  s.addShot({
    id: 'cam01',
    label: '01 · Establishing Dermaga Danau & Kapal Uap di Bawah Senja',
    startSec: 0,
    endSec: 18.5,
    eye: [4.5, 4.6, 46.5],
    target: [12.0, 1.6, 37.0],
    toEye: [7.2, 2.2, 42.0],
    toTarget: [12.0, 1.5, 37.4],
    focal: 28,
    toFocal: 36,
  })
    .addShot({
      id: 'cam02',
      label: '02 · Jabat Tangan Abe & Hank di Atas Papan Dermaga',
      startSec: 18.5,
      endSec: 36.0,
      eye: [15.8, 1.9, 39.2],
      target: [11.8, 1.5, 37.4],
      toEye: [16.0, 1.9, 34.5],
      toTarget: [12.0, 1.5, 35.5],
      focal: 42,
      aperture: 0.45,
    })
    .addShot({
      id: 'cam03',
      label: '03 · Peluit Kereta No. 9 — Sheriff Walt & Rosa Tersenyum',
      startSec: 36.0,
      endSec: 53.0,
      eye: [8.4, 2.0, 35.4],
      aimMode: 'lookActor',
      actorId: 'walt',
      actorBone: 'head',
      toEye: [9.0, 1.9, 34.2],
      focal: 46,
      aperture: 0.45,
    })
    .addShot({
      id: 'cam04',
      label: '04 · Clara Melangkah Santai Sepanjang Dermaga Menuju Blaze',
      startSec: 53.0,
      endSec: 71.0,
      eye: [9.2, 2.0, 24.5],
      aimMode: 'lookActor',
      actorId: 'clara',
      actorBone: 'chest',
      toEye: [4.2, 2.0, 26.8],
      focal: 36,
    })
    .addShot({
      id: 'cam05',
      label: '05 · Hero Standing Stirrup Mount Penutup Clara & Lambaian Warga',
      startSec: 71.0,
      endSec: 85.5,
      eye: [3.6, 1.95, 26.2],
      aimMode: 'lookActor',
      actorId: 'clara',
      actorBone: 'chest',
      toEye: [4.5, 2.1, 27.6],
      focal: 42,
      aperture: 0.35,
    })
    .addShot({
      id: 'cam06',
      label: '06 · Tracking Sunset Canter Clara Menyusur Tepi Danau',
      startSec: 85.5,
      endSec: 103.5,
      eye: [18.0, 2.2, 28.0],
      aimMode: 'followActor',
      actorId: 'blaze',
      actorBone: 'chest',
      followOffset: [4.6, 2.0, 5.2],
      toFollowOffset: [-5.2, 2.8, 6.4],
      focal: 32,
      smoothness: 0.24,
    })
    .addShot({
      id: 'cam07',
      label: '07 · GRAND CRANE FINALE — Panorama Seluruh Kota & Danau (21:40)',
      startSec: 103.5,
      endSec: 130.0,
      eye: [24.0, 5.2, 34.0],
      target: [18.0, 1.8, 22.0],
      toEye: [-6.0, 22.0, 56.0],
      toTarget: [14.0, 2.5, 4.0],
      focal: 32,
      toFocal: 24,
      aperture: 0.15,
    });

  return s.build();
}

export function buildNo9Part2Scenes(): RigmoProject[] {
  return [
    buildScene06Saloon(),
    buildScene07Mine(),
    buildScene08CaveChase(),
    buildScene09Showdown(),
    buildScene10Epilogue(),
  ];
}
