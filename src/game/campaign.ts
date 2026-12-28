import type { ActionButton, ArenaId, ArenaSelection, BossPhase, DoomMoveId, UnlockableAbility } from './types';

export interface AbilityUnlockMeta {
  ability: UnlockableAbility;
  unlockLevel: number;
  name: string;
  shortLabel: string;
  description: string;
  keyHint: string;
}

export const ABILITY_UNLOCKS: AbilityUnlockMeta[] = [
  {
    ability: 'move',
    unlockLevel: 1,
    name: 'Movement',
    shortLabel: 'Move',
    description: 'Advance, retreat, and space yourself against Doctor Doom.',
    keyHint: 'A / D or Joystick',
  },
  {
    ability: 'light',
    unlockLevel: 1,
    name: 'Basic Attack',
    shortLabel: 'Strike',
    description: 'Fast three-hit close combat combo that builds Thunder energy.',
    keyHint: 'J / Z',
  },
  {
    ability: 'block',
    unlockLevel: 1,
    name: 'Guard & Parry',
    shortLabel: 'Guard',
    description: 'Hold to absorb strikes; tap on impact for a timed parry.',
    keyHint: 'L / C',
  },
  {
    ability: 'heavy',
    unlockLevel: 2,
    name: 'Heavy Stormbreaker',
    shortLabel: 'Heavy',
    description: 'High-impact axe cleave that breaks guards and staggers Doom.',
    keyHint: 'K / X',
  },
  {
    ability: 'dodge',
    unlockLevel: 3,
    name: 'Evade Roll',
    shortLabel: 'Dodge',
    description: 'Quick invulnerable burst to slip past heavy strikes and spells.',
    keyHint: 'Shift / I',
  },
  {
    ability: 'jump',
    unlockLevel: 4,
    name: 'Jump & Aerial Strike',
    shortLabel: 'Jump',
    description: 'Leap over ground traps and deliver diving aerial blows.',
    keyHint: 'Space',
  },
  {
    ability: 'throw',
    unlockLevel: 5,
    name: 'Stormbreaker Throw',
    shortLabel: 'Throw',
    description: 'Hurl Stormbreaker through Doom and strike again on recall.',
    keyHint: 'U',
  },
  {
    ability: 'lightning',
    unlockLevel: 7,
    name: 'Lightning Strike',
    shortLabel: 'Bolt',
    description: 'Call a skyward bolt onto Doom’s position from any range.',
    keyHint: 'O',
  },
  {
    ability: 'slam',
    unlockLevel: 10,
    name: 'Thunder Slam',
    shortLabel: 'Slam',
    description: 'Vault forward and shatter the ground with an armored shockwave.',
    keyHint: 'P',
  },
  {
    ability: 'flight',
    unlockLevel: 15,
    name: 'Controlled Flight',
    shortLabel: 'Flight',
    description: 'Hold Jump in mid-air to hover and maneuver above sorcery.',
    keyHint: 'Hold Space',
  },
  {
    ability: 'awakening',
    unlockLevel: 20,
    name: 'Thunder Awakening',
    shortLabel: 'Awaken',
    description: 'Channel Asgardian power at 55% energy for amplified speed and damage.',
    keyHint: 'Y',
  },
  {
    ability: 'ultimate',
    unlockLevel: 25,
    name: 'God of Thunder',
    shortLabel: 'Ultimate',
    description: 'At 100% energy, unleash a devastating sky-shattering lightning barrage.',
    keyHint: 'R / Enter',
  },
];

export const ABILITY_META_MAP: Record<UnlockableAbility, AbilityUnlockMeta> = ABILITY_UNLOCKS.reduce(
  (acc, item) => {
    acc[item.ability] = item;
    return acc;
  },
  {} as Record<UnlockableAbility, AbilityUnlockMeta>
);

export type DoomTierId = 'iron' | 'tactician' | 'sorcerer' | 'sovereign';

