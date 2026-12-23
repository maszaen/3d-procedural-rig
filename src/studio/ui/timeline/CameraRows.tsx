/** Dope Sheet kamera: satu baris ringkasan per kamera, lalu satu baris per kelompok kanal. */
import { useState } from 'react';
import { allCamKeyLists, CAM_CHANNELS, camKeysOf, makeCurve, type AnyCamKey, type CamChannel, type CurveSpec, type RigmoCamera } from '../../rigmoFormat';
import { keyRefToken, type KeyRef } from '../../rigmoSession';
import { IconCamera, IconLock } from '../BlenderIcons';
import { GROUP_CH, GROUP_LABEL, TRACK_GROUPS, groupCurve, nameOf, type EaseGroup } from '../EasePicker';
import { KeyDot, Row, shapeOf, Span, Twist, useTools, type EaseRequest, type MenuList, type Tools } from './parts';

const CHANNELS: Record<CamChannel, { label: string; color: string }> = {
  transform: { label: 'Posisi dan arah', color: '#E48A3C' },
  lens: { label: 'Lensa', color: '#57B87B' },
  shake: { label: 'Guncangan', color: '#E6A835' },
  optics: { label: 'Fokus', color: '#5A8CE6' },
  track: { label: 'Ikuti objek', color: '#D65DB1' },
  smooth: { label: 'Kehalusan', color: '#2EC4B6' },
};

/** Pilih kurva untuk semua kanal key ini, atau satu bagiannya saja (mis. hanya posisi). */
export function easeOfCameraKey({ session, stage }: Tools, cam: RigmoCamera, channel: CamChannel, key: AnyCamKey): EaseRequest {
  const groups = TRACK_GROUPS[channel];
  return {
    title: `Kurva ${CHANNELS[channel].label.toLowerCase()} sesudah frame ${key.frame}`,
    smooth: channel === 'transform',
    parts: groups.length > 1 ? [{ id: '', label: 'Semua' }, ...groups.map((g) => ({ id: g, label: GROUP_LABEL[g] }))] : undefined,
    current: (part) => (part ? groupCurve(key, part as EaseGroup) : groups.every((g) => JSON.stringify(groupCurve(key, g)) === JSON.stringify(key.curve)) ? key.curve : null),
    pick(part, curve) {
      session.pushUndoSnapshot();
      if (part) for (const ch of GROUP_CH[part as EaseGroup]) session.setKeyChannelCurve(cam.id, channel, key.id, ch, curve);
      else {
        key.curve = structuredClone(curve);
        delete key.chCurves;
        session.commit();
      }
      stage.camManager.invalidatePaths();
    },
  };
}

