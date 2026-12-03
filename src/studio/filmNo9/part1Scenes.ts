/**
 * part1Scenes.ts — Babak 1 s/d 5 Film Orisinal YouTube Long-Form "NO. 9 TO NOWHERE" (10m 50s / 15.600 Frame @ 24 FPS).
 *
 * Setiap scene berdurasi 130 detik (3.120 frame) di 5 lokasi nyata berbeda pada peta `town`:
 *   • SC01 (00:00–02:10): Stasiun Kereta & Lokomotif Uap No. 9
 *   • SC02 (02:10–04:20): Peternakan Barat, Lumbung Merah & Kandang Kuda
 *   • SC03 (04:20–06:30): Jembatan Sungai Kayu & Awal Jalur Hutan Barat
 *   • SC04 (06:30–08:40): Taman Kota Air Mancur (Konspirasi Walikota Vance)
 *   • SC05 (08:40–10:50): Main Street & Interior General Store
 */
import type { RigmoProject } from '../rigmoFormat';
import { SceneBuilder } from './filmBuilder';

/* ═══════════════════════ SC01 (00:00–02:10 · 130s): PENUMPANG SALAH KERETA ═══════════════════════ */
function buildScene01Station(): RigmoProject {
  const s = new SceneBuilder({
    id: 'no9_sc01_station',
    title: 'SC01 · Penumpang Salah Kereta (Stasiun No. 9 · 00:00–02:10)',
    summary:
      'Penambang tua Abe turun tergesa dari Kereta Uap No. 9 membawa akta tambang terbelah dua. Loper koran Billy tanpa sengaja mengacaukan penyergapan Jack & Silas hingga Jack jatuh terguling di peron!',
    durationSec: 130,
    audioMood: 'frontier',
    workEye: [86.5, 4.8, 17.5],
    workTarget: [81.6, 1.5, 4.0],
  });

  s.addActor({ id: 'abe', character: 'abe', name: 'Abe (Penambang Tua)', x: 81.8, z: 9.2, y: 0.4, heading: 180, pose: 'hold', expression: 'shock' })
    .addActor({ id: 'billy', character: 'billy', name: 'Billy (Loper Koran)', x: 81.4, z: -2.0, y: 0.4, heading: 0, pose: 'wave', expression: 'smile' })
    .addActor({ id: 'jack', character: 'jack', name: 'Jack (Bandit)', x: 82.0, z: -10.8, y: 0.4, heading: 0, pose: 'fold', expression: 'smirk' })
    .addActor({ id: 'silas', character: 'silas', name: 'Silas Kane', x: 80.7, z: -11.4, y: 0.4, heading: 0, pose: 'idle', expression: 'focus' })
    .addHorse({ id: 'shadow', name: 'Shadow', coat: 'pintoPiebald', x: 67.2, z: 3.4, y: 0, heading: -90 });

  // ── 0s–26s: Kereta No. 9 bersiul; Abe berjalan gugup sepanjang peron sambil menoleh belakang; Billy menghampiri
  s.sound(1.2, 'trainWhistle', 0.95)
    .move('abe', 10, 81.6, 4.2, 180, 0.4)
    .pose('abe', 10.5, 'listen', 'shock', -45)
    .line('abe', 4.5, 'Kereta No. 9 sudah berhenti... aku harus menyerahkan akta ini sebelum gelap.')
    .move('billy', 13, 81.4, 2.3, 0, 0.4)
    .pose('billy', 13.5, 'wave', 'smile')
    .line('billy', 13.8, 'Koran sore, Pak Tua! Eh—muka Bapak pucat sekali seperti dikejar hantu!')
    .pose('abe', 18.2, 'talk', 'sad')
    .line('abe', 18.5, 'Pelankan suaramu, Nak! Dua orang di ujung peron itu ikut turun dari gerbong belakang!')
    .pose('billy', 23.0, 'inspect', 'surprise')
    .line('billy', 23.4, 'Maksud Bapak pria berbandana merah dan si jubah hitam itu?')

    // ── 26s–52s: Jack & Silas maju mengintimidasi sepanjang peron kayu (y = 0.4)
    .move('jack', 35, 82.1, -1.6, 0, 0.4)
    .move('silas', 36, 80.8, -2.4, 0, 0.4)
    .pose('silas', 36.2, 'point', 'smirk')
    .line('silas', 30.5, 'Jalan pelan saja, Jack. Di ujung selatan peron cuma ada jalan buntu ke rel.')
    .pose('jack', 35.5, 'draw', 'angry')
    .line('jack', 36.8, 'Serahkan buku catatan tambangmu, Abe! Walikota tidak suka menunggu lama!')
    .pose('abe', 41.5, 'shockBack', 'shock')
    .line('abe', 42.0, 'Kalian tidak berhak menyentuh tanah warga! Akta aslinya sudah kubelah dua!')
    .pose('silas', 46.5, 'talk', 'angry')
    .line('silas', 47.0, 'Kalau begitu kita ambil potongan yang ada di sakumu dulu. Tangkap dia, Jack!')

    // ── 52s–80s: Aksi kejaran di peron -> Abe & Billy turun tangga selatan -> Jack menerjang dan TERPELANTING RAGDOLL!
    .move('abe', 60, 81.5, 11.8, 180, 0.4)
    .move('billy', 58, 81.0, 9.8, 180, 0.4)
    .move('jack', 61, 82.0, 8.2, 0, 0.4)
    .move('silas', 64, 80.8, 5.0, 0, 0.4)
    .pose('billy', 58.5, 'badge', 'focus')
    .line('billy', 54.0, 'Pak Abe, lempar separuh petanya ke sini! Aku larinya lebih kencang dari mereka!')
    .line('abe', 58.6, 'Ambil ini, Billy! Lari ke Peternakan Barat—temui Clara, cuma dia yang bisa dipercaya!')
    // Billy melompat turun tangga peron (z=13.5) sementara Jack menerjang lalu tergelincir masuk RAGDOLL FISIKA MURNI!
    .jump('billy', 62.0, { height: 0.48, power: 0.85, toX: 80.5, toZ: 14.4 })
    .move('billy', 64.5, 79.5, 14.8, -90, 0)
    .sound(63.2, 'impact', 0.95)
    .ragdoll('jack', 63.2, [0.4, 1.2, 4.8], true, [0, 0.35, 0])
    .pose('silas', 64.0, 'hips', 'angry')
    .line('silas', 64.8, 'Astaga, Jack! Kau benar-benar terjungkal hanya karena bocah loper koran?!')
    .line('jack', 69.2, 'Ukh... kakiku tersangkut papan peron! Jangan melotot, kejar si tua itu!')
    .move('abe', 74, 76.5, 15.6, -90, 0)
    .move('abe', 84, 65.0, 15.2, -90, 0)
    .move('billy', 78, 63.0, -0.5, -90, 0)
    .move('billy', 94, 42.0, -0.5, -90, 0)

    // ── 80s–130s: Jack bangkit, jalan cepat ke sisi barat stasiun menuju kudanya Shadow -> STANDING STIRRUP MOUNT -> Trot mengejar!
    .move('jack', 82, 79.0, 14.2, -90, 0)
    .move('jack', 95, 67.3, 4.02, -165, 0)
    .move('silas', 86, 78.2, 14.0, -90, 0)
    .move('silas', 99, 69.4, 2.2, -90, 0)
    .pose('silas', 100.0, 'point', 'focus')
    .line('silas', 86.0, 'Abe kabur lewat gang selatan. Bocah itu pasti lari menuju ujung barat Main Street.')
    .line('jack', 92.5, 'Tenang saja. Kaki manusia tidak akan pernah menang melawan Shadow!')
    .sound(98.5, 'horseWhinny', 0.8)
    .mount('jack', 'shadow', 99.0, 'standing')
    .line('silas', 104.0, 'Bawa petanya sebelum matahari terbenam—aku akan melapor pada Walikota Vance di Taman Kota!')
    .horseMove('shadow', 106.0, 40.0, 1.5, 4.6, { directVelocity: true, spur: true })
    .sound(112.0, 'trainWhistle', 0.65)
    .line('jack', 110.5, 'Hyaa! Ayo Shadow, kita potong jalan bocah itu sebelum dia mencapai jembatan!')
    .horseMove('shadow', 116.0, 16.0, 0.5, 6.8, { directVelocity: true, spur: true })
    .pose('silas', 117.0, 'fold', 'smirk')
    .line('silas', 120.0, 'Babak pertama baru saja dimulai, Tuan Penambang...')
    .horseAction('shadow', 127.0, 'stop');

  // ── 10 Shot Kamera Sinematik 16:9 (100% di ruang terbuka sisi rel & halaman stasiun)
  s.addShot({
    id: 'cam01',
    label: '01 · Crane Pembuka Lokomotif No. 9 & Peron',
    startSec: 0,
    endSec: 12.5,
    eye: [87.6, 5.4, 21.0],
    target: [84.5, 2.0, 6.0],
    toEye: [85.8, 2.6, 13.5],
    toTarget: [81.8, 1.6, 5.2],
    focal: 28,
    toFocal: 36,
    aperture: 0.25,
  })
    .addShot({
      id: 'cam02',
      label: '02 · Medium Two-Shot Abe & Billy di Peron',
      startSec: 12.5,
      endSec: 27.5,
      eye: [85.6, 1.95, 5.4],
      target: [81.5, 1.55, 3.0],
      toEye: [85.0, 1.85, 3.6],
      toTarget: [81.5, 1.55, 3.2],
      focal: 42,
      aperture: 0.45,
    })
    .addShot({
      id: 'cam03',
      label: '03 · Low-Angle Kedatangan Jack & Silas',
      startSec: 27.5,
      endSec: 41.0,
      eye: [84.6, 1.4, 2.2],
      aimMode: 'lookActor',
      actorId: 'jack',
      actorBone: 'chest',
      toEye: [84.4, 1.65, 0.8],
      focal: 50,
      roll: -2.0,
      aperture: 0.5,
    })
    .addShot({
      id: 'cam04',
      label: '04 · Konfrontasi Tegang di Peron Kayu',
      startSec: 41.0,
      endSec: 53.5,
      eye: [85.8, 2.1, 1.0],
      target: [81.5, 1.5, 2.2],
      toEye: [85.4, 1.95, 4.6],
      toTarget: [81.6, 1.5, 2.8],
      focal: 36,
      aperture: 0.35,
    })
    .addShot({
      id: 'cam05',
      label: '05 · Kejaran Peron & Lempar Peta',
      startSec: 53.5,
      endSec: 61.5,
      eye: [85.5, 2.2, 13.8],
      aimMode: 'lookActor',
      actorId: 'billy',
      actorBone: 'chest',
      toEye: [85.0, 1.9, 15.0],
      focal: 35,
    })
    .addShot({
      id: 'cam06',
      label: '06 · Impact Ragdoll Jack Terjungkal di Depan Lokomotif',
      startSec: 61.5,
      endSec: 75.5,
      eye: [85.8, 1.75, 12.6],
      aimMode: 'lookActor',
      actorId: 'jack',
      actorBone: 'pelvis',
      toEye: [86.2, 1.9, 15.2],
      focal: 38,
      shakeAtSec: [{ sec: 63.2, amp: 0.65, freq: 14 }],
    })
    .addShot({
      id: 'cam07',
      label: '07 · Billy Kabur ke Barat & Silas Memerintah',
      startSec: 75.5,
      endSec: 94.5,
      eye: [72.5, 3.2, 17.5],
      aimMode: 'lookActor',
      actorId: 'jack',
      actorBone: 'chest',
      toEye: [70.2, 2.4, 10.5],
      focal: 34,
    })
    .addShot({
      id: 'cam08',
      label: '08 · Hero Shot Standing Stirrup Mount Shadow',
      startSec: 94.5,
      endSec: 108.5,
      eye: [63.8, 1.85, 6.8],
      aimMode: 'lookActor',
      actorId: 'jack',
      actorBone: 'chest',
      toEye: [64.5, 2.05, 5.2],
      focal: 44,
      aperture: 0.4,
    })
    .addShot({
      id: 'cam09',
      label: '09 · Tracking Canter Shadow Mengejar ke Main Street',
      startSec: 108.5,
      endSec: 120.5,
      eye: [50.0, 2.4, 7.2],
      aimMode: 'followActor',
      actorId: 'shadow',
      actorBone: 'chest',
      followOffset: [-4.2, 2.1, 4.6],
      toFollowOffset: [-5.4, 2.3, 3.8],
      focal: 32,
      smoothness: 0.25,
    })
    .addShot({
      id: 'cam10',
      label: '10 · Penutup Scene: Siluet Silas di Depan Stasiun',
      startSec: 120.5,
      endSec: 130.0,
      eye: [64.5, 1.9, 5.2],
      aimMode: 'lookActor',
      actorId: 'silas',
      actorBone: 'head',
      toEye: [63.2, 2.4, 6.4],
      focal: 52,
      toFocal: 36,
      aperture: 0.5,
    });

  return s.build();
}

