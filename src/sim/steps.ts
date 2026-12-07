/**
 * steps.ts — pembangunan peta bertahap. Generator `yield 'label'` di antara tahap besar:
 * `runSteps` menjalankannya sekaligus (sinkron, perilaku lama); `runStepsAsync` memberi browser jeda menggambar
 * di antara tahap dan melaporkan kemajuan (dipakai loader viewport saat aplikasi dibuka).
 */
export type BuildSteps<R> = Generator<string, R, void>;

export function runSteps<R>(g: BuildSteps<R>): R {
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}

const nextPaint = () => new Promise<void>((res) => requestAnimationFrame(() => setTimeout(res, 0)));

export async function runStepsAsync<R>(g: BuildSteps<R>, onStep?: (label: string, index: number) => void): Promise<R> {
  let i = 0;
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
    onStep?.(r.value, ++i);
    await nextPaint();
  }
}
