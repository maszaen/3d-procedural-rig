/**
 * HorseLabInspector.tsx — Panel Inspeksi Model Kuda 3D (`Rigmo Max`):
 *   • Sudut Kamera Turnaround (`3/4 Hero`, `Front`, `Side Left`, `Side Right`, `Rear`, `Head Detail`, `Saddle Detail`)
 *   • Gaya Tungkai (`Stickman + Hooves` [Default], `Hybrid`, `Full Coat`)
 *   • Palet Bulu Kuda (`Chestnut Frontier`, `Mustang Buckskin`, `Midnight Stallion`, `Silver Plains`)
 *   • Perlengkapan Koboi Modular (`Saddle`, `Blanket`, `Bridle`, `Breastcollar`, `Saddlebag`, `Lantern`, `Bedroll`)
 *   • Pose Referensi (`Stand`, `Grazing`, `Gallop Pose`, `Trot Pose`, `Alert`) & Uji Artikulasi Sendi Manual
 */
import { useSyncExternalStore } from 'react';
import {
  HORSE_COATS,
  type HorseCoatId,
  type HorseLegStyle,
  type HorsePresetPoseId,
} from '../../sim/horseModel';
import type { RigmoSession } from '../rigmoSession';
import type {
  HorseCamPresetId,
  HorseLabStage3D,
  HorseLabStore,
} from './horseLabStage3D';

interface Props {
  store: HorseLabStore;
  stage3d: HorseLabStage3D;
  session: RigmoSession;
  widthPx: number;
}

