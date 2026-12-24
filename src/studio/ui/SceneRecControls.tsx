/**
 * SceneRecControls.tsx — Tombol rekam di bar transport Studio, meniru tombol Auto Keying Blender:
 * tombol bulat ● (+ label) bergabung dengan tombol chevron ⌄ yang membuka popover opsi.
 *
 * Alur: atur playhead → klik ● Rekam → menu "Rekam siapa?" (klik subjek = langsung mulai, seperti item menu
 * Blender) → hitung mundur → mainkan subjek dengan kontrol Playtest → F9 selesai → take terpasang di frame mulai.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { RigmoSession, SceneRecFootStart, SceneRecHorseStart, SceneRecOptions, SceneRecSubject } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { BlenderPropRow, BlenderScrub, BlenderSelect, Segmented } from './BlenderWidgets';
import { MenuItem, MenuLabel, MenuSep, Popup } from './Popup';
import { IconDrone, IconHorse, IconHuman, IconTrain } from './BlenderIcons';

const KIND_ICON = { camera: IconDrone, actor: IconHuman, horse: IconHorse, train: IconTrain } as const;
const KIND_GROUP: Array<{ kind: SceneRecSubject['kind']; label: string }> = [
  { kind: 'camera', label: 'Drone Cameras' },
  { kind: 'actor', label: 'Characters' },
  { kind: 'horse', label: 'Horses' },
  { kind: 'train', label: 'Vehicles' },
];

/** Hitung mundur, mulai dari mana, dan berhenti di mana. Sama untuk merekam gerak dan menerbangkan drone. */
export function TimingRows({ session }: { session: RigmoSession }) {
  const o = session.sceneRecOpts;
  const set = (p: Partial<SceneRecOptions>) => session.setSceneRecOpts(p);
  const presetCountdown = [0, 3, 5, 10].includes(o.countdownSec) ? String(o.countdownSec) : '';
  return (
    <>
      <BlenderPropRow label="Countdown" alignTop>
        <div className="flex flex-col gap-[4px]">
          <Segmented
            items={[
              { id: '0', label: '0', title: 'Start right away (no countdown)' },
              { id: '3', label: '3 s' },
              { id: '5', label: '5 s' },
              { id: '10', label: '10 s' },
            ]}
            value={presetCountdown as '0'}
            onChange={(v) => set({ countdownSec: Number(v) })}
          />
          <BlenderScrub
            label="Seconds"
            title="Countdown before recording starts (0 to 30 seconds)"
            value={o.countdownSec}
            min={0}
            max={30}
            step={1}
            digits={0}
            unit=" s"
            resetTo={5}
            onChange={(v) => set({ countdownSec: v })}
          />
        </div>
      </BlenderPropRow>
      <BlenderPropRow label="Start From">
        <Segmented
          items={[
            { id: 'playhead', label: 'Playhead' },
            { id: 'shotStart', label: 'Shot Start' },
          ]}
          value={o.startFrom}
          onChange={(v) => set({ startFrom: v })}
        />
      </BlenderPropRow>
      <BlenderPropRow label="Stop">
        <BlenderSelect
          value={o.autoStop}
          items={[
            { id: 'none', label: 'Manual (F9)', title: 'Record until you press F9' },
            { id: 'shotEnd', label: 'Shot End', title: 'Stop automatically at the end of the active shot' },
            { id: 'workEnd', label: 'Work Area End', title: 'Stop automatically at the end of the timeline work area' },
          ]}
          onChange={(v) => set({ autoStop: v })}
        />
      </BlenderPropRow>
    </>
  );
}

function OptionsPanel({ session }: { session: RigmoSession }) {
  const o = session.sceneRecOpts;
  const set = (p: Partial<SceneRecOptions>) => session.setSceneRecOpts(p);
  return (
    <div className="flex w-[318px] flex-col gap-[4px] p-[10px]">
      <div className="mb-[2px] text-[11px] text-[#E6E6E6]">Record in Scene</div>
      <TimingRows session={session} />
      <BlenderPropRow label="Camera">
        <Segmented
          items={[
            { id: 'follow', label: 'Follow Subject', title: 'Third-person camera behind the subject (as in Playtest)' },
            { id: 'shot', label: 'Shot Camera', title: 'View of the active shot camera; WASD stays relative to the back of the subject' },
          ]}
          value={o.camera}
          onChange={(v) => set({ camera: v })}
        />
      </BlenderPropRow>
      <BlenderPropRow label="Other Cast">
        <Segmented
          items={[
            { id: 'play', label: 'Play Along' },
            { id: 'hide', label: 'Hide' },
          ]}
          value={o.others}
          onChange={(v) => set({ others: v })}
        />
      </BlenderPropRow>
      <BlenderPropRow label="Afterwards">
        <BlenderSelect
          value={o.after}
          items={[
            {
              id: 'hold',
              label: 'Hold Last Pose',
              title: 'The subject stays at the last recorded position and pose. The train keeps its final speed (or stands still if you recorded a stop).',
            },
            { id: 'return', label: 'Return to Previous Motion', title: 'Blend back to the previous motion (procedural or an older take)' },
          ]}
          onChange={(v) => set({ after: v })}
        />
      </BlenderPropRow>
      <BlenderPropRow label="Blend">
        <BlenderScrub
          label=""
          title="Length of the blend in and out (frames)"
          value={o.blend}
          min={0}
          max={24}
          step={1}
          digits={0}
          unit=" f"
          resetTo={8}
          onChange={(v) => set({ blend: v })}
        />
      </BlenderPropRow>
    </div>
  );
}

