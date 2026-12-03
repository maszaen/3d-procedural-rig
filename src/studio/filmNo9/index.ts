/**
 * filmNo9/index.ts — Paket Film Panjang Orisinal YouTube Long-Form (21 Menit 40 Detik / 31.200 Frame @ 24 FPS):
 *                    "NO. 9 TO NOWHERE — KERETA NO. 9 KE UJUNG SENJA"
 *
 * Menggunakan 100% peta Frontier Town (`town`) beserta seluruh 10 lokasi aslinya (Stasiun & Lokomotif No. 9,
 * Peternakan Barat & Kandang Kuda, Jembatan Sungai Kayu, Taman Kota Air Mancur, General Store, Red Saloon 2 Lantai,
 * Api Unggun Hutan Utara, Tambang Emas Tua, Gua Kristal Rahasia, Kantor Sheriff, & Dermaga Danau + Kapal Uap),
 * dan memamerkan penuh seluruh mesin animasi prosedural kita (Manusia, Ragdoll, Bangun 4-Engine, Kuda,
 * Standing Mount, Running Vault Mount, Front Slide, Moving Canter Dismount, Ferrari Rear-Up, Sliding Stop,
 * Horse Jump, & 14-Partikel Horse Ragdoll + 5-Fase Front-First Get-Up).
 */
import { MAP_INFO } from '../../sim/world';
import {
  RIGMO_FORMAT_ID,
  RIGMO_VERSION,
  type RigmoFile,
} from '../rigmoFormat';
import { buildNo9Part1Scenes } from './part1Scenes';
import { buildNo9Part2Scenes } from './part2Scenes';

export function buildNo9LongFormFilmPack(): RigmoFile {
  const projects = [...buildNo9Part1Scenes(), ...buildNo9Part2Scenes()];

  return {
    format: RIGMO_FORMAT_ID,
    version: RIGMO_VERSION,
    savedAt: new Date().toISOString(),
    title: 'NO. 9 TO NOWHERE — Full Feature Film (21:40 · 10 Scenes)',
    map: {
      id: 'no9_film',
      name: 'Frontier Town · Full 10-District World',
      base: 'town',
      groundStyle: 'grass',
      theme: 'light',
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
      { id: 'sunset_crane', name: 'Sunset Grand Crane', bezier: [0.35, 0.0, 0.25, 1.0] },
    ],
    activeProjectId: projects[0].id,
    projects,
  };
}
