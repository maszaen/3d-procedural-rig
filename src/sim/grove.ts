/** Pohon dan batu di sebuah map: besar tajuk pohon mengikuti ruang yang ada. Hanya gambar, dinding padatnya tidak berubah. */
import type { Object3D } from 'three';
import { plantForest, reachOf, spreadOf, TREES, type Plant } from '../assets/plants';
import { layRocks } from '../assets/rocks';
import type { Kit, MatKey } from './kit';
import type { Terrain } from './terrain';

const CELL = 16;
const key = (x: number, z: number) => Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);

/** Jarak sebuah titik ke dinding bangunan terdekat (m), paling jauh `CELL`. Pagar, tiang, dan batang pohon tidak dihitung. */
function wallDistance(terrain: Terrain) {
  const cells = new Map<number, number[]>();
  terrain.solids.forEach((s, i) => {
    if (s.h < 2.5 || Math.max(s.hu, s.hv) < 1.2) return;
    const r = s.rad + CELL;
    for (let x = s.cx - r; x <= s.cx + r + CELL; x += CELL) for (let z = s.cz - r; z <= s.cz + r + CELL; z += CELL) {
      const k = key(x, z);
      (cells.get(k) ?? cells.set(k, []).get(k)!).push(i);
    }
  });
  return (x: number, z: number, y: number) => {
    let best = CELL;
    for (const i of cells.get(key(x, z)) ?? []) {
      const s = terrain.solids[i];
      if (s.y1 < y + 1.5) continue;
      const c = Math.cos(s.yaw), n = Math.sin(s.yaw), dx = x - s.cx, dz = z - s.cz;
      best = Math.min(best, Math.hypot(Math.max(0, Math.abs(dx * c - dz * n) - s.hu), Math.max(0, Math.abs(dx * n + dz * c) - s.hv)));
    }
    return best;
  };
}

/** Tanah securam ini (naik per meter) tidak ditumbuhi pohon dan semak: di dinding tegak tampak menggantung. */
const CLIFF = 1.35;
function onCliff(p: Plant, terrain: Terrain) {
  if (Math.abs(p.y) < 5 || !(TREES.has(p.kind) || p.kind === 'bush' || p.kind === 'sage')) return false;
  const h = (x: number, z: number) => terrain.heightAt(x, z, p.y + 1), e = 1.6;
  return Math.hypot(h(p.x + e, p.z) - h(p.x - e, p.z), h(p.x, p.z + e) - h(p.x, p.z - e)) / (2 * e) > CLIFF;
}

/** Pinggir rel dibersihkan selebar ini dari tengah jalur (m), seperti jalur kereta sungguhan. Kamera film sering di sini. */
const TRACKSIDE = 5;

export interface Room {
  /** Jarak ke tengah jalur kereta (m). */
  rail?: (x: number, z: number) => number;
  /** Pohon paling tinggi yang cocok di sebuah tempat (m). */
  lid?: (x: number, z: number) => number;
}

/** Kecilkan pohon yang tajuknya akan menembus bangunan atau menutupi jalur kereta. Yang terlalu sempit diganti jenis yang ramping. */
export function settlePlants(plants: Plant[], terrain: Terrain, { rail, lid }: Room = {}): Plant[] {
  const wall = wallDistance(terrain);
  return plants.filter((p) => !onCliff(p, terrain)).map((grown) => {
    if (!TREES.has(grown.kind)) return grown;
    const p = lid ? { ...grown, tall: Math.min(grown.tall, lid(grown.x, grown.z)) } : grown;
    // Dinding menahan tajuknya, rel menahan ujung ranting terluarnya.
    const wide = spreadOf(p), track = rail ? (Math.max(0, rail(p.x, p.z) - TRACKSIDE) * wide) / reachOf(p) : Infinity, room = Math.min(wall(p.x, p.z, p.y) + 0.3, track);
    if (wide <= room) return p;
    if (room / wide < 0.7 && ['oak', 'cottonwood', 'liveoak'].includes(p.kind)) {
      const slim: Plant = { ...p, kind: 'aspen', tall: p.tall * 0.95 };
      return { ...slim, tall: slim.tall * Math.min(1, Math.max(0.6, room / spreadOf(slim))) };
    }
    return { ...p, tall: p.tall * Math.max(0.42, room / wide) };
  });
}

/** Pasang semua tumbuhan dan batu yang dicatat `kit`. `colors` = palet map, `snowline` = ketinggian mulai bersalju. */
export function addNature(root: Object3D, kit: Kit, colors: Record<MatKey, number>, { snowline, ...room }: Room & { snowline?: number } = {}) {
  const forest = plantForest(root, settlePlants(kit.plants, kit.terrain, room)), rocks = layRocks(root, kit.rocks, colors, snowline);
  return {
    rocks,
    ready: Promise.all([forest?.ready, rocks?.ready]).then(() => undefined),
    /** Jam angin (detik film). */
    tick: (time: number) => forest?.tick(time),
    dispose() {
      forest?.dispose();
      rocks?.dispose();
    },
  };
}
