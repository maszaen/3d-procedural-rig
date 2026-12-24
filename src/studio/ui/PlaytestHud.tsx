/** Tulisan di atas viewport selama Playtest: kereta, kendaraan, dan apa yang bisa dilakukan sekarang. */
import type { CameraPresetId, Engine } from '../../sim/engine';
import type { TransferPrompt } from '../../sim/saddleTransfer';
import type { VehicleHud } from '../../sim/vehicles/vehicleManager';
import { SupplyJumpHint } from './SupplyJumpHint';

/** Keadaan Playtest yang tampil di layar. Diisi App tiap 120 ms, hanya kalau berubah. */
export interface PlaytestHud {
  mouseLook: boolean;
  aiming: boolean;
  follow: boolean;
  preset: CameraPresetId;
  actorMode: 'human' | 'horse';
  rideState: string;
  supplyJump: TransferPrompt | null;
  canMount: boolean;
  horseDist: number;
  horseGait: string;
  horsePaceProgress: number;
  vehicle: VehicleHud | null;
  vehicleNear: string | null;
  riderState: string;
  horseLocked: boolean;
  train: { driving: boolean; near: boolean; mode: string; speedKmh: number; throttle: number; brake: number; nextStop: string | null; nextStopM: number | null; notice: string; cruiseKmh: number | null } | null;
}
export const HUD_START: PlaytestHud = {
  mouseLook: false,
  aiming: false,
  follow: true,
  preset: 'tps',
  actorMode: 'human',
  rideState: 'unmounted',
  supplyJump: null,
  canMount: false,
  horseDist: 2.0,
  horseGait: 'idle',
  horsePaceProgress: 0,
  vehicle: null,
  vehicleNear: null,
  riderState: 'none',
  horseLocked: false,
  train: null,
};

export const cameraLabel = (h: PlaytestHud) => !h.follow
  ? 'Spectator'
  : { tps: 'Third Person', moba: 'MOBA 35mm', side: 'Side 50mm', cinema85: 'Cinema 85mm' }[h.preset as string] ?? 'Ortho Top';

