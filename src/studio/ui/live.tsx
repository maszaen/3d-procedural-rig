/**
 * Penyegaran layar per bagian, supaya menggeser playhead atau slider tidak menghitung ulang seluruh halaman.
 *
 * Klik dan tombol menyegarkan semuanya (App). Selama ada gerakan terus-menerus (menyeret, scroll, film diputar, kamera
 * terbang) App diam, dan hanya bagian yang memakai `useLive` atau `<Live>` yang ikut bergerak. Begitu gerakannya
 * berhenti App menyegarkan semuanya sekali lagi, jadi tidak ada bagian yang tertinggal.
 */
import { createContext, memo, startTransition, useContext, useEffect, useLayoutEffect, useReducer, useRef, useSyncExternalStore, type FunctionComponent, type ReactNode } from 'react';
import type { RigmoSession } from '../rigmoSession';

/** Jeda bagian yang tidak sedang dipegang, dan jeda sesudah gerakan berhenti. */
const CALM_MS = 120, SETTLE_MS = 160;

let pressed: Element | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => (pressed = e.target as Element), true);
  for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, () => (pressed = null), true);
}

/** Bagian yang sedang dipegang: ditekan, atau di bawah roda yang diputar. */
const held = (): Element | null => pressed ?? (window.event?.type === 'wheel' ? (window.event.target as Element) : null);

/** Kabar ini bagian dari gerakan yang bisa berkali-kali tiap detik. */
function moving(): boolean {
  const e = window.event;
  return !e || e.type === 'pointermove' || e.type === 'mousemove' || e.type === 'wheel' || (e.type === 'keydown' && (e as KeyboardEvent).repeat);
}

/** Kapan App menyegarkan seluruh halaman. Mengembalikan fungsi berhenti.
 *  Sesudah gerakan berhenti dikerjakan sebagai transisi: dicicil di sela gambar, jadi tidak terasa sebagai macet. */
export function watchAll(session: RigmoSession, refresh: () => void): () => void {
  let timer = 0, last = -1e9;
  const now = () => {
    window.clearTimeout(timer);
    timer = 0;
    refresh();
  };
  const settle = () => startTransition(now);
  const off = session.subscribe(() => {
    const at = performance.now(), rare = at - last > SETTLE_MS;
    last = at;
    // Diseret di luar bagian yang hidup sendiri, misalnya slider di menu: tetap langsung.
    if (!moving() || (pressed && !pressed.closest('[data-live]')) || (!window.event && rare && !session.playing)) return now();
    window.clearTimeout(timer);
    if (!session.playing) timer = window.setTimeout(settle, SETTLE_MS);
  });
  return () => {
    off();
    window.clearTimeout(timer);
  };
}

export interface LiveKeys {
  /** Berubah: segarkan sekarang juga. */
  now?: () => string;
  /** Berubah: segarkan sekarang kalau bagian ini yang sedang dipegang, selain itu paling sering delapan kali sedetik. */
  held?: () => string;
  /** Berubah: paling sering delapan kali sedetik. */
  calm?: () => string;
}

/** Komponen ini menyegarkan dirinya saat salah satu kuncinya berubah. Pasang `ref` dan `data-live` di elemen terluarnya. */
export function useLive<E extends HTMLElement>(session: RigmoSession, keys: LiveKeys) {
  const [, tick] = useReducer((n: number) => n + 1, 0), box = useRef<E | null>(null);
  const read = () => [keys.now?.() ?? '', keys.held?.() ?? '', keys.calm?.() ?? ''], drawn = read();
  const fresh = useRef(read), shown = useRef(drawn);
  useLayoutEffect(() => {
    fresh.current = read;
    shown.current = drawn;
  });
  useEffect(() => {
    let timer = 0, last = 0;
    const draw = () => {
      window.clearTimeout(timer);
      timer = 0;
      last = performance.now();
      if (fresh.current().some((k, i) => k !== shown.current[i])) tick();
    };
    const calmly = () => startTransition(draw);
    const off = session.subscribe(() => {
      const [now, mine, calm] = fresh.current(), [now0, mine0, calm0] = shown.current;
      if (now !== now0 || (mine !== mine0 && box.current?.contains(held()))) draw();
      else if (mine !== mine0 || calm !== calm0) timer ||= window.setTimeout(calmly, Math.max(0, CALM_MS - (performance.now() - last)));
    });
    return () => {
      off();
      window.clearTimeout(timer);
    };
  }, [session]);
  return box;
}

/** Naik setiap App menyegarkan seluruh halaman. */
export const RefreshContext = createContext(0);
/** Diam saat induknya digambar ulang untuk urusan lain, tetap ikut saat seluruh halaman disegarkan. */
export function still<P extends object>(View: FunctionComponent<P>) {
  return memo(function Still(props: P) {
    useContext(RefreshContext);
    return <View {...props} />;
  });
}

/** Sepotong kecil layar yang ikut bergerak, misalnya nomor frame. `children` membaca sesi saat digambar. */
export function Live({ session, watch, children }: { session: RigmoSession; watch: () => string; children: () => ReactNode }) {
  useLive(session, { now: watch });
  return <>{children()}</>;
}

/** Nilai yang sering berubah di luar sesi, misalnya HUD Playtest. Hanya yang membacanya yang disegarkan. */
export class Signal<T> {
  private listeners = new Set<() => void>();
  constructor(public value: T) {}
  set(value: T) {
    this.value = value;
    this.listeners.forEach((fn) => fn());
  }
  readonly subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
}

export function Watch<T>({ of, children }: { of: Signal<T>; children: (value: T) => ReactNode }) {
  return <>{children(useSyncExternalStore(of.subscribe, () => of.value))}</>;
}
