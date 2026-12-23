/**
 * Katalog base map: titik awal semua map project.
 *
 * Aturan:
 *  - Base map tidak pernah diubah setelah dipakai. Mau berubah = entri baru dengan `version` naik (dan dunia baru bila
 *    bentuknya berubah). scripts/test-maps.ts menjaga sidik jari tiap versi.
 *  - Project selalu memakai salinan (`copyMap`): isinya cuma data beberapa KB, jadi tidak memberatkan disk.
 *  - Perubahan untuk satu film ditulis di `elements` map project itu, bukan di sini.
 *  - Base map buatan user disimpan di folder `maps/` lewat menu Scene, dan muncul di daftar yang sama.
 */
import type { RigmoMapSpec } from '../sim/customMap';
import { MAP_INFO } from '../sim/world';

export interface BaseMap {
  id: string;
  version: number;
  name: string;
  /** Satu kalimat: tempat apa ini dan apa yang bisa dilakukan. */
  about: string;
  /** Gambar di `public/`. Dibuat scripts/map-thumbs.mjs. */
  thumb?: string;
  spec: RigmoMapSpec;
}

type Entry = Omit<BaseMap, 'thumb' | 'spec'> & { spec: Omit<RigmoMapSpec, 'id' | 'name' | 'from'> };

