import { ARENA_MAP, DEFAULT_SETTINGS } from './constants';
import type { BestStats, CampaignSave, GameSettings, GraphicsPreset, UnlockableAbility } from './types';

const SETTINGS_KEY = 'doomfall_settings_v3';
const LEGACY_SETTINGS_KEYS = ['doomfall_settings_v2', 'doomfall_settings_v1'];
const CAMPAIGN_KEY = 'doomfall_campaign_v3';
const STATS_KEY = 'doomfall_stats_v1';

export const DEFAULT_BEST_STATS: BestStats = {
  victories: 0,
  bestTimeSec: null,
  bestCombo: 0,
  totalParries: 0,
};

export function createDefaultCampaignSave(): CampaignSave {
  return {
    currentLevel: 1,
    highestUnlockedLevel: 1,
    xp: 0,
    totalVictories: 0,
    bestCombo: 0,
    totalParries: 0,
    completedTutorials: [],
    levels: {},
  };
}

export function migrateGraphicsPreset(raw: unknown): GraphicsPreset {
  if (raw === 'performance') return 'low';
  if (raw === 'balanced') return 'medium';
  if (raw === 'low' || raw === 'medium' || raw === 'high' || raw === 'ultra' || raw === 'auto') {
    return raw;
  }
  return 'auto';
}

function clamp01(val: unknown, fallback: number, min = 0, max = 1): number {
  return typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : fallback;
}

