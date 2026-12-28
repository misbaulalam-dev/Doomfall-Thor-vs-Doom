import { Star } from 'lucide-react';
import { ABILITY_META_MAP } from '../game/campaign';
import type { MatchStats } from '../game/types';

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function PauseModal({
  isTutorial,
  onResume,
  onRestart,
  onSettings,
  onTitle,
}: {
  isTutorial: boolean;
  onResume: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onTitle: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
      <div className="editorial-panel w-full max-w-xs rounded-sm p-6 text-center">
        <h2 className="font-display text-3xl font-bold text-[#ebe6dc]">Paused</h2>
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onResume}
            className="editorial-button rounded-sm border-[#c8a45e]/60 bg-[#c8a45e]/18 py-2.5 text-sm font-semibold text-[#ebe6dc]"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="editorial-button rounded-sm py-2 text-sm font-medium text-[#ebe6dc]/90"
          >
            {isTutorial ? 'Restart Training' : 'Restart Stage'}
          </button>
          <button
            type="button"
            onClick={onSettings}
            className="editorial-button rounded-sm py-2 text-sm font-medium text-[#ebe6dc]/90"
          >
            Settings
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="editorial-button rounded-sm py-2 text-sm font-medium text-[#9e9b93]"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}

export function OutcomeModal({
  victory,
  stats,
  onNextStage,
  onRetry,
  onTitle,
}: {
  victory: boolean;
  stats: MatchStats;
  onNextStage: (nextLevel: number) => void;
  onRetry: () => void;
  onTitle: () => void;
}) {
  const unlockedMeta = stats.newlyUnlockedAbility ? ABILITY_META_MAP[stats.newlyUnlockedAbility] : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="editorial-panel w-full max-w-sm rounded-sm p-6 text-center">
        <p className="text-xs font-medium text-[#c8a45e]">
          Stage {stats.levelCleared}
        </p>
        <h2
          className={`font-display mt-1 text-5xl font-extrabold leading-none ${
            victory ? 'text-[#ebe6dc]' : 'text-[#d17a7a]'
          }`}
        >
          {victory ? 'Victory' : 'Defeat'}
        </h2>

        {victory && (
          <div className="mt-3 flex items-center justify-center gap-1.5">
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                className={`h-5 w-5 ${
                  stats.starsEarned >= s ? 'fill-[#c8a45e] text-[#c8a45e]' : 'text-[#ebe6dc]/18'
                }`}
              />
            ))}
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-2 border-y border-[#ebe6dc]/10 py-3 text-xs">
          <div className="text-left text-[#9e9b93]">
            Time <span className="font-num float-right text-[#ebe6dc]">{fmtTime(stats.elapsedSec)}</span>
          </div>
          <div className="text-left text-[#9e9b93]">
            Max Combo <span className="font-num float-right text-[#ebe6dc]">{stats.maxCombo}</span>
          </div>
          <div className="text-left text-[#9e9b93]">
            Parries <span className="font-num float-right text-[#ebe6dc]">{stats.parries}</span>
          </div>
          <div className="text-left text-[#9e9b93]">
            XP Earned <span className="font-num float-right text-[#c8a45e]">+{stats.xpEarned}</span>
          </div>
        </div>

        {victory && unlockedMeta && (
          <div className="mt-4 rounded-sm border border-[#7fb3d5]/40 bg-[#7fb3d5]/10 px-3.5 py-2.5 text-left">
            <div className="text-[11px] font-medium text-[#7fb3d5]">New Ability Unlocked</div>
            <div className="font-display text-lg font-bold text-[#ebe6dc]">{unlockedMeta.name}</div>
            <div className="text-[11px] text-[#9e9b93]">{unlockedMeta.description}</div>
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2">
          {victory && stats.nextLevelAvailable && (
            <button
              type="button"
              data-start="true"
              onClick={() => onNextStage(stats.nextLevelAvailable!)}
              className="editorial-button rounded-sm border-[#c8a45e]/65 bg-[#c8a45e]/20 py-2.5 text-sm font-semibold text-[#ebe6dc]"
            >
              Next Stage ({stats.nextLevelAvailable})
            </button>
          )}
          <button
            type="button"
            data-start={!victory || !stats.nextLevelAvailable ? 'true' : undefined}
            onClick={onRetry}
            className="editorial-button rounded-sm py-2 text-sm font-medium text-[#ebe6dc]/90"
          >
            {victory ? 'Replay Stage' : 'Try Again'}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="editorial-button rounded-sm py-2 text-xs font-medium text-[#9e9b93]"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
