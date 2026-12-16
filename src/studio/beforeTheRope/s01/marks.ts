import { timetable } from '../../../sim/railway';

export const SILVER_CUT = 'btr_s01_silver_cut';
export const SHOT = 88;
export const ARRIVAL = 61;
// Use the northbound service. Extend the dwell without changing the playtest timetable.
const stop = timetable.find((s) => s.name === 'Silver Cut')!;
export const railTime = (seconds: number) => stop.arrival + Math.min(seconds - ARRIVAL, 58);
export const DURATION = 150;
export const DUE = 14.5;
export const lines = [
  [9.55, 'cole', "Payroll's due at ten forty.", 2.01],
  [22, 'cole', 'Soon as the money’s out, bring the horses over.', 2.93],
  [26, 'billy', "Three hundred for me. Bank wants it by month's end.", 2.98],
  [36.5, 'billy', "You're getting half. That's the deal.", 1.58],
  [42, 'billy', '...Fair enough.', 0.84],
  [92, 'billy', 'No... Nobody was supposed to get hurt.', 2.12],
  [141, 'jack', 'This is him. He killed Thomas.', 2.61],
] as const;
