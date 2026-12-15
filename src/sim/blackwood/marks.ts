import { POST } from '../watchPost';
import { DWELL, timetable, VIADUCT } from '../railway';
import type { V } from './props';

export const OPENING = 'doa_opening_01_03';
// Local +z points out through the cell door towards the lamp. One unit = one metre.
export const CELL = { x: POST.x + 5.8, y: POST.y, z: POST.z + 9.55 };
export const cellPoint = ([x, y, z]: V): V => [CELL.x - x, CELL.y + y, CELL.z - z];

// Start halfway along the Dust Creek–Granite City span, after acceleration.
// Leave the speed curve, wheel phases and coach offsets to Copper Valley's timetable.
const leg = timetable.find((stop) => stop.name === 'Dust Creek' && stop.distance > VIADUCT.end)!;
export const CROSSING = leg.arrival + DWELL + leg.ramp / 2 + ((VIADUCT.start + VIADUCT.end) * 0.5) / leg.speed - 5;