/* ═══════════════════════ SC02 (02:10–04:20 · 130s): TARUHAN DI PETERNAKAN BARAT ═══════════════════════ */
function buildScene02Ranch(): RigmoProject {
  const s = new SceneBuilder({
    id: 'no9_sc02_ranch',
    title: 'SC02 · Taruhan di Peternakan Barat (Ranch & Corral · 02:10–04:20)',
    summary:
      'Billy tiba terengah di Peternakan Barat menemui Clara & Hank. Clara menaiki kuda cepat Blaze (Standing Stirrup Mount) dan memacu bersama Hank melintasi gerbang Ranch!',
    durationSec: 130,
    audioMood: 'ranch',
    workEye: [-96, 5.5, 11],
    workTarget: [-108, 1.5, 4],
  });

  s.addActor({ id: 'clara', character: 'clara', name: 'Clara (Peternak)', x: -108.4, z: 7.1, heading: 0, pose: 'idle', expression: 'smile' })
    .addActor({ id: 'hank', character: 'hank', name: 'Hank (Tukang Pelana)', x: -102.4, z: 2.2, heading: -110, pose: 'inspect', expression: 'neutral' })
    .addActor({ id: 'billy', character: 'billy', name: 'Billy (Loper Koran)', x: -83.5, z: 0.4, heading: -90, pose: 'idle', expression: 'shock' })
    .addHorse({ id: 'blaze', name: 'Blaze', coat: 'chestnut', x: -108.5, z: 12.2, heading: 180 })
    .addHorse({ id: 'dusty', name: 'Dusty', coat: 'buckskin', x: -100.8, z: 4.4, heading: 90 });

  // ── 0s–30s: Kehidupan hangat pagi di Ranch: Hank memeriksa pelana Dusty, Clara menyapa Blaze di gerbang kandang
  s.pose('hank', 2.0, 'talk', 'smile')
    .line('hank', 3.0, 'Tali pelana Blaze sudah kukencangkan, Clara. Kuda itu gelisah dari tadi pagi.')
    .pose('clara', 8.5, 'talk', 'smile')
    .move('clara', 12, -106.2, 5.2, 70)
    .line('clara', 9.0, 'Dia selalu tahu kalau angin barat membawa kabar buruk, Hank.')
    .pose('hank', 15.0, 'shrug', 'smile')
    .line('hank', 15.5, 'Atau dia cuma mencium bau roti hangat dari dapurmu. Tunggu—siapa yang lari di gerbang?')
    // Billy berlari kencang menembus lengkung papan "RANCH" (-84, 0) menuju halaman peternakan!
    .move('billy', 25, -99.5, 1.2, -90)
    .pose('billy', 22.0, 'wave', 'surprise')
    .line('billy', 22.5, 'KAK CLARA! PAK HANK! Berhenti dulu—ada gawat darurat dari Stasiun Kereta!')

    // ── 30s–72s: Dialog tegang di depan Lumbung Merah — Billy menunjukkan separuh peta tambang Abe!
    .move('billy', 32, -104.2, 4.4, -120)
    .move('clara', 31, -105.6, 4.8, 100)
    .move('hank', 32, -103.6, 2.8, -145)
    .pose('billy', 33.0, 'badge', 'shock')
    .line('billy', 33.5, 'Pak Tua Abe baru turun dari Kereta No. 9! Dia dikejar bandit Jack dan Silas Kane!')
    .pose('clara', 39.0, 'inspect', 'focus')
    .line('clara', 39.5, 'Ini... potongan akta tambang tua dan stempel piagam kota 1899! Kenapa Abe menitipkannya padamu?')
    .pose('billy', 45.5, 'talk', 'sad')
    .line('billy', 46.0, 'Katanya Walikota Vance mau merampas seluruh lembah lewat sindikat kereta malam ini!')
    .pose('hank', 51.5, 'hips', 'angry')
    .line('hank', 52.0, 'Kurang ajar! Kalau piagam itu hilang, setengah peternakan di barat sungai ikut disita!')
    .pose('clara', 57.5, 'point', 'focus')
    .line('clara', 58.0, 'Billy, kau tunggu di rumah peternakan sampai aman. Aku akan jemput Abe di kota!')
    .pose('billy', 63.0, 'handsUp', 'angry')
    .line('billy', 63.5, 'Tidak mau! Aku tahu persis jalan tikus ke General Store! Aku nyusul lewat titian utara!')
    .pose('hank', 68.0, 'cheer', 'smile')
    .line('hank', 68.5, 'Hahaha, keras kepala persis dirimu, Clara! Ayo siapkan kuda—kita tidak punya waktu!')

    // ── 72s–130s: HERO SEQUENCE — Clara masuk kandang & STANDING STIRRUP MOUNT Blaze, Hank naik Dusty, keduanya memacu keluar Gerbang Ranch!
    .move('clara', 78, -108.5, 9.6, 0)
    .move('clara', 82.5, -109.1, 12.2, 95)
    .sound(82.5, 'horseWhinny', 0.85)
    .line('clara', 81.0, 'Tenang, Blaze... hari ini kita harus berlari lebih cepat dari peluru.')
    .mount('clara', 'blaze', 83.2, 'standing')
    // Hank juga jalan mantap ke samping kiri Dusty (-100.8, 4.4, heading 90 -> sisi kiri z = 3.82!) lalu naik!
    .move('hank', 84, -100.8, 3.82, 15)
    .line('hank', 85.5, 'Naik, Dusty! Jangan bikin aku malu di depan bocah koran ini!')
    .mount('hank', 'dusty', 86.2, 'standing')
    // Clara menuntun Blaze keluar celah gerbang kandang (-108.5, 8.0) -> ke jalan Ranch (-98, 0.2) -> Canter melewati gerbang "RANCH"!
    .horseMove('blaze', 89.0, -108.5, 5.2, 2.4)
    .horseMove('blaze', 96.0, -98.5, 0.2, 3.8)
    .horseMove('dusty', 95.5, -94.5, 1.8, 2.8)
    .pose('billy', 99.0, 'wave', 'smile')
    .line('billy', 99.5, 'Hati-hati di Jembatan Sungai, Kak Clara! Jack naik kuda hitam besar!')
    .line('clara', 104.5, 'Pegangan, Hank! Kita potong jalur menuju Jembatan Kayu sekarang!')
    .horseMove('blaze', 105.0, -82.0, 0.0, 5.8, { directVelocity: true, spur: true })
    .horseMove('dusty', 106.5, -83.5, 1.0, 5.2, { directVelocity: true })
    .line('hank', 112.0, 'Yeehaw!! Sudah sepuluh tahun aku tidak memacu Dusty sekencang ini!')
    .horseMove('blaze', 115.0, -76.0, 0.0, 6.2, { directVelocity: true })
    .horseMove('dusty', 117.0, -78.0, 0.6, 5.8, { directVelocity: true })
    .move('billy', 120, -97.0, -2.5, 90)
    .pose('billy', 122.0, 'point', 'focus')
    .line('billy', 122.5, 'Sekarang giliranku menyusul lewat jalan setapak utara!')
    .horseAction('blaze', 126.5, 'stop')
    .horseAction('dusty', 126.5, 'stop');

  s.addShot({
    id: 'cam01',
    label: '01 · Wide Establishing Peternakan Barat & Lumbung Merah',
    startSec: 0,
    endSec: 15.0,
    eye: [-92.5, 4.8, 12.5],
    target: [-107.0, 1.8, 4.5],
    toEye: [-98.0, 2.6, 9.2],
    toTarget: [-106.0, 1.4, 4.8],
    focal: 28,
    toFocal: 34,
  })
    .addShot({
      id: 'cam02',
      label: '02 · Billy Menerobos Gerbang Kayu RANCH',
      startSec: 15.0,
      endSec: 30.5,
      eye: [-93.5, 2.1, 4.8],
      aimMode: 'lookActor',
      actorId: 'billy',
      actorBone: 'chest',
      toEye: [-98.5, 1.85, 5.8],
      focal: 36,
    })
    .addShot({
      id: 'cam03',
      label: '03 · Lingkaran Dialog Peta Tambang di Halaman Ranch',
      startSec: 30.5,
      endSec: 50.0,
      eye: [-100.2, 1.85, 6.8],
      target: [-105.0, 1.35, 4.2],
      toEye: [-101.8, 1.75, 7.4],
      toTarget: [-105.2, 1.35, 4.4],
      focal: 44,
      aperture: 0.45,
    })
    .addShot({
      id: 'cam04',
      label: '04 · OTS Clara & Hank Memutuskan Bergerak',
      startSec: 50.0,
      endSec: 72.0,
      eye: [-109.2, 1.9, 1.8],
      aimMode: 'lookActor',
      actorId: 'clara',
      actorBone: 'head',
      toEye: [-108.5, 1.85, 3.6],
      focal: 48,
      aperture: 0.45,
    })
    .addShot({
      id: 'cam05',
      label: '05 · Hero Shot Standing Stirrup Mount Clara ke Blaze',
      startSec: 72.0,
      endSec: 89.5,
      eye: [-112.4, 2.1, 14.5],
      aimMode: 'lookActor',
      actorId: 'clara',
      actorBone: 'chest',
      toEye: [-112.2, 1.95, 11.2],
      focal: 42,
      aperture: 0.35,
    })
    .addShot({
      id: 'cam06',
      label: '06 · Blaze Keluar Gerbang Kandang & Hank Menaiki Dusty',
      startSec: 89.5,
      endSec: 103.5,
      eye: [-95.0, 2.8, 9.2],
      aimMode: 'lookActor',
      actorId: 'blaze',
      actorBone: 'chest',
      toEye: [-93.5, 2.4, 6.8],
      focal: 34,
    })
    .addShot({
      id: 'cam07',
      label: '07 · Tracking Canter Keluar Gerbang RANCH',
      startSec: 103.5,
      endSec: 120.5,
      eye: [-86.0, 2.3, 6.2],
      aimMode: 'followActor',
      actorId: 'blaze',
      actorBone: 'chest',
      followOffset: [4.8, 2.0, 4.4],
      toFollowOffset: [-4.6, 2.4, 4.8],
      focal: 32,
      smoothness: 0.24,
    })
    .addShot({
      id: 'cam08',
      label: '08 · Billy Menatap ke Timur Bersiap Menyusul',
      startSec: 120.5,
      endSec: 130.0,
      eye: [-93.2, 1.65, -0.5],
      aimMode: 'lookActor',
      actorId: 'billy',
      actorBone: 'head',
      toEye: [-91.5, 2.1, 0.8],
      focal: 46,
      toFocal: 34,
    });

  return s.build();
}

