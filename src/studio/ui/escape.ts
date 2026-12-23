/** Satu antrean Esc: yang dibuka terakhir ditutup duluan, dan satu tekan hanya menutup satu hal. */
import { useEffect, useRef } from 'react';

type Close = () => boolean | void;
const stack: Array<{ current: Close }> = [];

/** true = ada yang menutup sesuatu. `close` boleh mengembalikan false untuk meneruskan ke bawahnya. */
export function runEscape(): boolean {
  for (let i = stack.length - 1; i >= 0; i--) if (stack[i].current() !== false) return true;
  return false;
}

/** Ada menu atau dialog yang terbuka di atas penangan dasar aplikasi. */
export const hasPopup = () => stack.length > 1;

/** Selama `active`, Esc memanggil `close`. */
export function useEscape(active: boolean, close: Close) {
  const ref = useRef(close);
  ref.current = close;
  useEffect(() => {
    if (!active) return;
    stack.push(ref);
    return () => {
      stack.splice(stack.indexOf(ref), 1);
    };
  }, [active]);
}
