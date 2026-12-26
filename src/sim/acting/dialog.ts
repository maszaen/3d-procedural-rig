/**
 * Dialog film akting. Naskahnya satu berkas JSON dari `scripts/suara/ucapan.py`: siapa, teksnya, waktu tiap kata, dan bentuk
 * mulut tiap frame. `say` memasang suaranya di jadwal dan menggerakkan mulut tokohnya, `queue` dan `on` menaruh akting tepat
 * di kalimat atau katanya. Waktu dalam frame akting, kecuali disebut lain.
 */
import type { Human } from './human';
import type { Show } from './show';

export interface Line {
  who: string;
  text: string;
  /** Letak dan panjangnya di berkas dialog, detik. */
  at: number;
  len: number;
  /** Kapan tiap kata mulai, detik dari awal ucapannya. */
  words: number[];
  /** Mulut tiap frame film: terbuka dan membulat, 0..9. */
  o: string;
  r: string;
}
export interface Voice<Id extends string = string> { t: number; id: Id; who: string; gain: number }

export class Dialog<Id extends string = string> {
  /** Semua ucapan yang sudah dipasang, untuk campuran suara. */
  readonly voices: Array<Voice<Id>> = [];
  /** Ucapan tokoh yang pemainnya baru dibuat belakangan, misalnya warga. */
  private waiting = new Map<string, Array<(h: Human) => void>>();
  constructor(readonly book: Record<Id, Line>, private show: Show, private actor: (who: string) => Human | undefined) {}

  /** Panjang ucapan, detik film. Beberapa id = dijumlah. */
  secs = (...ids: Id[]) => ids.reduce((s, id) => s + this.book[id].len, 0);
  /** Kapan kata ke-n mulai, detik film dari awal ucapannya. */
  word = (id: Id, n: number) => { const { words } = this.book[id]; return words[Math.min(n, words.length - 1)] ?? 0; };
  /** Detik film → frame akting. */
  beat = (sec: number) => (sec * 24) / this.show.pace;
  /** Ucapan berurutan: [id, jeda sesudahnya]. Kembalian: frame mulai tiap ucapan, lalu frame selesainya. */
  queue = (from: number, ...list: Array<[Id, number]>) => {
    const at: number[] = [];
    let t = from;
    for (const [id, gap] of list) { at.push(t); t += this.beat(this.secs(id)) + gap; }
    return [...at, t];
  };
  /** Frame saat kata ke-n diucapkan, kalau ucapannya mulai di `from`. */
  on = (from: number, id: Id, n: number) => from + this.beat(this.word(id, n));
  /** Tokoh pemilik baris `id` (atau `by`) mengucapkannya mulai frame `t`: suaranya masuk campuran, mulutnya mengikuti rekaman. Kembalian: frame selesai. */
  say = (t: number, id: Id, o: { gain?: number; nod?: number; by?: Human } = {}) => {
    const { show } = this, l = this.book[id], end = t + show.frames(l.len), h = o.by ?? this.actor(l.who);
    this.voices.push({ t, id, who: l.who, gain: o.gain ?? 1 });
    const speak = (who: Human) => who.talk(t, end + 1, (q) => {
      const x = Math.max(0, show.film(q) - show.film(t)), i = Math.min(l.o.length - 1, Math.floor(x)), j = Math.min(l.o.length - 1, i + 1), u = x - Math.floor(x);
      const at = (d: string) => (Number(d[i]) * (1 - u) + Number(d[j]) * u) / 9;
      return { open: at(l.o), round: at(l.r) };
    }, o.nod ?? 1);
    if (h) speak(h);
    else this.waiting.set(l.who, [...(this.waiting.get(l.who) ?? []), speak]);
    return end;
  };
  /** Pemain ini mengucapkan semua baris milik `who` yang sudah ditulis. */
  lend(who: string, h: Human) {
    for (const speak of this.waiting.get(who) ?? []) speak(h);
  }
}
