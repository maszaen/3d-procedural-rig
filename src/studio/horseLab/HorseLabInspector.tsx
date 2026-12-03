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
} from '../ui/BlenderWidgets';
import type { HorseLabStore } from './horseLabStage3D';

type HorseLabTab = 'coat' | 'tack' | 'pose' | 'display';

interface Props {
  store: HorseLabStore;
  widthPx: number;
}

const SELECT_CLS =
  'h-[22px] w-full cursor-pointer rounded-[3px] bg-[#282828] px-2 text-[11.5px] text-[#EAEAEA] outline-none focus:ring-1 focus:ring-[#4772B3]';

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
          className="flex w-[32px] shrink-0 flex-col items-center gap-0.5 border-r border-[#1A1A1A] bg-[#222222] py-1.5"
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
          {/* TAB 1: COAT & HAIR (MANE / TAIL / COLOR) */}
          {tab === 'coat' && (
            <div>
              <BlenderSection title="Horse Coat">
                <BlenderPropRow label="Coat">
                  <select
                    value={store.coatId}
                    onChange={(e) => store.setCoat(e.target.value as HorseCoatId)}
                    className={SELECT_CLS}
                  >
                    <optgroup label="Classic & Dun Coats" className="bg-[#242424]">
                      {classicCoats.map((ct) => (
                        <option key={ct.id} value={ct.id} className="bg-[#242424]">
                          {ct.label}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Patterned, Pinto & Spotted" className="bg-[#242424]">
                      {patternedCoats.map((ct) => (
                        <option key={ct.id} value={ct.id} className="bg-[#242424]">
                          {ct.label}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </BlenderPropRow>
              </BlenderSection>

              <BlenderSection title="Mane & Tail">
                <BlenderPropRow label="Mane Style">
                  <select
                    value={store.hair.maneStyle}
                    onChange={(e) => store.patchHair({ maneStyle: e.target.value as HorseManeStyle })}
                    className={SELECT_CLS}
                  >
                    <option value="flowing" className="bg-[#242424]">Natural Flowing</option>
                    <option value="long" className="bg-[#242424]">Long Mustang</option>
                    <option value="short" className="bg-[#242424]">Short Trimmed</option>
                    <option value="braided" className="bg-[#242424]">Braided Knots</option>
                    <option value="mohawk" className="bg-[#242424]">Roached Mohawk</option>
                  </select>
                </BlenderPropRow>

                <BlenderPropRow label="Tail Style">
                  <select
                    value={store.hair.tailStyle}
                    onChange={(e) => store.patchHair({ tailStyle: e.target.value as HorseTailStyle })}
                    className={SELECT_CLS}
                  >
                    <option value="natural" className="bg-[#242424]">Natural Full</option>
                    <option value="long" className="bg-[#242424]">Long Sweeping</option>
                    <option value="short" className="bg-[#242424]">Short Working</option>
                    <option value="braided" className="bg-[#242424]">Braided Tie</option>
                    <option value="wild" className="bg-[#242424]">Wild Tousled</option>
                  </select>
                </BlenderPropRow>

                <BlenderPropRow label="Hair Color">
                  <select
                    value={store.hair.hairColor}
                    onChange={(e) => store.patchHair({ hairColor: e.target.value as HorseHairColorId })}
                    className={SELECT_CLS}
                  >
                    {(Object.keys(HORSE_HAIR_COLORS) as HorseHairColorId[]).map((cid) => (
                      <option key={cid} value={cid} className="bg-[#242424]">
                        {HORSE_HAIR_COLORS[cid].label}
                      </option>
                    ))}
                  </select>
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
                  <select
                    value={store.tack.saddleStyle}
                    onChange={(e) => store.patchTack({ saddleStyle: e.target.value as HorseSaddleStyle })}
                    className={SELECT_CLS}
                  >
                    <option value="none" className="bg-[#242424]">None (Bareback)</option>
                    <option value="frontier" className="bg-[#242424]">Western Frontier</option>
                    <option value="vaquero" className="bg-[#242424]">Ornate Vaquero (Silver)</option>
                    <option value="cavalry" className="bg-[#242424]">McClellan Cavalry</option>
                    <option value="rancher" className="bg-[#242424]">Heavy Roping Rancher</option>
                    <option value="outlaw" className="bg-[#242424]">Dark Outlaw (Studded)</option>
                  </select>
                </BlenderPropRow>

                <BlenderPropRow label="Saddle Horn">
                  <select
                    value={store.tack.hornStyle}
                    disabled={!hasSaddle}
                    onChange={(e) => store.patchTack({ hornStyle: e.target.value as HorseHornStyle })}
                    className={`${SELECT_CLS} disabled:opacity-45`}
                  >
                    <option value="none" className="bg-[#242424]">None (Hornless)</option>
                    <option value="classic" className="bg-[#242424]">Classic Leather</option>
                    <option value="brass" className="bg-[#242424]">Polished Brass</option>
                    <option value="silver" className="bg-[#242424]">Engraved Silver</option>
                    <option value="roping" className="bg-[#242424]">Rawhide Roping</option>
                  </select>
                </BlenderPropRow>

                <BlenderPropRow label="Stirrups">
                  <select
                    value={store.tack.stirrupStyle}
                    disabled={!hasSaddle}
                    onChange={(e) => store.patchTack({ stirrupStyle: e.target.value as HorseStirrupStyle })}
                    className={`${SELECT_CLS} disabled:opacity-45`}
                  >
                    <option value="none" className="bg-[#242424]">None</option>
                    <option value="brass" className="bg-[#242424]">Polished Brass</option>
                    <option value="wood" className="bg-[#242424]">Bent Wood Western</option>
                    <option value="iron" className="bg-[#242424]">Forged Dark Iron</option>
                    <option value="hooded" className="bg-[#242424]">Hooded Tapadero</option>
                  </select>
                </BlenderPropRow>

                <BlenderPropRow label="Blanket">
                  <select
                    value={store.tack.blanketStyle}
                    onChange={(e) => store.patchTack({ blanketStyle: e.target.value as HorseBlanketStyle })}
                    className={SELECT_CLS}
                  >
                    <option value="none" className="bg-[#242424]">None</option>
                    <option value="navajo_red" className="bg-[#242424]">Navajo Crimson Diamond</option>
                    <option value="turquoise_stripe" className="bg-[#242424]">Turquoise Stripe</option>
                    <option value="ochre_sun" className="bg-[#242424]">Desert Ochre Geometric</option>
                    <option value="cavalry_blue" className="bg-[#242424]">Cavalry Navy Wool</option>
                    <option value="sheepskin" className="bg-[#242424]">Sheepskin Fleece</option>
                  </select>
                </BlenderPropRow>
              </BlenderSection>

              <BlenderSection title="Bridle, Bags & Camp Gear">
                <BlenderPropRow label="Bridle">
                  <select
                    value={store.tack.bridleStyle}
                    onChange={(e) => store.patchTack({ bridleStyle: e.target.value as HorseBridleStyle })}
                    className={SELECT_CLS}
                  >
                    <option value="none" className="bg-[#242424]">None</option>
                    <option value="classic" className="bg-[#242424]">Classic Leather</option>
                    <option value="silver" className="bg-[#242424]">Silver Concho Show</option>
                    <option value="rope_halter" className="bg-[#242424]">Hemp Rope Halter</option>
                    <option value="cavalry" className="bg-[#242424]">Brass Cavalry Bridle</option>
                  </select>
                </BlenderPropRow>

                <BlenderPropRow label="Saddlebags">
                  <select
                    value={store.tack.saddlebagStyle}
                    onChange={(e) => store.patchTack({ saddlebagStyle: e.target.value as HorseSaddlebagStyle })}
                    className={SELECT_CLS}
                  >
                    <option value="none" className="bg-[#242424]">None</option>
                    <option value="leather" className="bg-[#242424]">Classic Leather</option>
                    <option value="studded" className="bg-[#242424]">Studded Outlaw</option>
                    <option value="canvas" className="bg-[#242424]">Tan Canvas</option>
                    <option value="collector" className="bg-[#242424]">Collector + Map Tube</option>
                  </select>
                </BlenderPropRow>

                <BlenderPropRow label="Bedroll">
                  <select
                    value={store.tack.bedrollStyle}
                    onChange={(e) => store.patchTack({ bedrollStyle: e.target.value as HorseBedrollStyle })}
                    className={SELECT_CLS}
                  >
                    <option value="none" className="bg-[#242424]">None</option>
                    <option value="canvas" className="bg-[#242424]">Tan Canvas Roll</option>
                    <option value="plaid_red" className="bg-[#242424]">Red Wool Plaid</option>
                    <option value="oilskin" className="bg-[#242424]">Dark Oilskin Slicker</option>
                    <option value="pelt" className="bg-[#242424]">Frontier Fur Pelt</option>
                  </select>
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
                  <select
                    value={store.presetPose}
                    onChange={(e) => store.applyPresetPose(e.target.value as HorsePresetPoseId)}
                    className={SELECT_CLS}
                  >
                    <option value="stand" className="bg-[#242424]">Stand (Turnaround)</option>
                    <option value="graze" className="bg-[#242424]">Grazing</option>
                    <option value="trotPose" className="bg-[#242424]">Trot Pose</option>
                    <option value="gallopPose" className="bg-[#242424]">Gallop Pose</option>
                    <option value="alert" className="bg-[#242424]">Alert</option>
                  </select>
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
                      step={1}
                      digits={0}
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