export function HorseLabInspector({ store, stage3d, session, widthPx }: Props) {
  useSyncExternalStore(store.subscribe, () => store.getSnapshotKey());

  const selectCam = (id: HorseCamPresetId) => {
    store.setCamPreset(id);
    stage3d.applyCameraPresetNow(id);
  };

  const switchBackdrop = (mode: 'wildwest' | 'studio') => {
    store.setBackdrop(mode);
    if (mode === 'wildwest') {
      if (session.file.map.base !== 'town') session.loadBuiltinPack('town');
      if (session.file.map.theme !== 'light') session.setMapTheme('light');
    } else {
      if (session.file.map.theme !== 'light') session.setMapTheme('light');
    }
    requestAnimationFrame(() => stage3d.applyCameraPresetNow());
  };

  return (
    <aside
      style={{ width: `${widthPx}px` }}
      className="flex shrink-0 select-none flex-col overflow-y-auto bg-[#232323] text-[11.5px] text-[#E5E5E5]"
    >
      {/* 1. HEADER & MODE LATAR */}
      <div className="border-b border-[#161616] p-2.5">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[11.5px] font-bold tracking-wide text-[#FBBF24]">
            HORSE 3D MODEL INSPECTOR
          </span>
          <span className="rounded bg-[#3A2817] px-1.5 py-0.5 font-mono text-[9.5px] text-[#FCD34D]">
            Semi-Real + Stickman
          </span>
        </div>
        <p className="mb-2 text-[10.5px] leading-snug text-[#A8A8A8]">
          Model kuda Wild West sesuai referensi: badan, leher, kepala, surai, ekor &amp; pelana 3D semi-realistis + keempat tungkai Stickman &amp; kuku 3D.
        </p>

        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => switchBackdrop('wildwest')}
            className={`cursor-pointer rounded-[3px] py-1 text-[10.5px] font-medium ${
              store.backdrop === 'wildwest'
                ? 'bg-[#B45309] text-white'
                : 'bg-[#303030] text-[#BDBDBD] hover:bg-[#3A3A3A]'
            }`}
          >
            Wild West Street
          </button>
          <button
            type="button"
            onClick={() => switchBackdrop('studio')}
            className={`cursor-pointer rounded-[3px] py-1 text-[10.5px] font-medium ${
              store.backdrop === 'studio'
                ? 'bg-[#4772B3] text-white'
                : 'bg-[#303030] text-[#BDBDBD] hover:bg-[#3A3A3A]'
            }`}
          >
            Studio Turnaround
          </button>
        </div>
      </div>

      {/* 2. KAMERA TURNAROUND REFERENSI */}
      <div className="border-b border-[#161616] p-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#B5B5B5]">
            Sudut Kamera Turnaround
          </span>
          <label className="flex cursor-pointer items-center gap-1 text-[10.5px] text-[#D4D4D4]">
            <input
              type="checkbox"
              checked={store.turntable}
              onChange={(e) => store.setTurntable(e.target.checked)}
              className="accent-[#F59E0B]"
            />
            <span>Auto-Putar 360°</span>
          </label>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { id: 'hero34', label: '3/4 Hero' },
              { id: 'front', label: 'Depan' },
              { id: 'sideLeft', label: 'Samping Kiri' },
              { id: 'rear', label: 'Belakang' },
              { id: 'sideRight', label: 'Samping Kanan' },
              { id: 'headClose', label: 'Detail Kepala' },
              { id: 'tackClose', label: 'Detail Pelana' },
            ] as Array<{ id: HorseCamPresetId; label: string }>
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => selectCam(c.id)}
              className={`cursor-pointer rounded-[3px] px-1.5 py-1 text-[10.5px] ${
                store.camPreset === c.id
                  ? 'bg-[#4772B3] font-semibold text-white'
                  : 'bg-[#303030] text-[#C4C4C4] hover:bg-[#3C3C3C]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. GAYA KAKI (STICKMAN DEFAULT VS HYBRID/COATED) & PALET WARNA */}
      <div className="border-b border-[#161616] p-2.5">
        <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#B5B5B5]">
          Gaya Tungkai Kuda (4 Kaki)
        </div>
        <div className="mb-2.5 grid grid-cols-3 gap-1">
          {(
            [
              { id: 'stickman', label: 'Stickman (Utama)' },
              { id: 'hybrid', label: 'Hybrid Paha' },
              { id: 'coated', label: 'Full Bulu' },
            ] as Array<{ id: HorseLegStyle; label: string }>
          ).map((ls) => (
            <button
              key={ls.id}
              type="button"
              onClick={() => store.setLegStyle(ls.id)}
              className={`cursor-pointer rounded-[3px] px-1.5 py-1 text-[10.5px] ${
                store.legStyle === ls.id
                  ? 'bg-[#059669] font-semibold text-white'
                  : 'bg-[#303030] text-[#C4C4C4] hover:bg-[#3C3C3C]'
              }`}
            >
              {ls.label}
            </button>
          ))}
        </div>

        <div className="mb-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#B5B5B5]">
          Warna Bulu &amp; Surai
        </div>
        <select
          value={store.coatId}
          onChange={(e) => store.setCoat(e.target.value as HorseCoatId)}
          className="w-full cursor-pointer rounded-[3px] border border-[#3C3C3C] bg-[#1B1B1B] px-2 py-1 text-[11px] text-[#EAEAEA] outline-none"
        >
          {Object.values(HORSE_COATS).map((ct) => (
            <option key={ct.id} value={ct.id}>
              {ct.label}
            </option>
          ))}
        </select>
      </div>

      {/* 4. PERLENGKAPAN KOBOI MODULAR (SESUAI BREAKDOWN REFERENSI) */}
      <div className="border-b border-[#161616] p-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#B5B5B5]">
            Western Tack &amp; Props
          </span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => store.applyTackBundle('reference')}
              className="cursor-pointer rounded bg-[#333] px-1.5 py-0.5 text-[9.5px] hover:bg-[#444]"
            >
              Standar
            </button>
            <button
              type="button"
              onClick={() => store.applyTackBundle('fullAdventure')}
              className="cursor-pointer rounded bg-[#3A2817] px-1.5 py-0.5 text-[9.5px] text-[#FCD34D] hover:bg-[#4F3720]"
            >
              +Full Props
            </button>
            <button
              type="button"
              onClick={() => store.applyTackBundle('bareback')}
              className="cursor-pointer rounded bg-[#333] px-1.5 py-0.5 text-[9.5px] hover:bg-[#444]"
            >
              Polos
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-y-1.5 gap-x-2 text-[11px]">
          {(
            [
              ['saddle', 'Pelana + Sanggurdi'],
              ['blanket', 'Kain Merah Berlian'],
              ['bridle', 'Kekang + Kendali'],
              ['breastcollar', 'Sabuk Dada'],
              ['saddlebag', 'Tas Pelana Kulit'],
              ['lantern', 'Lentera Mini'],
              ['bedroll', 'Gulungan Selimut'],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="flex cursor-pointer items-center gap-1.5 text-[#DCDCDC]">
              <input
                type="checkbox"
                checked={store.tack[k]}
                onChange={(e) => store.patchTack({ [k]: e.target.checked })}
                className="accent-[#4772B3]"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* 5. POSE UJI MODEL & ARTIKULASI SENDI */}
      <div className="border-b border-[#161616] p-2.5">
        <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#B5B5B5]">
          Pose Uji Referensi (Statis)
        </div>
        <div className="mb-2.5 grid grid-cols-2 gap-1">
          {(
            [
              { id: 'stand', label: 'Stand (Turnaround)' },
              { id: 'graze', label: 'Grazing (Merumput)' },
              { id: 'gallopPose', label: 'Gallop Pose (Lari)' },
              { id: 'trotPose', label: 'Trot Pose' },
              { id: 'alert', label: 'Alert (Siaga)' },
            ] as Array<{ id: HorsePresetPoseId; label: string }>
          ).map((pp) => (
            <button
              key={pp.id}
              type="button"
              onClick={() => store.applyPresetPose(pp.id)}
              className={`cursor-pointer rounded-[3px] px-2 py-1 text-left text-[10.5px] ${
                store.presetPose === pp.id
                  ? 'bg-[#B45309] font-semibold text-white'
                  : 'bg-[#303030] text-[#C8C8C8] hover:bg-[#3C3C3C]'
              }`}
            >
              {pp.label}
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          {(
            [
              { label: 'Sudut Leher (Pitch)', key: 'neckPitch', min: 10, max: 132 },
              { label: 'Toleh Leher (Yaw)', key: 'neckYaw', min: -42, max: 42 },
              { label: 'Angguk Kepala', key: 'headPitch', min: -45, max: 35 },
              { label: 'Telinga Siaga', key: 'earPerk', min: -25, max: 25 },
              { label: 'Angkat Ekor', key: 'tailLift', min: -10, max: 55 },
              { label: 'Kibas Ekor', key: 'tailSwish', min: -35, max: 35 },
            ] as const
          ).map((sl) => (
            <div key={sl.key} className="flex items-center justify-between gap-2">
              <span className="w-[116px] text-[10.5px] text-[#BDBDBD]">{sl.label}</span>
              <input
                type="range"
                min={sl.min}
                max={sl.max}
                step={1}
                value={store.pose[sl.key]}
                onChange={(e) => store.patchPose({ [sl.key]: Number(e.target.value) })}
                className="h-1.5 flex-1 cursor-pointer accent-[#4772B3]"
              />
              <span className="w-[34px] text-right font-mono text-[10px] text-[#E5E5E5]">
                {Math.round(store.pose[sl.key])}°
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 6. OVERLAY SKELETON & PEMBANDING SKALA MANUSIA */}
      <div className="space-y-1.5 p-2.5">
        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[#E0E0E0]">
          <input
            type="checkbox"
            checked={store.showCowboyScale}
            onChange={(e) => store.setShowCowboyScale(e.target.checked)}
            className="accent-[#F59E0B]"
          />
          <span>Tampilkan Pembanding Skala Koboi (Sheriff Walt)</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[#E0E0E0]">
          <input
            type="checkbox"
            checked={store.showJointDots}
            onChange={(e) => store.setShowJointDots(e.target.checked)}
            className="accent-[#10B981]"
          />
          <span>Tampilkan 19 Titik Sendi Rig Kuda</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[#E0E0E0]">
          <input
            type="checkbox"
            checked={store.subtleBreath}
            onChange={(e) => store.setSubtleBreath(e.target.checked)}
            className="accent-[#4772B3]"
          />
          <span>Napas, Kedip &amp; Gerak Telinga Halus</span>
        </label>
      </div>
    </aside>
  );
}
