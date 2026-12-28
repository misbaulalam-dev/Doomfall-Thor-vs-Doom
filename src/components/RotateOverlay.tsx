import { RotateCcw, Smartphone } from 'lucide-react';

interface RotateOverlayProps {
  onRequestLandscape: () => void;
}

export function RotateOverlay({ onRequestLandscape }: RotateOverlayProps) {
  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#101216] px-8 text-center">
      <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-[#ebe6dc]/20 bg-[#191d24]">
        <Smartphone className="h-9 w-9 text-[#c8a45e] -rotate-90 transition-transform" />
        <RotateCcw className="absolute -right-1 -top-1 h-5 w-5 text-[#ebe6dc]/75" />
      </div>
      <h2 className="font-display mt-6 text-4xl font-bold tracking-tight text-[#ebe6dc]">
        Rotate to Landscape
      </h2>
      <p className="mt-2.5 max-w-xs text-sm leading-relaxed text-[#9e9b93]">
        Doomfall is framed for widescreen combat. Turn your device sideways to enter the arena.
      </p>
      <button
        type="button"
        onClick={onRequestLandscape}
        className="editorial-button mt-7 rounded-sm border-[#c8a45e]/55 bg-[#c8a45e]/16 px-6 py-2.5 text-sm font-medium text-[#ebe6dc]"
      >
        Lock Landscape & Fullscreen
      </button>
    </div>
  );
}
