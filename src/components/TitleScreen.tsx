import { useState } from 'react';
import { getCampaignLevel } from '../game/campaign';
import { ARENA_MAP } from '../game/constants';
import type { ArenaId, CampaignSave } from '../game/types';

interface TitleScreenProps {
  loading: boolean;
  currentArena: ArenaId;
  save: CampaignSave;
  onContinue: () => void;
  onNewGame: () => void;
  onOpenCampaign: () => void;
  onStartTraining: () => void;
  onOpenSettings: () => void;
  onMenuHover?: () => void;
  onMenuConfirm?: () => void;
}

export function TitleScreen({
  loading,
  currentArena,
  save,
  onContinue,
  onNewGame,
  onOpenCampaign,
  onStartTraining,
  onOpenSettings,
  onMenuHover,
  onMenuConfirm,
}: TitleScreenProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const currentLvl = getCampaignLevel(save.currentLevel);
  const hasProgress = save.highestUnlockedLevel > 1 || save.xp > 0;
  const arenaName = ARENA_MAP[currentArena].name;

  const trigger = (fn: () => void) => {
    onMenuConfirm?.();
    fn();
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex">
      {/* Subtle left vignette gives clean typography contrast while showcasing upper-body fighters right */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(94deg, rgba(11,13,17,0.88) 0%, rgba(11,13,17,0.56) 30%, rgba(11,13,17,0.08) 58%, rgba(11,13,17,0.22) 100%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: 'linear-gradient(180deg, rgba(11,13,17,0.34) 0%, rgba(11,13,17,0) 24%, rgba(11,13,17,0.58) 100%)',
        }}
      />

      <div className="pointer-events-auto relative z-10 flex h-full w-full max-w-sm flex-col justify-between px-8 py-8 sm:px-12 sm:py-10">
        {/* Title Wordmark */}
        <div>
          <p className="text-xs font-medium text-[#c8a45e]">
            {arenaName}
          </p>
          <h1 className="font-display mt-0.5 text-6xl font-semibold leading-[0.88] tracking-tight text-[#ebe6dc] sm:text-7xl">
            Doomfall
          </h1>
          <p className="mt-1.5 text-sm font-normal text-[#b5b1a7]">
            Thor vs Doctor Doom
          </p>
        </div>

        {/* Clean Text-Based Vertical Menu */}
        <nav className="my-auto flex flex-col items-start gap-2 py-4" aria-label="Main Menu">
          <button
            type="button"
            disabled={loading}
            data-start="true"
            data-primary="true"
            onMouseEnter={onMenuHover}
            onClick={() => trigger(onContinue)}
            className="menu-link font-display text-2xl font-semibold disabled:opacity-45"
          >
            <span>{loading ? 'Preparing…' : hasProgress ? 'Continue' : 'Continue'}</span>
            <span className="font-body font-num text-xs font-normal text-[#c8a45e]">
              Stage {currentLvl.level} of 30
            </span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              disabled={loading}
              onMouseEnter={onMenuHover}
              onClick={() => {
                onMenuConfirm?.();
                if (hasProgress) setConfirmReset(true);
                else onNewGame();
              }}
              className="menu-link font-display text-2xl font-semibold disabled:opacity-45"
            >
              <span>New Game</span>
            </button>
          ) : (
            <div className="my-1 flex items-center gap-3 pl-3 text-xs">
              <span className="text-[#ebe6dc]/85">Reset progress?</span>
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  trigger(onNewGame);
                }}
                className="font-medium text-red-400 hover:text-red-300"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-[#9e9b93] hover:text-[#ebe6dc]"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onMouseEnter={onMenuHover}
            onClick={() => trigger(onOpenCampaign)}
            className="menu-link font-display text-2xl font-semibold disabled:opacity-45"
          >
            <span>Campaign</span>
            <span className="font-body font-num text-xs font-normal text-[#9e9b93]">
              {save.highestUnlockedLevel}/30
            </span>
          </button>

          <button
            type="button"
            disabled={loading}
            onMouseEnter={onMenuHover}
            onClick={() => trigger(onStartTraining)}
            className="menu-link font-display text-2xl font-semibold disabled:opacity-45"
          >
            <span>Training</span>
          </button>

          <button
            type="button"
            onMouseEnter={onMenuHover}
            onClick={() => trigger(onOpenSettings)}
            className="menu-link font-display text-2xl font-semibold"
          >
            <span>Settings</span>
          </button>
        </nav>

        {/* Quiet unobtrusive campaign progress note */}
        <div className="text-xs text-[#9e9b93]">
          Stage {currentLvl.level} · {currentLvl.title}
        </div>
      </div>
    </div>
  );
}
