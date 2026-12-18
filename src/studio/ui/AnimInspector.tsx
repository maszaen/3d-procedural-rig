/**
 * AnimInspector.tsx — Panel Properties "Animasi Aktor": pilih kontrol sendi, ubah nilai presisi, kelola key.
 */
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { BASE_LAYER, chKey, controlDef, controlsOf, layerCh, layersOf, type AnimInterp, type ContactControl, ANIM_INTERPS, ANIM_INTERP_LABEL } from '../anim/animRig';
import { useEffect, useState } from 'react';
import { BlenderCheck, BlenderScrub, BlenderSection } from './BlenderWidgets';
import { takeEnd } from '../anim/takes';

export function AnimInspector({ session, stage }: { session: RigmoSession; stage: RigmoStage }) {
  const sel = session.animSel;
  if (!sel) {
    return (
      <div className="space-y-2 p-3 text-[11px] leading-relaxed text-[#A8A8A8]">
        <div className="text-[12px] font-medium text-[#E6E6E6]">Animasi Aktor</div>
        <p>Klik aktor atau kuda di viewport (atau di Outliner) untuk memilihnya. Titik-titik kontrol sendi akan muncul.</p>
        <ul className="list-disc space-y-0.5 pl-4">
          <li>Bola = kontrol geser (tangan, kaki, pinggul, root). Seret bebas atau pakai panah X/Y/Z.</li>
          <li>Cincin = kontrol putar (dada, kepala, leher). Seret cincin X/Y/Z.</li>
          <li>Auto-key ON: setiap perubahan langsung jadi key di playhead.</li>
        </ul>
      </div>
    );
  }
  const { actorId, rig } = sel;
  const st = session.project.aiStage;
  const name = (rig === 'human' ? st.actors.find((a) => a.id === actorId)?.name : st.horses?.find((h) => h.id === actorId)?.name) ?? actorId;
  const vals = session.animValues(actorId);
  const tr = session.animTrack(actorId);
  const f = session.frame;
  const ctl = session.animControl ? controlDef(rig, session.animControl) : undefined;
  const lch = tr ? layerCh(tr, session.activeLayer(tr)) : {};
  const ctlKeyedAt = (id: string) => Object.keys(lch).some((k) => k.startsWith(id + '.') && lch[k].some((x) => x.f === f && !x.pin));
  const ctlAnimated = (id: string) => Object.keys(lch).some((k) => k.startsWith(id + '.'));
  const curInterp: AnimInterp | null = (() => {
    if (!tr) return null;
    const sk = session.animSelKeys.find((x) => x.actorId === actorId);
    if (sk && sk.control !== '__pose') {
      for (const l of layersOf(tr)) {
        for (const id in l.ch) {
          if (sk.control && !id.startsWith(sk.control + '.')) continue;
          const k = l.ch[id].find((x) => x.f === sk.frame);
          if (k) return k.i ?? 'auto';
        }
      }
    }
    if (!ctl) return null;
    for (const c of ctl.channels) {
      const k = lch[chKey(ctl.id, c.id)]?.find((x) => x.f === f);
      if (k) return k.i ?? 'auto';
    }
    return null;
  })();

  return (
    <div>
      <div className="flex h-[27px] items-center justify-between border-b border-[#222222] bg-[#2A2A2A] px-2.5 text-[11.5px]">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className={rig === 'horse' ? 'text-[#57B87B]' : 'text-[#E48A3C]'}>{rig === 'horse' ? '♞' : '●'}</span>
          <span className="truncate font-medium">{name}</span>
          <span className="text-[10px] text-[#8E8E8E]">{rig === 'horse' ? 'Kuda' : 'Manusia'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[10.5px] text-[#9E9E9E]">f:{f}</span>
          <button
            type="button"
            onClick={() => stage.focusAnimActor(actorId)}
            title="Fokus kamera kerja ke aktor"
            className="cursor-pointer rounded-[3px] bg-[#3D3D3D] px-1.5 py-0.5 text-[10px] hover:bg-[#4A4A4A]"
          >
            Fokus
          </button>
          <button
            type="button"
            onClick={() => session.selectAnimActor(null)}
            title="Lepas pilihan (Esc)"
            className="cursor-pointer rounded-[3px] px-1 text-[12px] text-[#9A9A9A] hover:bg-[#4A4A4A] hover:text-white"
          >
            ×
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 px-2 py-1.5">
        <button
          type="button"
          onClick={() => session.setAnimAutoKey(!session.animAutoKey)}
          title="Auto-key: ON = setiap ubah pose langsung jadi key. OFF = pratinjau, tekan I untuk key."
          className={`flex h-[22px] cursor-pointer items-center gap-1.5 rounded-[3px] px-2 text-[11px] ${
            session.animAutoKey ? 'bg-[#6B2B2B] text-white' : 'bg-[#3D3D3D] text-[#CFCFCF] hover:bg-[#4A4A4A]'
          }`}
        >
          <span className={`h-[8px] w-[8px] rounded-full ${session.animAutoKey ? 'bg-[#FF4D4D]' : 'bg-[#8A8A8A]'}`} />
          Auto-key
        </button>
        <button
          type="button"
          onClick={() => session.keyAnimControl(actorId, session.animControl)}
          title="Key kontrol terpilih (atau semua kontrol yang dianimasikan) di playhead — I"
          className="h-[22px] cursor-pointer rounded-[3px] bg-[#4772B3] px-2 text-[11px] text-white hover:bg-[#5583C6]"
        >
          ◆ Key {ctl ? ctl.label : 'semua'} (I)
        </button>
        <div className="flex-1" />
        <button
          type="button"
          onClick={() => session.stepAnimKey(-1)}
          title="Key sebelumnya"
          className="h-[22px] cursor-pointer rounded-[3px] bg-[#3D3D3D] px-1.5 text-[11px] hover:bg-[#4A4A4A]"
        >
          ◂◆
        </button>
        <button
          type="button"
          onClick={() => session.stepAnimKey(1)}
          title="Key berikutnya"
          className="h-[22px] cursor-pointer rounded-[3px] bg-[#3D3D3D] px-1.5 text-[11px] hover:bg-[#4A4A4A]"
        >
          ◆▸
        </button>
      </div>
      {session.animPreview?.actorId === actorId && (
        <div className="mx-2 mb-1 rounded-[3px] bg-[#4A3E22] px-2 py-1 text-[10.5px] text-[#F1D9A0]">
          Pratinjau belum di-key — tekan I untuk menyimpan, atau pindah frame untuk membatalkan.
        </div>
      )}

      {session.animNotice && (
        <div className="mx-2 mb-1 rounded-[3px] bg-[#4A2A2A] px-2 py-1 text-[10.5px] text-[#F0C2C2]">{session.animNotice}</div>
      )}

      <AnomalySection session={session} stage={stage} actorId={actorId} />

      <BlenderSection title="Kontrol Sendi">
        <div className="grid grid-cols-2 gap-1">
          {controlsOf(rig).map((d) => {
            const on = session.animControl === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => session.selectAnimControl(on ? null : d.id)}
                className={`flex h-[22px] cursor-pointer items-center gap-1.5 truncate rounded-[3px] px-1.5 text-left text-[10.5px] ${
                  on ? 'bg-[#4772B3] text-white' : 'bg-[#545454] text-[#E6E6E6] hover:bg-[#656565]'
                }`}
              >
                <span
                  className={`h-[6px] w-[6px] shrink-0 rotate-45 ${
                    ctlKeyedAt(d.id) ? 'bg-[#FFAF29]' : ctlAnimated(d.id) ? 'bg-[#B98A45]' : 'bg-[#7A7A7A]'
                  }`}
                />
                <span className="truncate">{d.label}</span>
              </button>
            );
          })}
        </div>
      </BlenderSection>

      {ctl && (
        <BlenderSection
          title={ctl.label}
          rightSlot={
            <button
              type="button"
              onClick={() => session.resetAnimControl(actorId, ctl.id)}
              title="Kembalikan kontrol ke pose procedural (offset 0) di playhead"
              className="cursor-pointer rounded-[3px] bg-[#545454] px-1.5 py-0.5 text-[10px] hover:bg-[#656565]"
            >
              Reset
            </button>
          }
        >
          {ctl.channels.map((c, i) => {
            const id = chKey(ctl.id, c.id);
            const v = vals[id] ?? 0;
            const deg = c.unit === 'deg';
            return (
              <BlenderScrub
                key={id}
                label={c.label}
                value={+(deg ? v : v * 100).toFixed(deg ? 1 : 1)}
                min={-1e6}
                max={1e6}
                unbounded
                perPx={deg ? 0.5 : 0.25}
                step={deg ? 0.1 : 0.1}
                digits={1}
                unit={deg ? '°' : ' cm'}
                axis={c.axis}
                join={ctl.channels.length === 1 ? 'single' : i === 0 ? 'top' : i === ctl.channels.length - 1 ? 'bot' : 'mid'}
                keyed={session.animHasKey(actorId, id)}
                onToggleKey={() => session.toggleAnimChannelKey(actorId, id)}
                onDragStart={() => session.pushUndoSnapshot()}
                onChange={(nv) => session.setAnimValues(actorId, { [id]: deg ? nv : nv / 100 })}
              />
            );
          })}
          {rig === 'human' && /^(hand|foot)_[LR]$/.test(ctl.id) && (
            <ContactRow session={session} stage={stage} actorId={actorId} control={ctl.id as ContactControl} />
          )}
          <InterpRow session={session} cur={curInterp} />
        </BlenderSection>
      )}

      {!ctl && session.animSelKeys.length > 0 && (
        <div className="px-2.5 pb-1">
          <InterpRow session={session} cur={curInterp} label={`Interpolasi ${session.animSelKeys.length} key:`} />
        </div>
      )}

      {!ctl && (
        <div className="px-3 pb-1 text-[10.5px] text-[#8E8E8E]">Pilih kontrol di viewport atau daftar di atas untuk mengubah nilainya.</div>
      )}

      <ViewSection session={session} />

      <PoseLibSection session={session} stage={stage} actorId={actorId} rig={rig} />

      <LayerSection session={session} actorId={actorId} />

      <TakeSection session={session} stage={stage} actorId={actorId} rig={rig} />

      {rig === 'human' && <ImportFilmSection session={session} stage={stage} actorId={actorId} />}

      <BlenderSection title="Edit Lokal" defaultOpen={false}>
        <BlenderScrub
          label="Jangkauan edit (frame)"
          value={session.animEditFalloff}
          min={0}
          max={120}
          step={1}
          digits={0}
          onChange={(v) => session.setAnimEditFalloff(v)}
        />
        <div className="text-[10.5px] leading-snug text-[#9A9A9A]">
          Key baru otomatis memudar kembali ke animasi lama sejauh ini (key penahan ○ ditaruh di kiri/kanan). 0 = perubahan
          berlaku ke seluruh timeline.
        </div>
      </BlenderSection>

      <BlenderSection title="Pintasan" defaultOpen={false}>
        <div className="space-y-0.5 text-[10.5px] text-[#BDBDBD]">
          <div><b>I</b> — key kontrol terpilih di playhead</div>
          <div><b>Delete</b> — hapus key terpilih / key kontrol di playhead</div>
          <div><b>Shift+J / Shift+K</b> — key animasi sebelumnya / berikutnya</div>
          <div><b>F</b> — fokus kamera kerja ke aktor terpilih</div>
          <div><b>O</b> — onion skin (ghost pose sebelum/sesudah)</div>
          <div><b>Ctrl+C / Ctrl+V / Ctrl+Shift+V</b> — salin / tempel / tempel cermin pose</div>
          <div><b>F9</b> (Playtest) — rekam take procedural</div>
          <div><b>B</b> — bake take terpilih jadi pose key · <b>Delete</b> — buang take</div>
          <div><b>Esc</b> — lepas kontrol, lalu lepas aktor</div>
          <div><b>Klik kosong</b> di viewport — lepas pilihan</div>
          <div>Seret diamond di timeline untuk menggeser waktu key</div>
        </div>
      </BlenderSection>

      {tr && (Object.keys(tr.ch).length > 0 || !!tr.layers?.length || !!tr.poseKeys?.length || !!tr.contacts?.length || !!tr.takes?.length) && (
        <div className="px-2 pt-1">
          <button
            type="button"
            onClick={() => {
              if (window.confirm(`Hapus SEMUA keyframe animasi ${name}? Aktor kembali 100% procedural. (Bisa di-undo dengan Ctrl+Z)`)) {
                session.clearAnimTrack(actorId);
              }
            }}
            className="h-[22px] w-full cursor-pointer rounded-[3px] bg-[#4A2A2A] text-[10.5px] text-[#F0C2C2] hover:bg-[#5A3030]"
          >
            Hapus semua animasi {name}
          </button>
        </div>
      )}
    </div>
  );
}

