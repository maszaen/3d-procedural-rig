/** Dope Sheet look: klip filter di atas, lalu satu baris per slider yang punya key. */
import { lookPreset, lookPresets, type LookClip } from '../../../look/look';
import { LOOK_PARAMS, type LookId } from '../../../look/params';
import { FPS } from '../../scene';
import { nameOf } from '../EasePicker';
import { IconFilter } from '../BlenderIcons';
import type { MenuList } from '../Popup';
import { Bar, Fade, KeyDot, KeyToggle, Row, RowBtn, Span, TRACK, useLanes, useTools } from './parts';

export function LookRows() {
  const tools = useTools(), { session, frameAt } = tools, { look, timeline } = session;
  const picked = new Set(timeline.lookKeys.map((k) => k.key)), clips = look.data.clips ?? [];
  const pick = (keys: typeof timeline.lookKeys) => { timeline.lookKeys = keys; timeline.lookClip = null; session.notify(); };
  const pickClip = (id: string) => { timeline.lookClip = id; timeline.lookKeys = []; session.notify(); };
  const presets = (at: number): MenuList => lookPresets().map((p) => ({ label: p.name, meta: p.kind === 'filter' ? 'filter' : 'mood', run: () => { const c = look.addClip(p.id, at); if (c) pickClip(c.id); } }));

  // Baris bawah berlaku belakangan.
  const { lanes, hold } = useLanes(clips);

  const clipMenu = (c: LookClip): MenuList => [
    { label: 'Strength 100%', on: c.strength === 1, run: () => look.updateClip(c.id, { strength: 1 }, true) },
    { label: 'Strength 60%', on: c.strength === 0.6, run: () => look.updateClip(c.id, { strength: 0.6 }, true) },
    { label: 'Strength 30%', on: c.strength === 0.3, run: () => look.updateClip(c.id, { strength: 0.3 }, true) },
    '-',
    { label: 'Hard Cut, No Fade', run: () => look.updateClip(c.id, { fadeIn: 0, fadeOut: 0 }, true) },
    { label: 'Fade In and Out (0.5 s)', run: () => look.updateClip(c.id, { fadeIn: FPS / 2, fadeOut: FPS / 2 }, true) },
    { label: 'Match This Shot', run: () => { const s = session.activeShotSpan(); if (s) look.updateClip(c.id, { f0: s.start, f1: s.last + 1 }, true); } },
    '-',
    { label: 'Delete Clip', meta: 'Del', danger: true, run: () => look.removeClip(c.id) },
  ];

  const keyed = LOOK_PARAMS.filter((p) => look.keys(p.id).length);
  const free = (): MenuList => LOOK_PARAMS.filter((p) => !look.keys(p.id).length).map((p) => ({ label: p.label, meta: p.group, run: () => look.toggleKey(p.id) }));

  return (
    <>
      {lanes.map((lane, i) => (
        <Row
          key={i}
          h={26}
          tint={TRACK.filter}
          icon={!i && <IconFilter width={13} height={13} />}
          title="Filters that apply for a stretch of time. Double-click to add one"
          label={i ? <span className="text-[#8A8A8A]">Filter {i + 1}</span> : 'Filter'}
          note={!i && clips.length ? clips.length : ''}
          right={!i && <RowBtn label="+ Filter" title="Add a 3 second filter at the playhead" onClick={(e) => tools.menu(e, 'Filter at Playhead', presets(session.frame))} />}
          onDoubleClick={(e) => tools.menu(e, 'Filter Here', presets(frameAt(e.clientX, true)))}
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
                title={`${c.name}, frame ${c.f0} to ${c.f1}, strength ${Math.round(c.strength * 100)}%. Drag: move. Edges: duration. Right-click: menu`}
                tint={TRACK.filter}
                onClick={() => pickClip(c.id)}
                onDouble={() => tools.openTab('look')}
                onMenu={(e) => tools.menu(e, c.name, clipMenu(c))}
                max={session.project.duration}
                hold={hold}
                onMove={(n) => look.updateClip(c.id, n)}
              >
                {/* Warna udaranya sebagai garis bawah, setebal kekuatannya */}
                <span className="pointer-events-none absolute inset-x-0 bottom-0" style={{ height: 1 + 3 * c.strength, background: String(tint.airColor ?? '#8FB7BF') }} />
                <Fade a={c.fadeIn / len} b={c.fadeOut / len} />
                <span className="relative truncate px-[9px]">{c.name}{c.strength < 1 && <span className="ml-[6px] text-white/55">{Math.round(c.strength * 100)}%</span>}</span>
              </Bar>
            );
          })}
        </Row>
      ))}
      {keyed.map((p) => {
        const keys = look.keys(p.id);
        const curved = p.kind === 'number' || p.kind === 'color';
        return (
          <Row
            key={p.id}
            depth={1}
            title={p.group}
            on={timeline.lookKeys.some((k) => k.id === p.id)}
            label={<span className="truncate">{p.label}</span>}
            onLabel={() => { pick(keys.map((k) => ({ id: p.id, key: k.id }))); tools.openTab('look'); }}
            right={<KeyToggle on={!!look.keyAt(p.id)} onClick={() => look.toggleKey(p.id)} />}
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
                onClick={(e) => tools.ease(e, { title: `${p.label}, after frame ${k.f}`, smooth: false, current: () => look.keys(p.id).find((x) => x.id === k.id)?.curve ?? null, pick: (_part, curve) => { session.pushUndoSnapshot(); look.setCurve([{ id: p.id, key: k.id }], curve); } })}
              />
            ))}
            {keys.map((k) => (
              <KeyDot
                key={k.id}
                f={k.f}
                on={picked.has(k.id)}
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
                    { label: 'Copy', meta: 'Ctrl+C', run: () => timeline.copy() },
                    p.kind === 'number' && { label: 'Edit in Graph Editor', run: () => timeline.open('look', 'graph') },
                    { label: 'Delete Key', meta: 'Del', danger: true, run: () => timeline.remove() },
                  ]);
                }}
              />
            ))}
          </Row>
        );
      })}
      <Row
        h={24}
        depth={1}
        label={<span className="text-[#8A8A8A]">{keyed.length ? 'Other sliders' : 'No animated sliders yet'}</span>}
        right={<RowBtn label="+ Key" title="Insert a key: pick the slider that should change during the scene" onClick={(e) => tools.menu(e, 'Insert Key For', free())} />}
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