export interface DoomTierConfig {
  id: DoomTierId;
  name: string;
  maxPhase: BossPhase;
  allowedMoves: DoomMoveId[];
  canBlock: boolean;
  canDodge: boolean;
  canCounter: boolean;
  canShield: boolean;
  canTeleport: boolean;
  canAbsorb: boolean;
  canLevitate: boolean;
  canUltimate: boolean;
  aggressionMult: number;
  reactionOffset: number; // positive = slower reaction for early levels
}

export interface CampaignLevelDef {
  level: number;
  title: string;
  subtitle: string;
  arena: ArenaId;
  doomTier: DoomTierId;
  doomHpMult: number;
  doomDamageMult: number;
  xpReward: number;
  unlocks: UnlockableAbility[];
  isBossMilestone: boolean;
  storyLockedArena: boolean;
}

const ARENA_CYCLE: ArenaId[] = ['city', 'empire', 'mountain'];

const LEVEL_TITLES: Record<number, [string, string]> = {
  1: ['First Contact', 'Shattered Avenue'],
  2: ['Iron Resolve', 'Latverian Vanguard'],
  3: ['Breaching the Guard', 'Storm Approaching'],
  4: ['High Ground', 'Falling Concrete'],
  5: ['The Axe Returns', 'Throne Hall Skirmish'],
  6: ['Emerald Shadow', 'Courtyard Duel'],
  7: ['Skybreak', 'Ridge of Thunder'],
  8: ['Steel Against Steel', 'Broken Overpass'],
  9: ['Royal Decree', 'Imperial Nave'],
  10: ['Shatterpoint', 'Sovereign Peak'],
  11: ['Ash and Iron', 'Downtown Ruin'],
  12: ['Warded Throne', 'Arcane Bastion'],
  13: ['Gale Force', 'Basalt Spire'],
  14: ['Silent Volley', 'Crater Boulevard'],
  15: ['Ascension', 'Above the Storm'],
  16: ['Mirror Step', 'Hall of Banners'],
  17: ['Tempest Line', 'Crossfire Block'],
  18: ['Siphoned Fury', 'Sanctum Gate'],
  19: ['Cold Summit', 'Windward Cliff'],
  20: ['Awakened Blood', 'Crown of Lightning'],
  21: ['Scorched Marble', 'Inner Keep'],
  22: ['Fallen Monolith', 'Alpine Tempest'],
  23: ['No Retreat', 'Zero Hour'],
  24: ['Iron Tyrant', 'High Altar'],
  25: ['God of Thunder', 'Eye of the Storm'],
  26: ['Wrath Unbound', 'Black Sky'],
  27: ['Shattered Crown', 'Sovereign Fall'],
  28: ['Obsidian Reckoning', 'Throneroom Siege'],
  29: ['Final Tempest', 'Summit Ascent'],
  30: ['Doomfall', 'The Sovereign Confrontation'],
};

export const CAMPAIGN_LEVELS: CampaignLevelDef[] = Array.from({ length: 30 }, (_, idx) => {
  const level = idx + 1;
  const [title, subtitle] = LEVEL_TITLES[level] ?? [`Trial ${level}`, 'Storm Confrontation'];
  const unlocks = ABILITY_UNLOCKS.filter((a) => a.unlockLevel === level && level > 1).map((a) => a.ability);

  // Pick arena with intentional milestone variety
  let arena: ArenaId = ARENA_CYCLE[idx % ARENA_CYCLE.length];
  if (level === 1) arena = 'city';
  else if (level === 5 || level === 12 || level === 20 || level === 30) arena = 'empire';
  else if (level === 7 || level === 10 || level === 15 || level === 25) arena = 'mountain';

  const doomTier: DoomTierId =
    level <= 6 ? 'iron' : level <= 14 ? 'tactician' : level <= 24 ? 'sorcerer' : 'sovereign';

  // Gentle, meaningful scaling rather than spongy HP bloat
  const doomHpMult = 0.62 + (level - 1) * 0.026 + (level >= 25 ? 0.14 : 0) + (level === 30 ? 0.18 : 0);
  const doomDamageMult = 0.68 + (level - 1) * 0.017 + (level === 30 ? 0.1 : 0);
  const xpReward = 90 + level * 28 + (level % 5 === 0 ? 120 : 0);

  return {
    level,
    title,
    subtitle,
    arena,
    doomTier,
    doomHpMult: Number(doomHpMult.toFixed(3)),
    doomDamageMult: Number(doomDamageMult.toFixed(3)),
    xpReward,
    unlocks,
    isBossMilestone: level === 10 || level === 15 || level === 20 || level === 25 || level === 30,
    storyLockedArena: level === 1 || level === 5 || level === 10 || level === 15 || level === 20 || level === 25 || level === 30,
  };
});

