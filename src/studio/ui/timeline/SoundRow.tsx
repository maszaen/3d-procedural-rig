/** Baris Suara: musik, suasana, atau mix jadi. Filenya disalin ke folder project, jadi ikut saat project dipindah. */
import { useEffect, useState } from 'react';
import { openFiles } from '../../../desktop';
import { readSound } from '../../../sound/film';
import { RECORDINGS, SHELVES } from '../../../sound/library';
import { addMedia } from '../../media';
import type { SoundBus } from '../../rigmoSession';
import { FPS } from '../../scene';
import { tell } from '../Dialogs';
import { IconSound } from '../BlenderIcons';
import type { MenuList } from '../Popup';
import { Bar, Fade, Row, RowBtn, TRACK, useLanes, useTools } from './parts';

/* Gambar gelombang satu file, dihitung sekali. */
const waves = new Map<string, { image: string; frames: number }>();
async function waveOf(url: string) {
  const had = waves.get(url), buffer = had ? null : await readSound(url);
  if (!buffer) return had ?? null;
  const W = Math.min(4000, Math.max(200, Math.round(buffer.duration * 24))), H = 32, data = buffer.getChannelData(0), step = data.length / W;
  const paper = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = paper.getContext('2d')!;
  g.fillStyle = 'rgba(255,255,255,0.42)';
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
  return wave && <span className="pointer-events-none absolute bottom-[2px] top-[11px]" style={{ left: `${(-from / span) * 100}%`, width: `${(wave.frames / span) * 100}%`, background: `url(${wave.image}) 0 0 / 100% 100% no-repeat` }} />;
}

const nameOf = (url: string) => Object.values(RECORDINGS).find((r) => url.endsWith(r.file))?.name ?? decodeURIComponent(url.split('/').pop()!.replace(/\.\w+$/, ''));

export function SoundRow() {
  const tools = useTools(), { session, frameAt } = tools;
  const { lanes, hold } = useLanes(session.sounds.map((s) => ({ ...s, id: `${s.bus}${s.i}`, f0: s.track.f0, f1: s.track.f1 })));
  const place = async (url: string, bus: SoundBus) => {
    const buffer = await readSound(url);
    if (!buffer) return tell('Audio Could Not Be Used', `${nameOf(url)} could not be read. Use MP3, WAV, OGG, M4A or FLAC.`);
    session.addSound(url, buffer.duration, bus);
  };
  const fromFile = async () => {
    for (const f of await openFiles({ title: 'Add Audio', label: 'Audio', ext: ['mp3', 'wav', 'ogg', 'm4a', 'flac'], many: true })) {
      try {
        await place(await addMedia(f.name, f.bytes), 'music');
      } catch (e) {
        tell('Audio Could Not Be Used', e instanceof Error ? e.message : String(e));
      }
    }
  };
  const pick = (): MenuList => [
    { label: 'From File…', run: () => void fromFile() },
    ...SHELVES.flatMap((shelf) => ['-' as const, { heading: shelf }, ...Object.values(RECORDINGS).filter((r) => r.shelf === shelf).map((r) => ({
      label: r.name, title: r.about, meta: `${r.sec < 10 ? r.sec : Math.round(r.sec)} s`, run: () => void place(`/audio/${r.file}`, shelf === 'Music' ? 'music' : 'ambience'),
    }))]),
  ];
  return lanes.map((lane, n) => (
    <Row
      key={n}
      h={32}
      tint={TRACK.sound}
      icon={!n && <IconSound width={13} height={13} />}
      title="Music, ambience or a finished mix. Right-click a clip for volume and fades"
      label={n ? '' : 'Audio'}
      note={!n && session.sounds.length ? session.sounds.length : ''}
      right={!n && <RowBtn label="+ Audio" title="Add audio at the playhead" onClick={(e) => tools.menu(e, 'Audio at Playhead', pick())} />}
      onDoubleClick={(e) => { session.seek(frameAt(e.clientX, true)); tools.menu(e, 'Audio at Playhead', pick()); }}
    >
      {lane.map(({ bus, i, track: t }) => {
        const name = nameOf(t.url), offset = Math.round((t.offset ?? 0) * FPS), set = (patch: Partial<typeof t>) => { session.pushUndoSnapshot(); session.updateSound(bus, i, patch); };
        return (
          <Bar
            key={`${bus}${i}`}
            f0={t.f0}
            f1={t.f1}
            title={`${name}, ${((t.f1 - t.f0) / FPS).toFixed(1)} s, volume ${Math.round(t.gain * 100)}%${t.direct ? '. Final mix: all other audio is silent while it plays' : ''}`}
            tint={t.direct ? TRACK.mix : TRACK.sound}
            onDouble={() => session.seek(t.f0)}
            onMenu={(e) => tools.menu(e, name, [
              ...[25, 50, 75, 100, 125, 150].map((v) => ({ label: `Volume ${v}%`, on: Math.round(t.gain * 100) === v, run: () => set({ gain: v / 100 }) })),
              '-',
              { label: 'Fade In, 1 Second', on: !!t.fadeIn, run: () => set({ fadeIn: t.fadeIn ? 0 : 1 }) },
              { label: 'Fade Out, 1 Second', on: !!t.fadeOut, run: () => set({ fadeOut: t.fadeOut ? 0 : 1 }) },
              { label: 'Final Mix, Mute Everything Else', on: !!t.direct, run: () => set({ direct: !t.direct }) },
              '-',
              { label: 'Start at Playhead', run: () => set({ f0: session.frame, f1: session.frame + t.f1 - t.f0 }) },
              { label: 'Delete', danger: true, run: () => session.removeSound(bus, i) },
            ])}
            min={2}
            hold={hold}
            onMove={(n, edge) => {
              if (edge !== 'start') return session.updateSound(bus, i, n);
              // Tepi kiri memotong awal rekamannya, bukan menggesernya.
              const f0 = Math.max(n.f0, t.f0 - offset);
              session.updateSound(bus, i, { f0, offset: (offset + f0 - t.f0) / FPS });
            }}
          >
            <Wave url={t.url} from={offset} span={t.f1 - t.f0} />
            <Fade a={((t.fadeIn ?? 0) * FPS) / Math.max(1, t.f1 - t.f0)} b={((t.fadeOut ?? 0) * FPS) / Math.max(1, t.f1 - t.f0)} />
            <span className="relative self-start truncate px-[8px] pt-[2px] text-[10px] leading-[12px]">{name}</span>
          </Bar>
        );
      })}
    </Row>
  ));
}
