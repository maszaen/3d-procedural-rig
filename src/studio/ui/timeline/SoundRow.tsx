/** Baris Suara: musik, suasana, atau mix jadi. Filenya disalin ke folder project, jadi ikut saat project dipindah. */
import { useEffect, useState } from 'react';
import { openFiles } from '../../../desktop';
import { readSound } from '../../../sound/film';
import { RECORDINGS } from '../../../sound/library';
import { addMedia } from '../../media';
import type { SoundBus } from '../../rigmoSession';
import { FPS } from '../../scene';
import { tell } from '../Dialogs';
import { Bar, lanesOf, Row, RowBtn, useTools, type MenuList } from './parts';

/* Gambar gelombang satu file, dihitung sekali. */
const waves = new Map<string, { image: string; frames: number }>();
async function waveOf(url: string) {
  const had = waves.get(url), buffer = had ? null : await readSound(url);
  if (!buffer) return had ?? null;
  const W = Math.min(4000, Math.max(200, Math.round(buffer.duration * 24))), H = 32, data = buffer.getChannelData(0), step = data.length / W;
  const paper = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = paper.getContext('2d')!;
  g.fillStyle = 'rgba(255,255,255,0.34)';
  for (let x = 0; x < W; x++) {
    let top = 0;
    for (let i = Math.floor(x * step), end = Math.min(data.length, (x + 1) * step); i < end; i += 8) top = Math.max(top, Math.abs(data[i]));
    const h = Math.max(1, Math.min(1, top) * H);
    g.fillRect(x, (H - h) / 2, 1, h);
  }
  const wave = { image: paper.toDataURL(), frames: buffer.duration * FPS };
  waves.set(url, wave);
  return wave;
}

function Wave({ url, from, span }: { url: string; from: number; span: number }) {
  const [wave, set] = useState(() => waves.get(url) ?? null);
  useEffect(() => void waveOf(url).then(set), [url]);
  return wave && <span className="pointer-events-none absolute inset-y-0" style={{ left: `${(-from / span) * 100}%`, width: `${(wave.frames / span) * 100}%`, background: `url(${wave.image}) 0 0 / 100% 100% no-repeat` }} />;
}

const nameOf = (url: string) => Object.values(RECORDINGS).find((r) => url.endsWith(r.file))?.name ?? decodeURIComponent(url.split('/').pop()!.replace(/\.\w+$/, ''));

export function SoundRow() {
  const tools = useTools(), { session, frameAt } = tools, all = session.sounds;
  const place = async (url: string, bus: SoundBus) => {
    const buffer = await readSound(url);
    if (!buffer) return tell('Suara tidak bisa dipakai', `${nameOf(url)} tidak terbaca. Pakai MP3, WAV, OGG, M4A, atau FLAC.`);
    session.addSound(url, buffer.duration, bus);
  };
  const fromFile = async () => {
    for (const f of await openFiles({ title: 'Tambah suara', label: 'Suara', ext: ['mp3', 'wav', 'ogg', 'm4a', 'flac'], many: true })) {
      try {
        await place(await addMedia(f.name, f.bytes), 'music');
      } catch (e) {
        tell('Suara tidak bisa dipakai', e instanceof Error ? e.message : String(e));
      }
    }
  };
  const pick = (): MenuList => [
    { label: 'Dari file…', run: () => void fromFile() },
    '-',
    ...Object.values(RECORDINGS).map((r) => ({ label: r.name, meta: `${Math.round(r.sec)} dtk`, run: () => void place(`/audio/${r.file}`, r.file.startsWith('music/') ? 'music' : 'ambience') })),
  ];
  return lanesOf(all.map((s) => ({ ...s, f0: s.track.f0, f1: s.track.f1 }))).map((lane, n) => (
    <Row
      key={n}
      title="Musik, suasana, atau mix jadi. Klik kanan di suaranya untuk volume dan fade"
      label={n ? '' : 'Suara'}
      right={!n && <RowBtn title="Taruh suara di playhead" onClick={(e) => tools.menu(e, 'Suara di playhead', pick())}>+ Suara</RowBtn>}
      onDoubleClick={(e) => { session.seek(frameAt(e.clientX, true)); tools.menu(e, 'Suara di playhead', pick()); }}
    >
      {lane.map(({ bus, i, track: t }) => {
        const name = nameOf(t.url), offset = Math.round((t.offset ?? 0) * FPS), set = (patch: Partial<typeof t>) => { session.pushUndoSnapshot(); session.updateSound(bus, i, patch); };
        return (
          <Bar
            key={`${bus}${i}`}
            f0={t.f0}
            f1={t.f1}
            title={`${name}, ${((t.f1 - t.f0) / FPS).toFixed(1)} dtk, volume ${Math.round(t.gain * 100)}%${t.direct ? '. Mix jadi: suara lain diam selama ini diputar' : ''}`}
            className={t.direct ? 'border-[#8A7A3A] bg-[#4E4522] text-white' : 'border-[#3F7F54] bg-[#264B34] text-white'}
            onDouble={() => session.seek(t.f0)}
            onMenu={(e) => tools.menu(e, name, [
              ...[25, 50, 75, 100, 125, 150].map((v) => ({ label: `Volume ${v}%`, meta: Math.round(t.gain * 100) === v ? '✓' : undefined, run: () => set({ gain: v / 100 }) })),
              '-',
              { label: 'Masuk perlahan, 1 detik', meta: t.fadeIn ? '✓' : undefined, run: () => set({ fadeIn: t.fadeIn ? 0 : 1 }) },
              { label: 'Keluar perlahan, 1 detik', meta: t.fadeOut ? '✓' : undefined, run: () => set({ fadeOut: t.fadeOut ? 0 : 1 }) },
              { label: 'Mix jadi, suara lain diam', meta: t.direct ? '✓' : undefined, run: () => set({ direct: !t.direct }) },
              '-',
              { label: 'Mulai di playhead', run: () => set({ f0: session.frame, f1: session.frame + t.f1 - t.f0 }) },
              { label: 'Hapus', danger: true, run: () => session.removeSound(bus, i) },
            ])}
            onDrag={(edge) => ({
              move: (df) => {
                if (edge === 'end') return session.updateSound(bus, i, { f1: Math.max(t.f0 + 2, t.f1 + df) });
                // Tepi kiri memotong awal rekamannya, bukan menggesernya.
                const f0 = Math.max(edge === 'start' ? t.f0 - offset : 0, Math.min(edge === 'start' ? t.f1 - 2 : Infinity, t.f0 + df));
                session.updateSound(bus, i, edge === 'start' ? { f0: Math.max(0, f0), offset: (offset + Math.max(0, f0) - t.f0) / FPS } : { f0, f1: f0 + t.f1 - t.f0 });
              },
            })}
          >
            <Wave url={t.url} from={offset} span={t.f1 - t.f0} />
            <span className="relative truncate px-2">{name}</span>
          </Bar>
        );
      })}
    </Row>
  ));
}