export function getCampaignLevel(level: number): CampaignLevelDef {
  const clamped = Math.max(1, Math.min(30, Math.round(level)));
  return CAMPAIGN_LEVELS[clamped - 1];
}

export function resolveArenaSelection(
  selection: ArenaSelection,
  rng: () => number = Math.random
): ArenaId {
  if (selection === 'random') {
    const idx = Math.floor(rng() * ARENA_CYCLE.length) % ARENA_CYCLE.length;
    return ARENA_CYCLE[Math.max(0, idx)];
  }
  return selection;
}

export function resolveCampaignBattleArena(
  level: number,
  selection: ArenaSelection,
  rng: () => number = Math.random
): ArenaId {
  const def = getCampaignLevel(level);
  if (def.storyLockedArena) return def.arena;
  return resolveArenaSelection(selection, rng);
}

export function getUnlockedAbilities(level: number): UnlockableAbility[] {
  const clamped = Math.max(1, Math.min(30, Math.round(level)));
  return ABILITY_UNLOCKS.filter((a) => a.unlockLevel <= clamped).map((a) => a.ability);
}

export function actionToAbility(action: ActionButton): UnlockableAbility {
  switch (action) {
    case 'light':
      return 'light';
    case 'block':
      return 'block';
    case 'heavy':
      return 'heavy';
    case 'dodge':
      return 'dodge';
    case 'jump':
      return 'jump';
    case 'throw':
      return 'throw';
    case 'lightning':
      return 'lightning';
    case 'slam':
      return 'slam';
    case 'awakening':
      return 'awakening';
    case 'ultimate':
      return 'ultimate';
  }
}

export function isActionUnlocked(action: ActionButton, activeLevel: number): boolean {
  const ability = actionToAbility(action);
  const meta = ABILITY_META_MAP[ability];
  return activeLevel >= meta.unlockLevel;
}

export function isAbilityUnlocked(ability: UnlockableAbility, activeLevel: number): boolean {
  return activeLevel >= ABILITY_META_MAP[ability].unlockLevel;
}

export function getThorPowerLevel(xp: number): number {
  let lvl = 1;
  let remaining = Math.max(0, Math.floor(xp));
  while (lvl < 30) {
    const need = getXpForNextLevel(lvl);
    if (remaining < need) break;
    remaining -= need;
    lvl++;
  }
  return lvl;
}

export function getXpForNextLevel(powerLevel: number): number {
  return 100 + (Math.max(1, powerLevel) - 1) * 55;
}

export function getXpProgressInLevel(xp: number): { level: number; current: number; required: number } {
  let level = 1;
  let remaining = Math.max(0, Math.floor(xp));
  while (level < 30) {
    const req = getXpForNextLevel(level);
    if (remaining < req) return { level, current: remaining, required: req };
    remaining -= req;
    level++;
  }
  return { level: 30, current: 1, required: 1 };
}

export function getThorCooldownReduction(powerLevel: number): number {
  const clamped = Math.max(1, Math.min(30, Math.floor(powerLevel)));
  // Smooth recovery improvement up to hard 30% cap (reached at level 26+)
  return Number(Math.min(0.3, (clamped - 1) * 0.012).toFixed(3));
}

export function getEffectiveCooldown(baseCooldown: number, powerLevel: number): number {
  if (baseCooldown <= 0) return 0;
  const cdr = getThorCooldownReduction(powerLevel);
  return Number((baseCooldown * (1 - cdr)).toFixed(2));
}

