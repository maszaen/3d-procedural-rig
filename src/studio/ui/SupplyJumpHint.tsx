import type { TransferPrompt } from '../../sim/saddleTransfer';

export function SupplyJumpHint({ jump }: { jump: TransferPrompt }) {
  return (
    <div className="pointer-events-none absolute bottom-16 left-1/2 z-30 w-[300px] max-w-[90%] -translate-x-1/2 rounded-md border border-[#986b38] bg-[#201a14]/95 px-4 py-3 text-[#fff4df] shadow-lg">
      <div className="flex items-center justify-between text-[12px] font-semibold" role="status">
        <span>Jump to the supply car {jump.supply}</span>
        <span className="font-mono text-[#ffce88]">{(2 * jump.progress).toFixed(1)} / 2 s</span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/20" role="progressbar"
        aria-label="Jump from the horse" aria-valuenow={Math.round(100 * jump.progress)}>
        <div className="h-full bg-[#efb25e] transition-[width] duration-100 ease-linear"
          style={{ width: `${100 * jump.progress}%` }} />
      </div>
      <div className="mt-2 text-[11px] text-[#eed8b7]">
        {jump.launching ? 'Getting ready to jump…' :
          <>Hold <kbd className="rounded border border-[#977853] px-1.5 py-px font-medium text-white">Space</kbd> while riding alongside.</>}
      </div>
    </div>
  );
}