/** Baris properti dengan label sempit: 4 tombol enum muat tanpa terpotong di lebar menu rekam. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-[6px]">
      <div className="w-[60px] shrink-0 truncate text-right text-[11px] leading-[20px] text-[#E6E6E6]">{label}</div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/**
 * Keadaan subjek saat rekam dimulai: langsung naik kuda (karakter yang berjalan kaki) dan kecepatan awal
 * jalan kaki / kuda. Kecepatan awal ditahan (tempomat) sampai W / S / Ctrl ditekan.
 */
function StartRows({ session }: { session: RigmoSession }) {
  const o = session.sceneRecOpts;
  const set = (p: Partial<SceneRecOptions>) => session.setSceneRecOpts(p);
  const horses = session.project.aiStage.horses ?? [];
  // kuda pilihan yang tidak ada di scene ini → tampil "Seperti di scene" (pilihan tersimpan antar scene)
  const mount = o.mount === '*' || horses.some((h) => h.id === o.mount) ? o.mount : '';
  return (
    <div className="flex flex-col gap-[4px] px-[8px] pb-[4px] pt-[2px]">
      <Row label="Mount">
        <BlenderSelect
          value={mount}
          disabled={!horses.length}
          title={horses.length ? 'Characters on foot sit in the saddle as soon as recording starts' : 'This scene has no horses yet'}
          items={[
            { id: '', label: 'As in Scene', title: 'Riders keep riding, walkers keep walking' },
            { id: '*', label: 'Nearest Horse', title: 'The riderless horse closest to the character' },
            ...horses.map((h) => ({ id: h.id, label: h.name || h.id, group: 'Horses in Scene' })),
          ]}
          onChange={(v) => set({ mount: v })}
        />
      </Row>
      <Row label="On Foot">
        <Segmented
          items={[
            { id: 'scene', label: 'Scene', title: 'Match the speed of the character at the first frame' },
            { id: 'stop', label: 'Still', title: 'Start standing still' },
            { id: 'walk', label: 'Walk', title: 'Start walking straight ahead' },
            { id: 'run', label: 'Run', title: 'Start running straight ahead' },
          ]}
          value={o.startFoot}
          onChange={(v: SceneRecFootStart) => set({ startFoot: v })}
        />
      </Row>
      <Row label="Horse">
        <BlenderSelect
          value={o.startHorse}
          title="Starting speed of the horse (a horse subject, or a rider)"
          items={[
            { id: 'scene', label: 'Match Scene', title: 'Match the speed of the horse at the first frame' },
            { id: 'stop', label: 'Still', title: 'Start standing still' },
            { id: 'walk', label: 'Walk (2 m/s)', title: 'Start walking straight ahead' },
            { id: 'trot', label: 'Trot (4 m/s)', title: 'Start trotting straight ahead' },
            { id: 'canter', label: 'Canter (9 m/s)', title: 'Start cantering straight ahead' },
            { id: 'gallop', label: 'Gallop (14 m/s)', title: 'Start galloping straight ahead' },
          ]}
          onChange={(v: SceneRecHorseStart) => set({ startHorse: v })}
        />
      </Row>
      <div className="pl-[2px] text-[10.5px] leading-[14px] text-[#9E9E9E]">The starting speed holds until you press W, S or Q.</div>
    </div>
  );
}

