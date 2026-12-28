import { Pause, Volume2, VolumeX } from 'lucide-react';
import { ARENA_MAP } from '../game/constants';
import type { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  showFps: boolean;
  combatHints: boolean;
  onPause: () => void;
  onToggleMute: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function GameHud({ hud, muted, showFps, combatHints, onPause, onToggleMute }: GameHudProps) {
  const thorHpPct = Math.max(0, Math.min(100, (hud.thorHp / Math.max(1, hud.thorMaxHp)) * 100));
  const thorStamPct = Math.max(0, Math.min(100, (hud.thorStamina / Math.max(1, hud.thorMaxStamina)) * 100));
  const doomHpPct = Math.max(0, Math.min(100, (hud.doomHp / Math.max(1, hud.doomMaxHp)) * 100));
  const doomShieldPct = hud.doomShieldActive
    ? Math.max(0, Math.min(100, (hud.doomShieldHp / Math.max(1, hud.doomShieldMaxHp)) * 100))
    : 0;
  const arenaName = ARENA_MAP[hud.arena].name;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between safe-area-hud">
      {/* Top Bar */}
      <div className="flex w-full items-start justify-between gap-4">
        {/* Thor Health & Meters */}
        <div className="w-[38%] max-w-sm">
          <div className="mb-1 flex items-baseline justify-between">
            <span className="font-display text-lg font-bold leading-none text-[#ebe6dc]">
              Thor
              {hud.thorAwakened && (
                <span className="ml-2 text-xs font-semibold text-[#7fb3d5]">Awakened</span>
              )}
            </span>
            <span className="font-num text-xs font-medium text-[#ebe6dc]/85">{hud.thorHp}</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-[2px] border border-[#ebe6dc]/20 bg-[#14171c]/90">
            <div
              className="h-full bg-[#7fb3d5] transition-[width] duration-100"
              style={{ width: `${thorHpPct}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <div className="h-1.5 w-20 overflow-hidden rounded-[1px] bg-[#14171c]/90">
              <div className="h-full bg-[#c8a45e]/85" style={{ width: `${thorStamPct}%` }} />
            </div>
            <div className="h-1.5 w-20 overflow-hidden rounded-[1px] bg-[#14171c]/90">
              <div
                className={`h-full ${hud.thorEnergy >= 100 ? 'bg-[#ebe6dc]' : 'bg-[#7fb3d5]/65'}`}
                style={{ width: `${hud.thorEnergy}%` }}
              />
            </div>
            {hud.thorCombo >= 2 && (
              <span className="font-display font-num ml-auto text-sm font-bold text-[#c8a45e]">
                {hud.thorCombo} Hit
              </span>
            )}
          </div>
        </div>

        {/* Center Clock, Stage & Actions */}
        <div className="pointer-events-auto flex flex-col items-center">
          <div className="editorial-panel flex items-center gap-2 rounded-sm px-2.5 py-1">
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="flex h-7 w-7 items-center justify-center rounded-sm text-[#ebe6dc]/80 hover:bg-[#232832] hover:text-[#ebe6dc]"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            <div className="min-w-[54px] text-center">
              <div className="font-num text-sm font-semibold leading-none text-[#ebe6dc]">
                {hud.phase === 'tutorial' ? 'Train' : formatClock(hud.matchTime)}
              </div>
              <div className="mt-0.5 text-[10px] leading-none text-[#9e9b93]">
                Stage {hud.campaignLevel}
              </div>
            </div>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="flex h-7 w-7 items-center justify-center rounded-sm text-[#ebe6dc]/80 hover:bg-[#232832] hover:text-[#ebe6dc]"
            >
              <Pause className="h-3.5 w-3.5" />
            </button>
          </div>
          {showFps && (
            <div className="font-num mt-1 rounded-sm bg-[#101216]/80 px-2 py-0.5 text-[10px] text-[#c8a45e]">
              {hud.fps} FPS
            </div>
          )}
        </div>

        {/* Doctor Doom Health & Phase */}
        <div className="w-[38%] max-w-sm text-right">
          <div className="mb-1 flex items-baseline justify-between">
            <span className="font-num text-xs font-medium text-[#ebe6dc]/85">{hud.doomHp}</span>
            <span className="font-display text-lg font-bold leading-none text-[#ebe6dc]">
              <span className="mr-2 text-xs font-medium text-[#9e9b93]">
                Phase {hud.bossPhase}
              </span>
              Doom
            </span>
          </div>
          <div className="relative h-2.5 w-full overflow-hidden rounded-[2px] border border-[#ebe6dc]/20 bg-[#14171c]/90">
            <div
              className="ml-auto h-full bg-[#3a8a63] transition-[width] duration-100"
              style={{ width: `${doomHpPct}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-end gap-2">
            {hud.doomShieldActive && (
              <div className="h-1.5 w-24 overflow-hidden rounded-[1px] bg-[#14171c]/90">
                <div className="ml-auto h-full bg-[#68c296]" style={{ width: `${doomShieldPct}%` }} />
              </div>
            )}
            <span className="text-[10px] text-[#ebe6dc]/75 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              {hud.doomTierName} · {arenaName}
            </span>
          </div>
        </div>
      </div>

      {/* Floating Damage Indicators */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {hud.damagePopups.map((p) => (
          <div
            key={p.id}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            className={`damage-popup font-display font-num absolute text-xl font-bold drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] ${
              p.kind === 'parry'
                ? 'text-[#ebe6dc]'
                : p.kind === 'crit'
                ? 'text-[#c8a45e] text-2xl'
                : p.kind === 'thor'
                ? 'text-[#a3d0eb]'
                : 'text-[#e07a7a]'
            }`}
          >
            {p.kind === 'parry' ? 'Parry' : p.value}
          </div>
        ))}
      </div>

      {/* Restrained Center Combat Hint Banner */}
      {combatHints && hud.banner && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-30 -translate-x-1/2">
          <div className="editorial-panel rounded-sm border-[#c8a45e]/35 px-4 py-1.5 text-center">
            <span className="font-display text-sm font-semibold text-[#ebe6dc]">
              {hud.banner.text}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