/* ═══════════════════════ SC03 (04:20–06:30 · 130s): PENYERGAPAN JEMBATAN SUNGAI ═══════════════════════ */
function buildScene03Bridge(): RigmoProject {
  const s = new SceneBuilder({
    id: 'no9_sc03_bridge',
    title: 'SC03 · Penyergapan Jembatan Sungai (Creek Bridge · 04:20–06:30)',
    summary:
      'Di Jembatan Sungai Kayu, Jack menghadang Clara dengan Rear-Up Ferrari yang menggetarkan! Clara melakukan Western Sliding Stop, melompati halangan (Horse Jump), dan kabur ke jalur hutan utara!',
    durationSec: 130,
    audioMood: 'chase',
    workEye: [-78, 5.5, 11],
    workTarget: [-76, 1.6, 0],
  });

  s.addActor({ id: 'clara', character: 'clara', name: 'Clara', x: -95.0, z: -0.4, heading: 90, pose: 'idle', expression: 'focus' })
    .addActor({ id: 'hank', character: 'hank', name: 'Hank', x: -99.5, z: 1.0, heading: 90, pose: 'idle', expression: 'focus' })
    .addActor({ id: 'jack', character: 'jack', name: 'Jack', x: -67.2, z: -0.6, heading: -90, pose: 'idle', expression: 'smirk' })
    .addActor({ id: 'silas', character: 'silas', name: 'Silas Kane', x: -65.0, z: 1.6, heading: -90, pose: 'idle', expression: 'focus' })
    .addHorse({ id: 'blaze', name: 'Blaze', coat: 'chestnut', x: -95.0, z: -0.4, heading: 90, initialRider: 'clara' })
    .addHorse({ id: 'dusty', name: 'Dusty', coat: 'buckskin', x: -99.5, z: 1.0, heading: 90, initialRider: 'hank' })
    .addHorse({ id: 'shadow', name: 'Shadow', coat: 'pintoPiebald', x: -67.2, z: -0.6, heading: -90, initialRider: 'jack' })
    .addHorse({ id: 'ghost', name: 'Ghost', coat: 'dappleGray', x: -65.0, z: 1.6, heading: -90, initialRider: 'silas' });

  // ── 0s–26s: Clara & Hank memacu cepat mendekati jembatan sungai (-82.5 .. -73.5)
  s.horseMove('blaze', 1.0, -73.5, -0.3, 6.2, { directVelocity: true, spur: true })
    .horseMove('dusty', 1.2, -77.5, 1.1, 5.6, { directVelocity: true })
    .line('clara', 4.5, 'Jembatan Sungai di depan! Setelah lewat sini, Main Street tinggal sepelemparan batu!')
    .line('hank', 10.5, 'Tunggu, Clara—di ujung timur jembatan ada dua penunggang menutup jalan!')
    // ── 16s–34s: Jack memicu FERRARI STANDING REAR-UP + ringkikan kuda -> Clara WESTERN SLIDING STOP tepat di ujung jembatan!
    .sound(15.2, 'horseWhinny', 0.95)
    .horseAction('shadow', 15.2, 'rear')
    .line('jack', 16.0, 'WHOA!! Tidak ada yang lewat Jembatan Sungai tanpa seizinku!')
    .horseAction('blaze', 17.5, 'slidingStop')
    .horseAction('dusty', 18.8, 'slidingStop')
    .sound(18.0, 'impact', 0.6)
    .line('clara', 20.5, 'WHOA, Blaze! Rem! Hampir saja kita menabrak mereka!')

    // ── 26s–68s: Kebuntuan dramatis di atas Jembatan Kayu (Clara & Hank vs Jack & Silas)
    .line('jack', 26.5, 'Cantik sekali cara berhentimu, Nona Peternak. Sekarang serahkan potongan kertas yang dibawa si bocah.')
    .line('clara', 33.5, 'Kalau aku bilang tidak ada di tanganku, kau mau menembak di tengah jembatan umum?')
    .line('silas', 40.5, 'Jangan main-main, Clara. Kami cuma perlu akta Abe—tidak perlu ada kuda atau orang yang terluka.')
    .line('hank', 47.5, 'Dengar, Tuan Jubah Hitam! Kalian berdua bahkan tidak sanggup menangkap bocah 12 tahun di stasiun!')
    .line('jack', 54.5, 'Tutup mulutmu, Tukang Pelana! Silas, jaga sisi kanan—aku ambil kuda cokelat itu!')
    .line('clara', 60.5, 'Hank, tarik perhatian mereka ke kanan begitu aku memberi aba-aba!')
    .line('hank', 65.0, 'Siap! Hei Jack, lihat siapa yang punya kuda paling kuat di barat sungai!!')

    // ── 68s–130s: AKSI BERKUDA — Hank memacu ke selatan menarik Silas -> Clara memacu + HORSE JUMP -> Belok ke Jalur Hutan Barat (-68.5, z = -4..-95)!
    .horseMove('dusty', 68.5, -62.0, 2.4, 5.5, { directVelocity: true, spur: true })
    .horseMove('ghost', 71.0, -56.0, 2.6, 5.2, { directVelocity: true })
    .line('silas', 72.0, 'Dia mengarah ke Main Street! Aku hentikan si Tukang Pelana!')
    .horseMove('blaze', 70.0, -68.5, -2.5, 6.4, { directVelocity: true, spur: true })
    .sound(73.8, 'horseWhinny', 0.85)
    .horseAction('blaze', 74.2, 'jump')
    .line('clara', 74.5, 'HYAA!! Lompat, Blaze! Kita masuk jalur hutan utara!')
    .horseMove('blaze', 78.0, -68.5, -36.0, 8.8, { directVelocity: true, spur: true })
    .line('jack', 79.5, 'Sial, dia belok ke jalur hutan utara! Kejar dia, Shadow!!')
    .horseMove('shadow', 79.5, -68.5, -30.0, 9.2, { directVelocity: true, spur: true })
    .horseMove('blaze', 90.0, -68.5, -88.0, 9.5, { directVelocity: true, spur: true })
    .horseMove('shadow', 91.5, -68.5, -80.0, 9.6, { directVelocity: true, spur: true })
    .line('clara', 96.0, 'Terus Blaze! Kalau kita tembus ke sisi utara taman kota, kita bisa memutar balik ke Main Street!')
    .line('jack', 104.0, 'Tidak akan lolos!! Aku bisa mencium debu sepatumu dari sini!')
    .horseAction('blaze', 116.0, 'jump')
    .line('clara', 117.0, 'Lompat batang kayu itu—bagus sekali, kawan!!')
    .horseAction('blaze', 126.0, 'stop')
    .horseAction('shadow', 126.0, 'stop');

  s.addShot({
    id: 'cam01',
    label: '01 · Wide Creek Bridge — Clara & Hank Memacu dari Barat',
    startSec: 0,
    endSec: 14.5,
    eye: [-78.0, 3.2, 10.5],
    aimMode: 'lookActor',
    actorId: 'blaze',
    actorBone: 'chest',
    toEye: [-74.0, 2.4, 7.8],
    focal: 34,
  })
    .addShot({
      id: 'cam02',
      label: '02 · Hero Ferrari Rear-Up Shadow & Sliding Stop Blaze!',
      startSec: 14.5,
      endSec: 25.5,
      eye: [-71.5, 1.85, 6.4],
      target: [-70.5, 1.8, -0.4],
      toEye: [-74.8, 1.75, 5.2],
      toTarget: [-73.0, 1.5, -0.3],
      focal: 36,
      shakeAtSec: [
        { sec: 15.5, amp: 0.4, freq: 10 },
        { sec: 18.0, amp: 0.55, freq: 12 },
      ],
    })
    .addShot({
      id: 'cam03',
      label: '03 · OTS Jack & Silas Mengancam di Ujung Timur',
      startSec: 25.5,
      endSec: 46.5,
      eye: [-76.5, 2.25, 3.4],
      aimMode: 'lookActor',
      actorId: 'jack',
      actorBone: 'head',
      toEye: [-74.5, 2.15, 2.8],
      focal: 48,
      aperture: 0.45,
    })
    .addShot({
      id: 'cam04',
      label: '04 · OTS Clara & Hank Membalas & Menyusun Rencana',
      startSec: 46.5,
      endSec: 68.0,
      eye: [-69.5, 2.2, -3.6],
      aimMode: 'lookActor',
      actorId: 'clara',
      actorBone: 'head',
      toEye: [-71.2, 2.15, -2.8],
      focal: 46,
      aperture: 0.45,
    })
    .addShot({
      id: 'cam05',
      label: '05 · Ledakan Aksi & Responsive Horse Jump Blaze!',
      startSec: 68.0,
      endSec: 81.5,
      eye: [-63.2, 2.2, -5.8],
      aimMode: 'lookActor',
      actorId: 'blaze',
      actorBone: 'chest',
      toEye: [-63.8, 2.5, -14.5],
      focal: 34,
      shakeAtSec: [{ sec: 74.5, amp: 0.35, freq: 9 }],
    })
    .addShot({
      id: 'cam06',
      label: '06 · Tracking Side-Angle Gallop di Jalur Hutan Barat',
      startSec: 81.5,
      endSec: 102.0,
      eye: [-63.5, 2.1, -30.0],
      aimMode: 'followActor',
      actorId: 'blaze',
      actorBone: 'chest',
      followOffset: [4.8, 1.95, 3.4],
      toFollowOffset: [4.4, 2.15, -3.2],
      focal: 32,
      smoothness: 0.22,
    })
    .addShot({
      id: 'cam07',
      label: '07 · Rear Pursuit Cam — Shadow Mengejar Kencang',
      startSec: 102.0,
      endSec: 114.0,
      eye: [-66.5, 2.1, -60.0],
      aimMode: 'followActor',
      actorId: 'shadow',
      actorBone: 'chest',
      followOffset: [3.4, 2.0, 5.2],
      toFollowOffset: [-3.2, 2.1, 4.6],
      focal: 36,
      smoothness: 0.22,
    })
    .addShot({
      id: 'cam08',
      label: '08 · Lompatan Penutup Blaze di Kedalaman Hutan Utara',
      startSec: 114.0,
      endSec: 130.0,
      eye: [-63.0, 2.3, -84.0],
      aimMode: 'followActor',
      actorId: 'blaze',
      actorBone: 'chest',
      followOffset: [5.0, 2.2, -3.8],
      toFollowOffset: [6.5, 3.8, -6.2],
      focal: 32,
    });

  return s.build();
}

