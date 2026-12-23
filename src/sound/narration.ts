/** Jadwal narasi: jeda antar kalimat dibuat rata, dan kalimat yang terkunci ke kejadian di layar tidak pernah maju. */
export interface NarrationLine {
  id: string;
  /** Detik scene saat kejadiannya terlihat. */
  at: number;
  /** Panjang bagian yang berisi suara, dan hening di awal rekaman, detik. */
  speechEnd: number;
  lead?: number;
  /** Terkunci ke gambar, misalnya ledakan. */
  lock?: boolean;
}

/** Detik mulai tiap rekaman. `gap` = jeda yang diinginkan, `least` = jeda minimum, `pull` = boleh maju sejauh ini. */
export function scheduleNarration(lines: NarrationLine[], { gap = 0.3, least = 0.2, pull = 1.3 } = {}): Array<{ id: string; at: number; end: number }> {
  let last = -1;
  return lines.map(({ id, at, speechEnd, lead = 0, lock }) => {
    let speech = at + lead;
    if (last >= 0) speech = Math.max(last + least, speech - (lock ? 0 : pull), Math.min(speech, last + gap));
    const start = Math.max(0, speech - lead);
    last = start + speechEnd;
    return { id, at: Math.round(start * 1000) / 1000, end: last };
  });
}