/** Take rekaman Playtest: pasang di playhead, daftar take terpasang, bake. */
function TakeSection({
  session,
  stage,
  actorId,
  rig,
}: {
  session: RigmoSession;
  stage: RigmoStage;
  actorId: string;
  rig: 'human' | 'horse';
}) {
  const [align, setAlign] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const horses = session.project.aiStage.horses ?? [];
  const [linkHorse, setLinkHorse] = useState<string>(horses[0]?.id ?? '');
  useEffect(() => {
    void session.loadTakeLibrary();
  }, [session]);
  const lib = session.takeLibrary.filter((t) => (rig === 'human' ? t.hasHuman : t.hasHorse));
  const tr = session.animTrack(actorId);
  const placed = tr?.takes ?? [];
  const poseCount = tr?.poseKeys?.length ?? 0;
  const sel = session.animSelTake;

  return (
    <BlenderSection title={`Take Rekaman (${placed.length} terpasang · ${poseCount} pose key)`}>
      {placed.map((t) => {
        const on = sel?.takeId === t.id;
        return (
          <div
            key={t.id}
            onClick={() => session.selectTake({ actorId, takeId: t.id })}
            className={`flex h-[24px] cursor-pointer items-center gap-1.5 rounded-[3px] px-1.5 text-[10.5px] ${
              on ? 'bg-[#6A4A1E] text-white' : 'bg-[#4A4033] text-[#F0E0C0] hover:bg-[#574B3B]'
            }`}
          >
            <span className="min-w-0 flex-1 truncate">
              {t.link ? '⛓ ' : ''}
              {t.name}
            </span>
            <span className="font-mono text-[9.5px] opacity-80">
              f{t.f0}–{takeEnd(t)}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                session.bakeTake(actorId, t.id);
              }}
              title="Bake jadi pose key (B)"
              className="cursor-pointer rounded-[2px] bg-[#C27A2C] px-1.5 text-[10px] text-white hover:bg-[#D88B37]"
            >
              Bake
            </button>
          </div>
        );
      })}
      {placed.length > 0 && (
        <BlenderScrub
          label="Toleransi bake"
          value={session.animBakeTolCm}
          min={0.2}
          max={10}
          step={0.1}
          digits={1}
          unit=" cm"
          onChange={(v) => session.setAnimBakeTol(v)}
        />
      )}

      <div className="pt-1 text-[10.5px] text-[#A8A8A8]">
        Pasang di <b className="text-[#E6E6E6]">f{session.frame}</b> (playhead). Rekam take baru di Playtest dengan F9.
      </div>
      <BlenderCheck label="Sejajarkan ke posisi & arah aktor sekarang" checked={align} onChange={setAlign} />
      {rig === 'human' && horses.length > 0 && (
        <label className="flex items-center gap-1.5 text-[10.5px] text-[#BDBDBD]">
          Take berkuda → kuda ikut:
          <select
            value={linkHorse}
            onChange={(e) => setLinkHorse(e.target.value)}
            className="h-[20px] flex-1 rounded-[3px] bg-[#1E1E1E] px-1 text-[10.5px] text-[#E6E6E6] outline-none"
          >
            <option value="">(tidak)</option>
            {horses.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="max-h-[180px] space-y-0.5 overflow-y-auto">
        {lib.length === 0 && <div className="text-[10.5px] text-[#7E7E7E]">Library take kosong.</div>}
        {lib.map((t) => (
          <div key={t.id} className="flex h-[22px] items-center gap-1.5 rounded-[3px] bg-[#545454] px-1.5 text-[10.5px]">
            <span className="w-[26px] shrink-0 text-[10px] text-[#CFCFCF]">
              {t.hasHuman ? '●' : ''}
              {t.hasHorse ? '♞' : ''}
            </span>
            <span className="min-w-0 flex-1 truncate">{t.name}</span>
            <span className="font-mono text-[9.5px] text-[#CFCFCF]">{(t.n / 24).toFixed(1)}s</span>
            <button
              type="button"
              disabled={busy === t.id}
              onClick={async () => {
                setBusy(t.id);
                await stage.placeTakeOnActor(actorId, t.id, {
                  align,
                  linkHorseId: rig === 'human' && t.mounted && t.hasHorse ? linkHorse || null : null,
                });
                setBusy(null);
              }}
              className="cursor-pointer rounded-[2px] bg-[#4772B3] px-1.5 text-[10px] text-white hover:bg-[#5583C6] disabled:opacity-50"
            >
              Pasang
            </button>
          </div>
        ))}
      </div>
    </BlenderSection>
  );
}

const btn = 'h-[20px] cursor-pointer rounded-[3px] px-1.5 text-[10px]';

/** Layer additive: aktif (tujuan edit), mute, solo, bobot, gabung ke bawah, hapus. */
function LayerSection({ session, actorId }: { session: RigmoSession; actorId: string }) {
  const tr = session.animTrack(actorId);
  const ls = tr ? layersOf(tr) : [{ id: BASE_LAYER, name: 'Edit', ch: {}, muted: false, solo: false, weight: 1 }];
  const active = tr ? session.activeLayer(tr) : BASE_LAYER;
  return (
    <BlenderSection
      title={`Layer (${ls.length})`}
      rightSlot={
        <button
          type="button"
          onClick={() => session.addAnimLayer(actorId)}
          title="Layer baru di atas — edit di sini tidak merusak layer di bawahnya"
          className={`${btn} bg-[#545454] hover:bg-[#656565]`}
        >
          + Layer
        </button>
      }
    >
      {[...ls].reverse().map((l) => {
        const on = l.id === active;
        const nKeys = Object.values(l.ch).reduce((a, k) => a + k.filter((x) => !x.pin).length, 0);
        return (
          <div key={l.id} className={`space-y-1 rounded-[3px] p-1 ${on ? 'bg-[#2F4366]' : 'bg-[#353535]'}`}>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => session.setAnimLayer(l.id)}
                title="Jadikan tujuan edit"
                className={`h-[14px] w-[14px] shrink-0 cursor-pointer rounded-full border ${on ? 'border-[#9DC0FF] bg-[#4772B3]' : 'border-[#8A8A8A]'}`}
              />
              <input
                value={l.name}
                onChange={(e) => session.setAnimLayerProps(actorId, l.id, { name: e.target.value }, false)}
                className="h-[20px] min-w-0 flex-1 rounded-[2px] bg-[#1E1E1E] px-1 text-[10.5px] outline-none focus:ring-1 focus:ring-[#4772B3]"
              />
              <span className="font-mono text-[9px] text-[#9A9A9A]">{nKeys}k</span>
              <button
                type="button"
                onClick={() => session.setAnimLayerProps(actorId, l.id, { muted: !l.muted })}
                title="Mute"
                className={`${btn} ${l.muted ? 'bg-[#8A3A3A] text-white' : 'bg-[#545454]'}`}
              >
                M
              </button>
              <button
                type="button"
                onClick={() => session.setAnimLayerProps(actorId, l.id, { solo: !l.solo })}
                title="Solo"
                className={`${btn} ${l.solo ? 'bg-[#B5952C] text-black' : 'bg-[#545454]'}`}
              >
                S
              </button>
              {l.id !== BASE_LAYER && (
                <>
                  <button
                    type="button"
                    onClick={() => session.mergeAnimLayerDown(actorId, l.id)}
                    title="Gabungkan ke layer Edit (hasil tetap sama)"
                    className={`${btn} bg-[#545454] hover:bg-[#656565]`}
                  >
                    ⤓
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Hapus layer "${l.name}"? (Bisa di-undo)`)) session.deleteAnimLayer(actorId, l.id);
                    }}
                    title="Hapus layer"
                    className={`${btn} bg-[#4A2A2A] text-[#F0C2C2] hover:bg-[#5A3030]`}
                  >
                    ×
                  </button>
                </>
              )}
            </div>
            <BlenderScrub
              label="Bobot"
              value={Math.round(l.weight * 100)}
              min={0}
              max={100}
              step={1}
              digits={0}
              unit="%"
              onDragStart={() => session.pushUndoSnapshot()}
              onChange={(v) => session.setAnimLayerProps(actorId, l.id, { weight: v / 100 }, false)}
            />
          </div>
        );
      })}
    </BlenderSection>
  );
}

/** Kontak tangan/kaki: kunci ke dunia / kuda mulai playhead, lepas, atur transisi. */
function ContactRow({ session, stage, actorId, control }: { session: RigmoSession; stage: RigmoStage; actorId: string; control: ContactControl }) {
  const c = session.contactAt(actorId, control);
  const all = (session.animTrack(actorId)?.contacts ?? []).filter((x) => x.control === control);
  const isFoot = control.startsWith('foot');
  return (
    <div className="space-y-1 rounded-[3px] bg-[#2E3A4A] p-1.5">
      <div className="text-[10.5px] text-[#BFD3F0]">
        Kontak {isFoot ? 'kaki' : 'tangan'} {c ? `— TERKUNCI ke ${c.space === 'world' ? 'dunia' : 'kuda'} (f${c.f0}–${c.f1})` : '— bebas'}
      </div>
      {!c ? (
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => stage.addAnimContactAtPlayhead(actorId, control, 'world')}
            title={isFoot ? 'Kaki menapak di titik ini (tidak meluncur) mulai playhead' : 'Tangan menempel di titik dunia ini mulai playhead'}
            className={`${btn} flex-1 bg-[#3B5D8F] text-white hover:bg-[#4A70AA]`}
          >
            Kunci ke dunia
          </button>
          <button
            type="button"
            onClick={() => stage.addAnimContactAtPlayhead(actorId, control, 'horse')}
            title="Menempel ke badan kuda (tali kekang / pelana / sanggurdi) — ikut saat kuda bergerak atau diedit"
            className={`${btn} flex-1 bg-[#3B6B4F] text-white hover:bg-[#4A8060]`}
          >
            Kunci ke kuda
          </button>
        </div>
      ) : (
        <>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => session.releaseAnimContact(actorId, c.id)}
              title="Kontak berakhir di playhead"
              className={`${btn} flex-1 bg-[#545454] hover:bg-[#656565]`}
            >
              Lepas di f{session.frame}
            </button>
            <button
              type="button"
              onClick={() => session.deleteAnimContact(actorId, c.id)}
              className={`${btn} bg-[#4A2A2A] text-[#F0C2C2] hover:bg-[#5A3030]`}
            >
              Hapus kontak
            </button>
          </div>
          <BlenderScrub
            label="Transisi masuk/keluar"
            value={c.blend ?? 4}
            min={0}
            max={24}
            step={1}
            digits={0}
            unit=" f"
            onDragStart={() => session.pushUndoSnapshot()}
            onChange={(v) => session.setAnimContactProps(actorId, c.id, { blend: Math.round(v) }, false)}
          />
        </>
      )}
      {all.length > (c ? 1 : 0) && <div className="text-[9.5px] text-[#8FA3C0]">{all.length} kontak di kontrol ini (lihat bar biru di timeline)</div>}
    </div>
  );
}

