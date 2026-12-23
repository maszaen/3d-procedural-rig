/**
 * worlds.ts — Semua dunia dasar (`spec.base`) di satu daftar: tanah, bangunan, kendaraan, dan sifat khususnya.
 *
 * Mesin tidak pernah bertanya "map apa ini". Ia hanya memakai isi daftar ini, jadi fitur (kendaraan, air, look)
 * berlaku sama di map mana pun. Dunia baru: tulis pembangunnya, daftarkan di WORLDS, lalu di src/maps/catalog.ts.
 */
import type * as THREE from 'three';
import { GM_COLLIDERS, GM_VEHICLE_SPAWNS, createGoldMineWorld, mineGround } from './goldMine';
import { NW_COLLIDERS, NW_VEHICLE_SPAWNS, createNucleonWorld, nucleonWorldGround, registerNucleonTerrainPhysics } from './nucleonWorld';
import { createNp01World } from './np01/np01World';
import { createWP07Site } from './wPit07/film';
import { walkGround } from './wPit07/ground';
import { daylightTown } from './wPit07/townDaylight';
import { addElements, applyDeclarativeElements, createEmptyWorld, type MapBaseId, type RigmoMapSpec } from './customMap';
import { Kit, type ClearZone } from './kit';
import type { NavBounds } from './nav';
import { runSteps, type BuildSteps } from './steps';
import { Terrain } from './terrain';
import { buildTown } from './town';
import type { StaticCollider } from './vehicles/vehiclePhysics';
import { vehicleSpawn } from './vehicles/catalog';
import type { VehicleSpawn } from './vehicles/vehicleManager';
import { MAP_INFO, buildDemoTerrain, createWorldSteps, type World } from './world';

interface WorldDef {
  /** Tulisan di layar muat. */
  loading: string;
  build: (scene: THREE.Scene, terrain: Terrain, spec: RigmoMapSpec, clear: ClearZone[]) => World | BuildSteps<World>;
  /** Terrain dasar. Bawaan: tanah datar, atau `ground` bila ada. */
  terrain?: (clear: ClearZone[]) => Terrain;
  ground?: (x: number, z: number) => number;
  vehicles?: VehicleSpawn[];
  colliders?: StaticCollider[];
  /** Jarak pandang minimum kamera (peta terbuka yang luas). */
  minFar?: number;
  /** Air dan isi dunia mengikuti waktu film saat di-scrub. */
  filmClock?: boolean;
  /** Batas jalan peta terbaru, menang atas batas lama di file. */
  nav?: NavBounds;
}

export const WORLDS: Record<MapBaseId, WorldDef> = {
  empty: { loading: 'Tanah datar', build: (scene, _t, spec) => createEmptyWorld(scene, spec) },
  arena: { loading: 'Arena parkour', terrain: () => buildDemoTerrain(), build: (scene, t) => createWorldSteps(scene, t, 'arena') },
  town: {
    loading: 'Copper Valley',
    terrain(clear) {
      const t = new Terrain();
      buildTown(new Kit(t, false, clear));
      return t;
    },
    build: (scene, t, _spec, clear) => createWorldSteps(scene, t, 'town', clear),
    filmClock: true,
    nav: MAP_INFO.town.nav,
  },
  gold_mine: {
    loading: 'Tambang emas',
    ground: mineGround,
    build: (scene) => createGoldMineWorld(scene),
    vehicles: GM_VEHICLE_SPAWNS,
    colliders: GM_COLLIDERS as unknown as StaticCollider[],
  },
  wpit07: { loading: 'W.Pit 07', ground: walkGround, build: (scene) => createWP07Site(scene), filmClock: true },
  nucleon: {
    loading: 'Kota metropolis, gunung, tol, dan bandara',
    terrain() {
      const t = new Terrain();
      t.baseFn = nucleonWorldGround;
      registerNucleonTerrainPhysics(t);
      return t;
    },
    build: (scene) => createNucleonWorld(scene),
    vehicles: NW_VEHICLE_SPAWNS,
    colliders: NW_COLLIDERS,
    minFar: 3800,
    filmClock: true,
  },
  np01: { loading: 'Ruang klasik, laboratorium, otak dan neuron', build: (scene) => createNp01World(scene), filmClock: true },
};

const clearZones = (spec: RigmoMapSpec): ClearZone[] =>
  (spec.elements ?? []).filter((el) => el.kind === 'clear').map((el) => ({ ...el, yaw: ((el.yaw ?? 0) * Math.PI) / 180 }));

export function buildSpecTerrain(spec: RigmoMapSpec): Terrain {
  const def = WORLDS[spec.base];
  const t = def.terrain?.(clearZones(spec)) ?? new Terrain();
  if (def.ground) t.baseFn = def.ground;
  if (spec.elements?.length) applyDeclarativeElements(new Kit(t, false), spec.elements);
  return t;
}

export function navBoundsForSpec(spec: RigmoMapSpec): NavBounds {
  const b = spec.navBounds, t = WORLDS[spec.base].nav;
  return t ? { x0: Math.min(b.x0, t.x0), z0: Math.min(b.z0, t.z0), x1: Math.max(b.x1, t.x1), z1: Math.max(b.z1, t.z1) } : b;
}

/** Kendaraan bawaan dunia + yang ditaruh lewat `elements`, beserta rintangannya. */
export function specVehicles(spec: RigmoMapSpec, terrain: Terrain): { spawns: VehicleSpawn[]; colliders: StaticCollider[] } {
  const def = WORLDS[spec.base];
  const placed = (spec.elements ?? []).filter((el) => el.kind === 'vehicle')
    .map((el) => vehicleSpawn(el.vehicle, el.x, el.z, el.yaw ?? 0, el.label));
  const spawns = [...(def.vehicles ?? []), ...placed];
  if (!spawns.length) return { spawns, colliders: [] };
  const walls: StaticCollider[] = terrain.solids.filter((s) => s.y1 - s.y0 > 0.25).map((s) => ({
    kind: 'box', cx: s.cx, cz: s.cz, hx: s.hu, hz: s.hv, yaw: s.yaw, y0: s.y0, y1: s.y1,
  }));
  return { spawns, colliders: [...(def.colliders ?? []), ...(def.colliders ? [] : walls)] };
}

export function createWorldFromSpec(scene: THREE.Scene, terrain: Terrain, spec: RigmoMapSpec): World {
  return runSteps(createWorldFromSpecSteps(scene, terrain, spec));
}

/** Bangun dunia dasar bertahap, tempelkan perubahan map di atasnya, lalu pasang look. */
export function* createWorldFromSpecSteps(scene: THREE.Scene, terrain: Terrain, spec: RigmoMapSpec): BuildSteps<World> {
  const def = WORLDS[spec.base];
  yield def.loading;
  const built = def.build(scene, terrain, spec, clearZones(spec));
  const world = 'group' in built ? built : yield* built;
  if (world.townCast) world.townCast.visible = spec.townExtras !== false;
  if (spec.elements?.length) {
    yield 'Perubahan map';
    const layer = addElements(world.group, spec.elements, world.walkables);
    const { setTheme, dispose, ready } = world;
    world.ready = Promise.all([ready, layer.ready]).then(() => undefined);
    world.setTheme = (s, renderer, theme) => {
      setTheme(s, renderer, theme);
      layer.setTheme(theme);
    };
    world.dispose = (s) => {
      layer.dispose();
      dispose(s);
    };
  }
  if (spec.look === 'wp07' && spec.base === 'town') {
    yield 'Cahaya film';
    daylightTown(scene, world, terrain);
  }
  return world;
}
