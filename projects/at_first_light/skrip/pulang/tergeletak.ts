/**
 * Sikap Jack yang tergeletak, dan kamera serta lampu di dekatnya: sama persis di birai di balik air terjun, di lantai rumahnya, dan di gua
 * scene 5. Potongan dari rumah ke gua bergantung pada angka-angka ini, jadi keduanya membacanya dari sini.
 */
import * as T from 'three';
import type { V3 } from 'rigmo/sim/acting/human';

export const LIE = { x: 156, y: -21.7, z: 60.3, way: 180 } as const;
export const lieCam = (f: number, at: { x: number; y: number; z: number }, near = 1) => ({ f, eye: [at.x - 0.05 - 1.07 * near, at.y + 0.17, at.z - 0.42 - 0.53 * near] as V3, at: [at.x - 0.05, at.y + 0.25, at.z - 0.42] as V3, mm: 25.5 });
export const lieLamp = (at: { x: number; y: number; z: number }) => new T.Vector3(at.x - 0.52, at.y, at.z - 0.24);
