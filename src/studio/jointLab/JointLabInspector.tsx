/**
 * JointLabInspector.tsx — Outliner 36 Case + Properties Editor bergaya autentik Blender 4.2.
 * Seragam penuh dengan `RightInspector`: Outliner filter dropdown (tanpa deretan chip emoji)
 * + vertical semantic tab rail (`Review`, `Camera & Overlays`, `Telemetry`) + native `BlenderWidgets`.
 */
import { useState, useSyncExternalStore } from 'react';
import type { Terrain } from '../../sim/terrain';
import {
  IconCamera,
  IconObjectTransform,
  IconOutliner,
  IconScene,
  IconSearch,
} from '../ui/BlenderIcons';
import {
  BlenderCheck,
  BlenderPropRow,
  BlenderScrub,
  BlenderSection,
} from '../ui/BlenderWidgets';
import {
  type CaseCategory,
  type JointLabStore,
  type ReviewStatus,
} from './jointLabCases';

interface Props {
  store: JointLabStore;
  terrain: Terrain;
  widthPx: number;
}

type FilterId = 'all' | CaseCategory;
type JointLabTab = 'review' | 'display' | 'telemetry';

export function JointLabInspector({ store, terrain, widthPx }: Props) {
  useSyncExternalStore(store.subscribe, () => store.getSnapshotKey());

  const [filter, setFilter] = useState<FilterId>('all');
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<JointLabTab>('review');

  const specs = store.allSpecs;
  const q = query.trim().toLowerCase();
  const filtered = specs.filter((s) => {
    if (filter !== 'all' && s.category !== filter) return false;
    if (!q) return true;
    return (
      s.code.toLowerCase().includes(q) ||
      s.title.toLowerCase().includes(q) ||
      s.obstacleLabel.toLowerCase().includes(q)
    );
  });

  const curSpec = store.currentSpec;
  const curReview = store.getCaseReview(curSpec.id);
  const tel = store.getLiveTelemetry();

  let okCount = 0;
  let fixCount = 0;
  for (const s of specs) {
    const st = store.getCaseReview(s.id).status;
    if (st === 'good') okCount++;
    else if (st === 'needs_fix') fixCount++;
  }

  return (
    <aside
      style={{ width: `${widthPx}px` }}
      className="flex h-full shrink-0 select-none flex-col bg-[#303030] text-[#E6E6E6]"
    >
      {/* ═══════════════════════ 1. BLENDER OUTLINER: 36 TEST CASES ═══════════════════════ */}
      <div className="flex h-[275px] shrink-0 flex-col border-b-[3px] border-[#161616] bg-[#282828]">
        {/* Header Outliner: Category Dropdown + Search */}
        <div className="flex h-[28px] shrink-0 items-center gap-1.5 border-b border-[#1A1A1A] bg-[#2D2D2D] px-2 text-[11.5px]">
          <span className="flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-[3px] bg-[#3D3D3D] text-[#D9D9D9]">
            <IconOutliner width={13} height={13} />
          </span>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as FilterId)}
            aria-label="Filter Category"
            className="h-[20px] min-w-0 flex-1 cursor-pointer truncate rounded-[3px] bg-[#1D1D1D] px-1.5 text-[11px] text-[#E6E6E6] outline-none focus:ring-1 focus:ring-[#4772B3]"
          >
            <option value="all" className="bg-[#242424]">All Cases ({specs.length})</option>
            <option value="horse_mount" className="bg-[#242424]">Horse Mount / Dismount (7)</option>
            <option value="horse_action" className="bg-[#242424]">Horse Action &amp; Ragdoll (3)</option>
            <option value="ragdoll_revive" className="bg-[#242424]">Human Ragdoll &amp; Revive (2)</option>
            <option value="flat" className="bg-[#242424]">Flat Locomotion (3)</option>
            <option value="terraces" className="bg-[#242424]">Terraces (4)</option>
            <option value="curbs" className="bg-[#242424]">Platforms / Curbs (4)</option>
            <option value="stairs" className="bg-[#242424]">Stairs (4)</option>
            <option value="prosotan" className="bg-[#242424]">Slides / Ramps (4)</option>
            <option value="special" className="bg-[#242424]">Jump &amp; Bridge (5)</option>
          </select>
          <span className="shrink-0 font-mono text-[10px] text-[#9E9E9E]">
            {okCount}/{specs.length}
          </span>
        </div>

        {/* Search bar tipis */}
        <div className="border-b border-[#1D1D1D] bg-[#262626] px-2 py-1">
          <div className="relative flex items-center">
            <IconSearch width={11} height={11} className="pointer-events-none absolute left-2 text-[#8E8E8E]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter cases..."
              className="h-[20px] w-full rounded-[3px] bg-[#1D1D1D] pl-6 pr-2 text-[11px] text-[#E6E6E6] placeholder-[#7A7A7A] outline-none focus:ring-1 focus:ring-[#4772B3]"
            />
          </div>
        </div>

        {/* Daftar Case bergaya Outliner Blender (alternating row `#262626` / `#292929`) */}
        <div className="flex-1 overflow-y-auto text-[11.5px]">
          {filtered.map((sp, idx) => {
            const active = store.selectedCaseId === sp.id;
            const rev = store.getCaseReview(sp.id);
            return (
              <div
                key={sp.id}
                onClick={() => store.selectCase(sp.id, terrain)}
                className={`flex h-[22px] cursor-pointer items-center justify-between gap-2 px-2.5 ${
                  active
                    ? 'bg-[#334D80] text-white'
                    : idx % 2 === 0
                      ? 'bg-[#262626] text-[#CCCCCC] hover:bg-[#313131]'
                      : 'bg-[#292929] text-[#CCCCCC] hover:bg-[#313131]'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-1.5">
                  <span className="w-[34px] shrink-0 font-mono text-[10px] text-[#9E9E9E]">
                    {sp.code}
                  </span>
                  <span className="truncate">{sp.title}</span>
                </div>
                {rev.status !== 'unreviewed' && (
                  <span
                    className={`shrink-0 rounded-[2px] px-1 font-mono text-[9.5px] ${
                      rev.status === 'good'
                        ? 'bg-[#2E4E3A] text-[#A7F3D0]'
                        : 'bg-[#5A2B2B] text-[#FECACA]'
                    }`}
                  >
                    {rev.status === 'good' ? 'OK' : 'FIX'}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ═══════════════════════ 2. BLENDER PROPERTIES EDITOR (BOTTOM) ═══════════════════════ */}
      <div className="flex min-h-0 flex-1">
        <nav
          aria-label="Motion Lab Properties Tabs"
          className="flex w-[32px] shrink-0 flex-col items-center gap-0.5 border-r border-[#1A1A1A] bg-[#222222] py-1.5"
        >
          {(
            [
              { id: 'review', title: 'Case Review & Notes', Icon: IconScene, color: 'text-[#D9D9D9]' },
              { id: 'display', title: 'Camera Distance & Joint Overlays', Icon: IconCamera, color: 'text-[#57B87B]' },
              { id: 'telemetry', title: 'Live Joint Angles Telemetry', Icon: IconObjectTransform, color: 'text-[#E48A3C]' },
            ] as const
          ).map(({ id, title, Icon, color }) => {
            const on = tab === id;
            return (
              <button
                key={id}
                type="button"
                title={title}
                onClick={() => setTab(id)}
                className={`relative flex h-[28px] w-[26px] cursor-pointer items-center justify-center rounded-[3px] transition-colors ${
                  on ? 'bg-[#303030]' : 'opacity-70 hover:bg-[#2B2B2B] hover:opacity-100'
                } ${color}`}
              >
                {on && <span className="absolute inset-y-1 left-0 w-[2px] rounded-r bg-[#4772B3]" />}
                <Icon width={14} height={14} />
              </button>
            );
          })}
        </nav>

        <div className="flex-1 overflow-y-auto bg-[#303030] pb-3">
          {/* Breadcrumb Case Aktif */}
          <div className="flex h-[26px] items-center justify-between border-b border-[#222222] bg-[#2A2A2A] px-2.5 text-[11px]">
            <span className="truncate font-medium text-[#EAEAEA]">
              {curSpec.code} · {curSpec.title}
            </span>
            <span className="ml-2 shrink-0 font-mono text-[10px] text-[#9E9E9E]">
              {store.currentTimeSec.toFixed(2)}s
            </span>
          </div>

          {/* TAB 1: REVIEW & NOTES */}
          {tab === 'review' && (
            <div>
              <BlenderSection title="Case Info">
                <p className="text-[11px] leading-snug text-[#BDBDBD]">{curSpec.description}</p>
                <div className="flex items-center justify-between pt-1 font-mono text-[10px] text-[#9E9E9E]">
                  <span>Gait: {curSpec.gaitType.toUpperCase()}</span>
                  <span>
                    OK: {okCount} · Fix: {fixCount}
                  </span>
                </div>
              </BlenderSection>

              <BlenderSection title="Review Status">
                <div className="grid grid-cols-3 gap-[1px] overflow-hidden rounded-[3px] bg-[#262626]">
                  {(
                    [
                      { id: 'unreviewed', label: 'Unchecked' },
                      { id: 'needs_fix', label: 'Needs Fix' },
                      { id: 'good', label: 'Approved' },
                    ] as Array<{ id: ReviewStatus; label: string }>
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => store.setReviewStatus(curSpec.id, st.id)}
                      className={`h-[22px] cursor-pointer text-[11px] ${
                        curReview.status === st.id
                          ? 'bg-[#4772B3] font-medium text-white'
                          : 'bg-[#545454] text-[#E0E0E0] hover:bg-[#656565]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={3}
                  value={curReview.note}
                  onChange={(e) => store.setReviewNote(curSpec.id, e.target.value)}
                  placeholder={`Review notes for ${curSpec.code}...`}
                  className="mt-1.5 w-full resize-y rounded-[3px] bg-[#222222] p-2 text-[11px] text-[#EAEAEA] placeholder-[#7A7A7A] outline-none focus:ring-1 focus:ring-[#4772B3]"
                />
              </BlenderSection>
            </div>
          )}

          {/* TAB 2: CAMERA DISTANCE & JOINT OVERLAYS (Preset sudut kamera ada di Viewport Header dropdown) */}
          {tab === 'display' && (
            <div>
              {store.cameraMode !== 'free' && (
                <BlenderSection title="Follow Camera">
                  <BlenderPropRow label="Distance">
                    <BlenderScrub
                      label=""
                      value={store.cameraDist}
                      min={1.6}
                      max={8.5}
                      step={0.1}
                      digits={1}
                      unit=" m"
                      onChange={(v) => store.setCameraDist(v)}
                    />
                  </BlenderPropRow>
                </BlenderSection>
              )}

              <BlenderSection title="3D Joint Indicators">
                <div className="space-y-1">
                  {(
                    [
                      { key: 'showJointDots', label: 'Joint Dots (15 Points)' },
                      { key: 'showDirectionArrows', label: 'Knee / Elbow Bend Arrows' },
                      { key: 'showMotionTrails', label: 'Limb Swing Trails' },
                      { key: 'showFootTargets', label: 'Foot Stance & Step Rings' },
                    ] as const
                  ).map((item) => (
                    <BlenderPropRow key={item.key} label="">
                      <BlenderCheck
                        label={item.label}
                        checked={store.indicators[item.key]}
                        onChange={(v) => store.setIndicators({ [item.key]: v })}
                      />
                    </BlenderPropRow>
                  ))}
                </div>
              </BlenderSection>
            </div>
          )}

          {/* TAB 3: LIVE JOINT TELEMETRY */}
          {tab === 'telemetry' && (
            <div>
              <BlenderSection title="Locomotion State">
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-[3px] bg-[#242424] px-2.5 py-2 font-mono text-[10.5px]">
                  <div className="flex justify-between">
                    <span className="text-[#8E8E8E]">Gait</span>
                    <span className="text-[#EAEAEA]">{tel.gaitLabel}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8E8E8E]">Speed</span>
                    <span className="text-[#EAEAEA]">{tel.speed} m/s</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8E8E8E]">Ground Y</span>
                    <span className="text-[#EAEAEA]">+{tel.groundY.toFixed(2)}m</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8E8E8E]">Pitch</span>
                    <span className="text-[#EAEAEA]">{tel.torsoPitchDeg}°</span>
                  </div>
                  <div className="col-span-2 flex justify-between border-t border-[#303030] pt-1">
                    <span className="text-[#8E8E8E]">Roll / Twist</span>
                    <span className="text-[#EAEAEA]">
                      {tel.torsoRollDeg}° / {tel.torsoTwistDeg}°
                    </span>
                  </div>
                </div>
              </BlenderSection>

              <BlenderSection title="Joint Angles & Contact">
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-[3px] bg-[#242424] px-2.5 py-2 font-mono text-[10.5px]">
                  <div className="flex justify-between">
                    <span className="text-[#8E8E8E]">Knee L</span>
                    <span className="text-[#EAEAEA]">{tel.kneeLDeg}°</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8E8E8E]">Knee R</span>
                    <span className="text-[#EAEAEA]">{tel.kneeRDeg}°</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8E8E8E]">Elbow L</span>
                    <span className="text-[#EAEAEA]">{tel.elbowLDeg}°</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8E8E8E]">Elbow R</span>
                    <span className="text-[#EAEAEA]">{tel.elbowRDeg}°</span>
                  </div>
                  <div className="flex justify-between border-t border-[#303030] pt-1">
                    <span className="text-[#8E8E8E]">Foot L</span>
                    <span className={tel.leftStance ? 'text-[#EAEAEA]' : 'text-[#7A7A7A]'}>
                      {tel.leftStance ? 'STANCE' : 'SWING'}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#303030] pt-1">
                    <span className="text-[#8E8E8E]">Foot R</span>
                    <span className={tel.rightStance ? 'text-[#EAEAEA]' : 'text-[#7A7A7A]'}>
                      {tel.rightStance ? 'STANCE' : 'SWING'}
                    </span>
                  </div>
                </div>
              </BlenderSection>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
