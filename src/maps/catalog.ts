/**
 * Katalog base map: titik awal semua map project.
 *
 * Aturan:
 *  - Bentuk base map (medan, dinding, letak benda) tidak pernah berubah setelah dipakai. scripts/test-maps.ts menjaga sidik
 *    jari tiap versi. Mau berubah = `version` naik dan dunia baru.
 *  - Perbaikan yang hanya gambar (model, tekstur) = `version` naik di dunia yang sama. Semua salinannya ikut membaik.
 *  - Project selalu memakai salinan (`copyMap`): isinya cuma data beberapa KB, jadi tidak memberatkan disk.
 *  - Perubahan untuk satu film ditulis di `elements` map project itu, bukan di sini.
 *  - Base map buatan user disimpan di folder `maps/` lewat menu Scene, dan muncul di daftar yang sama.
 */
import type { RigmoMapSpec } from '../sim/customMap';
import { deepFalls } from '../sim/karstLinks';
import { REDROCK_V6 } from '../sim/redrockReach';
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
    // Versi 2 sampai 4 hanya gambarnya yang membaik. Versi 5 menambah tempat: gua Karst Timur tembus ke atas di dua ujung
    // (karstLinks.ts) dan sebuah rumah di hutan balik gunung (homestead.ts). Kota dan semua yang lama tetap di tempatnya.
    // Versi 6 memperdalam aliran hingga ambang air terjun. Dunia town asli tetap untuk project versi lama.
    // Versi 7 mengisi tepinya (redrockBanks.ts): hutan di bibir barat, batu, semak, dan alang-alang. Jembatan dan sungainya sama.
    id: 'copper_valley',
    version: 7,
    name: 'Copper Valley',
    about: 'A frontier town in 1887 and its surroundings: Main Street, the railway with train No. 27, pine forests, the 108 m Redrock truss bridge, a canyon, a fort, the desert and Port Belle Rive. A cave behind Redrock Falls runs under the gorge and the mountains to a lonely house in the forest.',
    spec: {
      base: 'town_v6', groundStyle: 'grass',
      navBounds: MAP_INFO.town.nav, spawn: MAP_INFO.town.spawn, teleports: MAP_INFO.town.teleports.map(s =>
        s.id === 'fallsLedge' ? {...s,...deepFalls.middle(3)} :
        s.id === 'fallsPassage' ? {...s,...deepFalls.middle(122)} :
        s.id === 'redbridge' ? { ...s, x: REDROCK_V6.x, y: REDROCK_V6.deck, z: REDROCK_V6.z } : s),
    },
  },
  {
    id: 'wpit07',
    version: 1,
    name: 'Mine Water Treatment',
    about: 'A mine site with eight settling ponds, a PAC dosing plant, a sump, a compliance point and a river. The water flows.',
    spec: {
      base: 'wpit07', look: 'wpit07',
      navBounds: { x0: -250, z0: -240, x1: 247, z1: 240 },
      spawn: { x: 138.5, z: 144, headingDeg: -142 },
      teleports: [
        { id: 'pac', label: 'PAC Plant', x: 138.5, z: 144, headingDeg: -142 },
        { id: 'sump', label: 'Sump', x: -174, z: 123, headingDeg: -90 },
        { id: 'tanggul', label: 'Central Embankment', x: 66.5, z: 26, headingDeg: -135 },
        { id: 'penaatan', label: 'Compliance Point', x: -35.5, z: -141.5, headingDeg: 75 },
        { id: 'sungai', label: 'River', x: -13, z: -156.5, headingDeg: -150 },
      ],
    },
  },
  {
    id: 'gold_mine',
    version: 1,
    name: 'Open-Pit Gold Mine',
    about: 'An open-pit mine with a haul road, a crusher and a plant. The pickup, haul truck and excavator can be driven.',
    spec: {
      base: 'gold_mine',
      navBounds: { x0: -160, z0: -130, x1: 430, z1: 130 },
      spawn: { x: 128, z: -36, headingDeg: -90 },
      teleports: [
        { id: 'gm_rim', label: 'Pit Rim (vehicles)', x: 128, z: -36, headingDeg: -90 },
        { id: 'gm_pit', label: 'Pit Floor (excavator)', x: -30, z: 2, headingDeg: -90, y: -15.5 },
        { id: 'gm_road', label: 'Haul Road (haul truck)', x: 148, z: -50, headingDeg: -110 },
        { id: 'gm_pad', label: 'ROM pad / crusher', x: 200, z: -45, headingDeg: 0 },
        { id: 'gm_plant', label: 'Plant (mill and CIL)', x: 230, z: 50, headingDeg: 90 },
      ],
    },
  },
  {
    id: 'what_if',
    version: 1,
    name: 'Metro Coast',
    about: 'A modern metropolis: 2.4 km of highway, 64 buildings, a showroom, a mountain with a mansion, an airport and a coastline. Cars can be driven.',
    spec: {
      base: 'nucleon', groundStyle: 'grass',
      navBounds: { x0: -260, z0: -280, x1: 320, z1: 280 },
      spawn: { x: 4.5, z: -380, headingDeg: 0 },
      teleports: [
        { id: 'hwy_south', label: 'South Highway', x: 4.5, z: -380, headingDeg: 0 },
        { id: 'hero_bb', label: 'Main Billboard', x: 14, z: -265, headingDeg: 18 },
        { id: 'mtn_gate', label: 'Mountain Road Gate', x: 20, z: -640, headingDeg: 82 },
        { id: 'mansion', label: 'Hill Mansion (+42 m)', x: 222, z: -350, headingDeg: 90, y: 42.25 },
        { id: 'city_cbd', label: 'Downtown (64 buildings)', x: 65, z: 180, headingDeg: 45 },
        { id: 'showroom', label: 'Showroom', x: 70, z: 240, headingDeg: 90 },
        { id: 'spbu_ev', label: 'Fuel and EV Station', x: -34, z: 205, headingDeg: -90 },
        { id: 'workshop', label: 'Workshop', x: 256, z: 480, headingDeg: 90 },
        { id: 'dry_cask', label: 'Dry Cask Facility', x: 545, z: 840, headingDeg: 90 },
        { id: 'airport_term', label: 'Airport and Runway', x: -185, z: 0, headingDeg: -90 },
        { id: 'vip_hangar', label: 'Private Jet Hangar', x: -280, z: -330, headingDeg: 90 },
        { id: 'coastal_bay', label: 'Bay and Superyacht', x: -575, z: -860, headingDeg: -135 },
        { id: 'pltn', label: 'Nuclear Plant and Cooling Towers', x: -245, z: 820, headingDeg: -90 },
      ],
    },
  },
  {
    id: 'np01',
    version: 1,
    name: 'Neuro Lab',
    about: 'A classical room with a pianist and a laboratory with a scientist. Inside are models of the brain, neurons and synapses.',
    spec: {
      base: 'np01',
      navBounds: { x0: -4.4, z0: -44, x1: 4.4, z1: 45 },
      spawn: { x: 0, z: 7, headingDeg: 180 },
      teleports: [
        { id: 'front', label: 'Front of the Music Room', x: 0, z: 7, headingDeg: 180 },
        { id: 'piano', label: 'Grand piano', x: 1, z: 0.6, headingDeg: 135 },
        { id: 'lab', label: 'Laboratory', x: 0, z: -34, headingDeg: 180 },
      ],
    },
  },
  {
    id: 'parkour',
    version: 1,
    name: 'Motion Test Arena',
    about: 'A motion test course: stairs, terraces, towers, boulders and moving obstacles. For playtests.',
    spec: {
      base: 'arena', groundStyle: 'grid', hazards: true,
      navBounds: MAP_INFO.arena.nav, spawn: MAP_INFO.arena.spawn, teleports: MAP_INFO.arena.teleports,
    },
  },
  {
    id: 'rigmo_mart',
    version: 1,
    name: 'Midnight Mart',
    about: 'A 24-hour convenience store with its parking lot. Built entirely from `elements` data: an example of a base map without code.',
    spec: {
      base: 'empty', groundStyle: 'asphalt', look: 'malam',
      navBounds: { x0: -38, z0: -28, x1: 38, z1: 32 },
      spawn: { x: 0, z: 9.5, headingDeg: 180 },
      teleports: [
        { id: 'parking', label: 'Front Parking', x: 0, z: 9.5, headingDeg: 180 },
        { id: 'inside', label: '▣ Inside the Store', x: 0, z: -3.5, headingDeg: 0, y: 0.18 },
        { id: 'alley', label: 'Side Alley and Stairs', x: 11.5, z: -2, headingDeg: 0 },
        { id: 'rooftop', label: 'Rooftop Next Door', x: 14.5, z: -5.5, headingDeg: -90, y: 2.16 },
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
