/** Dope Sheet look: klip filter di atas, lalu satu baris per slider yang punya key. */
import { lookPreset, lookPresets, type LookClip } from '../../../look/look';
import { LOOK_PARAMS, type LookId } from '../../../look/params';
import { FPS } from '../../scene';
import { nameOf } from '../EasePicker';
import { Bar, KeyDot, Row, RowBtn, shapeOf, Span, useTools, type MenuList } from './parts';

export function LookRows() {
  const tools = useTools(), { session, frameAt } = tools, { look, timeline } = session;
  const picked = new Set(timeline.lookKeys.map((k) => k.key)), clips = look.data.clips ?? [];
  const pick = (keys: typeof timeline.lookKeys) => { timeline.lookKeys = keys; timeline.lookClip = null; session.notify(); };
  const pickClip = (id: string) => { timeline.lookClip = id; timeline.lookKeys = []; session.notify(); };
  const presets = (at: number): MenuList => lookPresets().map((p) => ({ label: p.name, meta: p.kind === 'filter' ? 'filter' : 'suasana', run: () => { const c = look.addClip(p.id, at); if (c) pickClip(c.id); } }));

  // Klip yang bertumpuk turun ke baris berikutnya. Baris bawah berlaku belakangan.
  const lanes: LookClip[][] = [];
  for (const c of [...clips].sort((a, b) => a.f0 - b.f0)) (lanes.find((l) => l[l.length - 1].f1 <= c.f0) ?? lanes[lanes.push([]) - 1]).push(c);
  if (!lanes.length) lanes.push([]);

  const clipMenu = (c: LookClip): MenuList => [
    { label: 'Kuat 100%', meta: c.strength === 1 ? '✓' : undefined, run: () => look.updateClip(c.id, { strength: 1 }, true) },
    { label: 'Kuat 60%', meta: c.strength === 0.6 ? '✓' : undefined, run: () => look.updateClip(c.id, { strength: 0.6 }, true) },
    { label: 'Kuat 30%', meta: c.strength === 0.3 ? '✓' : undefined, run: () => look.updateClip(c.id, { strength: 0.3 }, true) },
    '-',
    { label: 'Langsung, tanpa peralihan', run: () => look.updateClip(c.id, { fadeIn: 0, fadeOut: 0 }, true) },
    { label: 'Masuk dan keluar halus (0,5 dtk)', run: () => look.updateClip(c.id, { fadeIn: FPS / 2, fadeOut: FPS / 2 }, true) },
    { label: 'Sepanjang shot ini', run: () => { const s = session.activeShotSpan(); if (s) look.updateClip(c.id, { f0: s.start, f1: s.last + 1 }, true); } },
    '-',
    { label: 'Hapus klip', meta: 'Del', danger: true, run: () => look.removeClip(c.id) },
  ];

  const keyed = LOOK_PARAMS.filter((p) => look.keys(p.id).length);
  const free = (): MenuList => LOOK_PARAMS.filter((p) => !look.keys(p.id).length).map((p) => ({ label: p.label, meta: p.group, run: () => look.toggleKey(p.id) }));

  return (
    <>
      {lanes.map((lane, i) => (
        <Row
          key={i}
          h={26}
          title="Filter yang berlaku selama rentang tertentu. Klik ganda untuk menambah"
          label={i ? <span className="text-[#8A8A8A]">Filter {i + 1}</span> : 'Filter'}
          right={!i && <RowBtn title="Tambah filter 3 detik di playhead" onClick={(e) => tools.menu(e, 'Filter di playhead', presets(session.frame))}>+ Filter</RowBtn>}
          onDoubleClick={(e) => tools.menu(e, 'Filter di sini', presets(frameAt(e.clientX, true)))}
          empty={() => pick([])}
        >
          {lane.map((c) => {
            const len = Math.max(1, c.f1 - c.f0), tint = { ...lookPreset(c.preset)?.values, ...c.values };
            return (
              <Bar
                key={c.id}
                f0={c.f0}
                f1={c.f1}
                on={timeline.lookClip === c.id}
                title={`${c.name}, frame ${c.f0} sampai ${c.f1}, kuat ${Math.round(c.strength * 100)}%. Seret: geser. Tepi: durasi. Klik kanan: menu`}
                className="border-[#5B6A86] bg-[#37435A] text-white"
                onClick={() => pickClip(c.id)}
                onDouble={() => tools.openTab('look')}
                onMenu={(e) => tools.menu(e, c.name, clipMenu(c))}
                onDrag={(edge) => ({
                  move: (df) => look.updateClip(c.id, edge === 'move' ? { f0: Math.max(0, c.f0 + df), f1: Math.max(0, c.f0 + df) + len } : edge === 'start' ? { f0: Math.min(c.f1 - 1, c.f0 + df) } : { f1: Math.max(c.f0 + 1, c.f1 + df) }),
                })}
              >
                {/* Peralihan masuk dan keluar */}
                <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
                  <polygon points={`0,10 ${(c.fadeIn / len) * 100},0 ${100 - (c.fadeOut / len) * 100},0 100,10`} fill={tint.airColor ?? '#7F95BD'} opacity={0.18 + 0.3 * c.strength} />
                </svg>
                <span className="relative truncate px-2">{c.name}</span>
              </Bar>
            );
          })}
        </Row>
      ))}
      {keyed.map((p, i) => {
        const keys = look.keys(p.id);
        const curved = p.kind === 'number' || p.kind === 'color';
        return (
          <Row
            key={p.id}
            depth={1}
            tone={i % 2 ? 'bg-[#212121]' : 'bg-[#1E1E1E]'}
            title={p.group}
            on={timeline.lookKeys.some((k) => k.id === p.id)}
            label={<span className="truncate">{p.label}</span>}
            onLabel={() => { pick(keys.map((k) => ({ id: p.id, key: k.id }))); tools.openTab('look'); }}
            right={
              <button type="button" title={look.keyAt(p.id) ? 'Cabut key di playhead' : 'Pasang key di playhead'} onClick={() => look.toggleKey(p.id)} className={`cursor-pointer px-1 text-[10px] ${look.keyAt(p.id) ? 'text-[#FFAF29]' : 'text-[#757575] hover:text-white'}`}>
                {look.keyAt(p.id) ? '◆' : '•'}
              </button>
            }
            onDoubleClick={(e) => { session.seek(frameAt(e.clientX, true)); look.toggleKey(p.id); }}
            empty={() => pick([])}
          >
            {p.kind === 'color' && keys.slice(0, -1).map((k, n) => <ColorSpan key={`c${k.id}`} f0={k.f} f1={keys[n + 1].f} a={k.v as string} b={keys[n + 1].v as string} />)}
            {curved && keys.slice(0, -1).map((k, n) => (
              <Span
                key={k.id}
                f0={k.f}
                f1={keys[n + 1].f}
                label={nameOf(k.curve)}
                held={k.curve.preset === 'hold'}
                onClick={(e) => tools.ease(e, { title: `${p.label}, sesudah frame ${k.f}`, smooth: false, current: () => look.keys(p.id).find((x) => x.id === k.id)?.curve ?? null, pick: (_part, curve) => { session.pushUndoSnapshot(); look.setCurve([{ id: p.id, key: k.id }], curve); } })}
              />
            ))}
            {keys.map((k) => (
              <KeyDot
                key={k.id}
                f={k.f}
                on={picked.has(k.id)}
                shape={curved ? shapeOf(k.curve) : 'square'}
                token={JSON.stringify({ id: p.id, key: k.id })}
                title={`${p.label} = ${typeof k.v === 'number' ? +k.v.toFixed(3) : String(k.v)}, frame ${k.f}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.button !== 0) return;
                  const me = { id: p.id as LookId, key: k.id };
                  if (e.shiftKey) return pick(picked.has(k.id) ? timeline.lookKeys.filter((x) => x.key !== k.id) : [...timeline.lookKeys, me]);
                  const group = picked.has(k.id) ? timeline.lookKeys : [me];
                  if (!picked.has(k.id)) pick([me]);
                  const start = group.flatMap((g) => look.keys(g.id).filter((x) => x.id === g.key).map((x) => ({ ch: g.id, key: x.id, f: x.f, v: x.v })));
                  tools.drag(e, { anchor: k.f, skip: start.map((s) => s.f), move: (df) => look.moveKeys(start, df), click: () => session.seek(k.f) });
                }}
                onContextMenu={(e) => {
                  if (!picked.has(k.id)) pick([{ id: p.id, key: k.id }]);
                  tools.menu(e, `${p.label}, frame ${k.f}`, [
                    { label: 'Salin', meta: 'Ctrl+C', run: () => timeline.copy() },
                    p.kind === 'number' && { label: 'Atur di Graph Editor', run: () => timeline.open('look', 'graph') },
                    { label: 'Hapus key', meta: 'Del', danger: true, run: () => timeline.remove() },
                  ]);
                }}
              />
            ))}
          </Row>
        );
      })}
      <Row
        h={24}
        tone="bg-[#1B1B1B]"
        label={<span className="text-[#8A8A8A]">{keyed.length ? 'Slider lain' : 'Belum ada slider beranimasi'}</span>}
        right={<RowBtn title="Pilih slider yang mau berubah selama scene" onClick={(e) => tools.menu(e, 'Pasang key untuk', free())}>+ Key</RowBtn>}
        empty={() => pick([])}
      />
    </>
  );
}

function ColorSpan({ f0, f1, a, b }: { f0: number; f1: number; a: string; b: string }) {
  const { session } = useTools(), { view } = session.timeline;
  if (!view.sees(f0, f1)) return null;
  return <div className="pointer-events-none absolute inset-y-[7px] rounded-[2px]" style={{ left: `${view.x(f0) * 100}%`, width: `${((f1 - f0) / view.span) * 100}%`, background: `linear-gradient(90deg, ${a}, ${b})` }} />;
}