const ENTRIES: Entry[] = [
  {
    id: 'copper_valley',
    version: 1,
    name: 'Copper Valley',
    about: 'Kota koboi 1887 dan sekitarnya: Main Street, rel dan kereta No. 27, jembatan, ngarai, benteng, gurun, Port Belle Rive.',
    spec: {
      base: 'town', groundStyle: 'grass', theme: 'light',
      navBounds: MAP_INFO.town.nav, spawn: MAP_INFO.town.spawn, teleports: MAP_INFO.town.teleports,
    },
  },
  {
    id: 'wpit07',
    version: 1,
    name: 'W.Pit 07',
    about: 'Tambang dengan delapan kolam pengendapan, instalasi PAC, sump, titik penaatan, dan sungai. Air mengalir.',
    spec: {
      base: 'wpit07', theme: 'light',
      navBounds: { x0: -250, z0: -240, x1: 247, z1: 240 },
      spawn: { x: 138.5, z: 144, headingDeg: -142 },
      teleports: [
        { id: 'pac', label: 'Instalasi PAC', x: 138.5, z: 144, headingDeg: -142 },
        { id: 'sump', label: 'Sump', x: -174, z: 123, headingDeg: -90 },
        { id: 'tanggul', label: 'Tanggul tengah', x: 66.5, z: 26, headingDeg: -135 },
        { id: 'penaatan', label: 'Titik penaatan', x: -35.5, z: -141.5, headingDeg: 75 },
        { id: 'sungai', label: 'Sungai', x: -13, z: -156.5, headingDeg: -150 },
      ],
    },
  },
  {
    id: 'gold_mine',
    version: 1,
    name: 'Gold Mine',
    about: 'Tambang terbuka dengan jalan angkut, crusher, dan pabrik. Pickup, haul truck, dan excavator bisa dikendarai.',
    spec: {
      base: 'gold_mine', theme: 'light',
      navBounds: { x0: -160, z0: -130, x1: 430, z1: 130 },
      spawn: { x: 128, z: -36, headingDeg: -90 },
      teleports: [
        { id: 'gm_rim', label: 'Bibir pit (kendaraan)', x: 128, z: -36, headingDeg: -90 },
        { id: 'gm_pit', label: 'Dasar pit (excavator)', x: -30, z: 2, headingDeg: -90, y: -15.5 },
        { id: 'gm_road', label: 'Jalan angkut (haul truck)', x: 148, z: -50, headingDeg: -110 },
        { id: 'gm_pad', label: 'ROM pad / crusher', x: 200, z: -45, headingDeg: 0 },
        { id: 'gm_plant', label: 'Pabrik (mill dan CIL)', x: 230, z: 50, headingDeg: 90 },
      ],
    },
  },
  {
    id: 'what_if',
    version: 1,
    name: 'What If',
    about: 'Kota metropolis modern: tol 2,4 km, 64 gedung, showroom, gunung dan mansion, bandara, pesisir. Mobil bisa dikendarai.',
    spec: {
      base: 'nucleon', groundStyle: 'grass', theme: 'light',
      navBounds: { x0: -260, z0: -280, x1: 320, z1: 280 },
      spawn: { x: 4.5, z: -380, headingDeg: 0 },
      teleports: [
        { id: 'hwy_south', label: 'Jalan tol selatan', x: 4.5, z: -380, headingDeg: 0 },
        { id: 'hero_bb', label: 'Billboard utama', x: 14, z: -265, headingDeg: 18 },
        { id: 'mtn_gate', label: 'Gerbang jalan gunung', x: 20, z: -640, headingDeg: 82 },
        { id: 'mansion', label: 'Mansion bukit (+42 m)', x: 222, z: -350, headingDeg: 90, y: 42.25 },
        { id: 'city_cbd', label: 'Pusat kota (64 gedung)', x: 65, z: 180, headingDeg: 45 },
        { id: 'showroom', label: 'Showroom', x: 70, z: 240, headingDeg: 90 },
        { id: 'spbu_ev', label: 'SPBU dan pengisian EV', x: -34, z: 205, headingDeg: -90 },
        { id: 'workshop', label: 'Bengkel', x: 256, z: 480, headingDeg: 90 },
        { id: 'dry_cask', label: 'Fasilitas dry cask', x: 545, z: 840, headingDeg: 90 },
        { id: 'airport_term', label: 'Bandara dan landasan', x: -185, z: 0, headingDeg: -90 },
        { id: 'vip_hangar', label: 'Hanggar jet pribadi', x: -280, z: -330, headingDeg: 90 },
        { id: 'coastal_bay', label: 'Teluk dan superyacht', x: -575, z: -860, headingDeg: -135 },
        { id: 'pltn', label: 'PLTN dan menara pendingin', x: -245, z: 820, headingDeg: -90 },
      ],
    },
  },
  {
    id: 'np01',
    version: 1,
    name: 'NP01',
    about: 'Ruang klasik dengan pianis dan laboratorium dengan ilmuwan. Di dalamnya ada model otak, neuron, dan sinaps.',
    spec: {
      base: 'np01', theme: 'light',
      navBounds: { x0: -4.4, z0: -44, x1: 4.4, z1: 45 },
      spawn: { x: 0, z: 7, headingDeg: 180 },
      teleports: [
        { id: 'front', label: 'Depan ruang klasik', x: 0, z: 7, headingDeg: 180 },
        { id: 'piano', label: 'Grand piano', x: 1, z: 0.6, headingDeg: 135 },
        { id: 'lab', label: 'Laboratorium', x: 0, z: -34, headingDeg: 180 },
      ],
    },
  },
  {
    id: 'parkour',
    version: 1,
    name: 'Parkour',
    about: 'Arena uji gerak: tangga, teras, menara, batu, dan rintangan bergerak. Untuk playtest.',
    spec: {
      base: 'arena', groundStyle: 'grid', theme: 'light', hazards: true,
      navBounds: MAP_INFO.arena.nav, spawn: MAP_INFO.arena.spawn, teleports: MAP_INFO.arena.teleports,
    },
  },
  {
    id: 'rigmo_mart',
    version: 1,
    name: 'Rigmo Mart',
    about: 'Minimarket 24 jam dan parkirannya. Seluruhnya dari data `elements`: contoh membuat base map tanpa kode.',
    spec: {
      base: 'empty', groundStyle: 'asphalt', theme: 'dark',
      navBounds: { x0: -38, z0: -28, x1: 38, z1: 32 },
      spawn: { x: 0, z: 9.5, headingDeg: 180 },
      teleports: [
        { id: 'parking', label: 'Parkiran depan', x: 0, z: 9.5, headingDeg: 180 },
        { id: 'inside', label: '▣ Dalam minimarket', x: 0, z: -3.5, headingDeg: 0, y: 0.18 },
        { id: 'alley', label: 'Gang samping dan tangga', x: 11.5, z: -2, headingDeg: 0 },
        { id: 'rooftop', label: 'Atap gedung samping', x: 14.5, z: -5.5, headingDeg: -90, y: 2.16 },
      ],
      elements: [
        { kind: 'road', rect: [-36, 11, 36, 21] },
        { kind: 'deck', x: 0, z: 6.2, w: 32, d: 3.4, h: 0.16, mat: 'plaza', tag: 'curb' },
        {
          kind: 'building', id: 'rigmo_mart', x: 0, z: -3.6, w: 13.5, d: 9.2, h: 4.1, floorY: 0.18,
          wall: 'wallWhite', roof: 'roofDark', sign: 'RIGMO MART 24H', signStyle: 'gold', doorX: 0, openDoor: true, windows: true,
        },
        { kind: 'deck', x: 14.5, z: -5.5, w: 7.2, d: 7.6, h: 2.16, mat: 'stone', tag: 'deck' },
        { kind: 'stairs', x: 10.9, z: 1.9, yaw: 90, steps: 12, rise: 0.18, tread: 0.32, width: 2.4, mat: 'stone' },
        { kind: 'wall', x: -10.5, z: -3.5, w: 0.45, d: 9.5, h: 3.4, mat: 'brick' },
        { kind: 'prop', prop: 'lamp', x: -7.2, z: 7.4 },
        { kind: 'prop', prop: 'lamp', x: 7.2, z: 7.4 },
        { kind: 'prop', prop: 'bench', x: -4.5, z: 5.4, yaw: 0 },
        { kind: 'prop', prop: 'crate', x: 8.2, z: 0.4, size: 0.85 },
        { kind: 'prop', prop: 'barrel', x: 9.1, z: -0.5 },
        { kind: 'prop', prop: 'tree', x: -13.5, z: 7.5, size: 1 },
        { kind: 'prop', prop: 'tree', x: 16.5, z: 7.5, size: 1.05 },
      ],
    },
  },
];

export const BASE_MAPS: BaseMap[] = ENTRIES.map(({ spec, ...e }) => ({
  ...e,
  thumb: `/maps/${e.id}.jpg`,
  spec: { ...spec, id: e.id, name: e.name, from: `${e.id}@${e.version}` },
}));

/** Versi terbaru base map dengan id ini. */
export const baseMap = (id: string) => BASE_MAPS.filter((m) => m.id === id).sort((a, b) => b.version - a.version)[0];
