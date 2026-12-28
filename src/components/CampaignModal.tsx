import { Lock, Star, X } from 'lucide-react';
import { ABILITY_META_MAP, CAMPAIGN_LEVELS, getDoomTierConfig, getXpProgressInLevel } from '../game/campaign';
import { ARENA_MAP } from '../game/constants';
import type { CampaignSave } from '../game/types';

interface CampaignModalProps {
  save: CampaignSave;
  onSelectLevel: (level: number) => void;
  onClose: () => void;
}

export function CampaignModal({ save, onSelectLevel, onClose }: CampaignModalProps) {
  const xpInfo = getXpProgressInLevel(save.xp);
  const pct = Math.min(100, Math.round((xpInfo.current / Math.max(1, xpInfo.required)) * 100));

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#101216]/96 text-[#ebe6dc]">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-[#ebe6dc]/12 px-6 py-4 sm:px-9">
        <div>
          <h2 className="font-display text-3xl font-bold leading-none text-[#ebe6dc]">Campaign</h2>
          <p className="mt-1 text-xs text-[#9e9b93]">
            30 confrontations across Destroyed City, Doom’s Empire, and Thunder Mountain
          </p>
        </div>
        <div className="flex items-center gap-6">
          <div className="hidden sm:block text-right">
            <div className="text-xs font-medium text-[#ebe6dc]">
              Thor Power Level <span className="font-num text-[#c8a45e]">{xpInfo.level}</span>
            </div>
            <div className="mt-1 h-1.5 w-36 overflow-hidden rounded-full bg-[#242830]">
              <div className="h-full bg-[#c8a45e]" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close campaign"
            className="editorial-button flex h-9 w-9 items-center justify-center rounded-sm"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 30-Stage Scrollable Grid */}
      <div className="scroll-thin flex-1 overflow-y-auto px-6 py-5 sm:px-9">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {CAMPAIGN_LEVELS.map((lvl) => {
            const unlocked = lvl.level <= save.highestUnlockedLevel;
            const rec = save.levels[lvl.level];
            const isCurrent = lvl.level === save.currentLevel;
            const tier = getDoomTierConfig(lvl.level);
            const arenaMeta = ARENA_MAP[lvl.arena];

            return (
              <button
                key={lvl.level}
                type="button"
                disabled={!unlocked}
                onClick={() => onSelectLevel(lvl.level)}
                className={`group flex flex-col justify-between rounded-sm border p-3.5 text-left transition-colors ${
                  isCurrent
                    ? 'border-[#c8a45e]/75 bg-[#c8a45e]/12'
                    : unlocked
                    ? 'border-[#ebe6dc]/14 bg-[#171b21] hover:border-[#c8a45e]/55 hover:bg-[#1e232b]'
                    : 'border-[#ebe6dc]/6 bg-[#13151a] opacity-55 cursor-not-allowed'
                }`}
              >
                <div className="flex items-start justify-between">
                  <span className="font-display font-num text-2xl font-bold leading-none text-[#ebe6dc]">
                    {lvl.level}
                  </span>
                  {unlocked ? (
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`h-3 w-3 ${
                            rec && rec.bestStars >= s ? 'fill-[#c8a45e] text-[#c8a45e]' : 'text-[#ebe6dc]/20'
                          }`}
                        />
                      ))}
                    </div>
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-[#9e9b93]" />
                  )}
                </div>

                <div className="mt-3">
                  <div className="truncate text-sm font-semibold text-[#ebe6dc]">{lvl.title}</div>
                  <div className="mt-0.5 truncate text-[11px] text-[#9e9b93]">
                    {arenaMeta.name}
                  </div>
                  <div className="mt-1 text-[10px] text-[#9e9b93]/85">{tier.name}</div>
                </div>

                <div className="mt-2.5 flex items-center justify-between border-t border-[#ebe6dc]/8 pt-2">
                  {lvl.unlocks.length > 0 ? (
                    <span className="truncate text-[10px] font-medium text-[#7fb3d5]">
                      Unlocks {ABILITY_META_MAP[lvl.unlocks[0]].shortLabel}
                    </span>
                  ) : (
                    <span className="text-[10px] text-[#9e9b93] font-num">+{lvl.xpReward} XP</span>
                  )}
                  {rec?.bestTimeSec != null && (
                    <span className="font-num text-[10px] text-[#c8a45e]">
                      {Math.round(rec.bestTimeSec)}s
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
