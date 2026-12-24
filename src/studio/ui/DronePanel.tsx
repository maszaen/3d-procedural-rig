/** Tab Drone: menerbangkan kamera, rasa terbangnya, bantuan bidik, klip rekamannya, dan alat kendalinya. */
import { DRONE_LIMITS, DRONE_PRESETS, presetOf, type DroneAssist, type DronePresetId, type DroneTune } from '../../sim/drone';
import { takeLast } from '../cameraTake';
import type { ActorTargetBone, RigmoCamera } from '../rigmoFormat';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { FPS } from '../scene';
import { keyLabel } from '../shortcuts';
import { BlenderCheck, BlenderPropRow, BlenderScrub, BlenderSection, BlenderSelect, Btn, Segmented } from './BlenderWidgets';
import { IconDrone } from './BlenderIcons';
import { EyedropperBtn } from './ObjectPick';
import { TimingRows } from './SceneRecControls';

const SLIDERS: Array<{ id: keyof DroneTune; label: string; unit: string; step: number; digits: number; title: string }> = [
  { id: 'power', label: 'Power', unit: '%', step: 0.5, digits: 0, title: 'How hard it accelerates. Low = slow, heavy starts' },
  { id: 'topSpeed', label: 'Top Speed', unit: ' m/s', step: 0.05, digits: 1, title: 'The fastest it flies. Shift goes 1.8 times faster. Scroll over the viewport changes it while you fly' },
  { id: 'brake', label: 'Brake', unit: '%', step: 0.5, digits: 0, title: 'What happens when you let go. Low = glides on, high = stops at once' },
  { id: 'turnSpeed', label: 'Turn Speed', unit: '°/s', step: 0.5, digits: 0, title: 'The fastest it turns left and right' },
  { id: 'turnSmooth', label: 'Turn Smoothness', unit: '%', step: 0.5, digits: 0, title: 'How softly a turn starts and ends' },
  { id: 'gimbalSpeed', label: 'Gimbal Speed', unit: '°/s', step: 0.5, digits: 0, title: 'The fastest the camera tilts up and down' },
  { id: 'gimbalSmooth', label: 'Gimbal Smoothness', unit: '%', step: 0.5, digits: 0, title: 'How softly a tilt starts and ends' },
  { id: 'bank', label: 'Bank', unit: '%', step: 0.5, digits: 0, title: 'How much the picture leans into a turn. 0 = the horizon stays level' },
  { id: 'wind', label: 'Wind', unit: '%', step: 0.5, digits: 0, title: 'Air pushing the drone around. 0 = perfectly still air' },
];
const ASSISTS: Array<{ id: DroneAssist; label: string; about: string }> = [
  { id: 'free', label: 'Free', about: 'You fly and aim. Nothing is automatic.' },
  { id: 'aim', label: 'Aim Lock', about: 'The camera keeps looking at the subject, you only fly. Sideways circles it at the same distance, the mouse moves it inside the frame.' },
  { id: 'follow', label: 'Follow', about: 'Like Aim Lock, and the drone is carried along when the subject moves.' },
  { id: 'orbit', label: 'Orbit', about: 'The drone circles the subject by itself. You set the distance and height.' },
];