export function normalizeSettings(partial: Record<string, unknown> | null | undefined): GameSettings {
  if (!partial) return { ...DEFAULT_SETTINGS, customControlOffsets: {} };
  const arenaCandidate = String(partial.arena ?? DEFAULT_SETTINGS.arena);
  const arena = arenaCandidate in ARENA_MAP ? (arenaCandidate as GameSettings['arena']) : DEFAULT_SETTINGS.arena;
  const selRaw = String(partial.arenaSelection ?? arena);
  const arenaSelection: GameSettings['arenaSelection'] =
    selRaw === 'random' || selRaw === 'city' || selRaw === 'empire' || selRaw === 'mountain'
      ? selRaw
      : arena;
  const difficulty =
    partial.difficulty === 'hardcore' || partial.difficulty === 'balanced' || partial.difficulty === 'forgiving'
      ? partial.difficulty
      : 'hardcore';
  const quality = (v: unknown, fallback: 'low' | 'medium' | 'high') =>
    v === 'low' || v === 'medium' || v === 'high' ? v : fallback;
  const shadowQuality =
    partial.shadowQuality === 'off' ||
    partial.shadowQuality === 'low' ||
    partial.shadowQuality === 'medium' ||
    partial.shadowQuality === 'high'
      ? partial.shadowQuality
      : DEFAULT_SETTINGS.shadowQuality;
  const fpsLimit = partial.fpsLimit === 30 || partial.fpsLimit === 60 || partial.fpsLimit === 0 ? partial.fpsLimit : 60;
  const touchMode =
    partial.touchMode === 'auto' || partial.touchMode === 'always' || partial.touchMode === 'hidden'
      ? partial.touchMode
      : 'auto';

  return {
    ...DEFAULT_SETTINGS,
    ...(partial as Partial<GameSettings>),
    difficulty,
    arena,
    arenaSelection,
    tutorialAssistance: partial.tutorialAssistance === undefined ? true : Boolean(partial.tutorialAssistance),
    shakeIntensity: clamp01(partial.shakeIntensity, DEFAULT_SETTINGS.shakeIntensity),
    damageIndicators: partial.damageIndicators === undefined ? true : Boolean(partial.damageIndicators),
    combatHints: partial.combatHints === undefined ? true : Boolean(partial.combatHints),
    graphics: migrateGraphicsPreset(partial.graphics),
    renderScale: clamp01(partial.renderScale, DEFAULT_SETTINGS.renderScale, 0.5, 1.0),
    textureQuality: quality(partial.textureQuality, DEFAULT_SETTINGS.textureQuality),
    shadowQuality,
    effectsQuality: quality(partial.effectsQuality, DEFAULT_SETTINGS.effectsQuality),
    antiAliasing: partial.antiAliasing === undefined ? true : Boolean(partial.antiAliasing),
    fpsLimit,
    showFps: Boolean(partial.showFps),
    muted: Boolean(partial.muted),
    masterVolume: clamp01(partial.masterVolume, DEFAULT_SETTINGS.masterVolume),
    musicVolume: clamp01(partial.musicVolume, DEFAULT_SETTINGS.musicVolume),
    sfxVolume: clamp01(partial.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    stormVolume: clamp01(partial.stormVolume, DEFAULT_SETTINGS.stormVolume),
    touchMode,
    controlScale: clamp01(partial.controlScale, DEFAULT_SETTINGS.controlScale, 0.72, 1.35),
    controlOpacity: clamp01(partial.controlOpacity, DEFAULT_SETTINGS.controlOpacity, 0.35, 1.0),
    joystickSensitivity: clamp01(partial.joystickSensitivity, DEFAULT_SETTINGS.joystickSensitivity, 0.6, 1.5),
    leftHanded: Boolean(partial.leftHanded),
    haptics: partial.haptics === undefined ? true : Boolean(partial.haptics),
    customControlOffsets:
      partial.customControlOffsets && typeof partial.customControlOffsets === 'object'
        ? (partial.customControlOffsets as GameSettings['customControlOffsets'])
        : {},
    reducedShake: Boolean(partial.reducedShake),
    reducedFlashes: Boolean(partial.reducedFlashes),
    highContrast: Boolean(partial.highContrast),
    largeText: Boolean(partial.largeText),
    tutorialCompleted: Boolean(partial.tutorialCompleted),
  };
}

export function loadSettings(): GameSettings {
  try {
    let raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      for (const k of LEGACY_SETTINGS_KEYS) {
        raw = window.localStorage.getItem(k);
        if (raw) break;
      }
    }
    if (!raw) return { ...DEFAULT_SETTINGS, customControlOffsets: {} };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return normalizeSettings(parsed);
  } catch {
    return { ...DEFAULT_SETTINGS, customControlOffsets: {} };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function loadCampaignSave(): CampaignSave {
  try {
    const raw = window.localStorage.getItem(CAMPAIGN_KEY);
    if (!raw) return createDefaultCampaignSave();
    const parsed = JSON.parse(raw) as Partial<CampaignSave>;
    const base = createDefaultCampaignSave();
    const highest = Math.max(1, Math.min(30, Math.round(parsed.highestUnlockedLevel ?? 1)));
    const current = Math.max(1, Math.min(highest, Math.round(parsed.currentLevel ?? highest)));
    return {
      ...base,
      ...parsed,
      currentLevel: current,
      highestUnlockedLevel: highest,
      xp: Math.max(0, Math.floor(parsed.xp ?? 0)),
      completedTutorials: Array.isArray(parsed.completedTutorials)
        ? (parsed.completedTutorials as UnlockableAbility[])
        : [],
      levels: parsed.levels && typeof parsed.levels === 'object' ? parsed.levels : {},
    };
  } catch {
    return createDefaultCampaignSave();
  }
}

export function saveCampaignSave(save: CampaignSave): void {
  try {
    window.localStorage.setItem(CAMPAIGN_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage errors
  }
}

export function recordCampaignBattle(
  prev: CampaignSave,
  level: number,
  victory: boolean,
  timeSec: number,
  maxCombo: number,
  parries: number,
  xpEarned: number,
  starsEarned: number
): CampaignSave {
  const prevRec = prev.levels[level];
  const nextLevels = { ...prev.levels };
  if (victory) {
    nextLevels[level] = {
      cleared: true,
      bestTimeSec: prevRec?.bestTimeSec == null ? timeSec : Math.min(prevRec.bestTimeSec, timeSec),
      bestStars: Math.max(prevRec?.bestStars ?? 0, starsEarned),
    };
  }
  const highestUnlockedLevel = victory ? Math.min(30, Math.max(prev.highestUnlockedLevel, level + 1)) : prev.highestUnlockedLevel;
  const currentLevel = victory ? Math.min(30, level + 1) : level;
  const next: CampaignSave = {
    ...prev,
    currentLevel,
    highestUnlockedLevel,
    xp: prev.xp + Math.max(0, Math.round(xpEarned)),
    totalVictories: prev.totalVictories + (victory ? 1 : 0),
    bestCombo: Math.max(prev.bestCombo, maxCombo),
    totalParries: prev.totalParries + parries,
    levels: nextLevels,
  };
  saveCampaignSave(next);
  return next;
}

export function markAbilityTutorialComplete(prev: CampaignSave, ability: UnlockableAbility): CampaignSave {
  if (prev.completedTutorials.includes(ability)) return prev;
  const next: CampaignSave = {
    ...prev,
    completedTutorials: [...prev.completedTutorials, ability],
  };
  saveCampaignSave(next);
  return next;
}

export function loadBestStats(): BestStats {
  try {
    const raw = window.localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_BEST_STATS };
    const parsed = JSON.parse(raw) as Partial<BestStats>;
    return { ...DEFAULT_BEST_STATS, ...parsed };
  } catch {
    return { ...DEFAULT_BEST_STATS };
  }
}

export function recordMatchStats(
  victory: boolean,
  timeSec: number,
  maxCombo: number,
  parries: number
): BestStats {
  const prev = loadBestStats();
  const next: BestStats = {
    victories: prev.victories + (victory ? 1 : 0),
    bestTimeSec:
      victory && (prev.bestTimeSec === null || timeSec < prev.bestTimeSec)
        ? timeSec
        : prev.bestTimeSec,
    bestCombo: Math.max(prev.bestCombo, maxCombo),
    totalParries: prev.totalParries + parries,
  };
  try {
    window.localStorage.setItem(STATS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}