/* ═══════════════════════ SC04 (06:30–08:40 · 130s): KONSPIRASI DI TAMAN AIR MANCUR ═══════════════════════ */
function buildScene04Park(): RigmoProject {
  const s = new SceneBuilder({
    id: 'no9_sc04_park',
    title: 'SC04 · Konspirasi di Taman Air Mancur (City Park · 06:30–08:40)',
    summary:
      'Di sekeliling Air Mancur Taman Kota, Walikota Vance dan Silas membocorkan rencana busuk mereka mengambil alih lembah. Rosa & Doc menguping diam-diam sebelum Sheriff Walt datang tertipu!',
    durationSec: 130,
    audioMood: 'mystery',
    workEye: [-31.0, 5.2, -73.0],
    workTarget: [-43.0, 1.5, -82.0],
  });

  s.addActor({ id: 'vance', character: 'vance', name: 'Mayor Vance', x: -37.2, z: -82.0, heading: -90, pose: 'fold', expression: 'smirk' })
    .addActor({ id: 'silas', character: 'silas', name: 'Silas Kane', x: -45.0, z: -72.8, heading: 180, pose: 'idle', expression: 'focus' })
    .addActor({ id: 'rosa', character: 'rosa', name: 'Rosa', x: -27.5, z: -80.4, heading: -100, pose: 'listen', expression: 'surprise' })
    .addActor({ id: 'doc', character: 'doc', name: 'Doc', x: -26.8, z: -83.4, heading: -85, pose: 'listen', expression: 'focus' })
    .addActor({ id: 'walt', character: 'walt', name: 'Sheriff Walt', x: -13.5, z: -81.4, heading: -90, pose: 'idle', expression: 'focus' })
    .addActor({ id: 'eli', character: 'eli', name: 'Deputi Eli', x: -11.5, z: -82.6, heading: -90, pose: 'idle', expression: 'neutral' });

  // ── 0s–44s: Vance mondar-mandir tenang di depan Air Mancur; Silas datang dari jalur selatan membawa laporan gagal
  s.move('silas', 12, -39.2, -79.2, 125)
    .move('vance', 10, -37.5, -80.2, -55)
    .pose('vance', 12.5, 'hips', 'angry')
    .line('vance', 6.0, 'Taman seindah ini terlalu berharga kalau dibiarkan di tangan penambang tua dan peternak miskin.')
    .line('silas', 13.5, 'Walikota—kita punya masalah. Abe membelah akta tambang dan menyerahkan separuhnya pada bocah koran.')
    .pose('vance', 19.5, 'shockBack', 'angry')
    .line('vance', 20.0, 'APA?! Kereta No. 9 membawa investor rel tengah malam nanti! Kalau Piagam Asli 1899 keluar, kita tamat!')
    .pose('silas', 27.0, 'talk', 'smirk')
    .line('silas', 27.5, 'Tenang. Jack sedang mengejar Clara di jalur hutan utara. Selama Piagam Asli terkunci di Gua Kristal, kita aman.')
    .pose('vance', 35.0, 'point', 'smirk')
    .line('vance', 35.5, 'Bagus. Dan untuk memastikan warga tidak percaya pada mereka, aku sudah memanggil Sheriff Walt ke sini.')

    // ── 44s–74s: Di dekat Gerbang Timur Taman, Rosa & Doc menguping pembicaraan -> Bisikan + Terkejut!
    .pose('rosa', 44.5, 'whisper', 'shock')
    .move('rosa', 46, -27.2, -81.8, -165)
    .line('rosa', 45.0, 'Doc, dengar itu?! Piagam Asli Kota disembunyikan di Gua Kristal utara, bukan hilang di kebakaran!')
    .pose('doc', 52.0, 'inspect', 'surprise')
    .line('doc', 52.5, 'Luar biasa... selama sepuluh tahun Vance berbohong soal akta kota! Kita harus segera temui Clara & Abe!')
    .pose('rosa', 59.5, 'shockBack', 'shock')
    .line('rosa', 60.0, 'Sstt—Sheriff Walt dan Deputi Eli jalan masuk dari gerbang timur! Ayo menyingkir pelan ke sisi selatan!')
    .move('rosa', 69, -27.5, -72.0, 180)
    .move('doc', 70, -29.0, -72.5, 180)

    // ── 74s–130s: Sheriff Walt & Eli masuk gerbang timur -> Vance berakting ramah & JABAT TANGAN -> Menyesatkan Walt!
    .move('walt', 81, -35.2, -81.5, -90)
    .move('eli', 82, -33.2, -82.5, -90)
    .move('silas', 76, -44.0, -89.5, 180)
    .pose('vance', 81.5, 'handshake', 'smile')
    .pose('walt', 81.5, 'handshake', 'focus')
    .line('vance', 82.0, 'Ah, Sheriff Walt! Untung kau cepat datang. Baru saja terjadi pencurian dokumen di Stasiun Kereta.')
    .pose('walt', 89.0, 'listen', 'focus')
    .line('walt', 89.5, 'Pencurian di siang bolong? Siapa pelakunya, Pak Walikota?')
    .pose('vance', 94.5, 'point', 'sad')
    .line('vance', 95.0, 'Dengan berat hati... penambang tua Abe dan peternak Clara. Mereka kabur membawa berkas ke arah General Store.')
    .pose('eli', 102.0, 'shockBack', 'surprise')
    .line('eli', 102.5, 'Clara?! Tapi Pak Walikota, Clara tidak pernah berbuat onar sekali pun di kota ini!')
    .pose('vance', 108.5, 'shrug', 'neutral')
    .line('vance', 109.0, 'Uang tambang emas bisa mengubah siapa saja, Deputi. Amankan berkas itu sebelum jatuh ke tangan bandit.')
    .pose('walt', 115.0, 'tip', 'focus')
    .line('walt', 115.5, 'Baik, Pak Walikota. Ayo Eli—kita cek General Store sekarang, tapi jangan cabut senjata sembarangan!')
    .move('walt', 128, -22.5, -81.5, 90)
    .move('eli', 129, -24.5, -82.5, 90);

  s.addShot({
    id: 'cam01',
    label: '01 · Establishing Air Mancur Bertingkat Taman Kota',
    startSec: 0,
    endSec: 13.0,
    eye: [-30.5, 5.0, -72.5],
    target: [-43.5, 1.8, -82.0],
    toEye: [-33.5, 2.4, -76.2],
    toTarget: [-39.2, 1.4, -80.5],
    focal: 28,
    toFocal: 38,
  })
    .addShot({
      id: 'cam02',
      label: '02 · Konspirasi Dekat Air Mancur (Vance & Silas)',
      startSec: 13.0,
      endSec: 43.5,
      eye: [-34.0, 1.8, -76.5],
      target: [-38.4, 1.45, -80.2],
      toEye: [-36.2, 1.85, -75.2],
      toTarget: [-38.4, 1.45, -80.0],
      focal: 46,
      aperture: 0.45,
    })
    .addShot({
      id: 'cam03',
      label: '03 · Bisikan Rahasia Rosa & Doc Menguping di Gerbang',
      startSec: 43.5,
      endSec: 63.0,
      eye: [-29.8, 1.75, -78.2],
      aimMode: 'lookActor',
      actorId: 'rosa',
      actorBone: 'head',
      toEye: [-30.4, 1.7, -81.2],
      focal: 50,
      aperture: 0.55,
    })
    .addShot({
      id: 'cam04',
      label: '04 · Kedatangan Sheriff Walt & Eli di Gerbang Timur',
      startSec: 63.0,
      endSec: 80.5,
      eye: [-31.0, 2.2, -77.2],
      aimMode: 'lookActor',
      actorId: 'walt',
      actorBone: 'chest',
      toEye: [-33.2, 2.0, -77.5],
      focal: 36,
    })
    .addShot({
      id: 'cam05',
      label: '05 · Jabat Tangan Palsu Walikota Vance & Sheriff Walt',
      startSec: 80.5,
      endSec: 101.5,
      eye: [-34.6, 1.75, -76.8],
      target: [-36.4, 1.38, -81.0],
      toEye: [-37.6, 1.75, -76.8],
      toTarget: [-36.0, 1.4, -81.2],
      focal: 44,
      aperture: 0.4,
    })
    .addShot({
      id: 'cam06',
      label: '06 · Keraguan Deputi Eli & Perintah Berangkat',
      startSec: 101.5,
      endSec: 117.5,
      eye: [-36.5, 1.75, -85.8],
      aimMode: 'lookActor',
      actorId: 'eli',
      actorBone: 'head',
      toEye: [-34.5, 1.85, -85.4],
      focal: 48,
      aperture: 0.45,
    })
    .addShot({
      id: 'cam07',
      label: '07 · Tracking Walt & Eli Keluar Taman Menuju Main Street',
      startSec: 117.5,
      endSec: 130.0,
      eye: [-29.0, 2.6, -76.5],
      aimMode: 'lookActor',
      actorId: 'walt',
      actorBone: 'chest',
      toEye: [-24.5, 3.2, -75.0],
      focal: 34,
    });

  return s.build();
}

