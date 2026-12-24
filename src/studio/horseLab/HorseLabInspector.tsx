/**
 * HorseLabInspector.tsx — Panel Kustomisasi Kuda 3D bergaya autentik Blender 4.2.
 *   • Tab 1 (Coat & Hair): 14 Coat polos & bercorak + Mane, Tail & Hair Color
 *   • Tab 2 (Saddle & Tack): Saddle, Horn, Stirrups, Blanket, Bridle, Saddlebags, Bedroll, Breastcollar & Lantern
 *   • Tab 3 (Pose & Joints): Preset Pose & Articulation Scrubbers
 *   • Tab 4 (Display): Turntable, Cowboy Scale, Rig Joint Dots & Idle Breathing
 */
import { useState, useSyncExternalStore } from 'react';
import {
  HORSE_COATS,
  HORSE_HAIR_COLORS,
  type HorseBedrollStyle,
  type HorseBlanketStyle,
  type HorseBridleStyle,
  type HorseCoatId,
  type HorseHairColorId,
  type HorseHornStyle,
  type HorseManeStyle,
  type HorsePresetPoseId,
  type HorseSaddleStyle,
  type HorseSaddlebagStyle,
  type HorseStirrupStyle,
  type HorseTailStyle,
} from '../../sim/horseModel';
import {
  IconActor,
  IconCamera,
  IconCurve,
  IconObjectTransform,
  IconOutliner,
} from '../ui/BlenderIcons';
import {
  BlenderCheck,
  BlenderPropRow,
  BlenderScrub,
  BlenderSection,
  BlenderSelect,
} from '../ui/BlenderWidgets';
import type { HorseLabStore } from './horseLabStage3D';

type HorseLabTab = 'coat' | 'tack' | 'pose' | 'display';

interface Props {
  store: HorseLabStore;
  widthPx: number;
}