export function getThorUpgradeStats(xp: number): {
  maxHp: number;
  damageMult: number;
  defenseMult: number;
  cooldownReduction: number;
  staminaRegenMult: number;
} {
  const powerLevel = getThorPowerLevel(xp);
  const cooldownReduction = getThorCooldownReduction(powerLevel);
  return {
    maxHp: Math.round(1000 + (powerLevel - 1) * 18),
    damageMult: Number((1 + (powerLevel - 1) * 0.018).toFixed(3)),
    defenseMult: Number(Math.max(0.76, 1 - (powerLevel - 1) * 0.008).toFixed(3)),
    cooldownReduction,
    staminaRegenMult: Number((1 + (powerLevel - 1) * 0.01).toFixed(3)),
  };
}

export function getDoomTierConfig(level: number): DoomTierConfig {
  const lvl = getCampaignLevel(level);
  switch (lvl.doomTier) {
    case 'iron':
      return {
        id: 'iron',
        name: 'Iron Vanguard',
        maxPhase: 1,
        allowedMoves: ['doom_punch_1', 'doom_punch_2', 'doom_kick', 'doom_energy_strike', 'doom_blast'],
        canBlock: level >= 2,
        canDodge: level >= 3,
        canCounter: false,
        canShield: false,
        canTeleport: false,
        canAbsorb: false,
        canLevitate: false,
        canUltimate: false,
        aggressionMult: 0.72 + (level - 1) * 0.04,
        reactionOffset: Math.max(0, 0.14 - (level - 1) * 0.02),
      };
    case 'tactician':
      return {
        id: 'tactician',
        name: 'Latverian Tactician',
        maxPhase: 2,
        allowedMoves: [
          'doom_punch_1',
          'doom_punch_2',
          'doom_kick',
          'doom_grapple',
          'doom_counter',
          'doom_energy_strike',
          'doom_blast',
          'doom_shield',
          'doom_teleport',
          'doom_trap',
        ],
        canBlock: true,
        canDodge: true,
        canCounter: level >= 9,
        canShield: true,
        canTeleport: level >= 10,
        canAbsorb: false,
        canLevitate: false,
        canUltimate: false,
        aggressionMult: 0.92 + (level - 7) * 0.025,
        reactionOffset: 0.04,
      };
    case 'sorcerer':
      return {
        id: 'sorcerer',
        name: 'Master of Sorcery',
        maxPhase: 3,
        allowedMoves: [
          'doom_punch_1',
          'doom_punch_2',
          'doom_kick',
          'doom_grapple',
          'doom_counter',
          'doom_energy_strike',
          'doom_blast',
          'doom_barrage',
          'doom_shield',
          'doom_teleport',
          'doom_trap',
          'doom_absorb',
          'doom_levitate',
        ],
        canBlock: true,
        canDodge: true,
        canCounter: true,
        canShield: true,
        canTeleport: true,
        canAbsorb: level >= 18,
        canLevitate: true,
        canUltimate: false,
        aggressionMult: 1.05 + (level - 15) * 0.02,
        reactionOffset: 0,
      };
    case 'sovereign':
      return {
        id: 'sovereign',
        name: level === 30 ? 'Sovereign of Doomfall' : 'Sovereign Doom',
        maxPhase: 3,
        allowedMoves: [
          'doom_punch_1',
          'doom_punch_2',
          'doom_kick',
          'doom_grapple',
          'doom_counter',
          'doom_energy_strike',
          'doom_blast',
          'doom_barrage',
          'doom_shield',
          'doom_teleport',
          'doom_trap',
          'doom_absorb',
          'doom_levitate',
          'ultimate_doom',
        ],
        canBlock: true,
        canDodge: true,
        canCounter: true,
        canShield: true,
        canTeleport: true,
        canAbsorb: true,
        canLevitate: true,
        canUltimate: true,
        aggressionMult: 1.16 + (level - 25) * 0.035,
        reactionOffset: -0.02,
      };
  }
}

export function computeStarsEarned(hpRatio: number, parries: number, elapsedSec: number): number {
  let stars = 1;
  if (hpRatio >= 0.45 || parries >= 2) stars++;
  if (hpRatio >= 0.72 || elapsedSec <= 75) stars++;
  return Math.min(3, stars);
}
