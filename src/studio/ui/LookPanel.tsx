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

const CLOSED = new Set(['Cahaya sekitar', 'Permukaan', 'Lensa']);

/** Pilihan suasana saja, untuk header viewport dan panel yang sempit. */
export function LookPresetSelect({ session, title }: { session: RigmoSession; title?: string }) {
  return (
    <BlenderSelect
      title={title ?? 'Suasana scene: cahaya, langit, dan warna. Slider lengkapnya di tab Look'}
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
            digits={p.digits}
            unit={p.unit ? (p.unit === '°' ? '°' : ` ${p.unit}`) : ''}
            slider={!long}
            // Jarak terasa logaritmik: makin jauh, makin cepat gesernya.
            unbounded={long}
            perPx={long ? Math.max(0.5, v * 0.008) : undefined}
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
              title={changed ? 'Kembalikan ke nilai preset' : undefined}
              aria-label={`Kembalikan ${p.label}`}
              disabled={!changed}
              onClick={() => look.reset(p.id)}
              className={`h-[20px] w-[16px] text-[11px] ${changed ? 'cursor-pointer text-[#9E9E9E] hover:text-white' : 'opacity-0'}`}
            >
              ↺
            </button>
            <KeyDiamondBtn active={keyed} onClick={() => look.toggleKey(p.id)} title={keyed ? 'Cabut key di playhead' : 'Pasang key di playhead'} />
          </div>
        }
      >
        {widget()}
      </BlenderPropRow>
    );
  };

  return (
    <div>
      <BlenderSection title="Suasana">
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
            <Btn className="flex-1" title="Simpan tampilan sekarang supaya bisa dipakai di project mana pun" onClick={() => setName(`${preset?.name ?? 'Look'} 2`)}>
              Simpan sebagai preset
            </Btn>
            <Btn title="Simpan look scene ini ke file: slider, key, klip filter, dan preset yang dipakai" onClick={() => void fileAction(session, 'look')}>
              Ekspor
            </Btn>
            {mine && (
              <Btn variant="danger" title="Hapus preset ini dari daftar. Scene yang memakainya tetap sama" onClick={() => void look.deletePreset(preset!.id)}>
                Hapus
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
              aria-label="Nama preset"
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setName(null)}
              className="h-[20px] min-w-0 flex-1 rounded-[4px] bg-[#1D1D1D] px-[6px] text-[11px] text-white outline-none"
            />
            <Btn submit>Simpan</Btn>
          </form>
        )}
      </BlenderSection>

      {LOOK_GROUPS.map((g) => (
        <BlenderSection key={g} title={g} defaultOpen={!CLOSED.has(g)}>
          {g === 'Filter warna' && (
            <BlenderPropRow label="Filter siap pakai">
              <BlenderSelect
                value=""
                placeholder="Pilih filter"
                title="Mengisi slider warna dan lensa. Untuk filter yang hanya berlaku sebentar, taruh klip di timeline Look"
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