/** Anomali pose (tembus tanah/kuda, ROM, snap, nyilang) di playhead + lompat ke berikutnya. */
function AnomalySection({ session, stage, actorId }: { session: RigmoSession; stage: RigmoStage; actorId: string }) {
  if (session.animRigOf(actorId) !== 'human') return null;
  const map = stage.animEditor.issuesOf(actorId);
  const here = map.get(session.frame) ?? [];
  const frames = [...map.keys()].sort((a, b) => a - b);
  const crit = frames.filter((f) => map.get(f)!.some((x) => x.sev === 'CRITICAL')).length;
  if (!frames.length) {
    return <div className="mx-2 mb-1 rounded-[3px] bg-[#243A2A] px-2 py-1 text-[10.5px] text-[#A8E0B5]">✓ Tidak ada anomali terdeteksi pada frame yang sudah diperiksa.</div>;
  }
  const next = frames.find((f) => f > session.frame) ?? frames[0];
  return (
    <div className="mx-2 mb-1 space-y-1 rounded-[3px] bg-[#3A2424] p-1.5 text-[10.5px] text-[#F5CACA]">
      <div className="flex items-center justify-between">
        <span>
          ⚠ Anomali di {frames.length} frame ({crit} kritis)
        </span>
        <button
          type="button"
          onClick={() => {
            session.seek(next);
            const first = map.get(next)?.[0];
            if (first) session.selectAnimControl(first.control);
          }}
          className={`${btn} bg-[#6B2B2B] text-white hover:bg-[#7E3434]`}
        >
          Ke f{next} ▸
        </button>
      </div>
      {here.map((x, i) => (
        <div
          key={i}
          onClick={() => session.selectAnimControl(x.control)}
          className="flex cursor-pointer items-center gap-1.5 rounded-[2px] px-1 hover:bg-[#4A2C2C]"
          title="Klik: pilih kontrol yang memperbaikinya"
        >
          <span className={`h-[7px] w-[7px] shrink-0 rounded-full ${x.sev === 'CRITICAL' ? 'bg-[#FF4D4D]' : 'bg-[#FFA94D]'}`} />
          <span className="truncate">{x.msg}</span>
        </div>
      ))}
    </div>
  );
}

