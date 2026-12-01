/**
 * episode1WildWest.ts — Proyek Film Misteri Orisinal Episode 1 di Map Wild West (`town`):
 *                       "BLACKWATER 1899 — EPISODE 01: MISTERI LONCENG KE-13" (1.920 Frame / 80.0 Detik @ 24 FPS)
 *
 * Dibangun 100% dari nol dengan:
 *   • Viral Cold-Open Hook (0–6 detik): Lonceng ke-13 tengah malam + penyergapan Baked Ragdoll di jalan tanah Main Street
 *     + siluet misterius Silas Kane mengawasi dari balkon lantai 2 Red Saloon (+3.46m).
 *   • 4 Lokasi Nyata Bertekstur Penuh: Main Street Crossroads, Interior Bata Kantor Sheriff & Sel Besi,
 *     Interior Red Saloon (Bar, Wallpaper Victoria, Meja Kartu), dan Dermaga Danau Berkabut + Kapal Uap.
 *   • Akting Prosedural Interaktif & Natural: Jabat tangan 2 karakter (Walt & Mayor Vance), Doc membungkuk memeriksa
 *     lantai sel (`inspect`) & menunjukkan koin emas 1899 (`badge`), Rosa berbisik (`whisper`), reaksi tersentak (`shockBack`),
 *     kontak mata otomatis antar lawan bicara, serta gerak jalan/lari/berhenti natural penuh.
 */
import { bakeRagdollClip } from '../sim/ragdollBaker';
import { buildTerrain, MAP_INFO } from '../sim/world';
import {
  CAM_PALETTE,
  createDefaultCamera,
  makeCurve,
  RIGMO_FORMAT_ID,
  RIGMO_VERSION,
  type CamCut,
  type RigmoCamera,
  type RigmoFile,
  type RigmoProject,
} from './rigmoFormat';
import { FPS, type Actor, type SceneKey } from './scene';