export function DronePanel({ session, stage, cam }: { session: RigmoSession; stage: RigmoStage; cam: RigmoCamera }) {
  const { drone } = session, isReal = session.cameras.some((c) => c.id === cam.id);
  if (!cam.drone) {
    return (
      <BlenderSection title="Drone Camera">
        <div className="space-y-[6px] text-[11px] leading-[16px] text-[#A8A8A8]">
          <div>Fly the camera yourself while the film plays. Every flight becomes one clip in the timeline.</div>
          <Btn className="w-full" onClick={() => stage.addDrone()} title="New drone camera at the current view, with a shot that starts at the playhead">Add a Drone Camera</Btn>
          {isReal && <Btn className="w-full" disabled={cam.locked} onClick={() => drone.makeDrone(cam.id)} title="Its keys stay as they are. A flight only takes over the frames you record">Turn “{cam.name}” into a Drone</Btn>}
        </div>
      </BlenderSection>
    );
  }
  const setup = drone.setup(cam), { tune } = setup, flying = drone.flight?.cameraId === cam.id ? drone.flight : null, recording = !!flying && flying.phase !== 'hover', take = drone.current(cam);
  const undo = () => session.pushUndoSnapshot(), assist = ASSISTS.find((a) => a.id === setup.assist) ?? ASSISTS[0], { habits } = drone, pad = stage.pilot.gamepad;
  const who = setup.subject ? `${setup.subject.actorId}|${setup.subject.bone}` : '', cast = [...session.project.aiStage.actors, ...(session.project.aiStage.horses ?? [])];
  const choices = [{ id: '', label: 'Center of View', title: 'Whatever is in the middle of the picture when the assist turns on' }, ...cast.map((a) => ({ id: `${a.id}|chest`, label: a.name || a.id, group: 'In Scene' }))];
  if (who && !choices.some((c) => c.id === who)) choices.push({ id: who, label: session.targetLabel(setup.subject!.actorId, setup.subject!.bone), group: 'Picked' });
  return (
    <div data-drone-panel="1">
      <BlenderSection title="Fly">
        <div className="space-y-[4px]">
          <div className="flex gap-[4px]">
            <Btn className="flex-1" active={!!flying && !recording} disabled={cam.locked || recording} onClick={() => stage.pilot.toggle(cam.id)} title={`Fly without recording, to look around and find the start (${keyLabel('fly')})`}>
              <span className="flex items-center justify-center gap-[6px]"><IconDrone width={13} height={13} />{flying ? 'Land' : 'Fly'} ({keyLabel('fly')})</span>
            </Btn>
            <Btn className="flex-1" active={recording} disabled={cam.locked} onClick={() => stage.pilot.record(cam.id)} title={`Count down, then record the flight while the film plays (${keyLabel('record')})`}>
              <span className="flex items-center justify-center gap-[6px]"><span className="h-[8px] w-[8px] rounded-full bg-[#E5484D]" />{recording ? 'Finish' : 'Record'} ({keyLabel('record')})</span>
            </Btn>
          </div>
          <TimingRows session={session} />
          <BlenderPropRow label="Film Speed">
            <Segmented
              items={[
                { id: '1', label: 'Full', title: 'The film plays at its normal speed while you record' },
                { id: '0.5', label: 'Half', title: 'The film plays at half speed while you record, so tight moves get easier. The result plays at normal speed' },
                { id: '0.25', label: 'Quarter', title: 'The film plays at a quarter of its speed while you record. The result plays at normal speed' },
              ]}
              value={String(habits.rate) as '1'}
              onChange={(v) => drone.setHabits({ rate: Number(v) as 1 })}
            />
          </BlenderPropRow>
        </div>
      </BlenderSection>

      <BlenderSection title="Feel">
        <div className="space-y-[4px]">
          <Segmented
            items={(Object.keys(DRONE_PRESETS) as DronePresetId[]).map((id) => ({ id, label: DRONE_PRESETS[id].label, title: DRONE_PRESETS[id].about }))}
            value={(presetOf(tune) ?? '') as DronePresetId}
            onChange={(id) => { undo(); drone.set(cam.id, { tune: { ...DRONE_PRESETS[id].tune } }); }}
          />
          <div className="h-[2px]" />
          {SLIDERS.map((s) => (
            <BlenderPropRow key={s.id} label={s.label}>
              <BlenderScrub label="" title={s.title} value={tune[s.id]} {...DRONE_LIMITS[s.id]} step={s.step} digits={s.digits} unit={s.unit} resetTo={DRONE_PRESETS.normal.tune[s.id]} disabled={cam.locked} onDragStart={undo} onChange={(v) => drone.tune(cam.id, { [s.id]: v })} />
            </BlenderPropRow>
          ))}
        </div>
      </BlenderSection>

      <BlenderSection title="Assist">
        <div className="space-y-[4px]">
          <Segmented items={ASSISTS.map((a) => ({ id: a.id, label: a.label, title: a.about }))} value={setup.assist} onChange={(id) => { undo(); drone.set(cam.id, { assist: id }); }} />
          <div className="px-[2px] pb-[2px] text-[10.5px] leading-[15px] text-[#9E9E9E]">{assist.about}</div>
          {setup.assist !== 'free' && (
            <BlenderPropRow label="Subject">
              <div className="flex gap-1">
                <div className="min-w-0 flex-1">
                  <BlenderSelect
                    value={who}
                    items={choices}
                    title="What the drone looks at"
                    onChange={(v) => {
                      const cut = v.indexOf('|');
                      undo();
                      drone.set(cam.id, { subject: v ? { actorId: v.slice(0, cut), bone: v.slice(cut + 1) as ActorTargetBone } : null });
                    }}
                  />
                </div>
                <EyedropperBtn active={session.pickMode?.purpose === 'drone'} onClick={() => session.setPickMode(session.pickMode?.purpose === 'drone' ? null : { purpose: 'drone', cameraId: cam.id })} />
              </div>
            </BlenderPropRow>
          )}
          {setup.assist === 'orbit' && (
            <BlenderPropRow label="Orbit Speed">
              <BlenderScrub label="" title="How fast it circles. Below 0 goes the other way, 0 leaves the turning to you" value={setup.orbitSpeed} min={-90} max={90} step={0.25} digits={1} unit="°/s" resetTo={12} onDragStart={undo} onChange={(v) => drone.set(cam.id, { orbitSpeed: v })} />
            </BlenderPropRow>
          )}
          {setup.assist === 'follow' && (
            <BlenderPropRow label="">
              <BlenderCheck label="Turn with the subject" hint="Stay on the same side when the subject turns, for example always behind a truck" checked={setup.turnWith} onChange={(v) => { undo(); drone.set(cam.id, { turnWith: v }); }} />
            </BlenderPropRow>
          )}
          <BlenderPropRow label="">
            <BlenderCheck label="Avoid ground and walls" hint="The drone slides along walls and rises over the ground instead of going through them" checked={setup.avoid} onChange={(v) => { undo(); drone.set(cam.id, { avoid: v }); }} />
          </BlenderPropRow>
        </div>
      </BlenderSection>

      {take && (
        <BlenderSection title={`Clip: ${take.name}`}>
          <div className="space-y-[4px]" data-drone-clip="1">
            <div className="px-[2px] pb-[2px] text-[10.5px] tabular-nums text-[#9E9E9E]">
              f{take.f0} to f{takeLast(take)} · {((takeLast(take) - take.f0 + 1) / FPS).toFixed(1)} s. These change the finished flight, no need to fly it again.
            </div>
            <BlenderPropRow label="Smoothness">
              <BlenderScrub label="" title="Irons out shaky hands. The start and end of the clip stay in place" value={take.smooth} min={0} max={100} step={0.5} digits={0} unit="%" resetTo={20} onDragStart={undo} onChange={(v) => drone.update(cam.id, take.id, { smooth: v })} />
            </BlenderPropRow>
            <BlenderPropRow label="Bank">
              <BlenderScrub label="" title="How much the picture leans into the turns" value={take.bank} min={0} max={100} step={0.5} digits={0} unit="%" resetTo={0} onDragStart={undo} onChange={(v) => drone.update(cam.id, take.id, { bank: v })} />
            </BlenderPropRow>
            <BlenderPropRow label="Wind">
              <BlenderScrub label="" title="Air pushing the drone around" value={take.wind} min={0} max={100} step={0.5} digits={0} unit="%" resetTo={0} onDragStart={undo} onChange={(v) => drone.update(cam.id, take.id, { wind: v })} />
            </BlenderPropRow>
            <BlenderPropRow label="">
              <BlenderCheck label="Aim with the Aim row" hint="Keep the flown path, but take the direction from the Aim keys in the timeline" checked={!!take.aimByKeys} onChange={(v) => { undo(); drone.update(cam.id, take.id, { aimByKeys: v || undefined }); }} />
            </BlenderPropRow>
            <div className="flex gap-[4px] pt-[2px]">
              <Btn className="flex-1" onClick={() => drone.toKeys(cam.id, take.id)} title="Turn the flight into Position and Aim keys, so you can shape it in the Graph Editor. Wind is left out">Convert to Keyframes</Btn>
              <Btn onClick={() => drone.remove(cam.id, take.id)} title="Delete this flight">Delete</Btn>
            </div>
          </div>
        </BlenderSection>
      )}

      <BlenderSection title="Controls" defaultOpen={false}>
        <div className="space-y-[4px]">
          <BlenderPropRow label="Mouse">
            <BlenderScrub label="" title="How far the camera turns for the same mouse movement" value={habits.mouse} min={0.1} max={4} step={0.01} digits={2} unit="×" resetTo={1} onChange={(v) => drone.setHabits({ mouse: v })} />
          </BlenderPropRow>
          <BlenderPropRow label="">
            <BlenderCheck label="Invert up and down" checked={habits.invert} onChange={(v) => drone.setHabits({ invert: v })} />
          </BlenderPropRow>
          <BlenderPropRow label="Controller">
            <div className="truncate text-[11px] leading-[20px] text-[#BDBDBD]" title={pad?.id}>{pad ? pad.id.replace(/\s*\(.*/, '') : 'None. Plug it in, press a button'}</div>
          </BlenderPropRow>
          <BlenderPropRow label="Sticks">
            <Segmented
              items={[
                { id: 'game', label: 'Game', title: 'Left stick moves, right stick looks. Triggers go up and down' },
                { id: 'drone', label: 'Drone', title: 'As on a real drone (Mode 2): left stick climbs and turns, right stick moves. Triggers tilt the camera' },
              ]}
              value={habits.stick}
              onChange={(v) => drone.setHabits({ stick: v })}
            />
          </BlenderPropRow>
          <div className="px-[2px] pt-[2px] text-[10.5px] leading-[15px] text-[#9E9E9E]">
            A or ✕ records, B or ○ lands, X or □ locks the aim, Y or △ changes the feel. Hold the right bumper to go faster, the left one for fine moves. D-pad up and down sets the top speed.
          </div>
        </div>
      </BlenderSection>
      <div className="px-[10px] pt-[8px]">
        <Btn variant="ghost" onClick={() => drone.makeDrone(cam.id, false)} disabled={!!flying} title="Back to a normal camera. Its flights and keys stay">Turn into a Normal Camera</Btn>
      </div>
    </div>
  );
}
