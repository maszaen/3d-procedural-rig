/**
 * Panel Look: suasana (preset) dan semua slider cahaya, langit, udara, lensa, dan filter warna scene aktif.
 * Baris dibuat dari LOOK_PARAMS, jadi parameter baru otomatis muncul di sini. ◆ = key di playhead.
 */
import { fileAction } from './fileActions';
import { useState } from 'react';
import { LOOK_GROUPS, LOOK_PARAMS, type LookParam } from '../../look/params';
import { lookPresets } from '../../look/look';
import { LOOK_PRESETS } from '../../look/presets';
import type { RigmoSession } from '../rigmoSession';
import { BlenderCheck, BlenderColor, BlenderPropRow, BlenderScrub, BlenderSection, BlenderSelect, Btn, KeyDiamondBtn } from './BlenderWidgets';

const CLOSED = new Set(['Ambient Light', 'Surface', 'Lens']);

/** Pilihan suasana saja, untuk header viewport dan panel yang sempit. */
export function LookPresetSelect({ session, title }: { session: RigmoSession; title?: string }) {
  return (
    <BlenderSelect
      title={title ?? 'Scene mood: light, sky and color. All its sliders are in the Look tab'}
      value={session.look.data.preset}
      onChange={(id) => session.look.setPreset(id)}
      items={lookPresets().filter((p) => p.kind === 'suasana').map((p) => ({ id: p.id, label: p.name, title: p.about }))}
    />
  );
}

export function LookPanel({ session }: { session: RigmoSession }) {
  const { look } = session, now = look.at();
  const presets = lookPresets(), preset = presets.find((p) => p.id === look.data.preset);
  const mine = look.lib.items.some((p) => p.id === preset?.id);
  const [name, setName] = useState<string | null>(null);

  const row = (p: LookParam) => {
    const keyed = !!look.keyAt(p.id), changed = look.isChanged(p.id);
    const widget = () => {
      if (p.kind === 'number') {
        const v = now[p.id] as number, long = p.id === 'view' || p.id === 'fogFrom';
        return (
          <BlenderScrub
            label=""
            title={p.hint}
            value={v}
            min={p.min}
            max={p.max}
            step={p.step}
            soft={p.id === 'fogFrom' ? 20 : undefined}
            digits={p.digits}
            unit={p.unit ? (p.unit === '°' ? '°' : ` ${p.unit}`) : ''}
            slider={!long}
           
           
            resetTo={look.original(p.id) as number}
            onDragStart={() => session.pushUndoSnapshot()}
            onChange={(next) => look.set(p.id, next, false)}
          />
        );
      }
      if (p.kind === 'color') return <BlenderColor title={p.hint} value={now[p.id] as string} onChange={(c) => look.set(p.id, c, false)} />;
      if (p.kind === 'toggle') return <BlenderCheck label="" hint={p.hint} checked={now[p.id] as boolean} onChange={(v) => look.set(p.id, v)} />;
      return <BlenderSelect title={p.hint} value={now[p.id] as string} onChange={(v) => look.set(p.id, v)} items={p.options} />;
    };
    return (
      <BlenderPropRow
        key={p.id}
        label={p.label}
        rightKey={
          <div className="flex items-center">
            <button
              type="button"
              title={changed ? 'Reset to the preset value' : undefined}
              aria-label={`Reset ${p.label}`}
              disabled={!changed}
              onClick={() => look.reset(p.id)}
              className={`h-[20px] w-[16px] text-[11px] ${changed ? 'cursor-pointer text-[#9E9E9E] hover:text-white' : 'opacity-0'}`}
            >
              ↺
            </button>
            <KeyDiamondBtn active={keyed} onClick={() => look.toggleKey(p.id)} title={keyed ? 'Remove the key at the playhead' : 'Insert a key at the playhead'} />
          </div>
        }
      >
        {widget()}
      </BlenderPropRow>
    );
  };

  return (
    <div>
      <BlenderSection title="Mood">
        <div className="grid grid-cols-3 gap-[4px]">
          {presets.filter((p) => p.kind === 'suasana').map((p) => (
            <button
              key={p.id}
              type="button"
              title={p.about || p.name}
              aria-pressed={p.id === preset?.id}
              onClick={() => look.setPreset(p.id)}
              className={`cursor-pointer overflow-hidden rounded-[4px] text-left ${p.id === preset?.id ? 'bg-[#4772B3] text-white' : 'bg-[#545454] hover:bg-[#656565]'}`}
            >
              <span
                className="block aspect-video w-full bg-cover bg-center"
                style={{
                  background: LOOK_PRESETS.includes(p)
                    ? `center / cover url(/looks/${p.id}.jpg)`
                    : `linear-gradient(${p.values.airColor ?? '#9fb4c4'}, ${p.values.ambientGround ?? '#5b544a'})`,
                }}
              />
              <span className="block truncate px-[5px] text-[10.5px] leading-[18px]">{p.name}</span>
            </button>
          ))}
        </div>
        {name === null ? (
          <div className="flex gap-px">
            <Btn className="flex-1" title="Save the current look so you can use it in any project" onClick={() => setName(`${preset?.name ?? 'Look'} 2`)}>
              Save as preset
            </Btn>
            <Btn title="Save this scene's look to a file: sliders, keys, filter clips and the presets it uses" onClick={() => void fileAction(session, 'look')}>
              Export
            </Btn>
            {mine && (
              <Btn variant="danger" title="Remove this preset from the list. Scenes that use it stay the same" onClick={() => void look.deletePreset(preset!.id)}>
                Delete
              </Btn>
            )}
          </div>
        ) : (
          <form
            className="flex gap-[4px]"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) void look.savePreset(name.trim());
              setName(null);
            }}
          >
            <input
              autoFocus
              value={name}
              aria-label="Preset name"
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setName(null)}
              className="h-[20px] min-w-0 flex-1 rounded-[4px] bg-[#1D1D1D] px-[6px] text-[11px] text-white outline-none"
            />
            <Btn submit>Save</Btn>
          </form>
        )}
      </BlenderSection>

      {LOOK_GROUPS.map((g) => (
        <BlenderSection key={g} title={g} defaultOpen={!CLOSED.has(g)}>
          {g === 'Color Grading' && (
            <BlenderPropRow label="Ready-Made Filters">
              <BlenderSelect
                value=""
                placeholder="Pick a filter"
                title="Fills in the color and lens sliders. For a filter that lasts only a moment, add a clip in the Look timeline"
                onChange={(id) => look.setPreset(id)}
                items={presets.filter((p) => p.kind === 'filter').map((p) => ({ id: p.id, label: p.name, title: p.about }))}
              />
            </BlenderPropRow>
          )}
          {LOOK_PARAMS.filter((p) => p.group === g).map(row)}
        </BlenderSection>
      ))}
    </div>
  );
}
