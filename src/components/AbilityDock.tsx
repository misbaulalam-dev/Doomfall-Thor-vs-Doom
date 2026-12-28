import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Axe,
  Feather,
  Flame,
  Hammer,
  MoveRight,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import type { ActionButton, HudSnapshot, UnlockableAbility } from '../game/types';

interface AbilityDockProps {
  hud: HudSnapshot;
}

interface DockSlot {
  id: ActionButton | 'flight';
  ability: UnlockableAbility;
  keyLabel: string;
  aria: string;
  icon: React.ReactNode;
  cooldown: number;
  cooldownMax: number;
  staminaCost?: number;
  energyCost?: number;
  usesStaminaBar?: boolean;
  unavailable?: boolean;
  accent?: 'ivory' | 'gold' | 'thor';
}

export function formatCooldownLabel(sec: number): string {
  if (sec <= 0) return '';
  if (sec >= 10) return String(Math.ceil(sec));
  return sec.toFixed(1);
}

export function AbilityDock({ hud }: AbilityDockProps) {
  const prevCdRef = useRef<Record<string, number>>({});
  const [readyFlash, setReadyFlash] = useState<Record<string, number>>({});

  const unlocked = new Set(hud.unlockedAbilities);
  const hi = hud.tutorial?.highlight ?? null;

  const slots: DockSlot[] = [
    {
      id: 'light',
      ability: 'light',
      keyLabel: 'J',
      aria: 'Basic Attack',
      icon: <Swords className="h-4.5 w-4.5 stroke-[1.75]" />,
      cooldown: hud.cooldowns.light,
      cooldownMax: hud.cooldowns.lightMax,
      staminaCost: 7,
      unavailable: hud.thorStamina < 7,
      accent: 'ivory',
    },
    {
      id: 'block',
      ability: 'block',
      keyLabel: 'L',
      aria: 'Guard (uses stamina)',
      icon: <Shield className="h-4.5 w-4.5 stroke-[1.75]" />,
      cooldown: 0,
      cooldownMax: 0,
      usesStaminaBar: true,
      unavailable: hud.thorStamina < 6,
      accent: 'ivory',
    },
    {
      id: 'heavy',
      ability: 'heavy',
      keyLabel: 'K',
      aria: 'Heavy Attack',
      icon: <Hammer className="h-4.5 w-4.5 stroke-[1.75]" />,
      cooldown: hud.cooldowns.heavy,
      cooldownMax: hud.cooldowns.heavyMax,
      staminaCost: 20,
      unavailable: hud.thorStamina < 17,
      accent: 'ivory',
    },
    {
      id: 'dodge',
      ability: 'dodge',
      keyLabel: '⇧',
      aria: 'Dodge',
      icon: <MoveRight className="h-4.5 w-4.5 stroke-[1.75]" />,
      cooldown: hud.cooldowns.dodge,
      cooldownMax: hud.cooldowns.dodgeMax,
      staminaCost: 14,
      unavailable: hud.thorStamina < 14,
      accent: 'ivory',
    },
    {
      id: 'jump',
      ability: 'jump',
      keyLabel: '⎵',
      aria: 'Jump',
      icon: <ArrowUp className="h-4.5 w-4.5 stroke-[1.75]" />,
      cooldown: hud.cooldowns.jump,
      cooldownMax: hud.cooldowns.jumpMax,
      accent: 'ivory',
    },
    {
      id: 'throw',
      ability: 'throw',
      keyLabel: 'U',
      aria: 'Stormbreaker Throw',
      icon: <Axe className="h-4.5 w-4.5 stroke-[1.8]" />,
      cooldown: hud.cooldowns.throw,
      cooldownMax: hud.cooldowns.throwMax,
      staminaCost: 16,
      unavailable: !hud.axeAvailable || hud.thorStamina < 16,
      accent: 'thor',
    },
    {
      id: 'lightning',
      ability: 'lightning',
      keyLabel: 'O',
      aria: 'Lightning Strike',
      icon: <Zap className="h-4.5 w-4.5 stroke-[1.8]" />,
      cooldown: hud.cooldowns.lightning,
      cooldownMax: hud.cooldowns.lightningMax,
      staminaCost: 22,
      unavailable: hud.thorStamina < 22,
      accent: 'thor',
    },
    {
      id: 'slam',
      ability: 'slam',
      keyLabel: 'P',
      aria: 'Thunder Slam',
      icon: <Flame className="h-4.5 w-4.5 stroke-[1.8]" />,
      cooldown: hud.cooldowns.slam,
      cooldownMax: hud.cooldowns.slamMax,
      staminaCost: 28,
      unavailable: !hud.axeAvailable || hud.thorStamina < 28,
      accent: 'thor',
    },
    {
      id: 'flight',
      ability: 'flight',
      keyLabel: '⎵',
      aria: 'Controlled Flight',
      icon: <Feather className="h-4 w-4 stroke-[1.8]" />,
      cooldown: hud.cooldowns.flight,
      cooldownMax: hud.cooldowns.flightMax,
      unavailable: hud.thorFlightFuel <= 0.05 && !hud.flightActive,
      accent: 'thor',
    },
    {
      id: 'awakening',
      ability: 'awakening',
      keyLabel: 'Y',
      aria: 'Thunder Awakening',
      icon: <Sparkles className="h-4 w-4 stroke-[1.8]" />,
      cooldown: hud.cooldowns.awakening,
      cooldownMax: hud.cooldowns.awakeningMax,
      energyCost: 55,
      unavailable: hud.thorEnergy < 55 || hud.thorAwakened,
      accent: 'gold',
    },
    {
      id: 'ultimate',
      ability: 'ultimate',
      keyLabel: 'R',
      aria: 'God of Thunder Ultimate',
      icon: <Zap className="h-5 w-5 stroke-[2.1]" />,
      cooldown: hud.cooldowns.ultimate,
      cooldownMax: hud.cooldowns.ultimateMax,
      energyCost: 100,
      unavailable: hud.thorEnergy < 100,
      accent: 'gold',
    },
  ];

  // Trigger subtle ready flash when any cooldown finishes (>0 -> 0)
  useEffect(() => {
    const prev = prevCdRef.current;
    const now = Date.now();
    const updates: Record<string, number> = {};
    for (const s of slots) {
      const was = prev[s.id] ?? 0;
      if (was > 0.01 && s.cooldown <= 0.001) {
        updates[s.id] = now;
      }
      prev[s.id] = s.cooldown;
    }
    if (Object.keys(updates).length > 0) {
      setReadyFlash((old) => ({ ...old, ...updates }));
    }
  });

  // Hide locked abilities completely until unlocked
  const visible = slots.filter((s) => unlocked.has(s.ability));
  const stamRatio = Math.max(0, Math.min(1, hud.thorStamina / Math.max(1, hud.thorMaxStamina)));
  const size = 44;
  const r = size / 2 - 3;
  const circ = 2 * Math.PI * r;
  const now = Date.now();

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex flex-col items-center gap-1 safe-area-hud">
      <div className="flex items-center gap-2 rounded-sm border border-[#ebe6dc]/14 bg-[#101216]/76 px-2.5 py-1.5 backdrop-blur-sm">
        {visible.map((slot) => {
          const onCd = slot.cooldown > 0.01;
          const cdRatio =
            onCd && slot.cooldownMax > 0
              ? Math.max(0, Math.min(1, slot.cooldown / slot.cooldownMax))
              : 0;
          const dimmed = onCd || Boolean(slot.unavailable);
          const flashTs = readyFlash[slot.id] ?? 0;
          const isFlashing = flashTs > 0 && now - flashTs < 600;
          const highlighted = hi === slot.id || (hi === 'jump' && slot.id === 'flight');
          const lacksEnergy = slot.energyCost !== undefined && hud.thorEnergy < slot.energyCost;
          const lacksStamina = slot.staminaCost !== undefined && hud.thorStamina < slot.staminaCost;
          const ringColor =
            slot.usesStaminaBar
              ? stamRatio < 0.15
                ? '#d97757'
                : '#c8a45e'
              : slot.accent === 'gold'
              ? '#c8a45e'
              : slot.accent === 'thor'
              ? '#7fb3d5'
              : '#ebe6dc';

          return (
            <div
              key={`${slot.id}-${isFlashing ? flashTs : 'idle'}`}
              aria-label={slot.aria}
              style={{ width: size, height: size }}
              className={`relative flex items-center justify-center rounded-full border bg-[#161a21]/92 transition-all duration-150 ${
                !dimmed && slot.accent === 'gold'
                  ? 'border-[#c8a45e]/90 shadow-[0_0_12px_rgba(200,164,94,0.38)]'
                  : !dimmed && slot.accent === 'thor'
                  ? 'border-[#7fb3d5]/80 shadow-[0_0_10px_rgba(127,179,213,0.28)]'
                  : dimmed
                  ? 'border-[#ebe6dc]/14'
                  : 'border-[#ebe6dc]/32'
              } ${highlighted ? 'tutorial-highlight' : ''} ${
                isFlashing ? 'ability-ready-flash' : ''
              }`}
            >
              {/* Circular SVG progress ring (cooldown countdown OR Guard stamina meter) */}
              {slot.usesStaminaBar ? (
                <svg
                  className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
                  viewBox={`0 0 ${size} ${size}`}
                >
                  <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    fill="none"
                    stroke="rgba(235,230,220,0.08)"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    fill="none"
                    stroke={ringColor}
                    strokeWidth="2.5"
                    strokeDasharray={circ}
                    strokeDashoffset={circ * (1 - stamRatio)}
                  />
                </svg>
              ) : (
                cdRatio > 0 && (
                  <svg
                    className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
                    viewBox={`0 0 ${size} ${size}`}
                  >
                    <circle
                      cx={size / 2}
                      cy={size / 2}
                      r={r}
                      fill="none"
                      stroke="rgba(235,230,220,0.12)"
                      strokeWidth="2.5"
                    />
                    <circle
                      cx={size / 2}
                      cy={size / 2}
                      r={r}
                      fill="none"
                      stroke={ringColor}
                      strokeWidth="2.5"
                      strokeDasharray={circ}
                      strokeDashoffset={circ * (1 - cdRatio)}
                    />
                  </svg>
                )
              )}

              {/* Darkened icon while unavailable or cooling down */}
              <span
                className={`pointer-events-none transition-opacity duration-150 ${
                  onCd
                    ? 'opacity-28'
                    : dimmed
                    ? 'opacity-42'
                    : slot.accent === 'gold'
                    ? 'text-[#f2d694] opacity-100'
                    : slot.accent === 'thor'
                    ? 'text-[#a8d4ef] opacity-100'
                    : 'text-[#ebe6dc] opacity-100'
                }`}
              >
                {slot.icon}
              </span>

              {/* Remaining cooldown seconds overlay */}
              {onCd && (
                <span className="font-num pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-black/48 text-[11px] font-bold text-[#ebe6dc]">
                  {formatCooldownLabel(slot.cooldown)}
                </span>
              )}

              {/* Keybind badge (top-left) */}
              <span className="pointer-events-none absolute -top-1 -left-1 rounded-[2px] border border-[#ebe6dc]/20 bg-[#101216] px-1 text-[8px] font-semibold leading-[11px] text-[#ebe6dc]/75">
                {slot.keyLabel}
              </span>

              {/* Energy cost badge (bottom-right) */}
              {slot.energyCost !== undefined && !onCd && (
                <span
                  className={`font-num pointer-events-none absolute -bottom-1 -right-1 rounded-[2px] border px-1 text-[8px] font-bold leading-[11px] ${
                    lacksEnergy
                      ? 'border-[#ebe6dc]/18 bg-[#101216] text-[#9e9b93]'
                      : 'border-[#c8a45e]/80 bg-[#1a160c] text-[#f2d694]'
                  }`}
                >
                  {slot.energyCost}
                </span>
              )}

              {/* Stamina deficit indicator dot */}
              {slot.energyCost === undefined && lacksStamina && !onCd && (
                <span
                  title="Low stamina"
                  className="pointer-events-none absolute -bottom-0.5 right-0 h-2 w-2 rounded-full border border-[#101216] bg-[#d97757]"
                />
              )}
            </div>
          );
        })}

        {hud.cooldowns.cdrPercent > 0 && (
          <span className="font-num ml-1 border-l border-[#ebe6dc]/14 pl-2 text-[10px] font-semibold text-[#c8a45e]">
            -{hud.cooldowns.cdrPercent}%
          </span>
        )}
      </div>
    </div>
  );
}
