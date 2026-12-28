import { Check, SkipForward } from 'lucide-react';
import type { TutorialSnapshot } from '../game/types';

interface TutorialOverlayProps {
  tutorial: TutorialSnapshot;
  onSkip: () => void;
  onStartFight: () => void;
  onReturnTitle: () => void;
}

export function TutorialOverlay({
  tutorial,
  onSkip,
  onStartFight,
  onReturnTitle,
}: TutorialOverlayProps) {
  if (tutorial.completedAll) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
        <div className="editorial-panel w-full max-w-sm rounded-sm p-6 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#c8a45e]/60 bg-[#c8a45e]/16 text-[#c8a45e]">
            <Check className="h-5 w-5" />
          </div>
          <h2 className="font-display mt-3 text-3xl font-bold text-[#ebe6dc]">Ready for Battle</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#9e9b93]">
            Practice complete. Enter combat when ready or replay training anytime from the menu.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              data-start="true"
              onClick={onStartFight}
              className="editorial-button rounded-sm border-[#c8a45e]/65 bg-[#c8a45e]/20 py-2.5 text-sm font-semibold text-[#ebe6dc]"
            >
              Begin Battle
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="editorial-button rounded-sm py-2 text-xs font-medium text-[#9e9b93]"
            >
              Return to Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-30 flex justify-center px-4">
      <div className="pointer-events-auto editorial-panel flex w-full max-w-md items-center justify-between gap-4 rounded-sm border-[#c8a45e]/40 px-4 py-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-num font-semibold text-[#c8a45e]">
              {tutorial.stepIndex + 1}/{tutorial.totalSteps}
            </span>
            <span className="font-display text-base font-bold text-[#ebe6dc]">
              {tutorial.title}
            </span>
            {tutorial.cooldownHint && (
              <span className="font-num rounded-[2px] border border-[#c8a45e]/40 bg-[#c8a45e]/12 px-1.5 py-0.5 text-[10px] font-medium text-[#f2d694]">
                {tutorial.cooldownHint}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs leading-snug text-[#9e9b93]">{tutorial.instruction}</p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          {tutorial.justCompleted ? (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#3a8a63]/30 text-[#68c296]">
              <Check className="h-4 w-4" />
            </span>
          ) : (
            <span className="font-num text-xs font-semibold text-[#ebe6dc]">
              {tutorial.progress}/{tutorial.goal}
            </span>
          )}
          <button
            type="button"
            onClick={onSkip}
            className="editorial-button flex items-center gap-1 rounded-sm px-2.5 py-1 text-[11px] font-medium text-[#9e9b93]"
          >
            <SkipForward className="h-3 w-3" /> Skip
          </button>
        </div>
      </div>
    </div>
  );
}
