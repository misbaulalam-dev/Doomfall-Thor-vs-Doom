export type GamePhase =
  | 'loading'
  | 'title'
  | 'intro'
  | 'playing'
  | 'tutorial'
  | 'paused'
  | 'victory'
  | 'defeat';

export type ArenaId = 'city' | 'empire' | 'mountain';

export type ArenaSelection = ArenaId | 'random';

export type Difficulty = 'hardcore' | 'balanced' | 'forgiving';

export type GraphicsPreset = 'auto' | 'low' | 'medium' | 'high' | 'ultra';

export type QualityTier = 'low' | 'medium' | 'high';

export type ShadowQuality = 'off' | 'low' | 'medium' | 'high';

export type FpsLimit = 0 | 30 | 60;

export type TouchMode = 'auto' | 'always' | 'hidden';

export type BossPhase = 1 | 2 | 3;

export type FighterId = 'thor' | 'doom';

export type MusicState = 'menu' | 'phase1' | 'phase2' | 'phase3' | 'victory' | 'defeat';

export type UnlockableAbility =
  | 'move'
  | 'light'
  | 'block'
  | 'heavy'
  | 'dodge'
  | 'jump'
  | 'throw'
  | 'lightning'
  | 'slam'
  | 'flight'
  | 'awakening'
  | 'ultimate';

export type CombatState =
  | 'idle'
  | 'move'
  | 'jump'
  | 'fly'
  | 'dodge'
  | 'block'
  | 'parry_success'
  | 'attack'
  | 'hitstun'
  | 'knockdown'
  | 'wakeup'
  | 'teleport'
  | 'absorb'
  | 'phase_transition'
  | 'victory'
  | 'defeat';

export type ThorMoveId =
  | 'light_1'
  | 'light_2'
  | 'light_3'
  | 'heavy_slash'
  | 'uppercut'
  | 'air_light'
  | 'air_slam'
  | 'axe_throw'
  | 'lightning_strike'
  | 'thunder_slam'
  | 'awakening'
  | 'ultimate_thor';

export type DoomMoveId =
  | 'doom_punch_1'
  | 'doom_punch_2'
  | 'doom_kick'
  | 'doom_grapple'
  | 'doom_counter'
  | 'doom_energy_strike'
  | 'doom_blast'
  | 'doom_barrage'
  | 'doom_shield'
  | 'doom_teleport'
  | 'doom_trap'
  | 'doom_absorb'
  | 'doom_levitate'
  | 'ultimate_doom';

export type MoveId = ThorMoveId | DoomMoveId;

export type MovePhase = 'startup' | 'active' | 'recovery';

export interface MoveDef {
  id: MoveId;
  owner: FighterId;
  label: string;
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  chipDamage: number;
  staminaCost: number;
  energyGain: number;
  energyCost: number;
  cooldown: number;
  rangeX: number;
  rangeY: number;
  offsetX: number;
  offsetY: number;
  knockbackX: number;
  knockbackY: number;
  hitstun: number;
  hitstop: number;
  lungeX: number;
  lungeY: number;
  knockdown?: boolean;
  unblockable?: boolean;
  requiresAxe?: boolean;
  usesPunchFallback?: boolean;
  armorDuringActive?: boolean;
  invulnDuringStartup?: boolean;
  isSpecial?: boolean;
  isUltimate?: boolean;
  isProjectile?: boolean;
  isShockwave?: boolean;
  isInterruptible?: boolean;
}

export interface ArenaMeta {
  id: ArenaId;
  name: string;
  subtitle: string;
  atmosphere: string;
  accentHex: string;
  bgHex: string;
  fogHex: string;
  rainIntensity: number;
  ambientKind: 'city' | 'empire' | 'mountain';
}

export interface ControlOffset {
  dx: number;
  dy: number;
}

export interface GameSettings {
  // Gameplay
  difficulty: Difficulty;
  arena: ArenaId;
  arenaSelection: ArenaSelection;
  tutorialAssistance: boolean;
  shakeIntensity: number;
  damageIndicators: boolean;
  combatHints: boolean;
  // Graphics
  graphics: GraphicsPreset;
  renderScale: number; // 0.5..1.0
  textureQuality: QualityTier;
  shadowQuality: ShadowQuality;
  effectsQuality: QualityTier;
  antiAliasing: boolean;
  fpsLimit: FpsLimit;
  showFps: boolean;
  // Audio
  muted: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  stormVolume: number;
  // Controls
  touchMode: TouchMode;
  controlScale: number;
  controlOpacity: number;
  joystickSensitivity: number;
  leftHanded: boolean;
  haptics: boolean;
  customControlOffsets: Partial<Record<ActionButton | 'joystick', ControlOffset>>;
  // Accessibility
  reducedShake: boolean;
  reducedFlashes: boolean;
  highContrast: boolean;
  largeText: boolean;
  // Legacy / quick flag
  tutorialCompleted: boolean;
}