export function CameraRows() {
  const tools = useTools(), { session, stage } = tools, { timeline } = session;
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const live = session.activeCameraAtPlayhead.id, picked = new Set(session.selectedKeys.map(keyRefToken));
  // Biasanya cukup kamera shot di playhead. Semua kamera lewat menu Tampilan.
  const cams = timeline.allCameras ? session.cameras : session.cameras.filter((c) => c.id === live || c.id === session.selectedCameraId);

  const dragKeys = (e: React.PointerEvent, refs: KeyRef[], frame: number, click: () => void) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    if (e.shiftKey) {
      const all = refs.every((r) => picked.has(keyRefToken(r)));
      const drop = new Set(refs.map(keyRefToken));
      session.setSelectedKeys(all ? session.selectedKeys.filter((r) => !drop.has(keyRefToken(r))) : refs, !all);
      return;
    }
    const group = refs.some((r) => picked.has(keyRefToken(r))) && session.selectedKeys.length > refs.length ? session.selectedKeys : refs;
    if (group === refs) session.setSelectedKeys(refs);
    const items = group.flatMap((r) => {
      const k = session.findCamKey(r.cameraId, r.channel, r.keyId);
      return k && !session.cameras.find((c) => c.id === r.cameraId)?.locked ? [{ ...r, origFrame: k.frame }] : [];
    });
    tools.drag(e, {
      anchor: frame, skip: items.map((i) => i.origFrame), click,
      move: (df) => session.moveKeysFromSnapshot(items, df) && stage.camManager.invalidatePaths(),
    });
  };

  const setCurve = (cam: RigmoCamera, ch: CamChannel, key: AnyCamKey, curve: CurveSpec) => easeOfCameraKey(tools, cam, ch, key).pick('', curve);
  const keyMenu = (cam: RigmoCamera, ch: CamChannel, key: AnyCamKey): MenuList => [
    ...(['hold', 'linear', 'cubicInOut', 'cubicOut', 'expoOut', 'backOut'] as const).map((id) => ({
      label: nameOf(makeCurve(id)), meta: key.curve.preset === id ? '✓' : undefined, run: () => setCurve(cam, ch, key, makeCurve(id)),
    })),
    '-',
    { label: 'Atur di Graph Editor', run: () => timeline.open('camera', 'graph') },
    { label: 'Salin', meta: 'Ctrl+C', run: () => timeline.copy() },
    { label: session.selectedKeys.length > 1 ? `Hapus ${session.selectedKeys.length} key` : 'Hapus key', meta: 'Del', danger: true, run: () => session.deleteSelectedKeys() },
  ];

  return (
    <>
      {cams.map((cam) => {
        const frames = [...new Set(allCamKeyLists(cam).flatMap((l) => l.map((k) => k.frame)))].sort((a, b) => a - b);
        const isOpen = open[cam.id] ?? cam.id === session.selectedCameraId, chosen = cam.id === session.selectedCameraId;
        return (
          <div key={cam.id}>
            <Row
              h={24}
              on={chosen}
              tone="bg-[#252525]"
              onLabel={() => session.selectCamera(cam.id)}
              onLabelDouble={() => stage.focusWorkCameraOnCameraEntity(cam.id)}
              empty={() => session.selectCamera(cam.id)}
              label={
                <>
                  <Twist open={isOpen} onClick={() => setOpen((o) => ({ ...o, [cam.id]: !isOpen }))} />
                  <IconCamera width={12} height={12} className={cam.id === live ? 'shrink-0 text-[#FFAF29]' : 'shrink-0 text-[#57B87B]'} />
                  <span className="truncate">{cam.name}</span>
                </>
              }
              right={
                <button type="button" title={cam.locked ? 'Kunci dibuka: key bisa diubah lagi' : 'Kunci kamera ini supaya tidak berubah'} onClick={() => session.updateCameraMeta(cam.id, { locked: !cam.locked })} className={`cursor-pointer ${cam.locked ? 'text-white' : 'text-[#8C8C8C] hover:text-white'}`}>
                  <IconLock width={11} height={11} locked={cam.locked} />
                </button>
              }
            >
              {frames.map((f) => {
                const refs = session.getCameraKeyRefsAtFrame(cam.id, f), n = refs.filter((r) => picked.has(keyRefToken(r))).length;
                return (
                  <KeyDot
                    key={f}
                    f={f}
                    size={n ? 12 : 10}
                    on={n === refs.length}
                    partial={n > 0}
                    token={JSON.stringify({ cameraId: cam.id, frame: f })}
                    title={`Semua key kamera di frame ${f}. Seret untuk menggeser, Shift+klik menambah pilihan`}
                    onPointerDown={(e) => dragKeys(e, refs, f, () => session.seek(f))}
                    onContextMenu={(e) => { session.setSelectedKeys(refs); tools.menu(e, `Frame ${f}`, [{ label: 'Salin', meta: 'Ctrl+C', run: () => timeline.copy() }, { label: 'Hapus semua key di sini', meta: 'Del', danger: true, run: () => session.deleteSelectedKeys() }]); }}
                  />
                );
              })}
            </Row>
            {isOpen && CAM_CHANNELS.map((ch, i) => {
              const keys = camKeysOf(cam, ch), here = keys.some((k) => k.frame === session.frame);
              return (
                <Row
                  key={ch}
                  depth={1}
                  tone={i % 2 ? 'bg-[#212121]' : 'bg-[#1E1E1E]'}
                  label={<><span className="h-[5px] w-[5px] shrink-0 rounded-full" style={{ background: CHANNELS[ch].color }} /><span className="truncate">{CHANNELS[ch].label}</span></>}
                  right={
                    <button type="button" title={here ? 'Cabut key di playhead' : 'Pasang key di playhead'} onClick={() => session.toggleChannelKeyAtPlayhead(cam.id, ch)} className={`cursor-pointer px-1 text-[10px] ${here ? 'text-[#FFAF29]' : 'text-[#757575] hover:text-white'}`}>
                      {here ? '◆' : '•'}
                    </button>
                  }
                  empty={() => session.selectCamera(cam.id)}
                  onDoubleClick={(e) => { session.seek(tools.frameAt(e.clientX, true)); session.toggleChannelKeyAtPlayhead(cam.id, ch); }}
                  onContextMenu={(e) => {
                    const f = tools.frameAt(e.clientX);
                    tools.menu(e, `Frame ${f}`, [
                      { label: 'Pasang key di sini', run: () => { session.selectCamera(cam.id); session.seek(f); session.toggleChannelKeyAtPlayhead(cam.id, ch); } },
                      { label: 'Tempel di sini', meta: 'Ctrl+V', run: () => { session.selectCamera(cam.id); session.seek(f); timeline.paste(); } },
                      { label: 'Guncangan benturan di sini', run: () => { session.seek(f); session.insertShakePresetAtPlayhead(cam.id, 'impact'); } },
                      { label: 'Shot baru di sini', run: () => session.bindCutAtFrame(f, cam.id) },
                    ]);
                  }}
                >
                  {keys.slice(0, -1).map((k, n) => (
                    <Span
                      key={k.id}
                      f0={k.frame}
                      f1={keys[n + 1].frame}
                      label={[...new Set(TRACK_GROUPS[ch].map((g) => nameOf(groupCurve(k, g) ?? k.curve)))].join(', ')}
                      held={k.curve.preset === 'hold'}
                      on={session.selectedItem?.kind === 'camKey' && session.selectedItem.keyId === k.id}
                      onClick={(e) => { session.selectTimelineItem({ kind: 'camKey', cameraId: cam.id, channel: ch, keyId: k.id }); tools.ease(e, easeOfCameraKey(tools, cam, ch, k)); }}
                      onContextMenu={(e) => { session.selectTimelineItem({ kind: 'camKey', cameraId: cam.id, channel: ch, keyId: k.id }); tools.menu(e, `Kurva sesudah frame ${k.frame}`, keyMenu(cam, ch, k)); }}
                    />
                  ))}
                  {keys.map((k) => {
                    const ref: KeyRef = { cameraId: cam.id, channel: ch, keyId: k.id }, on = picked.has(keyRefToken(ref));
                    return (
                      <KeyDot
                        key={k.id}
                        f={k.frame}
                        shape={shapeOf(k.curve)}
                        on={on}
                        token={JSON.stringify(ref)}
                        title={`${CHANNELS[ch].label}, frame ${k.frame}. Seret untuk menggeser, klik kanan untuk menu`}
                        onPointerDown={(e) => dragKeys(e, [ref], k.frame, () => session.seek(k.frame))}
                        onContextMenu={(e) => { if (!on) session.setSelectedKeys([ref]); tools.menu(e, `Key di frame ${k.frame}`, keyMenu(cam, ch, k)); }}
                      />
                    );
                  })}
                  {ch === 'transform' && keys.length < 2 && chosen && (
                    <button type="button" title="Kamera bergerak kalau ada key awal dan key akhir" onClick={() => session.ensureShotStartEndKeys(cam.id)} className="absolute inset-y-[3px] right-2 z-10 cursor-pointer whitespace-nowrap rounded-[3px] border border-dashed border-[#4772B3]/70 px-2 text-[10px] text-[#9DB6DE] hover:bg-[#4772B3]/25">
                      Buat key awal dan akhir shot
                    </button>
                  )}
                </Row>
              );
            })}
          </div>
        );
      })}
    </>
  );
}