/** Onion skin. */
function ViewSection({ session }: { session: RigmoSession }) {
  const o = session.animOnion;
  return (
    <BlenderSection title="Onion Skin" defaultOpen={o.on}>
      <BlenderCheck label="Tampilkan ghost pose (O)" checked={o.on} onChange={(v) => session.setAnimOnion({ on: v })} />
      <BlenderScrub label="Jumlah tiap sisi" value={o.count} min={1} max={5} step={1} digits={0} onChange={(v) => session.setAnimOnion({ count: Math.round(v) })} />
      <BlenderScrub label="Jarak (frame)" value={o.step} min={1} max={12} step={1} digits={0} onChange={(v) => session.setAnimOnion({ step: Math.round(v) })} />
      <div className="text-[10.5px] leading-snug text-[#9A9A9A]">
        Merah = sebelum, hijau = sesudah. Di rentang take/pose key ghost langsung tersedia. Di bagian procedural, ghost
        muncul setelah frame itu pernah tampil (scrub/play sekali).
      </div>
    </BlenderSection>
  );
}

/** Library pose: simpan pose sekarang, terapkan sebagai nilai kontrol atau pose key penuh, cermin kiri↔kanan. */
function PoseLibSection({ session, stage, actorId, rig }: { session: RigmoSession; stage: RigmoStage; actorId: string; rig: 'human' | 'horse' }) {
  const [name, setName] = useState('');
  useEffect(() => {
    void session.loadPoseLib();
  }, [session]);
  const list = session.poseLib.filter((p) => p.rig === rig);
  return (
    <BlenderSection title={`Pose Library (${list.length})`} defaultOpen={false}>
      <div className="flex gap-1">
        <input
          value={name}
          placeholder="Nama pose (mis. Tangan di topi)"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          className="h-[22px] min-w-0 flex-1 rounded-[3px] bg-[#1E1E1E] px-1.5 text-[10.5px] outline-none focus:ring-1 focus:ring-[#4772B3]"
        />
        <button
          type="button"
          onClick={() => {
            stage.savePoseToLib(actorId, name.trim() || `Pose f${session.frame}`);
            setName('');
          }}
          className={`${btn} h-[22px] bg-[#4772B3] text-white hover:bg-[#5583C6]`}
        >
          Simpan pose f{session.frame}
        </button>
      </div>
      <div className="flex gap-1">
        <button type="button" onClick={() => session.copyAnimPose(actorId)} className={`${btn} flex-1 bg-[#545454] hover:bg-[#656565]`}>
          Salin {session.animControl ? 'kontrol' : 'pose'} (Ctrl+C)
        </button>
        <button type="button" disabled={!session.animClipboard} onClick={() => session.pasteAnimPose(actorId)} className={`${btn} flex-1 bg-[#545454] hover:bg-[#656565] disabled:opacity-40`}>
          Tempel
        </button>
        <button type="button" disabled={!session.animClipboard} onClick={() => session.pasteAnimPose(actorId, true)} className={`${btn} flex-1 bg-[#545454] hover:bg-[#656565] disabled:opacity-40`}>
          Tempel cermin
        </button>
      </div>
      <div className="max-h-[200px] space-y-0.5 overflow-y-auto">
        {list.length === 0 && <div className="text-[10.5px] text-[#7E7E7E]">Belum ada pose tersimpan.</div>}
        {list.map((p) => (
          <div key={p.id} className="flex h-[22px] items-center gap-1 rounded-[3px] bg-[#545454] px-1.5 text-[10.5px]">
            <span className="min-w-0 flex-1 truncate" title={p.name}>
              {p.name}
            </span>
            <button type="button" title="Terapkan sebagai nilai kontrol (offset) di playhead" onClick={() => session.applyPoseValues(actorId, p.values)} className={`${btn} bg-[#3D3D3D] hover:bg-[#4A4A4A]`}>
              Kontrol
            </button>
            <button type="button" title="Kontrol, dicerminkan kiri↔kanan" onClick={() => session.applyPoseValues(actorId, p.values, true)} className={`${btn} bg-[#3D3D3D] hover:bg-[#4A4A4A]`}>
              ⇋
            </button>
            {p.full && rig === 'human' && (
              <>
                <button type="button" title="Pose penuh sebagai pose key di playhead (disejajarkan ke aktor)" onClick={() => stage.applyLibPoseFull(actorId, p.id, false)} className={`${btn} bg-[#6A4A1E] text-white hover:bg-[#7E5A26]`}>
                  Penuh
                </button>
                <button type="button" title="Pose penuh, dicerminkan" onClick={() => stage.applyLibPoseFull(actorId, p.id, true)} className={`${btn} bg-[#6A4A1E] text-white hover:bg-[#7E5A26]`}>
                  ⇋
                </button>
              </>
            )}
            <button type="button" title="Hapus dari library" onClick={() => session.removePose(p.id)} className={`${btn} text-[#C9A0A0] hover:bg-[#4A2A2A]`}>
              ×
            </button>
          </div>
        ))}
      </div>
    </BlenderSection>
  );
}