export interface LevelRecord {
  cleared: boolean;
  bestTimeSec: number | null;
  bestStars: number; // 0..3
}

export interface CampaignSave {
  currentLevel: number; // 1..30 (latest played / next to continue)
  highestUnlockedLevel: number; // 1..30
  xp: number;
  totalVictories: number;
  bestCombo: number;
  totalParries: number;
  completedTutorials: UnlockableAbility[];
  levels: Record<number, LevelRecord>;
}

export interface BestStats {
  victories: number;
  bestTimeSec: number | null;
  bestCombo: number;
  totalParries: number;
}

export interface MatchStats {
  elapsedSec: number;
  damageDealt: number;
  damageTaken: number;
  parries: number;
  maxCombo: number;
  interrupts: number;
  ultimateUses: number;
  bossPhaseReached: BossPhase;
  xpEarned: number;
  levelCleared: number;
  newlyUnlockedAbility: UnlockableAbility | null;
  nextLevelAvailable: number | null;
  starsEarned: number;
}

export interface BufferedAction {
  action: ActionButton;
  timestamp: number;
}

export type ActionButton =
  | 'light'
  | 'heavy'
  | 'block'
  | 'dodge'
  | 'jump'
  | 'throw'
  | 'lightning'
  | 'slam'
  | 'awakening'
  | 'ultimate';

export interface InputSnapshot {
  moveX: number;
  moveY: number;
  jumpHeld: boolean;
  blockHeld: boolean;
  dodgeHeld: boolean;
  lightHeld: boolean;
  heavyHeld: boolean;
}

export interface CooldownView {
  light: number;
  lightMax: number;
  heavy: number;
  heavyMax: number;
  dodge: number;
  dodgeMax: number;
  jump: number;
  jumpMax: number;
  throw: number;
  throwMax: number;
  lightning: number;
  lightningMax: number;
  slam: number;
  slamMax: number;
  flight: number;
  flightMax: number;
  awakening: number;
  awakeningMax: number;
  ultimate: number;
  ultimateMax: number;
  cdrPercent: number;
}

export interface BannerEvent {
  id: number;
  text: string;
  tone: 'blue' | 'green' | 'amber' | 'red' | 'white';
  ttl: number;
}

export interface DamagePopup {
  id: number;
  x: number; // screen % 0..100
  y: number; // screen % 0..100
  value: number;
  kind: 'thor' | 'doom' | 'crit' | 'parry';
  ttl: number;
}

export type TutorialHighlight = ActionButton | 'joystick' | null;

export interface TutorialSnapshot {
  active: boolean;
  stepIndex: number;
  totalSteps: number;
  title: string;
  instruction: string;
  progress: number;
  goal: number;
  highlight: TutorialHighlight;
  justCompleted: boolean;
  completedAll: boolean;
  abilityFocus: UnlockableAbility | null;
  cooldownHint?: string | null;
}

export interface HudSnapshot {
  phase: GamePhase;
  arena: ArenaId;
  campaignLevel: number;
  campaignLevelTitle: string;
  doomTierName: string;
  playerPowerLevel: number;
  unlockedAbilities: UnlockableAbility[];
  newlyUnlockedAbility: UnlockableAbility | null;
  bossPhase: BossPhase;
  thorHp: number;
  thorMaxHp: number;
  thorStamina: number;
  thorMaxStamina: number;
  thorEnergy: number;
  thorAwakened: boolean;
  thorAwakenTimer: number;
  thorFlightFuel: number;
  axeAvailable: boolean;
  axeState: 'held' | 'throwing' | 'returning';
  thorCombo: number;
  thorState: CombatState;
  doomHp: number;
  doomMaxHp: number;
  doomShieldActive: boolean;
  doomShieldHp: number;
  doomShieldMaxHp: number;
  doomAbsorbActive: boolean;
  doomChargingUltimate: boolean;
  doomUltimateProgress: number;
  doomEnergy: number;
  doomState: CombatState;
  matchTime: number;
  cooldowns: CooldownView;
  flightActive: boolean;
  stats: MatchStats;
  banner: BannerEvent | null;
  damagePopups: DamagePopup[];
  tutorial: TutorialSnapshot | null;
  adaptiveQualityLabel: string;
  fps: number;
  webglLost: boolean;
  isTouchDevice: boolean;
  customMusicLoaded: Record<MusicState, boolean>;
  mainSoundtrackLoaded: boolean;
  mainSoundtrackName: string | null;
}
