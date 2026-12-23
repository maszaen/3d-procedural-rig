/**
 * Katalog kendaraan yang bisa dinaiki di map mana pun (pintu, naik turun, fisika, dan suspensi sama untuk semua).
 * Taruh lewat elemen map: { kind: 'vehicle', vehicle: 'pickup', x, z, yaw }.
 * Kendaraan baru: buat model + spesifikasinya, lalu daftarkan di sini. Jangan membuat logika mengemudi sendiri.
 */
import type { VehicleSpawn } from './vehicleManager';
import {
  EV_SPEC, GT_SPEC, NUCLEON_X1_SPEC, SEDAN_SPEC, SEMI_SPEC, SUV_SPEC,
  buildBillionaireGT, buildElectricFastback, buildGasolineSedan, buildHighwaySemiTruck, buildLuxurySUV, buildNucleonX1,
} from './nucleonVehicles';

type Entry = Pick<VehicleSpawn, 'kind' | 'customWheeled'> & { label: string; about: string };

export const VEHICLES = {
  pickup: { kind: 'pickup', label: 'Pickup LV-12', about: 'Pickup 4×4 tambang. Kabin, pintu, dan jalur naik lengkap.' },
  haul_truck: { kind: 'truck', label: 'Haul Truck HT-07', about: 'Truk tambang 40 ton. Bak bisa naik turun (B / N).' },
  excavator: { kind: 'excavator', label: 'Excavator EX-03', about: 'Excavator 70 ton. Lengan, bucket, dan putaran kabin bisa dikendalikan.' },
  sedan: { kind: 'pickup', label: 'Kronos 2.5T Sedan', about: 'Sedan bensin.', customWheeled: { build: () => buildGasolineSedan(0x991b1b, 'SEDAN'), spec: SEDAN_SPEC, camH: 1.38, camDist: 7.2 } },
  suv: { kind: 'pickup', label: 'Crestwood SUV', about: 'SUV mewah.', customWheeled: { build: () => buildLuxurySUV(0x1e293b, 'SUV'), spec: SUV_SPEC, camH: 1.65, camDist: 8.2 } },
  ev: { kind: 'pickup', label: 'Solaris EV Fastback', about: 'Mobil listrik.', customWheeled: { build: () => buildElectricFastback(0x2563eb, 'EV'), spec: EV_SPEC, camH: 1.4, camDist: 7.2 } },
  gt: { kind: 'pickup', label: 'Aurelia Grand Tourer V12', about: 'Grand tourer dua pintu.', customWheeled: { build: () => buildBillionaireGT(0x162436, 'GT'), spec: GT_SPEC, camH: 1.35, camDist: 7.4 } },
  nucleon_x1: { kind: 'pickup', label: 'Nucleon X-1', about: 'Mobil konsep tenaga nuklir.', customWheeled: { build: () => buildNucleonX1(0xdbe3ec, 'NX-1'), spec: NUCLEON_X1_SPEC, camH: 1.4, camDist: 7.6 } },
  semi: { kind: 'pickup', label: 'Truk gandeng', about: 'Truk jalan raya.', customWheeled: { build: () => buildHighwaySemiTruck(), spec: SEMI_SPEC, camH: 2.6, camDist: 14 } },
} satisfies Record<string, Entry>;

export type VehicleId = keyof typeof VEHICLES;

export function vehicleSpawn(id: VehicleId, x: number, z: number, headingDeg: number, label?: string): VehicleSpawn {
  const v: Entry = VEHICLES[id];
  return { kind: v.kind, customWheeled: v.customWheeled, label: label ?? v.label, x, z, headingDeg };
}