/** Import pose film (sim / film set yang di-bake di kode, mis. Last Bloom) jadi take → pose key yang bisa diedit. */
function ImportFilmSection({ session, stage, actorId }: { session: RigmoSession; stage: RigmoStage; actorId: string }) {
  const p = session.project;
  const horses = p.aiStage.horses ?? [];
  const [range, setRange] = useState<[number, number]>([p.workArea[0], p.workArea[1]]);
  const [horse, setHorse] = useState<string>(horses[0]?.id ?? '');
  const [bake, setBake] = useState(true);
  const [busy, setBusy] = useState(false);
  const prog = stage.captureProgress;
  return (
    <BlenderSection title="Import Pose Film ke Timeline" defaultOpen={false}>
      <div className="text-[10.5px] leading-snug text-[#A8A8A8]">
        Ambil gerak yang sekarang dibuat kode / simulasi (mis. Last Bloom) jadi pose key milikmu. Setelah itu gerak ini
        sepenuhnya bisa kamu edit, dan kode tidak lagi menentukannya.
      </div>
      <div className="grid grid-cols-2 gap-1">
        <BlenderScrub label="Dari f" value={range[0]} min={0} max={p.duration} step={1} digits={0} onChange={(v) => setRange([Math.round(v), Math.max(Math.round(v), range[1])])} />
        <BlenderScrub label="Sampai f" value={range[1]} min={0} max={p.duration} step={1} digits={0} onChange={(v) => setRange([Math.min(range[0], Math.round(v)), Math.round(v)])} />
      </div>
      {horses.length > 0 && (
        <label className="flex items-center gap-1.5 text-[10.5px] text-[#BDBDBD]">
          Kuda ikut:
          <select value={horse} onChange={(e) => setHorse(e.target.value)} className="h-[20px] flex-1 rounded-[3px] bg-[#1E1E1E] px-1 text-[10.5px] text-[#E6E6E6] outline-none">
            <option value="">(tidak)</option>
            {horses.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <BlenderCheck label="Langsung bake jadi pose key" checked={bake} onChange={setBake} />
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await stage.importFilmPoses(actorId, horse || null, range[0], range[1], bake);
          setBusy(false);
        }}
        className={`${btn} h-[24px] w-full bg-[#C27A2C] text-white hover:bg-[#D88B37] disabled:opacity-60`}
      >
        {busy && prog ? `Mengambil pose… ${prog.done}/${prog.total}` : `Import f${range[0]}–f${range[1]}`}
      </button>
    </BlenderSection>
  );
}

/** Pilihan interpolasi untuk key di playhead / key terpilih. */
function InterpRow({ session, cur, label = 'Interpolasi key ini:' }: { session: RigmoSession; cur: AnimInterp | null; label?: string }) {
  return (
    <div className="pt-1">
      <div className="pb-1 text-[10.5px] text-[#A8A8A8]">{label}</div>
      <div className="flex flex-wrap items-center gap-1">
        {ANIM_INTERPS.map((m) => (
          <button
            key={m}
            type="button"
            disabled={!cur}
            onClick={() => session.setAnimInterp(m)}
            title={ANIM_INTERP_LABEL[m].hint}
            className={`flex h-[22px] cursor-pointer items-center gap-1 rounded-[3px] px-1.5 text-[10px] disabled:cursor-default disabled:opacity-40 ${
              cur === m ? 'bg-[#4772B3] text-white' : 'bg-[#545454] text-[#E6E6E6] hover:bg-[#656565]'
            }`}
          >
            <InterpGlyph mode={m} />
            {ANIM_INTERP_LABEL[m].label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Ikon kecil bentuk kurva. */
function InterpGlyph({ mode }: { mode: AnimInterp }) {
  const N = 12;
  const f = (t: number) =>
    mode === 'linear' ? t
    : mode === 'step' ? (t < 1 ? 0 : 1)
    : mode === 'easeOut' ? 1 - (1 - t) ** 3
    : mode === 'easeInOut' ? (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
    : t * t * (3 - 2 * t);
  const pts = mode === 'step' ? '1,11 13,11 13,1' : Array.from({ length: N + 1 }, (_, i) => `${1 + i},${11 - f(i / N) * 10}`).join(' ');
  return (
    <svg width="14" height="12" viewBox="0 0 14 12" className="shrink-0">
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}