function SubjectMenu({ session, stage, onClose }: { session: RigmoSession; stage: RigmoStage; onClose: () => void }) {
  const subjects = session.sceneRecSubjects();
  const pick = session.sceneRecPick;
  const [hover, setHover] = useState<string | null>(null);
  const o = session.sceneRecOpts;
  const start = (id: string | null) => {
    const subj = subjects.find((x) => x.id === id);
    if (subj && stage.beginSceneRecording(subj)) onClose();
  };
  // Enter = mulai subjek yang disorot, panah atas/bawah = pindah sorotan (seperti menu Blender)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === 'Enter') return start(hover ?? pick);
      const ids = subjects.map((x) => x.id);
      const i = Math.max(0, ids.indexOf(hover ?? pick ?? ids[0]));
      const nx = ids[(i + (e.key === 'ArrowDown' ? 1 : ids.length - 1)) % ids.length];
      setHover(null);
      session.setSceneRecPick(nx);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });
  const startFrame = o.startFrom === 'shotStart' ? session.getActiveShotRange().startFrame : session.frame;
  return (
    <div className="flex w-[300px] flex-col p-[4px]" onPointerLeave={() => setHover(null)}>
      <div className="px-[8px] pb-[2px] pt-[3px] text-[11px] text-[#E6E6E6]">Record who?</div>
      <div className="px-[8px] pb-[3px] text-[10.5px] text-[#9E9E9E]">
        f{startFrame} · {o.countdownSec ? `${o.countdownSec} s countdown` : 'no countdown'} ·{' '}
        {o.autoStop === 'none' ? 'stop with F9' : o.autoStop === 'shotEnd' ? 'stops at the end of the shot' : 'stops at the end of the work area'}
      </div>
      {subjects.length === 0 && <div className="px-[8px] py-[4px] text-[11px] text-[#9E9E9E]">Nothing to record yet. Add a person, a horse or a drone camera from the Add menu.</div>}
      {KIND_GROUP.map((g) => {
        const list = subjects.filter((x) => x.kind === g.kind);
        if (!list.length) return null;
        const Ico = KIND_ICON[g.kind];
        return (
          <div key={g.kind}>
            <MenuSep />
            <MenuLabel>{g.label}</MenuLabel>
            {list.map((x) => (
              <div key={x.id} onPointerEnter={() => setHover(x.id)}>
                <MenuItem
                  icon={<Ico width={14} height={14} />}
                  label={x.name}
                  meta={stage.sceneRecMeta(x)}
                  active={(hover ?? pick) === x.id}
                  title={`Record ${x.name} from f${startFrame}`}
                  onClick={() => {
                    session.setSceneRecPick(x.id);
                    start(x.id);
                  }}
                />
              </div>
            ))}
          </div>
        );
      })}
      {subjects.some((x) => x.kind === 'actor' || x.kind === 'horse') && (
        <>
          <MenuSep />
          <MenuLabel>Start of the Recording</MenuLabel>
          <StartRows session={session} />
        </>
      )}
      <MenuSep />
      <div className="px-[8px] pb-[2px] pt-[1px] text-[10.5px] text-[#9E9E9E]">Click = start · Enter / F9 = the highlighted one</div>
    </div>
  );
}

const RecDot = () => <span className="h-[9px] w-[9px] rounded-full bg-current" />;

/** Tombol rekam di bar transport (gaya tombol Auto Keying Blender + chevron popover). */
export function SceneRecButton({ session, stage }: { session: RigmoSession; stage: RigmoStage }) {
  const [optsOpen, setOptsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const rec = session.sceneRec;
  const pickerOpen = session.sceneRecPicker && !rec;

  const close = () => {
    setOptsOpen(false);
    if (session.sceneRecPicker) session.setSceneRecPicker(false);
  };

  const recording = !!rec || session.recordingFlight;
  const on = recording || pickerOpen;
  return (
    <div ref={rootRef} className="relative flex items-center gap-px">
      <button
        type="button"
        data-scene-rec="main"
        onClick={() => {
          if (session.recordingFlight) return void stage.pilot.record();
          if (recording) {
            stage.finishSceneRecording();
            return;
          }
          setOptsOpen(false);
          session.setSceneRecPicker(!session.sceneRecPicker);
        }}
        title={recording ? 'Finish recording (F9)' : 'Record right in the scene: pick a drone, a person or a horse, count down, play it (F9)'}
        className={`flex h-[22px] cursor-pointer items-center gap-[6px] rounded-l-[4px] pl-[8px] pr-[6px] text-[11px] ${on ? 'bg-[#3B3B3B] text-white' : 'text-[#BDBDBD] hover:bg-[#363636] hover:text-white'}`}
      >
        <RecDot />
        {recording ? 'Finish (F9)' : 'Record'}
      </button>
      <button
        type="button"
        data-scene-rec="options"
        disabled={recording}
        onClick={() => {
          if (session.sceneRecPicker) session.setSceneRecPicker(false);
          setOptsOpen((v) => !v);
        }}
        title="Recording options: countdown, start, stop, camera, other cast"
        className={`flex h-[22px] w-[18px] cursor-pointer items-center justify-center rounded-r-[4px] disabled:cursor-default disabled:opacity-40 ${optsOpen || on ? 'bg-[#3B3B3B] text-white' : 'text-[#BDBDBD] enabled:hover:bg-[#363636] enabled:hover:text-white'}`}
      >
        <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
          <path d="M1.2 2.6L4 5.4L6.8 2.6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {(pickerOpen || optsOpen) && (
        <Popup key={pickerOpen ? 'siapa' : 'opsi'} at={rootRef} align="center" gap={6} onClose={close} data-scene-rec-popup="1">
          {pickerOpen ? <SubjectMenu session={session} stage={stage} onClose={() => session.setSceneRecPicker(false)} /> : <OptionsPanel session={session} />}
        </Popup>
      )}
    </div>
  );
}