export function buildEpisode1WildWestPack(): RigmoFile {
  const terrain = buildTerrain('town');

  // Bake deterministik untuk adegan pembuka (Cold-Open Viral Hook): Deputi Eli terpental di Main Street!
  const eliHookBlast = bakeRagdollClip({
    terrain,
    startX: -4.2,
    startZ: 0.6,
    startY: 0,
    headingDeg: -90,
    impulse: [-5.4, 1.32, -0.35],
    includeRevive: true,
    fps: FPS,
  });
  const hookEndFrame = 6 + eliHookBlast.durationFrames;
  const eliLandX = +eliHookBlast.endPlacement.x.toFixed(2);
  const eliLandZ = +eliHookBlast.endPlacement.z.toFixed(2);

  /* ═══════════════════════ DAFTAR AKTOR EPISODE 1 ═══════════════════════ */
  const actors: Actor[] = [
    {
      id: 'eli',
      character: 'eli',
      name: 'Deputi Eli',
      x: -4.2,
      z: 0.6,
      y: 0,
      heading: -90,
      pose: 'idle',
      expression: 'shock',
      left: 0,
      right: 0,
      head: 0,
    },
    {
      id: 'silas',
      character: 'silas',
      name: 'Silas Kane',
      x: -12.5,
      z: 6.55,
      y: 3.46,
      heading: 180,
      pose: 'fold',
      expression: 'smirk',
      left: 0,
      right: 0,
      head: 0,
    },
    {
      id: 'walt',
      character: 'walt',
      name: 'Sheriff Walt',
      x: 1.5,
      z: -1.1,
      y: 0,
      heading: -90,
      pose: 'idle',
      expression: 'focus',
      left: 0,
      right: 0,
      head: 0,
    },
    {
      id: 'vance',
      character: 'vance',
      name: 'Mayor Vance',
      x: 3.2,
      z: -2.4,
      y: 0,
      heading: -90,
      pose: 'idle',
      expression: 'neutral',
      left: 0,
      right: 0,
      head: 0,
    },
    {
      id: 'doc',
      character: 'doc',
      name: 'Doc',
      x: 36.6,
      z: -14.2,
      y: 0.3,
      heading: 180,
      pose: 'inspect',
      expression: 'reading',
      left: 0,
      right: 0,
      head: 0,
    },
    {
      id: 'moe',
      character: 'moe',
      name: 'Moe (Bartender)',
      x: -16.65,
      z: 13.3,
      y: 0.3,
      heading: 90,
      pose: 'hold',
      expression: 'neutral',
      left: 0,
      right: 0,
      head: 0,
    },
    {
      id: 'rosa',
      character: 'rosa',
      name: 'Rosa',
      x: -11.2,
      z: 11.4,
      y: 0.3,
      heading: -135,
      pose: 'listen',
      expression: 'sad',
      left: 0,
      right: 0,
      head: 0,
    },
    {
      id: 'billy',
      character: 'billy',
      name: 'Billy',
      x: -8.6,
      z: 7.25,
      y: 0.3,
      heading: -90,
      pose: 'idle',
      expression: 'surprise',
      left: 0,
      right: 0,
      head: 0,
    },
  ];

  /* ═══════════════════════ KOREOGRAFI & DIALOG 4 BABAK (1.920 FRAME / 80 DETIK) ═══════════════════════ */
  const keys: SceneKey[] = [
    // ── BABAK I: VIRAL COLD-OPEN HOOK DI MAIN STREET & BALKON SALOON (f0 .. f408) ──
    { kind: 'sound', id: 'ep1_snd_bell1', frame: 0, sound: 'bell', gain: 0.95 },
    { kind: 'sound', id: 'ep1_snd_bell2', frame: 20, sound: 'bell', gain: 0.9 },
    { kind: 'sound', id: 'ep1_snd_bell3', frame: 40, sound: 'bell', gain: 0.85 },

    // Deputi Eli terpental disergap bayangan misterius & bangkit terengah-engah
    { kind: 'move', id: 'eli_m0', frame: 0, actor: 'eli', x: -4.2, z: 0.6, y: 0, heading: -90 },
    {
      kind: 'ragdoll',
      id: 'eli_hook_rag',
      frame: 6,
      actor: 'eli',
      impulse: [-5.4, 1.32, -0.35],
      includeRevive: true,
      baked: eliHookBlast,
    },
    {
      kind: 'move',
      id: 'eli_m_after_rag',
      frame: hookEndFrame + 2,
      actor: 'eli',
      x: eliLandX,
      z: eliLandZ,
      y: 0,
      heading: 15,
    },
    {
      kind: 'pose',
      id: 'eli_p_shock',
      frame: Math.min(104, hookEndFrame + 3),
      actor: 'eli',
      pose: 'shockBack',
      expression: 'shock',
      left: 0,
      right: 0,
      head: 0,
    },
    {
      kind: 'line',
      id: 'eli_l_hook',
      frame: 92,
      actor: 'eli',
      text: 'Lonceng gereja berbunyi tiga belas kali... padahal menaranya sudah runtuh sepuluh tahun lalu!',
    },

    // Silas Kane mengawasi dari balkon lantai 2 Saloon (+3.46m), menyentuh topi, lalu mundur ke bayangan
    { kind: 'move', id: 'sil_m0', frame: 0, actor: 'silas', x: -12.5, z: 6.55, y: 3.46, heading: 180 },
    { kind: 'pose', id: 'sil_p_tip', frame: 162, actor: 'silas', pose: 'tip', expression: 'smirk', left: 0, right: 0, head: 0 },
    { kind: 'move', id: 'sil_m_hold', frame: 192, actor: 'silas', x: -12.5, z: 6.55, y: 3.46, heading: 180 },
    { kind: 'pose', id: 'sil_p_walk', frame: 194, actor: 'silas', pose: 'idle', expression: 'focus', left: 0, right: 0, head: 0 },
    { kind: 'move', id: 'sil_m_retreat', frame: 232, actor: 'silas', x: -12.5, z: 8.25, y: 3.46, heading: 0 },

    // Sheriff Walt & Walikota Vance berlari menghampiri Eli; interaksi JABAT TANGAN dua arah!
    { kind: 'move', id: 'walt_m0', frame: 0, actor: 'walt', x: 1.5, z: -1.1, y: 0, heading: -90 },
    { kind: 'move', id: 'walt_m_wait', frame: 184, actor: 'walt', x: 1.5, z: -1.1, y: 0, heading: -90 },
    { kind: 'move', id: 'walt_m_arrive', frame: 252, actor: 'walt', x: -6.25, z: 0.35, y: 0, heading: -90 },

    { kind: 'move', id: 'vance_m0', frame: 0, actor: 'vance', x: 3.2, z: -2.4, y: 0, heading: -90 },
    { kind: 'move', id: 'vance_m_wait', frame: 196, actor: 'vance', x: 3.2, z: -2.4, y: 0, heading: -90 },
    { kind: 'move', id: 'vance_m_arrive', frame: 274, actor: 'vance', x: -5.15, z: 0.55, y: 0, heading: -95 },

    { kind: 'move', id: 'eli_m_turn_walt', frame: 230, actor: 'eli', x: eliLandX, z: eliLandZ, y: 0, heading: 90 },
    { kind: 'move', id: 'eli_m_step_walt', frame: 262, actor: 'eli', x: -7.85, z: 0.4, y: 0, heading: 90 },
    { kind: 'pose', id: 'eli_p_report', frame: 236, actor: 'eli', pose: 'point', expression: 'surprise', left: 0, right: 0, head: 0 },
    {
      kind: 'line',
      id: 'eli_l_cell',
      frame: 236,
      actor: 'eli',
      text: 'Sheriff Walt! Tahanan berjubah hitam di sel nomor satu lenyap tanpa membuka gembok!',
    },

    // Walt berbalik menghadap Mayor Vance -> Jabat Tangan Interaktif (`handshake`)
    { kind: 'move', id: 'walt_m_face_vance', frame: 312, actor: 'walt', x: -6.25, z: 0.35, y: 0, heading: 80 },
    { kind: 'move', id: 'vance_m_step_shake', frame: 316, actor: 'vance', x: -5.18, z: 0.48, y: 0, heading: -100 },
    { kind: 'pose', id: 'vance_p_shake', frame: 320, actor: 'vance', pose: 'handshake', expression: 'smirk', left: 0, right: 0, head: 0 },
    { kind: 'pose', id: 'walt_p_shake', frame: 322, actor: 'walt', pose: 'handshake', expression: 'focus', left: 0, right: 0, head: 0 },
    {
      kind: 'line',
      id: 'vance_l_calm',
      frame: 320,
      actor: 'vance',
      text: 'Tenanglah, Walt. Pasti cuma pencuri biasa—tutup kasus ini sebelum kota panik.',
    },
    { kind: 'pose', id: 'walt_p_pullback', frame: 372, actor: 'walt', pose: 'fold', expression: 'angry', left: 0, right: 0, head: 0 },
    { kind: 'pose', id: 'vance_p_after', frame: 374, actor: 'vance', pose: 'hips', expression: 'neutral', left: 0, right: 0, head: 0 },

    // ── BABAK II: PETUNJUK MUSTAHIL DI DALAM KANTOR SHERIFF BERBATA MERAH (f408 .. f840) ──
    { kind: 'move', id: 'walt_pre_sh', frame: 407, actor: 'walt', x: -6.25, z: 0.35, y: 0, heading: 80 },
    { kind: 'move', id: 'walt_at_sh_door', frame: 408, actor: 'walt', x: 38.1, z: -8.1, y: 0.3, heading: 180 },
    { kind: 'pose', id: 'walt_p_sh_enter', frame: 408, actor: 'walt', pose: 'idle', expression: 'focus', left: 0, right: 0, head: 0 },
    { kind: 'move', id: 'walt_walk_in_sh', frame: 484, actor: 'walt', x: 37.85, z: -12.7, y: 0.3, heading: -145 },

    { kind: 'move', id: 'eli_pre_sh', frame: 407, actor: 'eli', x: -7.85, z: 0.4, y: 0, heading: 90 },
    { kind: 'move', id: 'eli_at_sh_door', frame: 408, actor: 'eli', x: 38.1, z: -6.9, y: 0.3, heading: 180 },
    { kind: 'pose', id: 'eli_p_sh_enter', frame: 408, actor: 'eli', pose: 'idle', expression: 'focus', left: 0, right: 0, head: 0 },
    { kind: 'move', id: 'eli_walk_in_sh', frame: 496, actor: 'eli', x: 38.35, z: -10.5, y: 0.3, heading: -165 },

    // Doc membungkuk memeriksa lantai sel (`inspect`), lalu berdiri menunjukkan Koin Gagak 1899 (`badge`)
    { kind: 'move', id: 'doc_m0', frame: 0, actor: 'doc', x: 36.6, z: -14.2, y: 0.3, heading: 180 },
    { kind: 'move', id: 'doc_m_hold', frame: 478, actor: 'doc', x: 36.6, z: -14.2, y: 0.3, heading: 180 },
    { kind: 'move', id: 'doc_m_turn', frame: 494, actor: 'doc', x: 36.75, z: -13.9, y: 0.3, heading: 40 },
    { kind: 'pose', id: 'doc_p_coin', frame: 492, actor: 'doc', pose: 'badge', expression: 'focus', left: 0, right: 0, head: 0 },
    { kind: 'sound', id: 'ep1_snd_coin', frame: 494, sound: 'click', gain: 0.75 },
    {
      kind: 'line',
      id: 'doc_l_coin',
      frame: 494,
      actor: 'doc',
      text: 'Gembok besinya utuh dari luar, Walt. Di lantai sel cuma tertinggal abu basah dan koin emas bergambar gagak.',
    },

    { kind: 'pose', id: 'walt_p_examine', frame: 598, actor: 'walt', pose: 'talk', expression: 'shock', left: 0, right: 0, head: 0 },
    {
      kind: 'line',
      id: 'walt_l_ship',
      frame: 598,
      actor: 'walt',
      text: 'Koin brankas kapal Blackwater Queen... kapal uap yang tenggelam bersama tiga belas saksi tahun lalu!',
    },

    { kind: 'pose', id: 'eli_p_window', frame: 704, actor: 'eli', pose: 'point', expression: 'surprise', left: 0, right: 0, head: 0 },
    {
      kind: 'line',
      id: 'eli_l_saloon',
      frame: 704,
      actor: 'eli',
      text: 'Walt! Seseorang berjubah basah baru saja menyelinap masuk ke Red Saloon di seberang jalan!',
    },
    { kind: 'pose', id: 'walt_p_go_saloon', frame: 786, actor: 'walt', pose: 'draw', expression: 'angry', left: 0, right: 0, head: 0 },
    { kind: 'move', id: 'walt_m_sh_hold', frame: 790, actor: 'walt', x: 37.85, z: -12.7, y: 0.3, heading: 0 },
    { kind: 'move', id: 'walt_m_sh_exit', frame: 838, actor: 'walt', x: 38.1, z: -8.6, y: 0.3, heading: 0 },

    // ── BABAK III: KONFRONTASI & BISIKAN RAHASIA DI RED SALOON (f840 .. f1320) ──
    { kind: 'move', id: 'walt_pre_sal', frame: 839, actor: 'walt', x: 38.1, z: -8.6, y: 0.3, heading: 0 },
    { kind: 'move', id: 'walt_at_sal_door', frame: 840, actor: 'walt', x: -12.5, z: 7.7, y: 0.3, heading: 0 },
    { kind: 'pose', id: 'walt_p_sal_in', frame: 840, actor: 'walt', pose: 'idle', expression: 'angry', left: 0, right: 0, head: 0 },
    { kind: 'move', id: 'walt_walk_in_sal', frame: 912, actor: 'walt', x: -13.65, z: 11.9, y: 0.3, heading: -70 },

    { kind: 'move', id: 'eli_pre_sal', frame: 839, actor: 'eli', x: 38.35, z: -10.5, y: 0.3, heading: 0 },
    { kind: 'move', id: 'eli_at_sal_door', frame: 840, actor: 'eli', x: -12.5, z: 6.7, y: 0.3, heading: 0 },
    { kind: 'pose', id: 'eli_p_sal_in', frame: 840, actor: 'eli', pose: 'idle', expression: 'focus', left: 0, right: 0, head: 0 },
    { kind: 'move', id: 'eli_walk_in_sal', frame: 924, actor: 'eli', x: -12.3, z: 10.1, y: 0.3, heading: -45 },

    { kind: 'pose', id: 'walt_p_ask_moe', frame: 914, actor: 'walt', pose: 'point', expression: 'angry', left: 0, right: 0, head: 0 },
    {
      kind: 'line',
      id: 'walt_l_moe',
      frame: 914,
      actor: 'walt',
      text: 'Moe! Kemana perginya pria berjubah hitam yang turun dari lantai atas tadi?!',
    },

    { kind: 'pose', id: 'moe_p_scared', frame: 984, actor: 'moe', pose: 'handsUp', expression: 'shock', left: 0, right: 0, head: 0 },
    {
      kind: 'line',
      id: 'moe_l_reply',
      frame: 984,
      actor: 'moe',
      text: 'Jangan tembak, Sheriff! Dia cuma meninggalkan buku kas tua lalu keluar menuju kabut danau!',
    },

    // Rosa melangkah mendekati Walt & berbisik rahasia (`whisper`)
    { kind: 'move', id: 'rosa_m0', frame: 0, actor: 'rosa', x: -11.2, z: 11.4, y: 0.3, heading: -135 },
    { kind: 'move', id: 'rosa_m_hold', frame: 1056, actor: 'rosa', x: -11.2, z: 11.4, y: 0.3, heading: -135 },
    { kind: 'move', id: 'rosa_m_step', frame: 1088, actor: 'rosa', x: -12.45, z: 11.65, y: 0.3, heading: -95 },
    { kind: 'move', id: 'walt_m_turn_rosa', frame: 1084, actor: 'walt', x: -13.65, z: 11.9, y: 0.3, heading: 95 },
    { kind: 'pose', id: 'rosa_p_whisper', frame: 1090, actor: 'rosa', pose: 'whisper', expression: 'sad', left: 0, right: 0, head: 0 },
    { kind: 'pose', id: 'walt_p_listen', frame: 1090, actor: 'walt', pose: 'listen', expression: 'focus', left: 0, right: 0, head: 0 },
    { kind: 'sound', id: 'ep1_snd_tap', frame: 1088, sound: 'tap', gain: 0.7 },
    {
      kind: 'line',
      id: 'rosa_l_secret',
      frame: 1092,
      actor: 'rosa',
      text: 'Walt... aku melihat isi buku itu. Yang menyuruh kapal itu ditenggelamkan adalah Walikota Vance sendiri.',
    },
    { kind: 'pose', id: 'walt_p_gasp', frame: 1196, actor: 'walt', pose: 'shockBack', expression: 'shock', left: 0, right: 0, head: 0 },

    // Billy berlari ke depan pintu Saloon melambai panik
    { kind: 'move', id: 'billy_m0', frame: 0, actor: 'billy', x: -8.6, z: 7.25, y: 0.3, heading: -90 },
    { kind: 'move', id: 'billy_m_hold', frame: 1194, actor: 'billy', x: -8.6, z: 7.25, y: 0.3, heading: -90 },
    { kind: 'move', id: 'billy_m_run', frame: 1236, actor: 'billy', x: -12.5, z: 8.15, y: 0.3, heading: 0 },
    { kind: 'pose', id: 'billy_p_wave', frame: 1236, actor: 'billy', pose: 'wave', expression: 'excited', left: 0, right: 0, head: 0 },
    { kind: 'sound', id: 'ep1_snd_whistle', frame: 1236, sound: 'whistle', gain: 0.65 },
    {
      kind: 'line',
      id: 'billy_l_pier',
      frame: 1238,
      actor: 'billy',
      text: 'Sheriff! Cepat ke Dermaga Danau! Ada lentera menyala di ujung dermaga!',
    },

    // ── BABAK IV: KEJAR KE DERMAGA BERKABUT & TWIST AKHIR EPISODE 1 (f1320 .. f1920) ──
    // Silas Kane sudah berdiri di ujung dermaga (`z = 49.4`) mengangkat lentera menghadap danau
    { kind: 'move', id: 'sil_pre_pier', frame: 1319, actor: 'silas', x: -12.5, z: 8.25, y: 3.46, heading: 0 },
    { kind: 'move', id: 'sil_at_pier', frame: 1320, actor: 'silas', x: 12.0, z: 49.4, y: 0.3, heading: 0 },
    { kind: 'pose', id: 'sil_p_lantern', frame: 1320, actor: 'silas', pose: 'lantern', expression: 'neutral', left: 0, right: 0, head: 0 },

    // Walt & Eli berlari menembus kabut naik ke dermaga (`z = 30.5 -> 43.6`) lalu cabut senjata (`draw`)
    { kind: 'move', id: 'walt_pre_pier', frame: 1319, actor: 'walt', x: -13.65, z: 11.9, y: 0.3, heading: 95 },
    { kind: 'move', id: 'walt_pier_start', frame: 1320, actor: 'walt', x: 12.0, z: 30.8, y: 0.3, heading: 0 },
    { kind: 'pose', id: 'walt_p_pier_run', frame: 1320, actor: 'walt', pose: 'idle', expression: 'focus', left: 0, right: 0, head: 0 },
    { kind: 'move', id: 'walt_pier_stop', frame: 1456, actor: 'walt', x: 12.0, z: 43.6, y: 0.3, heading: 0 },
    { kind: 'pose', id: 'walt_p_pier_draw', frame: 1458, actor: 'walt', pose: 'draw', expression: 'angry', left: 0, right: 0, head: 0 },

    { kind: 'move', id: 'eli_pre_pier', frame: 1319, actor: 'eli', x: -12.3, z: 10.1, y: 0.3, heading: -45 },
    { kind: 'move', id: 'eli_pier_start', frame: 1320, actor: 'eli', x: 11.05, z: 29.4, y: 0.3, heading: 0 },
    { kind: 'pose', id: 'eli_p_pier_run', frame: 1320, actor: 'eli', pose: 'idle', expression: 'focus', left: 0, right: 0, head: 0 },
    { kind: 'move', id: 'eli_pier_stop', frame: 1464, actor: 'eli', x: 11.05, z: 42.4, y: 0.3, heading: 0 },
    { kind: 'pose', id: 'eli_p_pier_draw', frame: 1466, actor: 'eli', pose: 'draw', expression: 'focus', left: 0, right: 0, head: 0 },

    {
      kind: 'line',
      id: 'walt_l_halt',
      frame: 1468,
      actor: 'walt',
      text: 'Jangan bergerak, Silas Kane! Bagaimana kau keluar dari sel terkunci itu?!',
    },

    // Silas berbalik 180° perlahan menghadap Walt & menunjukkan kunci/lencana cadangan (`badge`)
    { kind: 'move', id: 'sil_m_pier_hold', frame: 1542, actor: 'silas', x: 12.0, z: 49.4, y: 0.3, heading: 0 },
    { kind: 'move', id: 'sil_m_turn_around', frame: 1556, actor: 'silas', x: 12.0, z: 49.1, y: 0.3, heading: 180 },
    { kind: 'pose', id: 'sil_p_reveal_key', frame: 1556, actor: 'silas', pose: 'badge', expression: 'focus', left: 0, right: 0, head: 0 },
    {
      kind: 'line',
      id: 'sil_l_truth1',
      frame: 1560,
      actor: 'silas',
      text: 'Aku tidak membobol selmu, Sheriff. Orang yang membuka pintuku memakai kunci cadangan milik Walikota.',
    },

    { kind: 'sound', id: 'ep1_snd_bell_twist', frame: 1668, sound: 'bell', gain: 0.9 },
    { kind: 'pose', id: 'sil_p_point_behind', frame: 1672, actor: 'silas', pose: 'point', expression: 'smirk', left: 0, right: 0, head: 0 },
    {
      kind: 'line',
      id: 'sil_l_truth2',
      frame: 1672,
      actor: 'silas',
      text: 'Dia membebaskanku sebagai umpan... supaya bisa menjebakmu di dermaga buntu ini.',
    },

    // CLIFFHANGER: Mayor Vance muncul dari belakang menutup pintu keluar dermaga (`z = 33.5 -> 38.0`)!
    { kind: 'move', id: 'vance_pre_pier', frame: 1749, actor: 'vance', x: -5.18, z: 0.48, y: 0, heading: -100 },
    { kind: 'move', id: 'vance_pier_enter', frame: 1750, actor: 'vance', x: 12.0, z: 33.4, y: 0.3, heading: 0 },
    { kind: 'pose', id: 'vance_p_pier_walk', frame: 1750, actor: 'vance', pose: 'idle', expression: 'smirk', left: 0, right: 0, head: 0 },
    { kind: 'move', id: 'vance_pier_trap', frame: 1796, actor: 'vance', x: 12.0, z: 37.8, y: 0.3, heading: 0 },
    { kind: 'pose', id: 'vance_p_draw', frame: 1798, actor: 'vance', pose: 'draw', expression: 'smirk', left: 0, right: 0, head: 0 },

    // Walt & Eli berputar 180° terkejut menatap Vance yang mengepung mereka!
    { kind: 'move', id: 'walt_m_hold_twist', frame: 1768, actor: 'walt', x: 12.0, z: 43.6, y: 0.3, heading: 0 },
    { kind: 'move', id: 'walt_m_spin_vance', frame: 1780, actor: 'walt', x: 12.0, z: 43.6, y: 0.3, heading: 180 },
    { kind: 'pose', id: 'walt_p_spin_shock', frame: 1776, actor: 'walt', pose: 'draw', expression: 'shock', left: 0, right: 0, head: 0 },

    { kind: 'move', id: 'eli_m_hold_twist', frame: 1772, actor: 'eli', x: 11.05, z: 42.4, y: 0.3, heading: 0 },
    { kind: 'move', id: 'eli_m_spin_vance', frame: 1784, actor: 'eli', x: 11.05, z: 42.4, y: 0.3, heading: 180 },
    { kind: 'pose', id: 'eli_p_spin_shock', frame: 1778, actor: 'eli', pose: 'shockBack', expression: 'shock', left: 0, right: 0, head: 0 },

    {
      kind: 'line',
      id: 'vance_l_cliffhanger',
      frame: 1794,
      actor: 'vance',
      text: 'Maafkan aku, Walt. Rahasia emas Blackwater Queen harus ikut tenggelam malam ini.',
    },
    { kind: 'sound', id: 'ep1_snd_final_bell', frame: 1888, sound: 'bell', gain: 1.0 },
  ];

  /* ═══════════════════════ SINEMATOGRAFI MULTI-KAMERA SINEMA 2.39:1 ═══════════════════════ */

  // Cam 1: Viral Cold-Open Low-Angle Impact + Camera Shake
  const camHook = createDefaultCamera('cam_hook', 'Cam 01 · Hook Low Impact', CAM_PALETTE[0], [-13.2, 0.88, 2.5], [-6.5, 1.1, 0.5], 26);
  camHook.aperture = 8;
  camHook.transformKeys = [
    {
      id: 'c1_tk1',
      frame: 0,
      eye: [-13.4, 0.85, 2.6],
      aimMode: 'lookActor',
      target: [0, 0.05, 0],
      followOffset: [-4, 1, 2.5],
      followLocal: false,
      actorId: 'eli',
      actorBone: 'chest',
      smoothness: 0.14,
      curve: makeCurve('expoOut'),
    },
    {
      id: 'c1_tk2',
      frame: 96,
      eye: [eliLandX - 2.4, 1.32, eliLandZ + 1.85],
      aimMode: 'lookActor',
      target: [0, 0.04, 0],
      followOffset: [-2.4, 1.3, 1.85],
      followLocal: false,
      actorId: 'eli',
      actorBone: 'head',
      smoothness: 0.18,
      curve: makeCurve('cubicInOut'),
    },
    {
      id: 'c1_tk3',
      frame: 156,
      eye: [eliLandX - 1.75, 1.48, eliLandZ + 1.45],
      aimMode: 'lookActor',
      target: [0, 0.04, 0],
      followOffset: [-1.75, 1.48, 1.45],
      followLocal: false,
      actorId: 'eli',
      actorBone: 'head',
      smoothness: 0.18,
      curve: makeCurve('hold'),
    },
  ];
  camHook.lensKeys = [
    { id: 'c1_lk1', frame: 0, focal: 24, roll: -4.5, projection: 'perspective', curve: makeCurve('expoOut') },
    { id: 'c1_lk2', frame: 88, focal: 42, roll: 0, projection: 'perspective', curve: makeCurve('cubicInOut') },
  ];
  camHook.shakeKeys = [
    { id: 'c1_sk0', frame: 4, shake: 0, shakeFreq: 14, curve: makeCurve('linear') },
    { id: 'c1_sk1', frame: 9, shake: 0.76, shakeFreq: 16, curve: makeCurve('expoOut') },
    { id: 'c1_sk2', frame: 46, shake: 0.05, shakeFreq: 4, curve: makeCurve('hold') },
  ];

  // Cam 2: Telephoto Reveal Silas Kane di Balkon Lantai 2 Saloon (+3.46m)
  const camBalcony = createDefaultCamera('cam_balcony', 'Cam 02 · Balkon Saloon 70mm', CAM_PALETTE[1], [-10.4, 2.35, 1.2], [-12.5, 4.95, 6.55], 68);
  camBalcony.aperture = 16;
  camBalcony.transformKeys = [
    {
      id: 'c2_tk1',
      frame: 156,
      eye: [-10.2, 2.25, 1.4],
      aimMode: 'lookActor',
      target: [0, 0.04, 0],
      followOffset: [2.2, -1.2, -5.0],
      followLocal: false,
      actorId: 'silas',
      actorBone: 'head',
      smoothness: 0.2,
      curve: makeCurve('cubicInOut'),
    },
    {
      id: 'c2_tk2',
      frame: 234,
      eye: [-11.3, 2.75, 2.6],
      aimMode: 'lookActor',
      target: [0, 0.04, 0],
      followOffset: [1.2, -0.7, -4.0],
      followLocal: false,
      actorId: 'silas',
      actorBone: 'head',
      smoothness: 0.2,
      curve: makeCurve('hold'),
    },
  ];

  // Cam 3: Pertemuan Main Street & Jabat Tangan Interaktif Walt + Mayor Vance
  const camStreetHandshake = createDefaultCamera('cam_street', 'Cam 03 · Main Street & Handshake', CAM_PALETTE[2], [-6.8, 1.72, 3.6], [-6.2, 1.5, 0.4], 38);
  camStreetHandshake.aperture = 8;
  camStreetHandshake.transformKeys = [
    {
      id: 'c3_tk1',
      frame: 234,
      eye: [-9.2, 1.82, 3.8],
      aimMode: 'lookActor',
      target: [0, 0.02, 0],
      followOffset: [-2.8, 1.6, 3.2],
      followLocal: false,
      actorId: 'walt',
      actorBone: 'chest',
      smoothness: 0.22,
      curve: makeCurve('cubicInOut'),
    },
    {
      id: 'c3_tk2',
      frame: 316,
      eye: [-5.72, 1.54, 2.35],
      aimMode: 'point',
      target: [-5.72, 1.36, 0.42],
      followOffset: [0, 1.5, 2.2],
      followLocal: false,
      actorId: null,
      actorBone: 'chest',
      smoothness: 0.18,
      curve: makeCurve('cubicInOut'),
    },
    {
      id: 'c3_tk3',
      frame: 408,
      eye: [-5.5, 1.58, 2.05],
      aimMode: 'point',
      target: [-5.75, 1.42, 0.4],
      followOffset: [0, 1.5, 2.0],
      followLocal: false,
      actorId: null,
      actorBone: 'chest',
      smoothness: 0.18,
      curve: makeCurve('hold'),
    },
  ];
  camStreetHandshake.lensKeys = [
    { id: 'c3_lk1', frame: 234, focal: 35, roll: 0, projection: 'perspective', curve: makeCurve('cubicInOut') },
    { id: 'c3_lk2', frame: 320, focal: 52, roll: 0, projection: 'perspective', curve: makeCurve('hold') },
  ];

  // Cam 4: Interior Kantor Sheriff Berbata & Sel Besi (Wide Push -> Medium Clue)
  const camSheriffWide = createDefaultCamera('cam_sheriff_w', 'Cam 04 · Interior Kantor Sheriff', CAM_PALETTE[3], [36.5, 1.92, -9.4], [37.2, 1.38, -13.8], 30);
  camSheriffWide.aperture = 6;
  camSheriffWide.transformKeys = [
    {
      id: 'c4_tk1',
      frame: 408,
      eye: [36.4, 1.95, -9.3],
      aimMode: 'point',
      target: [37.1, 1.32, -13.9],
      followOffset: [0, 1.6, 3],
      followLocal: false,
      actorId: null,
      actorBone: 'chest',
      smoothness: 0.2,
      curve: makeCurve('cubicInOut'),
    },
    {
      id: 'c4_tk2',
      frame: 594,
      eye: [36.9, 1.72, -11.1],
      aimMode: 'lookActor',
      target: [0, -0.05, 0],
      followOffset: [0, 1.6, 2.5],
      followLocal: false,
      actorId: 'doc',
      actorBone: 'head',
      smoothness: 0.2,
      curve: makeCurve('hold'),
    },
  ];

  // Cam 5: Close-Up Reaksi Walt & Eli di Dalam Kantor Sheriff
  const camSheriffClose = createDefaultCamera('cam_sheriff_cu', 'Cam 05 · Sheriff Clue Close-Up', CAM_PALETTE[4], [36.5, 1.75, -13.6], [37.9, 1.72, -12.5], 58);
  camSheriffClose.aperture = 14;
  camSheriffClose.transformKeys = [
    {
      id: 'c5_tk1',
      frame: 594,
      eye: [36.45, 1.74, -13.65],
      aimMode: 'lookActor',
      target: [0, 0.02, 0],
      followOffset: [-1.4, 1.5, -1.0],
      followLocal: false,
      actorId: 'walt',
      actorBone: 'head',
      smoothness: 0.16,
      curve: makeCurve('cubicInOut'),
    },
    {
      id: 'c5_tk2',
      frame: 702,
      eye: [36.9, 1.76, -12.6],
      aimMode: 'lookActor',
      target: [0, 0.02, 0],
      followOffset: [-1.4, 1.5, -2.0],
      followLocal: false,
      actorId: 'eli',
      actorBone: 'head',
      smoothness: 0.16,
      curve: makeCurve('expoOut'),
    },
    {
      id: 'c5_tk3',
      frame: 840,
      eye: [37.1, 1.72, -11.8],
      aimMode: 'lookActor',
      target: [0, 0.02, 0],
      followOffset: [-1.0, 1.5, -2.0],
      followLocal: false,
      actorId: 'walt',
      actorBone: 'chest',
      smoothness: 0.16,
      curve: makeCurve('hold'),
    },
  ];

  // Cam 6: Interior Red Saloon — Pintu Masuk, Bar Moe, & Bisikan Rahasia Rosa
  const camSaloon = createDefaultCamera('cam_saloon', 'Cam 06 · Interior Red Saloon', CAM_PALETTE[5], [-14.2, 1.82, 14.5], [-12.5, 1.65, 9.2], 32);
  camSaloon.aperture = 10;
  camSaloon.transformKeys = [
    {
      id: 'c6_tk1',
      frame: 840,
      eye: [-14.2, 1.85, 14.6],
      aimMode: 'lookActor',
      target: [0, 0.04, 0],
      followOffset: [-1.5, 1.6, 3.0],
      followLocal: false,
      actorId: 'walt',
      actorBone: 'chest',
      smoothness: 0.2,
      curve: makeCurve('cubicInOut'),
    },
    {
      id: 'c6_tk2',
      frame: 978,
      eye: [-13.1, 1.78, 11.4],
      aimMode: 'lookActor',
      target: [0, 0.04, 0],
      followOffset: [3.2, 1.5, -1.8],
      followLocal: false,
      actorId: 'moe',
      actorBone: 'head',
      smoothness: 0.18,
      curve: makeCurve('expoOut'),
    },
    {
      id: 'c6_tk3',
      frame: 1084,
      eye: [-13.15, 1.72, 13.35],
      aimMode: 'point',
      target: [-13.0, 1.68, 11.75],
      followOffset: [0, 1.5, 1.6],
      followLocal: false,
      actorId: null,
      actorBone: 'head',
      smoothness: 0.16,
      curve: makeCurve('cubicInOut'),
    },
    {
      id: 'c6_tk4',
      frame: 1234,
      eye: [-13.5, 1.7, 11.3],
      aimMode: 'lookActor',
      target: [0, 0.05, 0],
      followOffset: [-1.0, 1.4, 3.0],
      followLocal: false,
      actorId: 'billy',
      actorBone: 'head',
      smoothness: 0.14,
      curve: makeCurve('expoOut'),
    },
  ];
  camSaloon.lensKeys = [
    { id: 'c6_lk1', frame: 840, focal: 30, roll: 0, projection: 'perspective', curve: makeCurve('cubicInOut') },
    { id: 'c6_lk2', frame: 980, focal: 45, roll: 0, projection: 'perspective', curve: makeCurve('cubicInOut') },
    { id: 'c6_lk3', frame: 1086, focal: 62, roll: -1.8, projection: 'perspective', curve: makeCurve('cubicInOut') },
    { id: 'c6_lk4', frame: 1234, focal: 38, roll: 0, projection: 'perspective', curve: makeCurve('hold') },
  ];

  // Cam 7: Tracking Kejar Dermaga Danau + Kapal Uap Berkabut
  const camPierRun = createDefaultCamera('cam_pier_run', 'Cam 07 · Tracking Dermaga Danau', CAM_PALETTE[0], [7.8, 2.35, 36.5], [12.0, 1.65, 42.0], 30);
  camPierRun.aperture = 6;
  camPierRun.transformKeys = [
    {
      id: 'c7_tk1',
      frame: 1320,
      eye: [8.2, 2.2, 35.2],
      aimMode: 'lookActor',
      target: [0, 0.05, 0],
      followOffset: [-3.8, 1.9, 4.0],
      followLocal: false,
      actorId: 'walt',
      actorBone: 'chest',
      smoothness: 0.22,
      curve: makeCurve('cubicInOut'),
    },
    {
      id: 'c7_tk2',
      frame: 1464,
      eye: [8.8, 1.95, 46.2],
      aimMode: 'point',
      target: [12.0, 1.68, 46.8],
      followOffset: [-3.2, 1.6, 2.5],
      followLocal: false,
      actorId: null,
      actorBone: 'chest',
      smoothness: 0.2,
      curve: makeCurve('hold'),
    },
  ];

  // Cam 8: Close-Up Pengungkapan Silas Kane di Ujung Dermaga (`55mm -> 80mm`)
  const camSilasTwist = createDefaultCamera('cam_silas_cu', 'Cam 08 · Silas Twist Close-Up', CAM_PALETTE[1], [12.75, 1.78, 46.0], [12.0, 1.78, 49.1], 56);
  camSilasTwist.aperture = 18;
  camSilasTwist.transformKeys = [
    {
      id: 'c8_tk1',
      frame: 1546,
      eye: [12.78, 1.78, 46.1],
      aimMode: 'lookActor',
      target: [0, 0.03, 0],
      followOffset: [0.78, 1.5, -3.0],
      followLocal: false,
      actorId: 'silas',
      actorBone: 'head',
      smoothness: 0.18,
      curve: makeCurve('cubicInOut'),
    },
    {
      id: 'c8_tk2',
      frame: 1756,
      eye: [12.38, 1.82, 47.25],
      aimMode: 'lookActor',
      target: [0, 0.03, 0],
      followOffset: [0.38, 1.5, -1.85],
      followLocal: false,
      actorId: 'silas',
      actorBone: 'head',
      smoothness: 0.18,
      curve: makeCurve('hold'),
    },
  ];
  camSilasTwist.lensKeys = [
    { id: 'c8_lk1', frame: 1546, focal: 54, roll: 0, projection: 'perspective', curve: makeCurve('cubicInOut') },
    { id: 'c8_lk2', frame: 1740, focal: 78, roll: -2.2, projection: 'perspective', curve: makeCurve('hold') },
  ];

  // Cam 9: Whip-Reverse Cliffhanger Mayor Vance + Epic Moonlit Crane Pull-Back!
  const camCliffhanger = createDefaultCamera('cam_cliff', 'Cam 09 · Cliffhanger Vance & Crane', CAM_PALETTE[2], [13.15, 1.72, 44.8], [12.0, 1.72, 38.2], 48);
  camCliffhanger.aperture = 8;
  camCliffhanger.transformKeys = [
    {
      id: 'c9_tk1',
      frame: 1768,
      eye: [13.15, 1.72, 44.8],
      aimMode: 'lookActor',
      target: [0, 0.04, 0],
      followOffset: [1.15, 1.4, 6.8],
      followLocal: false,
      actorId: 'vance',
      actorBone: 'head',
      smoothness: 0.16,
      curve: makeCurve('expoOut'),
    },
    {
      id: 'c9_tk2',
      frame: 1854,
      eye: [12.85, 1.76, 42.6],
      aimMode: 'lookActor',
      target: [0, 0.04, 0],
      followOffset: [0.85, 1.4, 4.8],
      followLocal: false,
      actorId: 'vance',
      actorBone: 'head',
      smoothness: 0.18,
      curve: makeCurve('cubicInOut'),
    },
    {
      id: 'c9_tk3',
      frame: 1920,
      eye: [3.2, 6.4, 42.5],
      aimMode: 'point',
      target: [12.0, 1.6, 43.5],
      followOffset: [-8.8, 6.0, 0],
      followLocal: false,
      actorId: null,
      actorBone: 'chest',
      smoothness: 0.24,
      curve: makeCurve('hold'),
    },
  ];
  camCliffhanger.lensKeys = [
    { id: 'c9_lk1', frame: 1768, focal: 50, roll: 3.0, projection: 'perspective', curve: makeCurve('cubicInOut') },
    { id: 'c9_lk2', frame: 1854, focal: 48, roll: 0, projection: 'perspective', curve: makeCurve('cubicInOut') },
    { id: 'c9_lk3', frame: 1920, focal: 30, roll: 0, projection: 'perspective', curve: makeCurve('hold') },
  ];

  const cameras: RigmoCamera[] = [
    camHook,
    camBalcony,
    camStreetHandshake,
    camSheriffWide,
    camSheriffClose,
    camSaloon,
    camPierRun,
    camSilasTwist,
    camCliffhanger,
  ];

  const cuts: CamCut[] = [
    { id: 'ep1_cut1', frame: 0, cameraId: camHook.id, label: '01 · Hook Penyergapan Tengah Malam' },
    { id: 'ep1_cut2', frame: 156, cameraId: camBalcony.id, label: '02 · Siluet Silas di Balkon Saloon' },
    { id: 'ep1_cut3', frame: 234, cameraId: camStreetHandshake.id, label: '03 · Walt & Jabat Tangan Walikota Vance' },
    { id: 'ep1_cut4', frame: 408, cameraId: camSheriffWide.id, label: '04 · Interior Bata Kantor Sheriff' },
    { id: 'ep1_cut5', frame: 594, cameraId: camSheriffClose.id, label: '05 · Petunjuk Koin Emas Gagak 1899' },
    { id: 'ep1_cut6', frame: 840, cameraId: camSaloon.id, label: '06 · Konfrontasi & Bisikan di Red Saloon' },
    { id: 'ep1_cut7', frame: 1320, cameraId: camPierRun.id, label: '07 · Kejaran ke Dermaga Danau Berkabut' },
    { id: 'ep1_cut8', frame: 1546, cameraId: camSilasTwist.id, label: '08 · Pengakuan Mengejutkan Silas Kane' },
    { id: 'ep1_cut9', frame: 1768, cameraId: camCliffhanger.id, label: '09 · Cliffhanger: Jebakan Walikota Vance' },
  ];

  const ep1Project: RigmoProject = {
    id: 'blackwater_ep01_full',
    title: 'EPISODE 01 · Misteri Lonceng Ke-13 (Full 80s)',
    summary:
      'Tengah malam di Blackwater 1899: lonceng menara runtuh berbunyi 13 kali saat tahanan misterius Silas Kane lenyap dari sel terkunci, menuntun Sheriff Walt ke konspirasi kelam di Dermaga Danau.',
    fps: FPS,
    duration: 1920,
    workArea: [0, 1920],
    aiStage: {
      actors,
      keys,
    },
    cinematography: {
      aspect: '2.39:1',
      passepartout: 0.9,
      guides: 'thirds',
      workCamera: {
        eye: [-11.5, 3.2, 4.8],
        yaw: -0.55,
        pitch: 0.28,
        dist: 11.0,
        target: [-7.0, 1.5, 0.5],
      },
      cameras,
      cuts,
    },
  };

  return {
    format: RIGMO_FORMAT_ID,
    version: RIGMO_VERSION,
    savedAt: new Date().toISOString(),
    title: 'Blackwater 1899 — Episode 01: Misteri Lonceng Ke-13',
    map: {
      id: 'town',
      name: 'Blackwater 1899 · Frontier Town (Textured)',
      base: 'town',
      groundStyle: 'grass',
      theme: 'dark',
      navBounds: MAP_INFO.town.nav,
      spawn: MAP_INFO.town.spawn,
      teleports: MAP_INFO.town.teleports,
      hazards: false,
      arenaNpcs: false,
      elements: [],
    },
    customCurvePresets: [
      { id: 'western_push', name: 'Western Slow Push', bezier: [0.22, 1.0, 0.36, 1.0] },
      { id: 'whip_snap', name: 'Whip Pan Snap', bezier: [0.12, 0.98, 0.24, 1.0] },
    ],
    activeProjectId: ep1Project.id,
    projects: [ep1Project],
  };
}