export function PlaytestHudView({ hud: playtestHud, engine, trainPlace }: { hud: PlaytestHud; engine: Engine; trainPlace: string }) {
  return (
    <>
      {/* HUD masinis kereta No. 27 */}
      {playtestHud.train?.driving && (
        <div
          className={`pointer-events-none absolute z-20 flex w-[260px] flex-col gap-[4px] rounded-[6px] bg-[#181818]/90 p-[8px] text-[11px] text-[#E6E6E6] ${trainPlace}`}
        >
          <div className="flex items-center justify-between px-[2px]">
            <span>Train No. 27</span>
            <span className="tabular-nums">
              {Math.abs(playtestHud.train.speedKmh)} km/h{playtestHud.train.speedKmh < 0 ? ' mundur' : ''}
            </span>
          </div>
          <div className="flex flex-col gap-px">
            {(
              [
                ['Throttle', Math.max(0, playtestHud.train.throttle), 'top'],
                ['Reverse', Math.max(0, -playtestHud.train.throttle), 'mid'],
                ['Brake', Math.min(1, playtestHud.train.brake), 'bot'],
              ] as const
            ).map(([label, v, j]) => (
              <div
                key={label}
                className={`relative h-[20px] overflow-hidden bg-[#545454] ${j === 'top' ? 'rounded-t-[4px]' : j === 'bot' ? 'rounded-b-[4px]' : ''}`}
              >
                <div className="absolute inset-y-0 left-0 bg-[#4772B3]" style={{ width: `${v * 100}%` }} />
                <div className="relative flex h-full items-center justify-between px-[10px]">
                  <span>{label}</span>
                  <span className="tabular-nums">{Math.round(v * 100)}%</span>
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between px-[2px] text-[#CFCFCF]">
            <span>Hold speed</span>
            <span className="tabular-nums text-[#E6E6E6]">
              {playtestHud.train.cruiseKmh === null ? 'Off (C)' : `${Math.abs(playtestHud.train.cruiseKmh)} km/h constant`}
            </span>
          </div>
          {playtestHud.train.nextStop && (
            <div className="px-[2px] text-[#CFCFCF]">
              Next station: {playtestHud.train.nextStop}
              {playtestHud.train.nextStopM !== null && ` · ${Math.round(playtestHud.train.nextStopM)} m`}
            </div>
          )}
          {playtestHud.train.notice && <div className="px-[2px] text-[#E6A23C]">{playtestHud.train.notice}</div>}
        </div>
      )}

      {/* HUD kendaraan (mengemudi) / prompt naik kendaraan */}
      {playtestHud.vehicle ? (
        <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-[6px] border border-[#333] bg-[#141414]/90 px-3 py-2 text-[#E6E6E6] shadow-lg">
          <div className="flex items-baseline gap-3">
            <span className="text-[11px] font-semibold text-[#F2B705]">{playtestHud.vehicle.label}</span>
            <span className="text-[22px] font-bold tabular-nums">{playtestHud.vehicle.speedKmh}</span>
            <span className="text-[11px] text-[#9A9A9A]">km/h</span>
            <span className="rounded bg-[#2A2A2A] px-1.5 text-[12px] font-bold tabular-nums">{playtestHud.vehicle.gear}</span>
            {playtestHud.vehicle.kind !== 'excavator' && <span className="text-[11px] tabular-nums text-[#9A9A9A]">{playtestHud.vehicle.rpm} rpm</span>}
            {playtestHud.vehicle.kind !== 'pickup' && <span className="text-[11px] tabular-nums">Cargo {playtestHud.vehicle.payloadT} t</span>}
            <span className="text-[11px] text-[#BDBDBD]">{playtestHud.vehicle.extra}</span>
          </div>
          <div className="mt-1 text-[10.5px] text-[#9A9A9A]">{playtestHud.vehicle.hint}</div>
        </div>
      ) : null}

      {playtestHud.follow && playtestHud.supplyJump && (
        <SupplyJumpHint jump={playtestHud.supplyJump} />
      )}
      {/* HUD Kontekstual Playtest minimalis — tanpa tombol duplikat atau emoji */}
      {playtestHud.follow && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-[6px] bg-[#181818]/90 px-[6px] py-[4px] text-[11px] text-[#E6E6E6]"
        >
          {playtestHud.train?.driving ? (
            <div className="flex items-center gap-2 text-[11px]">
              <span className="text-[#E6E6E6]">Driver of No. 27</span>
              <button
                type="button"
                onClick={() => engine.interact()}
                className="cursor-pointer flex h-[20px] items-center rounded-[4px] bg-[#545454] px-[8px] text-[#E6E6E6] hover:bg-[#656565]"
              >
                [E] Leave
              </button>
            </div>
          ) : playtestHud.train?.near ? (
            <button
              type="button"
              onClick={() => engine.interact()}
              className="cursor-pointer flex h-[20px] items-center rounded-[4px] bg-[#545454] px-[8px] text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
            >
              [E] Drive the train
            </button>
          ) : playtestHud.riderState !== 'none' ? (
            <div className="flex items-center gap-2 text-[11px]">
              <span className="text-[#E6E6E6]">{playtestHud.vehicle?.label ?? 'Vehicle'}</span>
              <span className="text-[#BDBDBD]">
                {playtestHud.riderState === 'approach'
                  ? 'walking to the vehicle…'
                  : playtestHud.riderState === 'boarding'
                    ? 'boarding…'
                    : playtestHud.riderState === 'exiting'
                      ? 'leaving…'
                      : `${playtestHud.vehicle?.speedKmh ?? 0} km/h · ${playtestHud.vehicle?.gear ?? ''}`}
              </span>
              {playtestHud.riderState === 'seated' && (
                <button
                  type="button"
                  onClick={() => engine.interact()}
                  className="cursor-pointer flex h-[20px] items-center rounded-[4px] bg-[#545454] px-[8px] text-[#E6E6E6] hover:bg-[#656565]"
                >
                  [E] Leave
                </button>
              )}
            </div>
          ) : playtestHud.actorMode === 'human' && playtestHud.vehicleNear && playtestHud.rideState === 'unmounted' ? (
            <button
              type="button"
              onClick={() => engine.interact()}
              className="cursor-pointer flex h-[20px] items-center rounded-[4px] bg-[#545454] px-[8px] text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
            >
              [E] Mount {playtestHud.vehicleNear}
            </button>
          ) : playtestHud.actorMode === 'human' ? (
            playtestHud.rideState === 'mounted' || playtestHud.rideState === 'dismount_braking' ? (
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => engine.interactMountOrDismount()}
                  className="cursor-pointer flex h-[20px] items-center rounded-[4px] bg-[#545454] px-[8px] text-[#E6E6E6] hover:bg-[#656565]"
                >
                  {playtestHud.rideState === 'dismount_braking' ? 'Dismounting...' : '[E] Dismount'}
                </button>
                <span className="font-medium text-[#E6E6E6]">
                  {playtestHud.horseGait.toUpperCase()}
                </span>
                <div className="relative h-1.5 w-20 overflow-hidden rounded-full bg-[#333333]">
                  <div
                    style={{ width: `${Math.round(playtestHud.horsePaceProgress * 100)}%` }}
                    className="h-full bg-[#4772B3] transition-[width] duration-75"
                  />
                </div>
                <span className="w-7 text-right text-[#A1A1AA]">
                  {Math.round(playtestHud.horsePaceProgress * 100)}%
                </span>
              </div>
            ) : playtestHud.rideState === 'approaching' || playtestHud.rideState === 'running_mount' ? (
              <button
                type="button"
                onClick={() => engine.interactMountOrDismount()}
                className="cursor-pointer flex h-[20px] items-center rounded-[4px] bg-[#545454] px-[8px] text-[11px] text-[#E6E6E6]"
              >
                {playtestHud.rideState === 'running_mount'
                  ? `Mounting... (${playtestHud.horseDist.toFixed(1)}m)`
                  : `Approaching Horse (${playtestHud.horseDist.toFixed(1)}m · [E] Cancel)`}
              </button>
            ) : playtestHud.horseLocked ? (
              <span className="px-[4px] text-[11px] text-[#CFCFCF]">On foot · no horse near the subject</span>
            ) : (
              <button
                type="button"
                onClick={() => engine.interactMountOrDismount()}
                className="cursor-pointer flex h-[20px] items-center rounded-[4px] bg-[#545454] px-[8px] text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
              >
                {playtestHud.canMount
                  ? `[E] Mount Horse (${playtestHud.horseDist.toFixed(1)}m)`
                  : `[E] Call & Mount (${playtestHud.horseDist.toFixed(1)}m)`}
              </button>
            )
          ) : (
            <div className="flex items-center gap-2 text-[11px]">
              <span className="text-[#9E9E9E]">Horse</span>
              <span className="font-medium text-[#E6E6E6]">
                {playtestHud.horseGait.toUpperCase()}
              </span>
              <div className="relative h-1.5 w-20 overflow-hidden rounded-full bg-[#333333]">
                <div
                  style={{ width: `${Math.round(playtestHud.horsePaceProgress * 100)}%` }}
                  className="h-full bg-[#4772B3] transition-[width] duration-75"
                />
              </div>
              <span className="w-7 text-right text-[#A1A1AA]">
                {Math.round(playtestHud.horsePaceProgress * 100)}%
              </span>
            </div>
          )}
        </div>
      )}
    </>
  );
}
