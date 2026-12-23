/**
 * Katalog aset: semua benda siap pakai yang bukan kendaraan (itu di src/sim/vehicles/catalog.ts) dan bukan pemeran
 * (src/studio/cast.ts). Cek di sini dulu sebelum membuat benda baru, dan daftarkan yang baru di sini.
 *
 * Dua cara memakai:
 *  - di map:  { kind: 'asset', asset: 'gold_chest', x, z, yaw }   (elemen map, tanpa kode)
 *  - di scene: `asset('gold_chest')` dari film set, bila bendanya harus bergerak atau dipegang aktor
 *
 * Satuan meter, alas di y = 0, muka menghadap +z.
 */
import type * as THREE from 'three';
import { goldBar, goldChest, satchel } from './goldProps';
import { apple, crate, lunchPail, payBag, pocketWatch, stone, watchChain } from './handProps';
import { emptySacks, handTruck, lantern, ledger, pickaxe, ropeCoil, waterBarrel } from './westProps';
import { buildAnfoLoadingTruck, buildBlastholeDrillRig, buildSeismographStation } from '../sim/vehicles/miningBlastAssets';
import {
  buildAirportTugAndCarts, buildBillionaireYacht, buildExecutiveJet, buildFordNucleon1958, buildJetwayBridge,
  buildLuxurySmartphone, buildWidebodyAirliner,
} from '../sim/vehicles/nucleonVehicles';

export interface AssetEntry {
  name: string;
  about: string;
  group: 'Genggam' | 'Barat lama' | 'Tambang' | 'Kota modern' | 'Bangunan';
  build?: () => THREE.Object3D;
  /** Model glb: ditaruh lewat elemen `glb`. */
  glb?: { url: string; scale: number };
  /** Diisi bila ada batasan pemakaian. */
  license?: string;
  /** Tapak padat [lebar, dalam, tinggi] saat dipakai sebagai elemen map. */
  solid?: [number, number, number];
}

export const ASSETS = {
  gold_bar: { group: 'Genggam', name: 'Batang emas', about: '20 cm, bisa digenggam.', build: () => goldBar() },
  gold_chest: { group: 'Barat lama', name: 'Peti emas', about: 'Peti kayu berengsel, 60 × 94 cm. Tutup dan gemboknya bisa digerakkan.', build: () => goldChest().group, solid: [0.6, 0.94, 0.56] },
  satchel: { group: 'Genggam', name: 'Tas kulit', about: 'Tas selempang pinggul.', build: () => satchel().group },
  pocket_watch: { group: 'Genggam', name: 'Jam saku', about: 'Jam emas 49 mm. Tutup bisa dibuka, jam bisa diatur.', build: () => pocketWatch().group },
  watch_chain: { group: 'Genggam', name: 'Rantai jam', about: 'Rantai yang melengkung antara dua titik.', build: () => watchChain().group },
  lunch_pail: { group: 'Genggam', name: 'Kotak makan', about: 'Kotak enamel dengan pengait dan tutup yang bisa dibuka.', build: () => lunchPail().group },
  pay_bag: { group: 'Genggam', name: 'Kantong upah', about: 'Kantong kanvas bertulisan nama regu.', build: () => payBag('WEST') },
  apple: { group: 'Genggam', name: 'Apel', about: 'Apel merah dengan tangkai.', build: () => apple() },
  stone: { group: 'Genggam', name: 'Batu', about: 'Batu segenggam.', build: () => stone() },
  crate: { group: 'Barat lama', name: 'Peti kargo', about: 'Peti papan yang bisa diangkat dua tangan.', build: () => crate().group, solid: [0.6, 0.45, 0.45] },
  water_barrel: { group: 'Barat lama', name: 'Tong air', about: 'Tong kayu bersimpai besi berisi air.', build: () => waterBarrel(), solid: [0.6, 0.6, 0.9] },
  hand_truck: { group: 'Barat lama', name: 'Troli barang', about: 'Troli dua roda untuk dek muat.', build: () => handTruck() },
  rope_coil: { group: 'Barat lama', name: 'Gulungan tali', about: 'Tali dek yang digulung.', build: () => ropeCoil() },
  empty_sacks: { group: 'Barat lama', name: 'Tumpukan karung', about: 'Lima karung goni kosong.', build: () => emptySacks() },
  pickaxe: { group: 'Barat lama', name: 'Beliung', about: 'Beliung bergagang kayu 90 cm.', build: () => pickaxe() },
  ledger: { group: 'Genggam', name: 'Buku besar', about: 'Buku kas bersampul kulit, 21 × 27 cm.', build: () => ledger() },
  lantern: { group: 'Barat lama', name: 'Lentera', about: 'Lentera minyak yang menyala, dengan cahaya sendiri.', build: () => lantern().o },
  drill_rig: { group: 'Tambang', name: 'Mesin bor lubang ledak', about: 'Rig bor beroda rantai. Menara dan batang bor bisa digerakkan.', build: () => buildBlastholeDrillRig().root, solid: [3, 6, 4] },
  anfo_truck: { group: 'Tambang', name: 'Truk pengisi ANFO', about: 'Truk tangki bahan peledak dengan lengan pengisi.', build: () => buildAnfoLoadingTruck().root, solid: [2.6, 8, 3.4] },
  seismograph: { group: 'Tambang', name: 'Stasiun seismograf', about: 'Alat ukur getaran tanah pada tripod.', build: () => buildSeismographStation() },
  ford_nucleon: { group: 'Kota modern', name: 'Ford Nucleon 1958', about: 'Mobil konsep pajangan, tidak bisa dikendarai.', build: () => buildFordNucleon1958(), solid: [2, 5, 1.4] },
  executive_jet: { group: 'Kota modern', name: 'Jet pribadi', about: 'Jet eksekutif.', build: () => buildExecutiveJet(), solid: [3, 17, 4] },
  airliner: { group: 'Kota modern', name: 'Pesawat penumpang', about: 'Pesawat berbadan lebar.', build: () => buildWidebodyAirliner(), solid: [7, 60, 8] },
  jetway: { group: 'Kota modern', name: 'Garbarata', about: 'Jembatan penumpang 24 m.', build: () => buildJetwayBridge() },
  airport_tug: { group: 'Kota modern', name: 'Penarik bagasi', about: 'Traktor bandara dengan gerobak bagasi.', build: () => buildAirportTugAndCarts(), solid: [1.8, 9, 1.6] },
  yacht: { group: 'Kota modern', name: 'Superyacht 70 m', about: 'Kapal pesiar pribadi dengan radar berputar.', build: () => buildBillionaireYacht().root },
  smartphone: { group: 'Genggam', name: 'Ponsel', about: 'Ponsel modern dengan layar menyala.', build: () => buildLuxurySmartphone() },
  vintage_house: {
    group: 'Bangunan', name: 'Rumah vintage', about: 'Rumah kayu Amerika dengan interior, dari file glb.',
    glb: { url: '/models/lab/american_vintage_house.glb', scale: 0.01 },
    license: 'CC-BY-NC 4.0 (Katydid, Sketchfab): jangan dipakai di video yang dimonetisasi atau kerja klien.',
    solid: [14, 12, 7],
  },
} satisfies Record<string, AssetEntry>;

export type AssetId = keyof typeof ASSETS;

/** Buat satu aset untuk dipakai di film set. */
export function asset(id: AssetId): THREE.Object3D {
  const { build }: AssetEntry = ASSETS[id];
  if (!build) throw new Error(`Aset ${id} berupa glb: taruh lewat elemen map { kind: 'glb' }`);
  return build();
}