export function HorseLabInspector({ store, widthPx }: Props) {
  useSyncExternalStore(store.subscribe, () => store.getSnapshotKey());
  const [tab, setTab] = useState<HorseLabTab>('coat');

  const classicCoats = Object.values(HORSE_COATS).filter((c) => c.group === 'classic');
  const patternedCoats = Object.values(HORSE_COATS).filter((c) => c.group === 'patterned');
  const hasSaddle = store.tack.saddleStyle !== 'none';

  return (
    <aside
      style={{ width: `${widthPx}px` }}
      className="flex h-full shrink-0 select-none flex-col bg-[#303030] text-[#E6E6E6]"
    >
      {/* 1. HEADER COMPACT */}
      <div className="flex h-[28px] shrink-0 items-center justify-between border-b border-[#161616] bg-[#2D2D2D] px-2.5 text-[11.5px]">
        <div className="flex items-center gap-1.5">
          <span className="flex h-[20px] w-[20px] items-center justify-center rounded-[3px] bg-[#3D3D3D] text-[#E48A3C]">
            <IconOutliner width={13} height={13} />
          </span>
          <span className="font-medium text-[#EAEAEA]">Horse Model Lab</span>
        </div>
        <span className="font-mono text-[10px] text-[#9E9E9E]">19 Joints</span>
      </div>

      {/* 2. BLENDER PROPERTIES EDITOR + LEFT SEMANTIC TAB RAIL */}
      <div className="flex min-h-0 flex-1">
        <nav
          aria-label="Horse Lab Tabs"
          className="flex w-[32px] shrink-0 flex-col items-end gap-[2px] bg-[#1D1D1D] py-[6px] pl-[4px]"
        >
          {(
            [
              { id: 'coat', title: 'Coat, Mane & Tail', Icon: IconActor, color: 'text-[#E48A3C]' },
              { id: 'tack', title: 'Saddle, Bridle & Gear', Icon: IconObjectTransform, color: 'text-[#57B87B]' },
              { id: 'pose', title: 'Pose Presets & Joint Articulation', Icon: IconCurve, color: 'text-[#5A8CE6]' },
              { id: 'display', title: 'Turnaround & Viewport Overlays', Icon: IconCamera, color: 'text-[#D9D9D9]' },
            ] as const
          ).map(({ id, title, Icon, color }) => {
            const on = tab === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                title={title}
                onClick={() => setTab(id)}
                className={`flex h-[26px] w-[28px] shrink-0 cursor-pointer items-center justify-center rounded-l-[4px] ${color} ${
                  on ? 'bg-[#303030] opacity-100' : 'opacity-70 hover:bg-[#2A2A2A] hover:opacity-100'
                }`}
              >
                <Icon width={14} height={14} />
              </button>
            );
          })}
        </nav>

        <div className="flex-1 overflow-y-auto bg-[#303030] pb-3">
          {/* TAB 1: COAT & HAIR (MANE / TAIL / COLOR) */}
          {tab === 'coat' && (
            <div>
              <BlenderSection title="Horse Coat">
                <BlenderPropRow label="Coat">
                  <BlenderSelect
                    value={store.coatId}
                    onChange={(v) => store.setCoat(v as HorseCoatId)}
                    items={[
                      ...classicCoats.map((ct) => ({ id: ct.id, label: ct.label, group: 'Classic & Dun Coats' })),
                      ...patternedCoats.map((ct) => ({ id: ct.id, label: ct.label, group: 'Patterned, Pinto & Spotted' })),
                    ]}
                  />
                </BlenderPropRow>
              </BlenderSection>

              <BlenderSection title="Mane & Tail">
                <BlenderPropRow label="Mane Style">
                  <BlenderSelect
                    value={store.hair.maneStyle}
                    onChange={(v) => store.patchHair({ maneStyle: v as HorseManeStyle })}
                    items={[
                      { id: 'flowing', label: 'Natural Flowing' },
                      { id: 'long', label: 'Long Mustang' },
                      { id: 'short', label: 'Short Trimmed' },
                      { id: 'braided', label: 'Braided Knots' },
                      { id: 'mohawk', label: 'Roached Mohawk' },
                    ]}
                  />
                </BlenderPropRow>

                <BlenderPropRow label="Tail Style">
                  <BlenderSelect
                    value={store.hair.tailStyle}
                    onChange={(v) => store.patchHair({ tailStyle: v as HorseTailStyle })}
                    items={[
                      { id: 'natural', label: 'Natural Full' },
                      { id: 'long', label: 'Long Sweeping' },
                      { id: 'short', label: 'Short Working' },
                      { id: 'braided', label: 'Braided Tie' },
                      { id: 'wild', label: 'Wild Tousled' },
                    ]}
                  />
                </BlenderPropRow>

                <BlenderPropRow label="Hair Color">
                  <BlenderSelect
                    value={store.hair.hairColor}
                    onChange={(v) => store.patchHair({ hairColor: v as HorseHairColorId })}
                    items={(Object.keys(HORSE_HAIR_COLORS) as HorseHairColorId[]).map((cid) => ({
                      id: cid,
                      label: HORSE_HAIR_COLORS[cid].label,
                    }))}
                  />
                </BlenderPropRow>
              </BlenderSection>
            </div>
          )}

          {/* TAB 2: SADDLE, HORN, STIRRUPS, BLANKET, BRIDLE, BAGS & BEDROLL */}
          {tab === 'tack' && (
            <div>
              <BlenderSection title="Tack Loadout">
                <div className="grid grid-cols-5 gap-[1px] overflow-hidden rounded-[3px] bg-[#262626]">
                  {(
                    [
                      { id: 'frontier', label: 'Frontier' },
                      { id: 'vaquero', label: 'Vaquero' },
                      { id: 'cavalry', label: 'Cavalry' },
                      { id: 'outlaw', label: 'Outlaw' },
                      { id: 'bareback', label: 'None' },
                    ] as const
                  ).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => store.applyTackBundle(b.id)}
                      className="h-[21px] cursor-pointer bg-[#545454] text-[10px] text-[#E6E6E6] hover:bg-[#656565]"
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </BlenderSection>

              <BlenderSection title="Saddle & Riding Gear">
                <BlenderPropRow label="Saddle">
                  <BlenderSelect
                    value={store.tack.saddleStyle}
                    onChange={(v) => store.patchTack({ saddleStyle: v as HorseSaddleStyle })}
                    items={[
                      { id: 'none', label: 'None (Bareback)' },
                      { id: 'frontier', label: 'Western Frontier' },
                      { id: 'vaquero', label: 'Ornate Vaquero (Silver)' },
                      { id: 'cavalry', label: 'McClellan Cavalry' },
                      { id: 'rancher', label: 'Heavy Roping Rancher' },
                      { id: 'outlaw', label: 'Dark Outlaw (Studded)' },
                    ]}
                  />
                </BlenderPropRow>

                <BlenderPropRow label="Saddle Horn">
                  <BlenderSelect
                    value={store.tack.hornStyle}
                    disabled={!hasSaddle}
                    onChange={(v) => store.patchTack({ hornStyle: v as HorseHornStyle })}
                    items={[
                      { id: 'none', label: 'None (Hornless)' },
                      { id: 'classic', label: 'Classic Leather' },
                      { id: 'brass', label: 'Polished Brass' },
                      { id: 'silver', label: 'Engraved Silver' },
                      { id: 'roping', label: 'Rawhide Roping' },
                    ]}
                  />
                </BlenderPropRow>

                <BlenderPropRow label="Stirrups">
                  <BlenderSelect
                    value={store.tack.stirrupStyle}
                    disabled={!hasSaddle}
                    onChange={(v) => store.patchTack({ stirrupStyle: v as HorseStirrupStyle })}
                    items={[
                      { id: 'none', label: 'None' },
                      { id: 'brass', label: 'Polished Brass' },
                      { id: 'wood', label: 'Bent Wood Western' },
                      { id: 'iron', label: 'Forged Dark Iron' },
                      { id: 'hooded', label: 'Hooded Tapadero' },
                    ]}
                  />
                </BlenderPropRow>

                <BlenderPropRow label="Blanket">
                  <BlenderSelect
                    value={store.tack.blanketStyle}
                    onChange={(v) => store.patchTack({ blanketStyle: v as HorseBlanketStyle })}
                    items={[
                      { id: 'none', label: 'None' },
                      { id: 'navajo_red', label: 'Navajo Crimson Diamond' },
                      { id: 'turquoise_stripe', label: 'Turquoise Stripe' },
                      { id: 'ochre_sun', label: 'Desert Ochre Geometric' },
                      { id: 'cavalry_blue', label: 'Cavalry Navy Wool' },
                      { id: 'sheepskin', label: 'Sheepskin Fleece' },
                    ]}
                  />
                </BlenderPropRow>
              </BlenderSection>

              <BlenderSection title="Bridle, Bags & Camp Gear">
                <BlenderPropRow label="Bridle">
                  <BlenderSelect
                    value={store.tack.bridleStyle}
                    onChange={(v) => store.patchTack({ bridleStyle: v as HorseBridleStyle })}
                    items={[
                      { id: 'none', label: 'None' },
                      { id: 'classic', label: 'Classic Leather' },
                      { id: 'silver', label: 'Silver Concho Show' },
                      { id: 'rope_halter', label: 'Hemp Rope Halter' },
                      { id: 'cavalry', label: 'Brass Cavalry Bridle' },
                    ]}
                  />
                </BlenderPropRow>

                <BlenderPropRow label="Saddlebags">
                  <BlenderSelect
                    value={store.tack.saddlebagStyle}
                    onChange={(v) => store.patchTack({ saddlebagStyle: v as HorseSaddlebagStyle })}
                    items={[
                      { id: 'none', label: 'None' },
                      { id: 'leather', label: 'Classic Leather' },
                      { id: 'studded', label: 'Studded Outlaw' },
                      { id: 'canvas', label: 'Tan Canvas' },
                      { id: 'collector', label: 'Collector + Map Tube' },
                    ]}
                  />
                </BlenderPropRow>

                <BlenderPropRow label="Bedroll">
                  <BlenderSelect
                    value={store.tack.bedrollStyle}
                    onChange={(v) => store.patchTack({ bedrollStyle: v as HorseBedrollStyle })}
                    items={[
                      { id: 'none', label: 'None' },
                      { id: 'canvas', label: 'Tan Canvas Roll' },
                      { id: 'plaid_red', label: 'Red Wool Plaid' },
                      { id: 'oilskin', label: 'Dark Oilskin Slicker' },
                      { id: 'pelt', label: 'Frontier Fur Pelt' },
                    ]}
                  />
                </BlenderPropRow>

                <BlenderPropRow label="">
                  <BlenderCheck
                    label="Breastcollar"
                    checked={store.tack.breastcollar}
                    onChange={(v) => store.patchTack({ breastcollar: v })}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="">
                  <BlenderCheck
                    label="Side Lantern"
                    checked={store.tack.lantern}
                    onChange={(v) => store.patchTack({ lantern: v })}
                  />
                </BlenderPropRow>
              </BlenderSection>
            </div>
          )}

          {/* TAB 3: POSE & JOINT ARTICULATION */}
          {tab === 'pose' && (
            <div>
              <BlenderSection title="Reference Pose">
                <BlenderPropRow label="Preset">
                  <BlenderSelect
                    value={store.presetPose}
                    onChange={(v) => store.applyPresetPose(v as HorsePresetPoseId)}
                    items={[
                      { id: 'stand', label: 'Stand (Turnaround)' },
                      { id: 'graze', label: 'Grazing' },
                      { id: 'trotPose', label: 'Trot Pose' },
                      { id: 'gallopPose', label: 'Gallop Pose' },
                      { id: 'alert', label: 'Alert' },
                    ]}
                  />
                </BlenderPropRow>
              </BlenderSection>

              <BlenderSection title="Joint Articulation">
                {(
                  [
                    { label: 'Neck Pitch', key: 'neckPitch', min: 10, max: 132 },
                    { label: 'Neck Yaw', key: 'neckYaw', min: -42, max: 42 },
                    { label: 'Head Pitch', key: 'headPitch', min: -45, max: 35 },
                    { label: 'Ear Perk', key: 'earPerk', min: -25, max: 25 },
                    { label: 'Tail Lift', key: 'tailLift', min: -10, max: 55 },
                    { label: 'Tail Swish', key: 'tailSwish', min: -35, max: 35 },
                  ] as const
                ).map((sl) => (
                  <BlenderPropRow key={sl.key} label={sl.label}>
                    <BlenderScrub
                      label=""
                      value={store.pose[sl.key]}
                      min={sl.min}
                      max={sl.max}
                      step={0.1}
                      digits={1}
                      unit="°"
                      onChange={(v) => store.patchPose({ [sl.key]: v })}
                    />
                  </BlenderPropRow>
                ))}
              </BlenderSection>
            </div>
          )}

          {/* TAB 4: DISPLAY & TURNTABLE */}
          {tab === 'display' && (
            <div>
              <BlenderSection title="Viewport Overlays">
                <BlenderPropRow label="">
                  <BlenderCheck
                    label="Auto-Turntable 360°"
                    checked={store.turntable}
                    onChange={(v) => store.setTurntable(v)}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="">
                  <BlenderCheck
                    label="Cowboy Scale Reference"
                    checked={store.showCowboyScale}
                    onChange={(v) => store.setShowCowboyScale(v)}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="">
                  <BlenderCheck
                    label="Rig Joint Dots (19)"
                    checked={store.showJointDots}
                    onChange={(v) => store.setShowJointDots(v)}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="">
                  <BlenderCheck
                    label="Subtle Breathing & Blink"
                    checked={store.subtleBreath}
                    onChange={(v) => store.setSubtleBreath(v)}
                  />
                </BlenderPropRow>
              </BlenderSection>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