/* ═══════════════════════ SC05 (08:40–10:50 · 130s): KEKACAUAN DI GENERAL STORE ═══════════════════════ */
function buildScene05Store(): RigmoProject {
  const s = new SceneBuilder({
    id: 'no9_sc05_store',
    title: 'SC05 · Kekacauan di General Store (Main Street · 08:40–10:50)',
    summary:
      'Clara turun cepat (Front Scissor Slide-Off) di depan General Store untuk menyelamatkan Abe. Sheriff Walt & Eli datang salah paham—Eli melompat dramatis lalu tersandung ragdoll di depan toko!',
    durationSec: 130,
    audioMood: 'frontier',
    workEye: [-13.5, 4.2, 4.5],
    workTarget: [-19.2, 1.5, -6.5],
  });

  s.addActor({ id: 'abe', character: 'abe', name: 'Abe', x: -19.2, z: -12.6, y: 0.3, heading: 0, pose: 'hold', expression: 'shock' })
    .addActor({ id: 'billy', character: 'billy', name: 'Billy', x: -17.2, z: -7.2, y: 0.3, heading: 10, pose: 'listen', expression: 'focus' })
    .addActor({ id: 'clara', character: 'clara', name: 'Clara', x: -42.0, z: 1.4, heading: 90, pose: 'idle', expression: 'focus' })
    .addActor({ id: 'walt', character: 'walt', name: 'Sheriff Walt', x: -1.5, z: -2.4, heading: -90, pose: 'idle', expression: 'focus' })
    .addActor({ id: 'eli', character: 'eli', name: 'Deputi Eli', x: 0.6, z: -3.2, heading: -90, pose: 'idle', expression: 'smile' })
    .addHorse({ id: 'blaze', name: 'Blaze', coat: 'chestnut', x: -42.0, z: 1.4, heading: 90, initialRider: 'clara' });

  // ── 0s–34s: Clara memacu Blaze di Main Street, berhenti di depan General Store, lalu FRONT SCISSOR SLIDE-OFF DISMOUNT!
  s.horseMove('blaze', 0.8, -19.0, 1.4, 6.2, { directVelocity: true, spur: true })
    .line('billy', 4.0, 'Pak Abe, cepat—Kak Clara datang dari ujung barat Main Street!')
    .horseAction('blaze', 7.2, 'stop')
    .dismount('clara', 'blaze', 11.2, { variant: 'front_slide' })
    .line('clara', 14.5, 'Bagus, Blaze—tunggu di sini! Billy, di mana Pak Tua Abe?!')
    .pose('billy', 16.5, 'point', 'focus')
    .line('billy', 17.0, 'Di dalam General Store, Kak! Tapi awas—Sheriff Walt baru saja berbelok dari perempatan!')
    // Clara bergegas masuk melewati pintu asli General Store (x = -19.2, z = -8.4)!
    .move('clara', 22, -19.2, -7.2, 180, 0.3)
    .move('clara', 27, -19.2, -11.0, 180, 0.3)
    .pose('clara', 28.0, 'talk', 'focus')
    .line('clara', 28.5, 'Pak Abe! Aku membawa separuh peta dari Billy—kita tidak bisa tinggal di sini!')
    .pose('abe', 34.0, 'badge', 'smile')
    .line('abe', 34.5, 'Syukurlah kau datang, Clara! Separuh lainnya ada di saku bajuku. Hanya Doc yang bisa membaca sandinya!')

    // ── 42s–86s: Sheriff Walt & Deputi Eli tiba di depan General Store -> Komedi salah paham + Ragdoll Eli!
    .move('walt', 52, -14.8, -3.2, -115)
    .move('eli', 51, -16.2, -4.4, -125)
    .pose('walt', 53.0, 'point', 'focus')
    .line('walt', 46.0, 'Itu kuda milik Clara terparkir di depan General Store. Ingat, Eli—bicara baik-baik dulu!')
    .line('eli', 52.5, 'Beres, Sheriff! Halo Billy—apa Clara ada di dalam toko bersama Pak Tua Abe?')
    .pose('billy', 57.5, 'shrug', 'smile')
    .line('billy', 58.0, 'Clara? Oh, tadi dia cuma beli paku kuda terus lari ke belakang... eh—itu bukan dia!')
    // Clara menuntun Abe keluar pintu General Store dan langsung menyelinap menyeberang ke selatan menuju Red Saloon!
    .move('clara', 66, -19.2, -7.0, 0, 0.3)
    .move('abe', 67, -20.2, -7.0, 0, 0.3)
    .pose('eli', 66.5, 'point', 'surprise')
    .line('eli', 66.8, 'ITU MEREKA!! Berhenti atas nama hukum—biar aku cegat lewat depan!!')
    .move('eli', 71.0, -18.5, -5.6, -90)
    .jump('eli', 71.2, { height: 0.55, power: 0.9, toX: -19.8, toZ: -5.4 })
    .sound(72.0, 'impact', 0.9)
    .ragdoll('eli', 72.0, [-3.2, 0.95, 1.4], true, [0, 0.3, 0])
    .pose('walt', 73.5, 'shockBack', 'surprise')
    .line('walt', 73.5, 'ELI!! Sudah kubilang jangan melompat di atas papan licin!!')
    .line('eli', 79.0, 'Aduh... tulang ekor saya... Sheriff, sepatu saya kepeleset debu!')

    // ── 86s–130s: Clara & Abe berhasil menyeberang ke Red Saloon; Walt mulai curiga pada laporan Walikota Vance!
    .move('clara', 86, -15.5, 4.2, 120)
    .move('abe', 89, -16.5, 4.5, 120)
    .move('billy', 88, -14.2, 4.8, 120)
    .line('clara', 84.5, 'Cepat menyeberang ke Red Saloon! Rosa dan Doc pasti menunggu di sana!')
    .move('clara', 98, -12.5, 7.6, 0, 0.3)
    .move('abe', 100, -13.4, 7.6, 0, 0.3)
    .move('billy', 101, -11.5, 7.6, 0, 0.3)
    .move('walt', 96, -19.5, -4.6, -20)
    .pose('walt', 97.5, 'hips', 'focus')
    .line('walt', 98.0, 'Aneh... kalau Clara memang pencuri, kenapa dia repot-repot menuntun orang tua jalan kaki?')
    .pose('eli', 105.0, 'shrug', 'sad')
    .line('eli', 105.5, 'Saya juga bingung, Sheriff. Dan kenapa Walikota Vance kelihatan sangat panik tadi di taman?')
    .pose('walt', 112.0, 'inspect', 'focus')
    .line('walt', 112.5, 'Kita tanyakan langsung ke mereka di Red Saloon. Tapi kali ini, kita dengar cerita kedua belah pihak.')
    .move('walt', 127, -14.5, 1.5, 15)
    .move('eli', 128, -16.0, 0.8, 15)
    .line('eli', 120.5, 'Siap, Sheriff! Kali ini saya jalan kaki pelan saja, tidak pakai lompat!');

  s.addShot({
    id: 'cam01',
    label: '01 · Main Street Canter & Hero Front Scissor Slide-Off Clara',
    startSec: 0,
    endSec: 18.5,
    eye: [-14.2, 2.0, 5.2],
    aimMode: 'lookActor',
    actorId: 'clara',
    actorBone: 'chest',
    toEye: [-15.2, 1.85, 4.4],
    focal: 36,
  })
    .addShot({
      id: 'cam02',
      label: '02 · Clara Masuk ke Dalam General Store',
      startSec: 18.5,
      endSec: 27.5,
      eye: [-16.2, 2.0, -4.2],
      aimMode: 'lookActor',
      actorId: 'clara',
      actorBone: 'chest',
      toEye: [-17.8, 1.85, -6.2],
      focal: 34,
    })
    .addShot({
      id: 'cam03',
      label: '03 · Interior General Store — Reuni Clara & Abe',
      startSec: 27.5,
      endSec: 44.0,
      eye: [-17.2, 1.85, -9.6],
      target: [-19.2, 1.4, -12.4],
      toEye: [-17.8, 1.75, -10.2],
      toTarget: [-19.2, 1.45, -12.0],
      focal: 32,
      aperture: 0.4,
    })
    .addShot({
      id: 'cam04',
      label: '04 · Sheriff Walt & Eli Tiba di Main Street',
      startSec: 44.0,
      endSec: 65.0,
      eye: [-22.5, 2.2, 1.4],
      aimMode: 'lookActor',
      actorId: 'walt',
      actorBone: 'chest',
      toEye: [-20.5, 1.9, -1.0],
      focal: 38,
    })
    .addShot({
      id: 'cam05',
      label: '05 · Komedi Aksi: Lompatan & Ragdoll Deputi Eli!',
      startSec: 65.0,
      endSec: 84.0,
      eye: [-15.5, 2.0, -0.8],
      aimMode: 'lookActor',
      actorId: 'eli',
      actorBone: 'pelvis',
      toEye: [-17.0, 1.85, -1.2],
      focal: 35,
      shakeAtSec: [{ sec: 72.0, amp: 0.55, freq: 13 }],
    })
    .addShot({
      id: 'cam06',
      label: '06 · Clara & Abe Menyeberang Menuju Red Saloon',
      startSec: 84.0,
      endSec: 99.5,
      eye: [-8.5, 2.6, 2.8],
      aimMode: 'lookActor',
      actorId: 'clara',
      actorBone: 'chest',
      toEye: [-9.2, 2.2, 5.2],
      focal: 36,
    })
    .addShot({
      id: 'cam07',
      label: '07 · Kecurigaan Sheriff Walt & Eli di Tengah Jalan',
      startSec: 99.5,
      endSec: 130.0,
      eye: [-22.8, 1.85, -2.5],
      aimMode: 'lookActor',
      actorId: 'walt',
      actorBone: 'head',
      toEye: [-19.5, 2.2, 3.4],
      focal: 42,
      toFocal: 34,
    });

  return s.build();
}

export function buildNo9Part1Scenes(): RigmoProject[] {
  return [
    buildScene01Station(),
    buildScene02Ranch(),
    buildScene03Bridge(),
    buildScene04Park(),
    buildScene05Store(),
  ];
}
