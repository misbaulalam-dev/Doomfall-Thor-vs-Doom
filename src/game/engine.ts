import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { DoomTacticalAI } from './ai';
import { updateFighterRigPose } from './animator';
import { type ArenaBundle, buildArena } from './arena';
import { ProceduralAudio } from './audio';
import {
  createDoomRig,
  createThorRig,
  loadOptionalFighterGLB,
  unloadCustomFighterGLB,
  type FighterRig,
} from './characters';
import {
  computeStarsEarned,
  getCampaignLevel,
  getDoomTierConfig,
  getEffectiveCooldown,
  getThorCooldownReduction,
  getThorPowerLevel,
  getThorUpgradeStats,
  getUnlockedAbilities,
  isAbilityUnlocked,
  isActionUnlocked,
  resolveArenaSelection,
  resolveCampaignBattleArena,
  type DoomTierConfig,
} from './campaign';
import {
  ARENA_HALF_WIDTH,
  COYOTE_TIME,
  DIFFICULTY_CONFIGS,
  DOOM_DODGE_COOLDOWN,
  DOOM_DODGE_STAMINA_COST,
  DOOM_MAX_ABSORB_LIGHTNING,
  DOOM_MAX_HP,
  DOOM_MAX_STAMINA,
  DOOM_MOVES,
  DOOM_PHASE_2_RATIO,
  DOOM_PHASE_3_RATIO,
  DOOM_SHIELD_MAX_HP,
  DOOM_STAMINA_REGEN,
  DOOM_WALK_SPEED,
  FIGHTER_HALF_HEIGHT,
  FIGHTER_RADIUS,
  FIXED_DT,
  GRAPHICS_CONFIGS,
  GRAVITY,
  INPUT_BUFFER_WINDOW,
  MAX_FRAME_DT,
  MIN_FIGHTER_SEPARATION,
  THOR_AWAKEN_COOLDOWN,
  THOR_AWAKEN_DMG_MULT,
  THOR_AWAKEN_DURATION,
  THOR_AWAKEN_ENERGY_COST,
  THOR_AWAKEN_SPEED_MULT,
  THOR_DODGE_COOLDOWN,
  THOR_DODGE_DURATION,
  THOR_DODGE_IFRAMES,
  THOR_DODGE_SPEED,
  THOR_DODGE_STAMINA_COST,
  THOR_FLIGHT_ACCEL,
  THOR_FLIGHT_COOLDOWN,
  THOR_FLIGHT_MAX_FUEL,
  THOR_GUARD_MIN_STAMINA,
  THOR_GUARD_STAMINA_DRAIN,
  THOR_HEAVY_COOLDOWN,
  THOR_JUMP_COOLDOWN,
  THOR_JUMP_VEL,
  THOR_LIGHT_COOLDOWN,
  THOR_LIGHTNING_COOLDOWN,
  THOR_MAX_HP,
  THOR_MAX_STAMINA,
  THOR_MOVES,
  THOR_SLAM_COOLDOWN,
  THOR_THROW_COOLDOWN,
  THOR_ULTIMATE_COOLDOWN,
  THOR_STAMINA_REGEN,
  THOR_WALK_SPEED,
  getMoveDef,
} from './constants';
import { recordMatchStats } from './storage';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import { TutorialController } from './tutorial';
import type {
  ActionButton,
  ArenaId,
  ArenaSelection,
  BannerEvent,
  BossPhase,
  BufferedAction,
  CombatState,
  DamagePopup,
  GamePhase,
  GameSettings,
  HudSnapshot,
  InputSnapshot,
  MatchStats,
  MoveDef,
  MoveId,
  MovePhase,
  MusicState,
  ThorMoveId,
  UnlockableAbility,
} from './types';
import { VfxSystem } from './vfx';

interface FighterEntity {
  id: 'thor' | 'doom';
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  coyoteTimer: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  staminaDelay: number;
  energy: number;
  state: CombatState;
  stateTimer: number;
  moveId: MoveId | null;
  movePhase: MovePhase;
  moveTimer: number;
  moveSwingId: number;
  hitConfirmedThisSwing: boolean;
  comboStep: number;
  comboWindow: number;
  comboCount: number;
  hitStunDecay: number;
  invulnTimer: number;
  blockHeldTime: number;
  parryWindowTimer: number;
  dodgeTimer: number;
  dodgeCooldown: number;
  hitFlash: number;
  cooldowns: Record<string, number>;
  // Thor extras
  flightFuel: number;
  flightActive: boolean;
  awakened: boolean;
  awakenTimer: number;
  // Doom extras
  shieldActive: boolean;
  shieldHp: number;
  shieldDuration: number;
  absorbActive: boolean;
  absorbRemaining: number;
  levitating: boolean;
  levitateTimer: number;
  barrageShotsLeft: number;
  barrageTimer: number;
  teleportTargetX: number;
  teleportSwapped: boolean;
  ultimateFired: boolean;
  lastHitDir: 1 | -1;
  lastHitStrength: number;
  landingTimer: number;
  turnTimer: number;
  wasGrounded: boolean;
  prevFacing: 1 | -1;
  body: RAPIER.RigidBody | null;
}

interface ActiveProjectile {
  id: number;
  owner: 'doom';
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  chipDamage: number;
  knockbackX: number;
  knockbackY: number;
  radius: number;
  life: number;
  visualIndex: number;
  parried: boolean;
}

interface PendingHazard {
  kind: 'lightning' | 'doom_trap';
  x: number;
  radius: number;
  delay: number;
  damage: number;
  owner: 'thor' | 'doom';
  swingId: number;
}

interface ThrownAxe {
  state: 'held' | 'throwing' | 'returning';
  x: number;
  y: number;
  vx: number;
  vy: number;
  timer: number;
  swingId: number;
  hitOut: boolean;
  hitReturn: boolean;
  spin: number;
}

const _camTarget = new THREE.Vector3();
const _camPosTarget = new THREE.Vector3();
const _lookAt = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createInitialFighter(id: 'thor' | 'doom', maxHp: number, startX: number, facing: 1 | -1): FighterEntity {
  return {
    id,
    x: startX,
    y: 0,
    vx: 0,
    vy: 0,
    facing,
    grounded: true,
    coyoteTimer: 0,
    hp: maxHp,
    maxHp,
    stamina: id === 'thor' ? THOR_MAX_STAMINA : DOOM_MAX_STAMINA,
    maxStamina: id === 'thor' ? THOR_MAX_STAMINA : DOOM_MAX_STAMINA,
    staminaDelay: 0,
    energy: id === 'thor' ? 35 : 20,
    state: 'idle',
    stateTimer: 0,
    moveId: null,
    movePhase: 'startup',
    moveTimer: 0,
    moveSwingId: 0,
    hitConfirmedThisSwing: false,
    comboStep: 0,
    comboWindow: 0,
    comboCount: 0,
    hitStunDecay: 1.0,
    invulnTimer: 0,
    blockHeldTime: 0,
    parryWindowTimer: 0,
    dodgeTimer: 0,
    dodgeCooldown: 0,
    hitFlash: 0,
    cooldowns: {},
    flightFuel: THOR_FLIGHT_MAX_FUEL,
    flightActive: false,
    awakened: false,
    awakenTimer: 0,
    shieldActive: false,
    shieldHp: 0,
    shieldDuration: 0,
    absorbActive: false,
    absorbRemaining: DOOM_MAX_ABSORB_LIGHTNING,
    levitating: false,
    levitateTimer: 0,
    barrageShotsLeft: 0,
    barrageTimer: 0,
    teleportTargetX: startX,
    teleportSwapped: false,
    ultimateFired: false,
    lastHitDir: facing,
    lastHitStrength: 0,
    landingTimer: 0,
    turnTimer: 0,
    wasGrounded: true,
    prevFacing: facing,
    body: null,
  };
}

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private settings: GameSettings;

  private isSoftwareGl: boolean;
  private isTouchDevice: boolean;
  private renderer!: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private bloomEnabled = false;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private arena!: ArenaBundle;
  private vfx!: VfxSystem;
  private thorRig!: FighterRig;
  private doomRig!: FighterRig;
  private charKeyLight!: THREE.DirectionalLight;
  private charFillLight!: THREE.DirectionalLight;
  private charRimLight!: THREE.DirectionalLight;
  private audio = new ProceduralAudio();
  private ai = new DoomTacticalAI();
  private tutorial = new TutorialController();
  private onTutorialComplete?: (ability?: UnlockableAbility | null) => void;
  private onBattleComplete?: (payload: {
    level: number;
    victory: boolean;
    timeSec: number;
    maxCombo: number;
    parries: number;
    xpEarned: number;
    starsEarned: number;
  }) => void;
  private campaignLevel = 1;
  private playerXp = 0;
  private doomTier: DoomTierConfig = getDoomTierConfig(1);
  private practiceAllUnlocked = false;
  private damagePopups: DamagePopup[] = [];
  private nextPopupId = 1;
  private newlyUnlockedAbility: UnlockableAbility | null = null;
  private lastRenderTime = 0;

  private rapierWorld: RAPIER.World | null = null;
  private physicsReady = false;
  private disposed = false;

  private phase: GamePhase = 'loading';
  private pausedFromPhase: 'playing' | 'tutorial' = 'playing';
  private bossPhase: BossPhase = 1;
  private thor: FighterEntity;
  private doom: FighterEntity;
  private axe: ThrownAxe = {
    state: 'held',
    x: 0,
    y: 1.3,
    vx: 0,
    vy: 0,
    timer: 0,
    swingId: 0,
    hitOut: false,
    hitReturn: false,
    spin: 0,
  };
  private projectiles: ActiveProjectile[] = [];
  private hazards: PendingHazard[] = [];
  private nextSwingId = 1;
  private nextProjId = 1;
  private nextBannerId = 1;
  private banner: BannerEvent | null = null;

  private input: InputSnapshot = {
    moveX: 0,
    moveY: 0,
    jumpHeld: false,
    blockHeld: false,
    dodgeHeld: false,
    lightHeld: false,
    heavyHeld: false,
  };
  private inputBuffer: BufferedAction[] = [];

  private matchTime = 0;
  private stats: MatchStats = this.emptyStats();
  private elapsed = 0;
  private hitstopTimer = 0;
  private slowMoTimer = 0;
  private introTimer = 0;
  private shakeIntensity = 0;
  private shakeDirX = 0;
  private shakeDirY = 0;
  private ambientLightningTimer = 2.8;
  private ambientLightningFlash = 0;
  private hudEmitAccum = 0;
  private accumulator = 0;
  private lastTimestamp = 0;
  private frameId = 0;
  private webglLost = false;
  private ultCinemaTimer = 0;
  private ultCinemaOwner: 'thor' | 'doom' | null = null;

  // Auto-adaptive graphics governor
  private fpsSamples: number[] = [];
  private currentDpr = 1;
  private adaptiveQualityLabel = 'Auto (High)';
  private reportedFps = 60;
  private adaptCooldown = 1.5;

  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    initialLevel: number,
    initialXp: number,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onTutorialComplete?: (ability?: UnlockableAbility | null) => void,
    onBattleComplete?: (payload: {
      level: number;
      victory: boolean;
      timeSec: number;
      maxCombo: number;
      parries: number;
      xpEarned: number;
      starsEarned: number;
    }) => void
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.campaignLevel = Math.max(1, Math.min(30, initialLevel));
    this.playerXp = Math.max(0, initialXp);
    this.doomTier = getDoomTierConfig(this.campaignLevel);
    this.onHudUpdate = onHudUpdate;
    this.onTutorialComplete = onTutorialComplete;
    this.onBattleComplete = onBattleComplete;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 960);

    const diff = DIFFICULTY_CONFIGS[this.settings.difficulty];
    const lvlDef = getCampaignLevel(this.campaignLevel);
    const thorUp = getThorUpgradeStats(this.playerXp);
    this.thor = createInitialFighter('thor', thorUp.maxHp, -3.2, 1);
    this.doom = createInitialFighter('doom', Math.round(DOOM_MAX_HP * diff.doomHpMult * lvlDef.doomHpMult), 3.2, -1);

    this.audio.applySettings(this.settings);
    this.audio.setArena(this.settings.arena);
    this.initScene();
    this.emitHud();
    this.initPhysics();
  }

  private emptyStats(): MatchStats {
    return {
      elapsedSec: 0,
      damageDealt: 0,
      damageTaken: 0,
      parries: 0,
      maxCombo: 0,
      interrupts: 0,
      ultimateUses: 0,
      bossPhaseReached: 1,
      xpEarned: 0,
      levelCleared: this.campaignLevel,
      newlyUnlockedAbility: null,
      nextLevelAvailable: null,
      starsEarned: 0,
    };
  }

  private effectiveUnlockLevel(): number {
    return this.practiceAllUnlocked ? 30 : this.campaignLevel;
  }

  public syncCampaignState(level: number, xp: number): void {
    this.campaignLevel = Math.max(1, Math.min(30, level));
    this.playerXp = Math.max(0, xp);
    this.doomTier = getDoomTierConfig(this.campaignLevel);
    this.emitHud();
  }

  private initScene(): void {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.antiAliasing,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.currentDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75) * this.settings.renderScale;
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.shadowQuality !== 'off';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const aspect = width / height;
    const baseFov = aspect < 0.85 ? 54 : 38;
    this.camera = new THREE.PerspectiveCamera(baseFov, aspect, 0.2, 220);
    const initialZ = this.computeRequiredZ(9.2, 4.4, baseFov, aspect);
    this.camera.position.set(-0.5, 2.2, initialZ);
    this.camera.lookAt(0, 1.45, 0);

    // Calibrated procedural studio IBL so metallic steel gleams while keeping moody shadow contrast
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.arena = buildArena(this.scene, this.settings.arena, this.textures, this.isSoftwareGl);
    this.vfx = new VfxSystem(this.scene, this.textures);
    this.vfx.configureForArena(this.settings.arena, this.arena.plumeAnchors);

    this.thorRig = createThorRig(this.textures);
    this.thorRig.root.position.set(this.thor.x, 0, 0);
    this.scene.add(this.thorRig.root);

    this.doomRig = createDoomRig(this.textures);
    this.doomRig.root.position.set(this.doom.x, 0, 0);
    this.scene.add(this.doomRig.root);

    // Dedicated 3-point character rig lighting (keeps skin, beard & armor legible in every arena)
    this.charKeyLight = new THREE.DirectionalLight(0xfff4e6, 0.92);
    this.charKeyLight.position.set(-4.5, 4.8, 7.2);
    this.scene.add(this.charKeyLight);
    this.scene.add(this.charKeyLight.target);

    this.charFillLight = new THREE.DirectionalLight(0xc8d8ee, 0.48);
    this.charFillLight.position.set(5.2, 2.2, 6.2);
    this.scene.add(this.charFillLight);
    this.scene.add(this.charFillLight.target);

    this.charRimLight = new THREE.DirectionalLight(0xbdd7f5, 1.15);
    this.charRimLight.position.set(0.5, 5.4, -6.5);
    this.scene.add(this.charRimLight);
    this.scene.add(this.charRimLight.target);

    // Snap initial camera directly into dramatic upper-body hero menu composition
    if (aspect >= 0.85) {
      this.camera.fov = 34;
      this.camera.position.set(-1.95, 1.58, 4.95);
      this.camera.lookAt(-0.68, 1.48, 0);
      this.camera.updateProjectionMatrix();
    }

    // Selective HDR bloom composer on real GPU only (skipped on software WebGL)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.setPixelRatio(this.currentDpr);
      this.composer.setSize(width, height);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.34, 0.36, 0.92);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    this.applyGraphicsPreset();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    window.addEventListener('resize', this.handleResize);

    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private async initPhysics(): Promise<void> {
    try {
      await RAPIER.init();
      if (this.disposed) return;

      const world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 });

      // Ground plane static collider
      const groundBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      world.createCollider(RAPIER.ColliderDesc.cuboid(40, 0.5, 8).setTranslation(0, -0.5, 0), groundBody);

      // Left / Right arena wall colliders
      const leftWall = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(0.5, 14, 6).setTranslation(-(ARENA_HALF_WIDTH + 0.9), 7, 0),
        leftWall
      );
      const rightWall = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(0.5, 14, 6).setTranslation(ARENA_HALF_WIDTH + 0.9, 7, 0),
        rightWall
      );

      // Kinematic fighter capsule colliders (synchronized to 2.5D X/Y plane with rock-solid containment)
      const thorDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(this.thor.x, FIGHTER_HALF_HEIGHT + 0.4, 0);
      this.thor.body = world.createRigidBody(thorDesc);
      world.createCollider(
        RAPIER.ColliderDesc.capsule(FIGHTER_HALF_HEIGHT * 0.55, FIGHTER_RADIUS),
        this.thor.body
      );

      const doomDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(this.doom.x, FIGHTER_HALF_HEIGHT + 0.45, 0);
      this.doom.body = world.createRigidBody(doomDesc);
      world.createCollider(
        RAPIER.ColliderDesc.capsule(FIGHTER_HALF_HEIGHT * 0.6, FIGHTER_RADIUS + 0.04),
        this.doom.body
      );

      this.rapierWorld = world;
      this.physicsReady = true;
    } catch {
      // If WASM fails in an unusual sandbox, deterministic physics fallback still runs seamlessly
      this.physicsReady = false;
    }

    if (!this.disposed && this.phase === 'loading') {
      this.phase = 'title';
      this.audio.setMusicState('menu');
      this.emitHud();
    }
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.webglLost = true;
    this.emitHud();
  };

  private handleContextRestored = (): void => {
    this.webglLost = false;
    this.emitHud();
  };

  private computeRequiredZ(baseZ: number, halfSpanX: number, fovDeg: number, aspect: number): number {
    if (aspect >= 1.15) return baseZ;
    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5));
    const minDist = halfSpanX / Math.max(0.18, tanHalfV * aspect);
    return Math.max(baseZ, minDist);
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    const aspect = width / height;
    this.camera.aspect = aspect;
    if (this.phase === 'title' || this.phase === 'loading') {
      this.camera.fov = aspect < 0.85 ? 50 : 34;
      this.camera.updateProjectionMatrix();
      this.camera.position.z = this.computeRequiredZ(4.95, 2.75, this.camera.fov, aspect);
    } else {
      this.camera.fov = aspect < 0.85 ? 52 : 36;
      this.camera.updateProjectionMatrix();
    }
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(width, height);
    }
  };

  public applySettings(next: GameSettings): void {
    const prevDiff = this.settings.difficulty;
    this.settings = { ...next };
    this.audio.applySettings(next);
    this.applyGraphicsPreset();
    if (prevDiff !== next.difficulty && this.phase === 'title') {
      const lvlDef = getCampaignLevel(this.campaignLevel);
      this.doom.maxHp = Math.round(DOOM_MAX_HP * DIFFICULTY_CONFIGS[next.difficulty].doomHpMult * lvlDef.doomHpMult);
      this.doom.hp = this.doom.maxHp;
    }
    this.emitHud();
  }

  public applyArenaChoice(selection: ArenaSelection): void {
    const resolved = resolveArenaSelection(selection);
    this.settings = { ...this.settings, arenaSelection: selection, arena: resolved };
    // Never unexpectedly swap an active battle arena; only update menu immediately
    if (this.phase === 'title' || this.phase === 'loading') {
      this.switchArena(resolved);
    }
    this.emitHud();
  }

  public playMenuHover(): void {
    this.audio.playMenuHover();
  }

  public playMenuConfirm(): void {
    this.audio.unlock();
    this.audio.playMenuConfirm();
  }

  public switchArena(arenaId: ArenaId): void {
    if (this.disposed) return;
    this.settings = { ...this.settings, arena: arenaId };
    if (this.arena.id === arenaId) return;
    this.arena.dispose();
    this.arena = buildArena(this.scene, arenaId, this.textures, this.isSoftwareGl);
    this.vfx.configureForArena(arenaId, this.arena.plumeAnchors);
    this.audio.setArena(arenaId);
    this.applyGraphicsPreset();
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.emitHud();
  }

  public async importMainSoundtrack(file: File): Promise<boolean> {
    this.audio.unlock();
    const ok = await this.audio.music.importMainSoundtrack(file);
    this.emitHud();
    return ok;
  }

  public clearMainSoundtrack(): void {
    this.audio.music.clearMainSoundtrack();
    this.emitHud();
  }

  public async importCustomMusic(state: MusicState, file: File): Promise<boolean> {
    this.audio.unlock();
    const ok = await this.audio.music.importCustomTrack(state, file);
    this.emitHud();
    return ok;
  }

  public async loadCustomFighterGLB(
    fighter: 'thor' | 'doom',
    files: File | File[]
  ): Promise<{ ok: boolean; clipNames: string[]; matchedIntents: number; missingTextures: string[] }> {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    return loadOptionalFighterGLB(
      fighter === 'thor' ? this.thorRig : this.doomRig,
      files,
      maxAniso
    );
  }

  public resetCustomFighterGLB(fighter: 'thor' | 'doom'): void {
    unloadCustomFighterGLB(fighter === 'thor' ? this.thorRig : this.doomRig);
  }

  private applyGraphicsPreset(): void {
    const maxDeviceDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const fxScale =
      this.settings.effectsQuality === 'low' ? 0.45 : this.settings.effectsQuality === 'medium' ? 0.72 : 1.0;
    const texScale =
      this.settings.textureQuality === 'low' ? 0.78 : this.settings.textureQuality === 'medium' ? 0.9 : 1.0;
    const shadowEnabled = !this.isSoftwareGl && this.settings.shadowQuality !== 'off';
    const shadowMapSize =
      this.settings.shadowQuality === 'high' ? 2048 : this.settings.shadowQuality === 'low' ? 512 : 1024;

    if (this.settings.graphics === 'auto') {
      this.currentDpr = (this.isSoftwareGl ? 1 : Math.min(1.55, maxDeviceDpr)) * this.settings.renderScale * texScale;
      this.vfx.setRainDensityRatio((this.isSoftwareGl ? 0.55 : 0.9) * fxScale);
      this.vfx.setSmokeDensityRatio((this.isSoftwareGl ? 0.65 : 0.85) * fxScale);
      this.arena.setShadowConfig(shadowEnabled, shadowMapSize);
      this.bloomEnabled = !this.isSoftwareGl && !!this.composer && this.settings.effectsQuality !== 'low';
      this.adaptiveQualityLabel = this.isSoftwareGl ? 'Auto (Safe)' : 'Auto (High)';
    } else {
      const cfg = GRAPHICS_CONFIGS[this.settings.graphics];
      this.currentDpr = Math.min(cfg.maxDpr, maxDeviceDpr) * this.settings.renderScale * texScale;
      this.vfx.setRainDensityRatio(cfg.rainRatio * fxScale);
      this.vfx.setSmokeDensityRatio(cfg.smokeRatio * fxScale);
      this.arena.setShadowConfig(cfg.shadows && shadowEnabled, Math.min(cfg.shadowMapSize, shadowMapSize));
      this.bloomEnabled = cfg.bloom && !this.isSoftwareGl && !!this.composer && this.settings.effectsQuality !== 'low';
      this.adaptiveQualityLabel = cfg.label;
    }
    this.renderer.setPixelRatio(Math.max(0.5, this.currentDpr));
    this.renderer.shadowMap.enabled = this.arena.keyLight.castShadow;
    if (this.composer) {
      this.composer.setPixelRatio(Math.max(0.5, this.currentDpr));
    }
  }

  private updateAdaptiveGraphics(rawDt: number): void {
    if (rawDt <= 0) return;
    const fps = Math.min(120, 1 / rawDt);
    this.fpsSamples.push(fps);
    if (this.fpsSamples.length > 30) this.fpsSamples.shift();
    const avg = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;
    this.reportedFps = Math.round(avg);

    if (this.settings.graphics !== 'auto' || this.isSoftwareGl) return;
    this.adaptCooldown -= rawDt;
    if (this.adaptCooldown > 0 || this.fpsSamples.length < 24) return;
    this.adaptCooldown = 2.0;

    const maxDeviceDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (avg < 32 && this.currentDpr > 0.72) {
      this.currentDpr = Math.max(0.7, this.currentDpr - 0.18);
      this.renderer.setPixelRatio(this.currentDpr);
      this.composer?.setPixelRatio(this.currentDpr);
      this.vfx.setRainDensityRatio(0.42);
      this.vfx.setSmokeDensityRatio(0.5);
      this.arena.setShadowConfig(false, 512);
      this.bloomEnabled = false;
      this.adaptiveQualityLabel = 'Auto (Low)';
    } else if (avg > 53 && this.currentDpr < Math.min(1.75, maxDeviceDpr)) {
      this.currentDpr = Math.min(Math.min(1.75, maxDeviceDpr), this.currentDpr + 0.15);
      this.renderer.setPixelRatio(this.currentDpr);
      this.composer?.setPixelRatio(this.currentDpr);
      this.vfx.setRainDensityRatio(0.9);
      this.vfx.setSmokeDensityRatio(0.88);
      this.arena.setShadowConfig(true, 1024);
      this.bloomEnabled = !!this.composer;
      this.adaptiveQualityLabel = 'Auto (High)';
    }
  }

  public unlockAudio(): void {
    this.audio.unlock();
  }

  public suspendAudio(): void {
    this.audio.suspend();
  }

  public resumeAudio(): void {
    this.audio.resume();
  }

  public startMatch(level?: number): void {
    this.audio.unlock();
    this.tutorial.stop();
    this.practiceAllUnlocked = false;
    if (typeof level === 'number') {
      this.campaignLevel = Math.max(1, Math.min(30, level));
    }
    const lvlDef = getCampaignLevel(this.campaignLevel);
    this.doomTier = getDoomTierConfig(this.campaignLevel);
    const targetArena = resolveCampaignBattleArena(this.campaignLevel, this.settings.arenaSelection);
    if (this.arena.id !== targetArena) {
      this.switchArena(targetArena);
    }
    const diff = DIFFICULTY_CONFIGS[this.settings.difficulty];
    const thorUp = getThorUpgradeStats(this.playerXp);
    const prevThorBody = this.thor.body;
    const prevDoomBody = this.doom.body;
    this.thor = createInitialFighter('thor', thorUp.maxHp, -3.4, 1);
    this.doom = createInitialFighter(
      'doom',
      Math.round(DOOM_MAX_HP * diff.doomHpMult * lvlDef.doomHpMult),
      3.4,
      -1
    );
    this.thor.body = prevThorBody;
    this.doom.body = prevDoomBody;
    this.syncPhysicsBodies(true);
    this.ai.reset();
    this.vfx.resetProjectiles();
    this.projectiles = [];
    this.hazards = [];
    this.damagePopups = [];
    this.newlyUnlockedAbility = lvlDef.unlocks[0] ?? null;
    this.axe = {
      state: 'held',
      x: this.thor.x,
      y: 1.3,
      vx: 0,
      vy: 0,
      timer: 0,
      swingId: 0,
      hitOut: false,
      hitReturn: false,
      spin: 0,
    };
    this.bossPhase = 1;
    this.matchTime = 0;
    this.stats = this.emptyStats();
    this.inputBuffer = [];
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.ultCinemaTimer = 0;
    this.ultCinemaOwner = null;
    this.phase = 'intro';
    this.introTimer = 1.25;
    this.showBanner(`Stage ${lvlDef.level} · ${lvlDef.title}`, 'amber', 2.0);
    this.audio.setMusicState('phase1');
    this.audio.playThunder(0.92);
    this.ambientLightningFlash = this.settings.reducedFlashes ? 0.25 : 0.72;
    this.emitHud();
  }

  public startTutorial(focusAbility?: UnlockableAbility, unlockAllForPractice = false): void {
    this.audio.unlock();
    this.practiceAllUnlocked = unlockAllForPractice;
    const prevThorBody = this.thor.body;
    const prevDoomBody = this.doom.body;
    this.thor = createInitialFighter('thor', THOR_MAX_HP, -2.8, 1);
    this.doom = createInitialFighter('doom', DOOM_MAX_HP, 2.2, -1);
    this.thor.body = prevThorBody;
    this.doom.body = prevDoomBody;
    if (focusAbility === 'awakening') this.thor.energy = 60;
    if (focusAbility === 'ultimate') this.thor.energy = 100;
    this.syncPhysicsBodies(true);
    this.ai.reset();
    if (unlockAllForPractice) this.tutorial.startFullPractice();
    else this.tutorial.start(focusAbility);
    this.vfx.resetProjectiles();
    this.projectiles = [];
    this.hazards = [];
    this.damagePopups = [];
    this.axe = {
      state: 'held',
      x: this.thor.x,
      y: 1.3,
      vx: 0,
      vy: 0,
      timer: 0,
      swingId: 0,
      hitOut: false,
      hitReturn: false,
      spin: 0,
    };
    this.bossPhase = 1;
    this.matchTime = 0;
    this.inputBuffer = [];
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.ultCinemaTimer = 0;
    this.ultCinemaOwner = null;
    this.phase = 'tutorial';
    this.audio.setMusicState('phase1');
    this.audio.playTutorialConfirm();
    this.emitHud();
  }

  public skipTutorial(): void {
    this.tutorial.stop();
    this.practiceAllUnlocked = false;
    this.onTutorialComplete?.();
    this.startMatch(this.campaignLevel);
  }

  public togglePause(): void {
    if (this.phase === 'playing' || this.phase === 'tutorial') {
      this.pausedFromPhase = this.phase;
      this.phase = 'paused';
      this.clearHeldInputs();
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = this.pausedFromPhase;
      this.lastTimestamp = performance.now();
      this.emitHud();
    }
  }

  public pauseIfActive(): void {
    this.clearHeldInputs();
    this.audio.suspend();
    if (this.phase === 'playing' || this.phase === 'tutorial') {
      this.pausedFromPhase = this.phase;
      this.phase = 'paused';
      this.emitHud();
    }
  }

  public returnToTitle(): void {
    this.tutorial.stop();
    this.practiceAllUnlocked = false;
    this.phase = 'title';
    this.clearHeldInputs();
    this.vfx.resetProjectiles();
    this.projectiles = [];
    this.hazards = [];
    this.damagePopups = [];
    this.thor.x = -3.0;
    this.thor.y = 0;
    this.thor.facing = 1;
    this.thor.state = 'idle';
    this.thor.awakened = false;
    this.doom.x = 3.0;
    this.doom.y = 0;
    this.doom.facing = -1;
    this.doom.state = 'idle';
    this.doom.shieldActive = false;
    this.doom.absorbActive = false;
    this.axe.state = 'held';
    this.audio.setMusicState('menu');
    this.emitHud();
  }

  public setContinuousInput(partial: Partial<InputSnapshot>): void {
    const sens = this.settings.joystickSensitivity || 1;
    this.input = {
      ...this.input,
      ...partial,
      moveX: partial.moveX !== undefined ? THREE.MathUtils.clamp(partial.moveX * sens, -1, 1) : this.input.moveX,
      moveY: partial.moveY !== undefined ? THREE.MathUtils.clamp(partial.moveY * sens, -1, 1) : this.input.moveY,
    };
  }

  public pressAction(action: ActionButton): void {
    this.audio.unlock();
    if (this.phase !== 'playing' && this.phase !== 'tutorial') return;
    // HARD ability enforcement: locked abilities cannot fire via keyboard, mouse, OR touch
    if (!isActionUnlocked(action, this.effectiveUnlockLevel())) return;
    this.inputBuffer.push({ action, timestamp: this.elapsed });
    if (this.inputBuffer.length > 6) this.inputBuffer.shift();
  }

  public clearHeldInputs(): void {
    this.input = {
      moveX: 0,
      moveY: 0,
      jumpHeld: false,
      blockHeld: false,
      dodgeHeld: false,
      lightHeld: false,
      heavyHeld: false,
    };
    this.inputBuffer = [];
  }

  private showBanner(text: string, tone: BannerEvent['tone'], duration = 1.6): void {
    this.banner = {
      id: this.nextBannerId++,
      text,
      tone,
      ttl: duration,
    };
    this.emitHud();
  }

  private addShake(amount: number, dirX = 0, dirY = 1): void {
    const accessMult = this.settings.reducedShake ? 0.25 : 1.0;
    const mult = this.settings.shakeIntensity * accessMult;
    this.shakeIntensity = Math.min(1.15, Math.max(this.shakeIntensity, amount * mult));
    this.shakeDirX = dirX;
    this.shakeDirY = dirY;
  }

  private spawnDamagePopup(worldX: number, worldY: number, value: number, kind: DamagePopup['kind']): void {
    if (!this.settings.damageIndicators) return;
    const p = new THREE.Vector3(worldX, worldY + 1.85, 0);
    p.project(this.camera);
    const sx = THREE.MathUtils.clamp((p.x * 0.5 + 0.5) * 100, 12, 88);
    const sy = THREE.MathUtils.clamp((-p.y * 0.5 + 0.5) * 100, 18, 78);
    this.damagePopups.push({
      id: this.nextPopupId++,
      x: sx,
      y: sy,
      value,
      kind,
      ttl: 0.72,
    });
    if (this.damagePopups.length > 10) this.damagePopups.shift();
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (now = performance.now()): void => {
    if (this.disposed) return;
    // Optional frame-rate cap (30 / 60 / uncapped)
    if (!this.isSoftwareGl && this.settings.fpsLimit > 0) {
      const minInterval = 1000 / this.settings.fpsLimit - 1.5;
      if (now - this.lastRenderTime < minInterval) {
        this.scheduleNextFrame();
        return;
      }
    }
    this.lastRenderTime = now;

    const rawDt = Math.max(0, (now - this.lastTimestamp) / 1000);
    this.lastTimestamp = now;
    const clampedDt = Math.min(rawDt, MAX_FRAME_DT);

    this.updateAdaptiveGraphics(rawDt || FIXED_DT);

    if (this.phase !== 'paused') {
      this.accumulator += clampedDt;
      while (this.accumulator >= FIXED_DT) {
        this.stepSimulation(FIXED_DT);
        this.accumulator -= FIXED_DT;
      }
    }

    this.updateVisuals(clampedDt);
    if (!this.webglLost) {
      if (this.bloomEnabled && this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }

    this.hudEmitAccum += clampedDt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  };

  private stepSimulation(dt: number): void {
    this.elapsed += dt;

    // Ambient storm lightning rhythm (respects reducedFlashes accessibility option)
    this.ambientLightningTimer -= dt;
    if (this.ambientLightningTimer <= 0) {
      this.ambientLightningTimer = 4.5 + Math.random() * 6.0;
      const flashMult = this.settings.reducedFlashes ? 0.22 : 1.0;
      this.ambientLightningFlash = (0.68 + Math.random() * 0.28) * flashMult;
      const bx = (Math.random() - 0.5) * 32;
      if (!this.settings.reducedFlashes) {
        this.vfx.spawnLightningBolt(bx, 24, -18 - Math.random() * 14, bx + (Math.random() - 0.5) * 5, 0, -18, 0x93c5fd, 0.24);
      }
      if (this.phase === 'playing' || this.phase === 'title') {
        this.audio.playThunder(0.45 + Math.random() * 0.32);
      }
    }
    this.ambientLightningFlash = Math.max(0, this.ambientLightningFlash - dt * 3.4);

    // Decay floating damage popups
    for (let i = this.damagePopups.length - 1; i >= 0; i--) {
      this.damagePopups[i].ttl -= dt;
      this.damagePopups[i].y -= dt * 11;
      if (this.damagePopups[i].ttl <= 0) this.damagePopups.splice(i, 1);
    }

    if (this.banner) {
      this.banner.ttl -= dt;
      if (this.banner.ttl <= 0) this.banner = null;
    }

    // Intro sweep into fight
    if (this.phase === 'intro') {
      this.introTimer -= dt;
      if (this.introTimer <= 0) {
        this.phase = 'playing';
        this.showBanner('FIGHT', 'white', 0.9);
      }
      return;
    }

    if (this.phase !== 'playing' && this.phase !== 'tutorial') {
      // Soft hitstop & outcome settle
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 3.2);
      return;
    }

    // Hitstop freeze frame for juicy heavy impact punch
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.4);
      return;
    }

    const simDt = this.slowMoTimer > 0 ? dt * 0.38 : dt;
    if (this.slowMoTimer > 0) this.slowMoTimer -= dt;
    if (this.ultCinemaTimer > 0) {
      this.ultCinemaTimer -= dt;
      if (this.ultCinemaTimer <= 0) this.ultCinemaOwner = null;
    }

    const isTutorial = this.phase === 'tutorial';
    if (!isTutorial) {
      this.matchTime += simDt;
      this.stats.elapsedSec = this.matchTime;
    } else {
      const { advanced, finished, completedAbility } = this.tutorial.tick(simDt);
      if (completedAbility) {
        this.onTutorialComplete?.(completedAbility);
      }
      if (finished) {
        this.onTutorialComplete?.(completedAbility);
        this.audio.playTutorialConfirm();
        this.emitHud();
      } else if (advanced) {
        const nextStep = this.tutorial.currentStep();
        if (nextStep.id === 'heavy') this.thor.cooldowns.heavy = 0;
        if (nextStep.id === 'dodge') this.thor.dodgeCooldown = 0;
        if (nextStep.id === 'jump') this.thor.cooldowns.jump = 0;
        if (nextStep.id === 'throw') this.thor.cooldowns.axe_throw = 0;
        if (nextStep.id === 'lightning') this.thor.cooldowns.lightning_strike = 0;
        if (nextStep.id === 'slam') this.thor.cooldowns.thunder_slam = 0;
        if (nextStep.id === 'flight') {
          this.thor.cooldowns.flight = 0;
          this.thor.flightFuel = THOR_FLIGHT_MAX_FUEL;
          this.thor.flightActive = false;
        }
        if (nextStep.id === 'awakening') {
          this.thor.energy = Math.max(this.thor.energy, 60);
          this.thor.cooldowns.awakening = 0;
        }
        if (nextStep.id === 'ultimate') {
          this.thor.energy = 100;
          this.thor.cooldowns.ultimate_thor = 0;
        }
        this.emitHud();
      }
      // Keep tutorial fair and non-lethal
      this.thor.hp = Math.max(200, this.thor.hp);
      this.thor.stamina = Math.max(60, this.thor.stamina);
      this.doom.hp = Math.max(300, this.doom.hp);
    }

    // Tick cooldowns & timers
    this.tickFighterTimers(this.thor, simDt);
    this.tickFighterTimers(this.doom, simDt);

    const prevThorX = this.thor.x;
    // Process player inputs & buffer
    this.updateThorControl(simDt);

    // Process Doom boss AI (or scripted pacing during tutorial)
    if (isTutorial) {
      this.updateDoomTutorial(simDt);
    } else {
      this.updateDoomAI(simDt);
    }

    // Advance active combat state machines
    this.updateFighterState(this.thor, this.doom, simDt);
    this.updateFighterState(this.doom, this.thor, simDt);

    // Physics integration + arena bounds + fighter separation
    this.integrateFighterPhysics(this.thor, simDt);
    this.integrateFighterPhysics(this.doom, simDt);
    this.enforceFighterSeparation();
    this.syncPhysicsBodies(false);

    if (isTutorial) {
      const moved = Math.abs(this.thor.x - prevThorX);
      if (moved > 0.002 && this.tutorial.record({ type: 'move', distance: moved })) {
        this.audio.playTutorialConfirm();
      }
    }

    // Projectiles, Stormbreaker boomerang, and pending ground hazards
    this.updateThrownAxe(simDt);
    this.updateProjectiles(simDt);
    this.updateHazards(simDt);

    // Shake decay
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 3.8);

    // Victory / Defeat checks with campaign XP, stars & ability unlock rewards
    if (!isTutorial && this.doom.hp <= 0 && this.phase === 'playing') {
      const lvlDef = getCampaignLevel(this.campaignLevel);
      const nextLvl = this.campaignLevel < 30 ? this.campaignLevel + 1 : null;
      const nextDef = nextLvl ? getCampaignLevel(nextLvl) : null;
      const stars = computeStarsEarned(this.thor.hp / this.thor.maxHp, this.stats.parries, this.matchTime);
      const xpEarned = lvlDef.xpReward + stars * 25 + this.stats.parries * 12;
      this.stats.xpEarned = xpEarned;
      this.stats.levelCleared = this.campaignLevel;
      this.stats.starsEarned = stars;
      this.stats.nextLevelAvailable = nextLvl;
      this.stats.newlyUnlockedAbility = nextDef?.unlocks[0] ?? null;

      this.doom.hp = 0;
      this.doom.state = 'defeat';
      this.thor.state = 'victory';
      this.phase = 'victory';
      this.slowMoTimer = 0.8;
      this.addShake(0.9, 0, 1);
      this.vfx.spawnLightningBolt(this.doom.x, 22, 0, this.doom.x, 0.2, 0, 0x7dd3fc, 0.45);
      this.vfx.spawnShockwave(this.doom.x, 0.15, 0x38bdf8, 8.5, 0.8);
      this.audio.playOutcome(true);
      this.audio.setMusicState('victory');
      recordMatchStats(true, this.matchTime, this.stats.maxCombo, this.stats.parries);
      this.onBattleComplete?.({
        level: this.campaignLevel,
        victory: true,
        timeSec: this.matchTime,
        maxCombo: this.stats.maxCombo,
        parries: this.stats.parries,
        xpEarned,
        starsEarned: stars,
      });
      this.emitHud();
    } else if (!isTutorial && this.thor.hp <= 0 && this.phase === 'playing') {
      const consolationXp = Math.max(25, Math.round(this.stats.damageDealt * 0.06));
      this.stats.xpEarned = consolationXp;
      this.stats.levelCleared = this.campaignLevel;
      this.stats.starsEarned = 0;
      this.stats.nextLevelAvailable = null;
      this.stats.newlyUnlockedAbility = null;

      this.thor.hp = 0;
      this.thor.state = 'defeat';
      this.doom.state = 'victory';
      this.phase = 'defeat';
      this.slowMoTimer = 0.8;
      this.addShake(0.9, 0, 1);
      this.vfx.spawnShockwave(this.thor.x, 0.15, 0x10b981, 7.5, 0.75);
      this.audio.playOutcome(false);
      this.audio.setMusicState('defeat');
      recordMatchStats(false, this.matchTime, this.stats.maxCombo, this.stats.parries);
      this.onBattleComplete?.({
        level: this.campaignLevel,
        victory: false,
        timeSec: this.matchTime,
        maxCombo: this.stats.maxCombo,
        parries: this.stats.parries,
        xpEarned: consolationXp,
        starsEarned: 0,
      });
      this.emitHud();
    }
  }

  private tickFighterTimers(f: FighterEntity, dt: number): void {
    f.hitFlash = Math.max(0, f.hitFlash - dt * 5.2);
    f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    f.dodgeCooldown = Math.max(0, f.dodgeCooldown - dt);
    f.parryWindowTimer = Math.max(0, f.parryWindowTimer - dt);
    f.comboWindow = Math.max(0, f.comboWindow - dt);
    if (f.comboWindow <= 0 && f.state !== 'attack') {
      f.comboStep = 0;
      if (f.id === 'thor' && this.doom.state !== 'hitstun' && this.doom.state !== 'knockdown') {
        f.comboCount = 0;
      }
    }
    if (f.state !== 'hitstun' && f.state !== 'knockdown') {
      f.hitStunDecay = Math.min(1.0, f.hitStunDecay + dt * 0.9);
    }

    for (const key of Object.keys(f.cooldowns)) {
      f.cooldowns[key] = Math.max(0, f.cooldowns[key] - dt);
    }

    // Stamina regen for Thor (scales mildly with level-up effectiveness)
    if (f.id === 'thor') {
      const up = getThorUpgradeStats(this.playerXp);
      if (f.staminaDelay > 0) f.staminaDelay -= dt;
      else if (f.state !== 'block' && f.state !== 'attack') {
        f.stamina = Math.min(
          f.maxStamina,
          f.stamina + THOR_STAMINA_REGEN * up.staminaRegenMult * (f.awakened ? 1.35 : 1) * dt
        );
      }
      if (f.awakened) {
        f.awakenTimer -= dt;
        if (Math.random() < 0.16) {
          this.vfx.spawnBurst(f.x, f.y + 1.1, 0, 0x7dd3fc, 1, 3.2, 0.45, -4);
        }
        if (f.awakenTimer <= 0) {
          f.awakened = false;
          this.showBanner('AWAKENING FADED', 'white', 1.0);
        }
      }
      if (f.grounded) {
        if (f.flightActive) {
          f.flightActive = false;
        }
        f.flightFuel = Math.min(THOR_FLIGHT_MAX_FUEL, f.flightFuel + dt * 1.45);
        f.coyoteTimer = COYOTE_TIME;
      } else {
        f.coyoteTimer = Math.max(0, f.coyoteTimer - dt);
      }
    } else {
      // Doom stamina & energy obey realistic pacing
      if (f.staminaDelay > 0) f.staminaDelay -= dt;
      else if (f.state !== 'block' && f.state !== 'attack') {
        f.stamina = Math.min(f.maxStamina, f.stamina + DOOM_STAMINA_REGEN * dt);
      }
      const energyRate = this.bossPhase === 3 ? 6.5 : this.bossPhase === 2 ? 4.8 : 3.6;
      f.energy = Math.min(100, f.energy + energyRate * dt);
    }

    // Doom force field durability decay
    if (f.id === 'doom' && f.shieldActive) {
      f.shieldDuration -= dt;
      if (f.shieldDuration <= 0 || f.shieldHp <= 0) {
        f.shieldActive = false;
        f.shieldHp = 0;
        this.audio.playShieldHit(true);
        this.vfx.spawnBurst(f.x, f.y + 1.2, 0, 0x34d399, 14, 7.5, 0.9, -14);
      }
    }
  }

  private thorEffectiveCd(baseCooldown: number): number {
    return getEffectiveCooldown(baseCooldown, getThorPowerLevel(this.playerXp));
  }

  private consumeBufferedAction(predicate: (a: ActionButton) => boolean): ActionButton | null {
    // Drop expired entries
    this.inputBuffer = this.inputBuffer.filter((item) => this.elapsed - item.timestamp <= INPUT_BUFFER_WINDOW);
    const idx = this.inputBuffer.findIndex((item) => predicate(item.action));
    if (idx === -1) return null;
    const [picked] = this.inputBuffer.splice(idx, 1);
    return picked.action;
  }

  private canAct(f: FighterEntity): boolean {
    return f.state === 'idle' || f.state === 'move' || f.state === 'jump' || f.state === 'fly';
  }

  private updateThorControl(dt: number): void {
    const t = this.thor;
    const diffCfg = DIFFICULTY_CONFIGS[this.settings.difficulty];

    // Check phase-lock states first
    if (t.state === 'hitstun' || t.state === 'knockdown' || t.state === 'wakeup' || t.state === 'parry_success') {
      return;
    }

    // Update facing toward Doom when neutral
    if (this.canAct(t) || t.state === 'block') {
      t.facing = this.doom.x >= t.x ? 1 : -1;
    }

    // Block / Timed Parry handling (stamina-based, NO fixed cooldown)
    const blockPressed = this.consumeBufferedAction((a) => a === 'block');
    if (blockPressed) {
      if (this.canAct(t) && t.grounded && t.stamina >= THOR_GUARD_MIN_STAMINA) {
        t.state = 'block';
        t.blockHeldTime = 0;
        t.parryWindowTimer = diffCfg.parryWindow;
        t.vx *= 0.25;
        return;
      }
    }

    if (t.state === 'block') {
      if (!this.input.blockHeld || t.stamina <= 0) {
        t.state = 'idle';
        t.staminaDelay = 0.28;
      } else {
        t.blockHeldTime += dt;
        t.stamina = Math.max(0, t.stamina - THOR_GUARD_STAMINA_DRAIN * dt);
        t.vx *= 0.72;
        if (t.stamina <= 0) {
          t.state = 'idle';
          t.staminaDelay = 0.65;
        }
        return;
      }
    }

    // Buffered dodge cancel ONLY out of neutral or safe late recovery (no startup/active/ultimate exploits)
    const canCancelDodge =
      this.canAct(t) ||
      (t.state === 'attack' &&
        t.moveId !== 'ultimate_thor' &&
        t.movePhase === 'recovery' &&
        t.moveTimer >= 0.08);
    if (canCancelDodge && t.dodgeCooldown <= 0 && t.stamina >= THOR_DODGE_STAMINA_COST) {
      const dodgeAct = this.consumeBufferedAction((a) => a === 'dodge');
      if (dodgeAct) {
        const dir = Math.abs(this.input.moveX) > 0.2 ? (this.input.moveX > 0 ? 1 : -1) : t.facing;
        t.state = 'dodge';
        t.moveId = null;
        t.dodgeTimer = THOR_DODGE_DURATION;
        t.dodgeCooldown = this.thorEffectiveCd(THOR_DODGE_COOLDOWN);
        t.invulnTimer = THOR_DODGE_IFRAMES;
        this.staminaAndVfxDodge(t, dir);
        if (this.phase === 'tutorial' && this.tutorial.record({ type: 'dodge' })) {
          this.audio.playTutorialConfirm();
        }
        return;
      }
    }

    // Allow attack chain ONLY out of neutral or recovery (never cancel startup/active or ultimate!)
    const canChainAttack =
      this.canAct(t) ||
      (t.state === 'attack' &&
        t.movePhase === 'recovery' &&
        t.moveId !== 'ultimate_thor' &&
        t.moveTimer >= 0.08);

    if (canChainAttack) {
      const nextAct = this.consumeBufferedAction(
        (a) =>
          a === 'ultimate' ||
          a === 'awakening' ||
          a === 'slam' ||
          a === 'lightning' ||
          a === 'throw' ||
          a === 'heavy' ||
          a === 'light'
      );

      // Cooldowns begin ONLY inside startMove after ALL validation checks pass.
      if (nextAct === 'ultimate') {
        if (
          t.energy >= 100 &&
          t.grounded &&
          (t.cooldowns.ultimate_thor ?? 0) <= 0
        ) {
          this.startMove(t, 'ultimate_thor');
          t.energy = 0;
          this.stats.ultimateUses++;
          this.ultCinemaOwner = 'thor';
          this.ultCinemaTimer = 1.15;
          this.showBanner('GOD OF THUNDER', 'blue', 1.4);
          this.audio.playAwaken();
          return;
        }
      } else if (nextAct === 'awakening') {
        if (
          t.energy >= THOR_AWAKEN_ENERGY_COST &&
          (t.cooldowns.awakening ?? 0) <= 0 &&
          !t.awakened
        ) {
          this.startMove(t, 'awakening');
          t.energy -= THOR_AWAKEN_ENERGY_COST;
          t.awakened = true;
          t.awakenTimer = THOR_AWAKEN_DURATION;
          this.showBanner('THUNDER AWAKENING', 'blue', 1.35);
          this.audio.playAwaken();
          return;
        }
      } else if (nextAct === 'throw') {
        if (
          this.axe.state === 'held' &&
          (t.cooldowns.axe_throw ?? 0) <= 0 &&
          t.stamina >= THOR_MOVES.axe_throw.staminaCost
        ) {
          this.startMove(t, 'axe_throw');
          return;
        }
      } else if (nextAct === 'lightning') {
        if (
          (t.cooldowns.lightning_strike ?? 0) <= 0 &&
          t.stamina >= THOR_MOVES.lightning_strike.staminaCost
        ) {
          this.startMove(t, 'lightning_strike');
          return;
        }
      } else if (nextAct === 'slam') {
        if ((t.cooldowns.thunder_slam ?? 0) <= 0 && t.stamina >= THOR_MOVES.thunder_slam.staminaCost) {
          if (this.axe.state !== 'held') {
            this.showBanner('STORMBREAKER AWAY', 'amber', 0.8);
          } else {
            this.startMove(t, 'thunder_slam');
            return;
          }
        }
      } else if (nextAct === 'heavy') {
        if ((t.cooldowns.heavy ?? 0) <= 0) {
          if (!t.grounded) {
            const airMove: ThorMoveId = this.axe.state === 'held' ? 'air_slam' : 'air_light';
            if (airMove === 'air_slam' && t.stamina >= THOR_MOVES.air_slam.staminaCost) {
              this.startMove(t, 'air_slam');
              return;
            }
            if (airMove === 'air_light' && t.stamina >= THOR_MOVES.air_light.staminaCost && (t.cooldowns.light ?? 0) <= 0) {
              this.startMove(t, 'air_light');
              return;
            }
          } else if (this.input.moveY > 0.45 && t.stamina >= THOR_MOVES.uppercut.staminaCost) {
            this.startMove(t, 'uppercut');
            return;
          } else if (this.axe.state !== 'held') {
            // Axe is thrown: crisp unarmed fallback only if stamina suffices
            if (t.stamina >= THOR_MOVES.light_2.staminaCost && (t.cooldowns.light ?? 0) <= 0) {
              this.startMove(t, 'light_2');
              this.showBanner('NO AXE · UNARMED', 'amber', 0.65);
              return;
            }
          } else if (t.stamina >= THOR_MOVES.heavy_slash.staminaCost) {
            this.startMove(t, 'heavy_slash');
            return;
          }
        }
      } else if (nextAct === 'light') {
        if ((t.cooldowns.light ?? 0) <= 0) {
          if (!t.grounded) {
            if (t.stamina >= THOR_MOVES.air_light.staminaCost) {
              this.startMove(t, 'air_light');
              return;
            }
          } else {
            const moveId: ThorMoveId =
              t.comboStep === 1 && t.comboWindow > 0
                ? 'light_2'
                : t.comboStep === 2 && t.comboWindow > 0
                ? 'light_3'
                : 'light_1';
            if (t.stamina >= THOR_MOVES[moveId].staminaCost) {
              this.startMove(t, moveId);
              return;
            }
          }
        }
      }
    }

    // Movement, jump (1s base cooldown) & controlled short flight (12s base cooldown per activation)
    if (this.canAct(t)) {
      const speed = THOR_WALK_SPEED * (t.awakened ? THOR_AWAKEN_SPEED_MULT : 1);
      if (Math.abs(this.input.moveX) > 0.12) {
        t.vx = this.input.moveX * speed;
        if (t.grounded) t.state = 'move';
      } else {
        t.vx *= t.grounded ? 0.68 : 0.9;
        if (Math.abs(t.vx) < 0.15) t.vx = 0;
        if (t.grounded) t.state = 'idle';
      }

      // Jump / coyote time (gated at Level 4) & Controlled Flight (gated at Level 15)
      const unlockLvl = this.effectiveUnlockLevel();
      const jumpPressed = isAbilityUnlocked('jump', unlockLvl)
        ? this.consumeBufferedAction((a) => a === 'jump')
        : null;
      if (jumpPressed && t.coyoteTimer > 0 && (t.cooldowns.jump ?? 0) <= 0) {
        t.vy = THOR_JUMP_VEL * (t.awakened ? 1.08 : 1);
        t.grounded = false;
        t.coyoteTimer = 0;
        t.cooldowns.jump = this.thorEffectiveCd(THOR_JUMP_COOLDOWN);
        t.state = 'jump';
        this.audio.playWhoosh(0.85);
        this.vfx.spawnBurst(t.x, 0.1, 0, 0x94a3b8, 5, 3.2, 0.45, -10);
      } else if (
        isAbilityUnlocked('flight', unlockLvl) &&
        !t.grounded &&
        this.input.jumpHeld &&
        t.flightFuel > 0 &&
        t.y < 5.6 &&
        (t.flightActive || (t.cooldowns.flight ?? 0) <= 0)
      ) {
        if (!t.flightActive) {
          t.flightActive = true;
          t.cooldowns.flight = this.thorEffectiveCd(THOR_FLIGHT_COOLDOWN);
        }
        t.vy = Math.min(8.2, t.vy + THOR_FLIGHT_ACCEL * dt);
        t.flightFuel = Math.max(0, t.flightFuel - dt);
        t.state = 'fly';
        if (this.phase === 'tutorial' && this.tutorial.record({ type: 'flight' })) {
          this.audio.playTutorialConfirm();
        }
        if (Math.random() < 0.25) {
          this.vfx.spawnBurst(t.x, t.y + 0.15, 0, 0x7ec8f2, 1, 2.5, 0.35, -6);
        }
        if (t.flightFuel <= 0) {
          t.flightActive = false;
        }
      } else if (!t.grounded && t.state === 'fly') {
        t.state = 'jump';
      }
    }
  }

  private staminaAndVfxDodge(t: FighterEntity, dir: 1 | -1): void {
    t.vx = dir * THOR_DODGE_SPEED * (t.awakened ? 1.15 : 1);
    t.stamina = Math.max(0, t.stamina - THOR_DODGE_STAMINA_COST);
    t.staminaDelay = 0.45;
    this.audio.playWhoosh(1.25, false, t.x);
    this.vfx.spawnBurst(t.x, t.y + 0.5, 0, 0x7dd3fc, 6, 4.5, 0.55, -8);
  }

  private updateDoomTutorial(dt: number): void {
    const d = this.doom;
    if (
      d.state === 'hitstun' ||
      d.state === 'knockdown' ||
      d.state === 'wakeup' ||
      d.state === 'attack' ||
      d.state === 'dodge'
    ) {
      return;
    }

    d.facing = this.thor.x >= d.x ? 1 : -1;
    const step = this.tutorial.currentStep();
    const dist = Math.abs(this.thor.x - d.x);

    if (step.doomMode === 'telegraph_attack') {
      if (dist > 3.1) {
        d.vx = d.facing * 4.4;
        if (d.grounded) d.state = 'move';
        return;
      }
      d.vx = 0;
      if (this.tutorial.sparTimer <= 0 && !this.tutorial.confirmTimer) {
        this.startMove(d, 'doom_punch_1');
        this.tutorial.sparTimer = 2.15;
        return;
      }
      d.state = 'idle';
      return;
    }

    // Keep Doom at friendly readable spacing for move/combo/special lessons
    if (dist > 6.8) {
      d.vx = d.facing * 2.8;
      if (d.grounded) d.state = 'move';
    } else if (dist < 2.2) {
      d.vx = -d.facing * 2.0;
      if (d.grounded) d.state = 'move';
    } else {
      d.vx *= 0.72;
      if (d.grounded) d.state = 'idle';
    }
    void dt;
  }

  private updateDoomAI(dt: number): void {
    const d = this.doom;
    if (
      d.state === 'hitstun' ||
      d.state === 'knockdown' ||
      d.state === 'wakeup' ||
      d.state === 'phase_transition' ||
      d.state === 'attack' ||
      d.state === 'dodge' ||
      d.state === 'absorb'
    ) {
      return;
    }

    if (d.state === 'block') {
      d.stateTimer -= dt;
      d.stamina = Math.max(0, d.stamina - 12 * dt);
      d.vx *= 0.72;
      if (d.stateTimer <= 0 || d.stamina <= 0) d.state = 'idle';
      return;
    }

    d.facing = this.thor.x >= d.x ? 1 : -1;

    const decision = this.ai.update({
      dt,
      difficulty: this.settings.difficulty,
      doomTier: this.doomTier,
      bossPhase: this.bossPhase,
      doomX: d.x,
      doomY: d.y,
      doomHpRatio: d.hp / d.maxHp,
      doomStamina: d.stamina,
      doomEnergy: d.energy,
      doomDodgeCooldown: d.dodgeCooldown,
      doomState: d.state,
      doomShieldActive: d.shieldActive,
      doomAbsorbActive: d.absorbActive,
      doomCooldowns: d.cooldowns,
      thorX: this.thor.x,
      thorY: this.thor.y,
      thorState: this.thor.state,
      thorMoveId: this.thor.moveId && this.thor.moveId in THOR_MOVES ? (this.thor.moveId as ThorMoveId) : null,
      thorMovePhase: this.thor.movePhase,
      thorStaminaRatio: this.thor.stamina / this.thor.maxStamina,
      thorAxeAway: this.axe.state !== 'held',
      thorAwakened: this.thor.awakened,
    });

    if (decision.wantsDodge && d.dodgeCooldown <= 0 && d.stamina >= DOOM_DODGE_STAMINA_COST) {
      d.state = 'dodge';
      d.dodgeTimer = 0.28;
      d.dodgeCooldown = DOOM_DODGE_COOLDOWN * DIFFICULTY_CONFIGS[this.settings.difficulty].doomCooldownScale;
      d.stamina = Math.max(0, d.stamina - DOOM_DODGE_STAMINA_COST);
      d.staminaDelay = 0.45;
      d.invulnTimer = 0.18;
      d.vx = -d.facing * 11.5;
      this.audio.playWhoosh(0.9);
      return;
    }

    if (decision.wantsBlock && d.stamina >= 8) {
      d.state = 'block';
      d.stateTimer = 0.55;
      d.vx = 0;
      return;
    }

    if (decision.triggerMove) {
      const mDef = DOOM_MOVES[decision.triggerMove];
      if (
        (d.cooldowns[decision.triggerMove] ?? 0) <= 0 &&
        d.stamina >= mDef.staminaCost &&
        d.energy >= mDef.energyCost
      ) {
        this.startMove(d, decision.triggerMove);
        return;
      }
    }

    const speed = DOOM_WALK_SPEED * (this.bossPhase === 3 ? 1.24 : this.bossPhase === 2 ? 1.12 : 1.0);
    if (Math.abs(decision.moveX) > 0.15) {
      d.vx = decision.moveX * speed;
      if (d.grounded) d.state = 'move';
    } else {
      d.vx *= 0.72;
      if (d.grounded) d.state = 'idle';
    }
  }

  private startMove(f: FighterEntity, id: MoveId): void {
    const def = getMoveDef(id);
    const diffCfg = DIFFICULTY_CONFIGS[this.settings.difficulty];

    f.state = 'attack';
    f.moveId = id;
    f.movePhase = 'startup';
    f.moveTimer = 0;
    f.moveSwingId = this.nextSwingId++;
    f.hitConfirmedThisSwing = false;
    f.facing = f.id === 'thor' ? (this.doom.x >= f.x ? 1 : -1) : (this.thor.x >= f.x ? 1 : -1);

    if (f.id === 'thor') {
      f.stamina = Math.max(0, f.stamina - def.staminaCost);
      f.staminaDelay = 0.42;
      if (id === 'light_1') {
        f.comboStep = 1;
        f.comboWindow = 0.85;
      } else if (id === 'light_2') {
        f.comboStep = 2;
        f.comboWindow = 0.85;
      } else {
        f.comboStep = 0;
        f.comboWindow = 0;
      }
      // Unified skill cooldowns begin strictly on successful activation, scaled by level-up CDR (<=30%)
      if (id === 'light_1' || id === 'light_2' || id === 'light_3' || id === 'air_light') {
        f.cooldowns.light = this.thorEffectiveCd(THOR_LIGHT_COOLDOWN);
      } else if (id === 'heavy_slash' || id === 'uppercut' || id === 'air_slam') {
        f.cooldowns.heavy = this.thorEffectiveCd(THOR_HEAVY_COOLDOWN);
      } else if (id === 'axe_throw') {
        f.cooldowns.axe_throw = this.thorEffectiveCd(THOR_THROW_COOLDOWN);
      } else if (id === 'lightning_strike') {
        f.cooldowns.lightning_strike = this.thorEffectiveCd(THOR_LIGHTNING_COOLDOWN);
      } else if (id === 'thunder_slam') {
        f.cooldowns.thunder_slam = this.thorEffectiveCd(THOR_SLAM_COOLDOWN);
      } else if (id === 'awakening') {
        f.cooldowns.awakening = this.thorEffectiveCd(THOR_AWAKEN_COOLDOWN);
      } else if (id === 'ultimate_thor') {
        f.cooldowns.ultimate_thor = this.thorEffectiveCd(THOR_ULTIMATE_COOLDOWN);
      }
      this.ai.recordPlayerMove(id as ThorMoveId);
      if (def.invulnDuringStartup) f.invulnTimer = Math.max(f.invulnTimer, def.startup + 0.15);

      if (id === 'lightning_strike') {
        // Place warning reticle at Doom's current X position
        const targetX = THREE.MathUtils.clamp(this.doom.x, -ARENA_HALF_WIDTH + 1.4, ARENA_HALF_WIDTH - 1.4);
        this.vfx.spawnTelegraph(targetX, 2.7, 0.42, 'lightning');
        this.hazards.push({
          kind: 'lightning',
          x: targetX,
          radius: 2.75,
          delay: 0.42,
          damage: def.damage * (f.awakened ? THOR_AWAKEN_DMG_MULT : 1),
          owner: 'thor',
          swingId: f.moveSwingId,
        });
        this.audio.playWhoosh(1.4, false, f.x);
      } else if (id === 'thunder_slam') {
        f.vy = def.lungeY;
        f.vx = f.facing * def.lungeX;
        f.grounded = false;
        this.audio.playWhoosh(0.8, true, f.x);
      } else if (id === 'ultimate_thor') {
        f.vy = 11.2;
        f.grounded = false;
        f.vx = 0;
        this.vfx.spawnLightningBolt(f.x, 22, 0, f.x, f.y + 1.5, 0, 0x38bdf8, 0.55);
      } else if (id === 'air_slam') {
        f.vy = def.lungeY;
        f.vx = f.facing * def.lungeX;
        this.audio.playWhoosh(0.7, true, f.x);
      } else {
        this.audio.playWhoosh(id.startsWith('heavy') ? 0.72 : 1.15, id.startsWith('heavy'), f.x);
      }

      if (this.phase === 'tutorial') {
        let recorded = false;
        if (id === 'light_1' || id === 'light_2' || id === 'light_3' || id === 'air_light') {
          recorded = this.tutorial.record({ type: 'light_attack' });
        } else if (id === 'heavy_slash' || id === 'uppercut' || id === 'air_slam') {
          recorded = this.tutorial.record({ type: 'heavy_attack' });
        } else if (id === 'lightning_strike') {
          recorded = this.tutorial.record({ type: 'lightning_strike' });
        } else if (id === 'thunder_slam') {
          recorded = this.tutorial.record({ type: 'thunder_slam' });
        } else if (id === 'ultimate_thor') {
          recorded = this.tutorial.record({ type: 'ultimate' });
        }
        if (recorded) this.audio.playTutorialConfirm();
      }
    } else {
      // Doom move setup — strictly deduct stamina, energy, and start scaled cooldown on activation
      f.stamina = Math.max(0, f.stamina - def.staminaCost);
      f.staminaDelay = 0.45;
      f.energy = Math.max(0, Math.min(100, f.energy - def.energyCost + def.energyGain));
      if (def.cooldown > 0) {
        f.cooldowns[id] = def.cooldown * diffCfg.doomCooldownScale;
      }
      f.teleportSwapped = false;
      f.ultimateFired = false;
      if (id === 'doom_teleport') {
        // Choose tactical opposite side behind or away from Thor
        const wantBehind = Math.abs(this.thor.x - f.x) < 4.8;
        let tx = wantBehind ? this.thor.x - this.thor.facing * 4.2 : this.thor.x + (Math.random() < 0.5 ? 5.2 : -5.2);
        tx = THREE.MathUtils.clamp(tx, -ARENA_HALF_WIDTH + 1.6, ARENA_HALF_WIDTH - 1.6);
        f.teleportTargetX = tx;
        this.vfx.spawnBurst(f.x, f.y + 1.1, 0, 0x10b981, 12, 5.5, 0.7, -4);
        this.audio.playTeleport();
      } else if (id === 'doom_trap') {
        const tx = THREE.MathUtils.clamp(this.thor.x + this.thor.vx * 0.25, -ARENA_HALF_WIDTH + 1.5, ARENA_HALF_WIDTH - 1.5);
        const delay = 0.78 * diffCfg.telegraphScale;
        this.vfx.spawnTelegraph(tx, 2.85, delay, 'doom_trap');
        this.hazards.push({
          kind: 'doom_trap',
          x: tx,
          radius: 2.85,
          delay,
          damage: def.damage * diffCfg.doomDamageMult,
          owner: 'doom',
          swingId: f.moveSwingId,
        });
        this.audio.playEnergyBlast(true);
      } else if (id === 'doom_barrage') {
        f.barrageShotsLeft = 3;
        f.barrageTimer = 0.08;
      } else if (id === 'doom_levitate') {
        f.levitating = true;
        f.levitateTimer = 2.1;
        f.barrageShotsLeft = 2;
        f.barrageTimer = 0.45;
        this.audio.playTeleport();
      } else if (id === 'doom_absorb') {
        f.absorbActive = true;
        f.state = 'absorb';
        f.absorbRemaining = DOOM_MAX_ABSORB_LIGHTNING;
        this.showBanner('DOOM SIPHONING LIGHTNING', 'green', 1.1);
        this.audio.playEnergyBlast(true);
      } else if (id === 'ultimate_doom') {
        this.ultCinemaOwner = 'doom';
        this.ultCinemaTimer = 1.65;
        this.vfx.spawnTelegraph(f.x, 7.2, def.startup * diffCfg.telegraphScale, 'doom_wrath');
        this.showBanner("DOOM'S WRATH · INTERRUPT OR EVADE!", 'green', 1.6);
        this.audio.playEnergyBlast(true);
      } else if (id === 'doom_shield') {
        f.shieldActive = true;
        f.shieldHp = DOOM_SHIELD_MAX_HP;
        f.shieldDuration = 7.5;
        this.vfx.spawnShockwave(f.x, 1.1, 0x10b981, 3.0, 0.4);
        this.audio.playShieldHit(false);
      } else {
        this.audio.playWhoosh(0.68);
      }
    }
  }

  private updateFighterState(f: FighterEntity, opp: FighterEntity, dt: number): void {
    const diffCfg = DIFFICULTY_CONFIGS[this.settings.difficulty];

    if (f.state === 'hitstun' || f.state === 'parry_success') {
      f.stateTimer -= dt;
      f.vx *= 0.9;
      if (f.stateTimer <= 0) f.state = f.grounded ? 'idle' : 'jump';
      return;
    }

    if (f.state === 'knockdown') {
      f.stateTimer -= dt;
      f.vx *= 0.85;
      if (f.stateTimer <= 0) {
        f.state = 'wakeup';
        f.stateTimer = 0.28;
        f.invulnTimer = 0.42;
      }
      return;
    }

    if (f.state === 'wakeup') {
      f.stateTimer -= dt;
      if (f.stateTimer <= 0) f.state = 'idle';
      return;
    }

    if (f.state === 'phase_transition') {
      f.stateTimer -= dt;
      if (f.stateTimer <= 0) {
        f.state = 'idle';
        f.invulnTimer = 0.2;
      }
      return;
    }

    if (f.state === 'dodge') {
      f.dodgeTimer -= dt;
      f.vx *= 0.94;
      if (f.dodgeTimer <= 0) {
        f.state = 'idle';
        f.vx *= 0.4;
      }
      return;
    }

    if (f.state === 'absorb') {
      f.moveTimer += dt;
      const def = DOOM_MOVES.doom_absorb;
      if (f.moveTimer >= def.startup + def.active) {
        f.absorbActive = false;
        f.state = 'idle';
        f.moveId = null;
      }
      return;
    }

    if (f.state !== 'attack' || !f.moveId) return;

    const def = getMoveDef(f.moveId);
    const startupDur = f.id === 'doom' ? def.startup * diffCfg.telegraphScale : def.startup;
    f.moveTimer += dt;

    // Weapon trail on melee swings
    if (f.id === 'thor' && f.movePhase === 'active' && (f.moveId === 'heavy_slash' || f.moveId === 'uppercut' || f.moveId === 'thunder_slam')) {
      this.vfx.recordTrailPoint(
        f.x + f.facing * (1.2 + Math.sin(f.moveTimer * 25) * 0.7),
        f.y + 1.3 + Math.cos(f.moveTimer * 25) * 0.65,
        0,
        0x7dd3fc
      );
    }

    if (f.movePhase === 'startup') {
      // Ultimate cinematic rise / levitate
      if (f.moveId === 'ultimate_thor') {
        f.vy = Math.sin((f.moveTimer / startupDur) * Math.PI) * 3.8;
        f.y = Math.min(4.6, Math.max(0.2, f.y + f.vy * dt * 2.5));
        if (Math.random() < 0.4) {
          this.vfx.spawnLightningBolt(f.x + (Math.random() - 0.5) * 2.5, 22, 0, f.x, f.y + 1.4, 0, 0x38bdf8, 0.14);
        }
      }
      if (f.moveId === 'doom_levitate' && f.y < 3.4) {
        f.vy = 6.2;
      }
      if (f.moveId === 'ultimate_doom') {
        if (Math.random() < 0.38) {
          this.vfx.spawnBurst(f.x, f.y + 2.6, 0, 0x4ade80, 2, 4.5, 0.55, -2);
        }
      }
      if (f.moveTimer >= startupDur) {
        f.movePhase = 'active';
        f.moveTimer = 0;
        this.onMoveEnterActive(f, def);
      }
    } else if (f.movePhase === 'active') {
      // Ongoing active behaviors
      if (f.moveId === 'doom_barrage' || f.moveId === 'doom_levitate') {
        f.barrageTimer -= dt;
        if (f.barrageShotsLeft > 0 && f.barrageTimer <= 0) {
          f.barrageShotsLeft--;
          f.barrageTimer = f.moveId === 'doom_levitate' ? 0.65 : 0.22;
          this.spawnDoomProjectile(f, def.damage * diffCfg.doomDamageMult, def.chipDamage);
        }
        if (f.moveId === 'doom_levitate') {
          f.vy = (3.4 - f.y) * 5.0;
        }
      }

      if (f.moveId === 'air_slam' && f.grounded) {
        this.triggerShockwaveImpact(f, opp, def);
        f.movePhase = 'recovery';
        f.moveTimer = 0;
        return;
      }

      if (f.moveId === 'thunder_slam' && f.moveTimer >= 0.08 && f.grounded && !f.hitConfirmedThisSwing) {
        this.triggerShockwaveImpact(f, opp, def);
      }

      if (!def.isProjectile && !def.isShockwave && f.moveId !== 'doom_teleport' && f.moveId !== 'doom_shield' && f.moveId !== 'lightning_strike' && f.moveId !== 'doom_trap') {
        this.checkMeleeHit(f, opp, def);
      }

      if (f.moveTimer >= def.active) {
        f.movePhase = 'recovery';
        f.moveTimer = 0;
      }
    } else {
      // Recovery phase
      if (f.moveId === 'doom_levitate') {
        f.levitating = false;
      }
      if (f.moveTimer >= def.recovery) {
        f.state = f.grounded ? 'idle' : 'jump';
        f.moveId = null;
      }
    }
  }

  private onMoveEnterActive(f: FighterEntity, def: MoveDef): void {
    const diffCfg = DIFFICULTY_CONFIGS[this.settings.difficulty];

    if (def.lungeX !== 0 && f.moveId !== 'thunder_slam' && f.moveId !== 'air_slam') {
      f.vx = f.facing * def.lungeX;
    }
    if (f.moveId === 'uppercut') {
      f.vy = def.lungeY;
      f.grounded = false;
    } else if (f.moveId === 'axe_throw') {
      // Release Stormbreaker into 3D space
      this.axe.state = 'throwing';
      this.axe.x = f.x + f.facing * 0.9;
      this.axe.y = f.y + 1.35;
      this.axe.vx = f.facing * 20.5;
      this.axe.vy = 0;
      this.axe.timer = 0;
      this.axe.swingId = f.moveSwingId;
      this.axe.hitOut = false;
      this.axe.hitReturn = false;
      this.audio.playWhoosh(1.3);
    } else if (f.moveId === 'thunder_slam' || f.moveId === 'awakening' || f.moveId === 'ultimate_thor') {
      if (f.moveId === 'ultimate_thor') {
        f.y = 0;
        f.vy = 0;
        f.grounded = true;
        this.vfx.spawnLightningBolt(f.x, 24, 0, f.x, 0.1, 0, 0x7dd3fc, 0.42);
        this.vfx.spawnLightningBolt(f.x - 2.6, 22, 0, f.x - 2.6, 0.1, 0, 0x38bdf8, 0.34);
        this.vfx.spawnLightningBolt(f.x + 2.6, 22, 0, f.x + 2.6, 0.1, 0, 0x38bdf8, 0.34);
        this.audio.playLightningCrack(1.35);
      } else {
        this.audio.playLightningCrack(1.0);
      }
      this.triggerShockwaveImpact(f, f.id === 'thor' ? this.doom : this.thor, def);
    } else if (f.moveId === 'doom_blast') {
      this.spawnDoomProjectile(f, def.damage * diffCfg.doomDamageMult, def.chipDamage);
    } else if (f.moveId === 'doom_energy_strike') {
      this.vfx.spawnShockwave(f.x + f.facing * 1.4, f.y + 0.9, 0x10b981, 3.8, 0.38);
      this.audio.playEnergyBlast(true);
      this.checkMeleeHit(f, this.thor, def);
    } else if (f.moveId === 'doom_teleport' && !f.teleportSwapped) {
      f.teleportSwapped = true;
      f.x = f.teleportTargetX;
      f.vx = 0;
      this.vfx.spawnBurst(f.x, f.y + 1.1, 0, 0x34d399, 14, 6.2, 0.75, -5);
      this.audio.playTeleport();
    } else if (f.moveId === 'ultimate_doom' && !f.ultimateFired) {
      f.ultimateFired = true;
      this.vfx.clearTelegraphsByKind('doom_wrath');
      this.vfx.spawnShockwave(f.x, 0.25, 0x10b981, 8.6, 0.65);
      this.vfx.spawnShockwave(f.x, 1.3, 0x4ade80, 7.2, 0.55);
      this.vfx.spawnBurst(f.x, 1.4, 0, 0x34d399, 28, 12.5, 1.0, -8);
      this.audio.playLightningCrack(1.2);
      this.addShake(0.9, 0, 1);
      this.triggerShockwaveImpact(f, this.thor, def);
    }
  }

  private triggerShockwaveImpact(attacker: FighterEntity, defender: FighterEntity, def: MoveDef): void {
    const color = attacker.id === 'thor' ? 0x38bdf8 : 0x10b981;
    this.vfx.spawnShockwave(attacker.x, 0.14, color, def.rangeX * 1.05, 0.5);
    this.vfx.spawnBurst(attacker.x, 0.25, 0, color, attacker.id === 'thor' ? 18 : 22, 9.5, 0.9, -18);
    this.arena.lightningPoint.position.set(attacker.x, 2.2, 1.2);
    this.arena.lightningPoint.color.setHex(color);
    this.arena.lightningPoint.intensity = 28;
    this.addShake(def.isUltimate ? 0.95 : 0.62, 0, -1);

    if (!attacker.hitConfirmedThisSwing) {
      const distX = Math.abs(defender.x - attacker.x);
      const distY = Math.abs(defender.y - attacker.y);
      if (distX <= def.rangeX && distY <= def.rangeY + 0.5) {
        attacker.hitConfirmedThisSwing = true;
        this.applyHit(attacker, defender, def, def.damage, defender.x >= attacker.x ? 1 : -1);
      }
    }
  }

  private checkMeleeHit(attacker: FighterEntity, defender: FighterEntity, def: MoveDef): void {
    if (attacker.hitConfirmedThisSwing) return;
    const hitCenterX = attacker.x + attacker.facing * def.offsetX;
    const hitCenterY = attacker.y + def.offsetY;
    const dx = Math.abs(defender.x - hitCenterX);
    const dy = Math.abs(defender.y + 1.0 - hitCenterY);

    if (dx <= def.rangeX * 0.58 + FIGHTER_RADIUS && dy <= def.rangeY * 0.62 + FIGHTER_HALF_HEIGHT * 0.5) {
      attacker.hitConfirmedThisSwing = true;
      this.applyHit(attacker, defender, def, def.damage, attacker.facing);
    }
  }

  private spawnDoomProjectile(owner: FighterEntity, damage: number, chipDamage: number): void {
    const slot = this.vfx.projectiles.findIndex((p) => !p.active);
    if (slot === -1) return;
    const vis = this.vfx.projectiles[slot];
    vis.active = true;
    vis.mesh.visible = true;
    const sx = owner.x + owner.facing * 1.1;
    const sy = owner.y + 1.38;
    vis.mesh.position.set(sx, sy, 0);

    // Slight vertical aim toward Thor's chest
    const dx = this.thor.x - sx;
    const dy = this.thor.y + 1.1 - sy;
    const len = Math.max(0.01, Math.hypot(dx, dy));
    const speed = owner.moveId === 'doom_barrage' ? 14.2 : 12.6;

    this.projectiles.push({
      id: this.nextProjId++,
      owner: 'doom',
      x: sx,
      y: sy,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed,
      damage,
      chipDamage,
      knockbackX: 8.5,
      knockbackY: 1.8,
      radius: 0.45,
      life: 2.2,
      visualIndex: slot,
      parried: false,
    });
    this.audio.playEnergyBlast(true);
  }

  private updateThrownAxe(dt: number): void {
    const a = this.axe;
    if (a.state === 'held') {
      this.vfx.thrownAxeMesh.visible = false;
      return;
    }

    this.vfx.thrownAxeMesh.visible = true;
    a.timer += dt;
    a.spin += dt * 24;

    if (a.state === 'throwing') {
      a.x += a.vx * dt;
      // Record lightning trail
      this.vfx.recordTrailPoint(a.x, a.y, 0, 0x38bdf8);
      if (Math.random() < 0.35) {
        this.vfx.spawnBurst(a.x, a.y, 0, 0x7dd3fc, 1, 3.0, 0.42, -5);
      }

      // Check collision with Doom
      if (!a.hitOut && Math.abs(a.x - this.doom.x) < 1.05 && Math.abs(a.y - (this.doom.y + 1.15)) < 1.35) {
        a.hitOut = true;
        this.applyHit(this.thor, this.doom, THOR_MOVES.axe_throw, THOR_MOVES.axe_throw.damage, a.vx >= 0 ? 1 : -1);
        a.state = 'returning';
      }

      // Max distance / arena wall bounce return
      if (Math.abs(a.x) >= ARENA_HALF_WIDTH - 0.3 || a.timer >= 0.62) {
        a.state = 'returning';
      }
    } else if (a.state === 'returning') {
      const tx = this.thor.x;
      const ty = this.thor.y + 1.25;
      const dx = tx - a.x;
      const dy = ty - a.y;
      const dist = Math.max(0.01, Math.hypot(dx, dy));
      const speed = 24.5;
      a.vx = (dx / dist) * speed;
      a.vy = (dy / dist) * speed;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      this.vfx.recordTrailPoint(a.x, a.y, 0, 0x7dd3fc);

      if (!a.hitReturn && Math.abs(a.x - this.doom.x) < 1.0 && Math.abs(a.y - (this.doom.y + 1.15)) < 1.25) {
        a.hitReturn = true;
        this.applyHit(this.thor, this.doom, THOR_MOVES.axe_throw, 48, a.vx >= 0 ? 1 : -1);
      }

      if (dist < 0.95) {
        a.state = 'held';
        this.audio.playImpact(0.45, true, this.thor.x);
        this.vfx.spawnBurst(this.thor.x + this.thor.facing * 0.4, this.thor.y + 1.2, 0, 0x38bdf8, 5, 4.0, 0.45, -6);
        if (this.phase === 'tutorial' && this.tutorial.record({ type: 'axe_return' })) {
          this.audio.playTutorialConfirm();
        }
      }
    }

    this.vfx.thrownAxeMesh.position.set(a.x, a.y, 0);
    this.vfx.thrownAxeMesh.rotation.set(0, 0, -a.spin);
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const vis = this.vfx.projectiles[p.visualIndex];
      vis.mesh.position.set(p.x, p.y, 0);
      vis.mesh.rotation.x += dt * 7;
      vis.mesh.rotation.y += dt * 9;

      let remove = p.life <= 0 || Math.abs(p.x) > ARENA_HALF_WIDTH + 1.5 || p.y < 0.1;
      const target = p.parried ? this.doom : this.thor;
      const dx = Math.abs(p.x - target.x);
      const dy = Math.abs(p.y - (target.y + 1.1));

      if (!remove && dx < p.radius + FIGHTER_RADIUS && dy < p.radius + FIGHTER_HALF_HEIGHT * 0.72) {
        if (!p.parried && target.id === 'thor' && target.state === 'block' && target.parryWindowTimer > 0) {
          // Reflect Doom's projectile right back at him!
          p.parried = true;
          p.vx = -p.vx * 1.45;
          p.vy = -p.vy * 0.6;
          p.life = 1.6;
          this.onPerfectParry(target, p.x, p.y);
          (vis.mesh.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);
          continue;
        }
        const attacker = p.parried ? this.thor : this.doom;
        this.applyHit(attacker, target, DOOM_MOVES.doom_blast, p.parried ? p.damage * 1.2 : p.damage, p.vx >= 0 ? 1 : -1);
        this.vfx.spawnBurst(p.x, p.y, 0, p.parried ? 0x38bdf8 : 0x34d399, 10, 6.5, 0.7, -10);
        remove = true;
      }

      if (remove) {
        vis.active = false;
        vis.mesh.visible = false;
        (vis.mesh.material as THREE.MeshBasicMaterial).color.setHex(0x34d399);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.delay -= dt;
      if (h.delay <= 0) {
        const defender = h.owner === 'thor' ? this.doom : this.thor;
        const attacker = h.owner === 'thor' ? this.thor : this.doom;
        if (h.kind === 'lightning') {
          this.vfx.spawnLightningBolt(h.x, 24, 0, h.x, 0.05, 0, 0x38bdf8, 0.34);
          this.vfx.spawnShockwave(h.x, 0.14, 0x38bdf8, h.radius * 1.25, 0.48);
          this.vfx.spawnBurst(h.x, 0.35, 0, 0x7dd3fc, 18, 9.5, 0.85, -18);
          this.arena.lightningPoint.position.set(h.x, 3.0, 1.0);
          this.arena.lightningPoint.color.setHex(0x7dd3fc);
          this.arena.lightningPoint.intensity = 34;
          this.ambientLightningFlash = 0.85;
          this.audio.playLightningCrack(1.1);
          this.addShake(0.68, 0, -1);

          if (Math.abs(defender.x - h.x) <= h.radius && defender.y < 4.5) {
            if (defender.id === 'doom' && defender.absorbActive && defender.absorbRemaining > 0) {
              const absorbed = Math.min(defender.absorbRemaining, h.damage);
              defender.absorbRemaining -= absorbed;
              defender.hp = Math.min(defender.maxHp, defender.hp + Math.round(absorbed * 0.45));
              this.vfx.spawnShockwave(defender.x, 1.3, 0x4ade80, 3.2, 0.35);
              this.showBanner('LIGHTNING ABSORBED', 'green', 1.0);
              this.audio.playShieldHit(false);
            } else {
              this.applyHit(attacker, defender, THOR_MOVES.lightning_strike, h.damage, defender.x >= h.x ? 1 : -1);
            }
          }
        } else {
          // Doom eldritch AoE eruption
          this.vfx.spawnShockwave(h.x, 0.14, 0x10b981, h.radius * 1.25, 0.52);
          this.vfx.spawnBurst(h.x, 0.4, 0, 0x34d399, 20, 10.5, 0.9, -15);
          this.audio.playEnergyBlast(true);
          this.addShake(0.55, 0, 1);
          if (Math.abs(defender.x - h.x) <= h.radius && defender.y < 3.6) {
            this.applyHit(attacker, defender, DOOM_MOVES.doom_trap, h.damage, defender.x >= h.x ? 1 : -1);
          }
        }
        this.hazards.splice(i, 1);
      }
    }
  }

  private onPerfectParry(defender: FighterEntity, fxX: number, fxY: number): void {
    defender.state = 'parry_success';
    defender.stateTimer = 0.2;
    defender.energy = Math.min(100, defender.energy + 22);
    defender.stamina = Math.min(defender.maxStamina, defender.stamina + 20);
    this.stats.parries++;
    this.hitstopTimer = 0.08;
    this.addShake(0.52, defender.facing, 0);
    this.vfx.spawnShockwave(fxX, fxY, 0xe0f2fe, 2.8, 0.28);
    this.vfx.spawnBurst(fxX, fxY, 0, 0xfef08a, 14, 8.5, 0.65, -14);
    this.audio.playParry(fxX);
    this.showBanner('PERFECT PARRY', 'blue', 0.95);
    if (defender.id === 'thor' && this.phase === 'tutorial') {
      if (this.tutorial.record({ type: 'parry' })) {
        this.audio.playTutorialConfirm();
      }
    }
    this.spawnDamagePopup(fxX, fxY, 0, 'parry');
  }

  private applyHit(
    attacker: FighterEntity,
    defender: FighterEntity,
    def: MoveDef,
    baseDamage: number,
    dir: 1 | -1
  ): void {
    if (defender.invulnTimer > 0) return;

    const diffCfg = DIFFICULTY_CONFIGS[this.settings.difficulty];
    const lvlDef = getCampaignLevel(this.campaignLevel);
    const thorUp = getThorUpgradeStats(this.playerXp);
    let dmg = baseDamage;
    if (attacker.id === 'thor') {
      dmg *= thorUp.damageMult;
      if (attacker.awakened) dmg *= THOR_AWAKEN_DMG_MULT;
    } else {
      dmg *= diffCfg.doomDamageMult * lvlDef.doomDamageMult * thorUp.defenseMult;
    }

    // Anti-infinite combo scaling on defender
    dmg = Math.round(dmg * (0.45 + 0.55 * defender.hitStunDecay));

    // Check timed parry
    if (defender.state === 'block' && defender.parryWindowTimer > 0 && !def.unblockable) {
      this.onPerfectParry(defender, (attacker.x + defender.x) / 2, defender.y + 1.25);
      // Stun melee attacker briefly
      if (Math.abs(attacker.x - defender.x) < 4.5 && !def.isProjectile) {
        attacker.state = 'hitstun';
        attacker.stateTimer = 0.72;
        attacker.moveId = null;
        attacker.vx = -dir * 7.5;
      }
      return;
    }

    // Check standard block
    if (defender.state === 'block' && !def.unblockable) {
      const chip = Math.round(def.chipDamage * (attacker.id === 'doom' ? diffCfg.doomDamageMult : 1));
      defender.hp = Math.max(0, defender.hp - chip);
      defender.stamina = Math.max(0, defender.stamina - 16);
      defender.vx = dir * def.knockbackX * 0.45;
      defender.hitFlash = 0.35;
      this.audio.playShieldHit(false, defender.x);
      this.vfx.spawnBurst((attacker.x + defender.x) / 2, defender.y + 1.2, 0, 0x93c5fd, 7, 6.0, 0.5, -14);
      this.addShake(0.24, dir, 0);
      if (defender.id === 'thor' && this.phase === 'tutorial') {
        if (this.tutorial.record({ type: 'block_hit' })) {
          this.audio.playTutorialConfirm();
        }
      }
      return;
    }

    // Check Doom's magical force field
    if (defender.id === 'doom' && defender.shieldActive) {
      const absorbed = Math.min(defender.shieldHp, Math.round(dmg * 0.75));
      defender.shieldHp -= absorbed;
      const leak = Math.max(4, Math.round(dmg * 0.25));
      defender.hp = Math.max(0, defender.hp - leak);
      this.stats.damageDealt += leak;
      defender.hitFlash = 0.45;
      this.vfx.spawnBurst(defender.x - dir * 0.6, defender.y + 1.2, 0, 0x34d399, 10, 7.2, 0.65, -10);
      this.audio.playShieldHit(defender.shieldHp <= 0);
      if (defender.shieldHp <= 0) {
        defender.shieldActive = false;
        this.showBanner('SHIELD SHATTERED', 'blue', 1.0);
        defender.state = 'hitstun';
        defender.stateTimer = 0.55;
      }
      this.addShake(0.32, dir, 0);
      return;
    }

    // Check interruption of Doom's Wrath charge!
    const wasChargingWrath =
      defender.id === 'doom' &&
      defender.state === 'attack' &&
      defender.moveId === 'ultimate_doom' &&
      defender.movePhase === 'startup';
    if (wasChargingWrath && (def.knockdown || def.isSpecial || dmg >= 65)) {
      defender.moveId = null;
      defender.state = 'hitstun';
      defender.stateTimer = 1.05;
      this.vfx.clearTelegraphsByKind('doom_wrath');
      this.ultCinemaTimer = 0;
      this.ultCinemaOwner = null;
      this.stats.interrupts++;
      this.showBanner('INTERRUPTED!', 'amber', 1.2);
      this.audio.playParry();
    }

    // Apply damage, directional reaction state, popups & stats
    defender.hp = Math.max(0, defender.hp - dmg);
    defender.hitFlash = 1.0;
    defender.lastHitDir = dir;
    defender.lastHitStrength = def.isUltimate ? 1.0 : def.knockdown ? 0.85 : Math.min(0.75, dmg / 100);
    this.spawnDamagePopup(
      defender.x,
      defender.y,
      dmg,
      def.isUltimate || def.knockdown ? 'crit' : attacker.id === 'thor' ? 'thor' : 'doom'
    );
    if (attacker.id === 'thor') {
      this.stats.damageDealt += dmg;
      attacker.energy = Math.min(100, attacker.energy + def.energyGain);
      attacker.comboCount++;
      attacker.comboWindow = 1.25;
      this.stats.maxCombo = Math.max(this.stats.maxCombo, attacker.comboCount);
    } else {
      this.stats.damageTaken += dmg;
    }

    // Impact VFX & SFX
    const fxColor = attacker.id === 'thor' ? 0x7dd3fc : 0x34d399;
    this.vfx.spawnBurst(defender.x, defender.y + 1.2, 0, fxColor, def.isUltimate ? 24 : 11, def.isUltimate ? 11 : 7.5, 0.72, -16);
    this.audio.playImpact(def.isUltimate ? 1.0 : def.knockdown ? 0.85 : 0.55, attacker.id === 'thor' && !!def.requiresAxe);
    this.hitstopTimer = Math.max(this.hitstopTimer, def.hitstop);
    this.addShake(def.isUltimate ? 0.9 : def.knockdown ? 0.54 : 0.28, dir, def.knockbackY > 4 ? 1 : 0);

    // Armored startup check on Doom counter/phase transition
    const hasArmor =
      (defender.state === 'attack' && defender.moveId && getMoveDef(defender.moveId).armorDuringActive && defender.movePhase === 'active') ||
      defender.state === 'phase_transition';

    if (!hasArmor) {
      const scaledStun = def.hitstun * defender.hitStunDecay;
      defender.hitStunDecay = Math.max(0.32, defender.hitStunDecay - 0.16);

      if ((def.knockdown || defender.hitStunDecay <= 0.35) && !wasChargingWrath) {
        defender.state = 'knockdown';
        defender.stateTimer = 0.78;
        defender.moveId = null;
        defender.vx = dir * def.knockbackX;
        defender.vy = Math.max(5.2, def.knockbackY);
        defender.grounded = false;
      } else if (!wasChargingWrath) {
        defender.state = 'hitstun';
        defender.stateTimer = scaledStun;
        defender.moveId = null;
        defender.vx = dir * def.knockbackX * 0.85;
        if (def.knockbackY > 2.5) {
          defender.vy = def.knockbackY * 0.85;
          defender.grounded = false;
        }
      }
    }

    // Check Doom Boss Phase transitions gated by campaign tier maxPhase
    if (defender.id === 'doom' && defender.hp > 0) {
      const ratio = defender.hp / defender.maxHp;
      if (this.doomTier.maxPhase >= 2 && this.bossPhase === 1 && ratio <= DOOM_PHASE_2_RATIO) {
        this.triggerBossPhaseTransition(2);
      } else if (this.doomTier.maxPhase >= 3 && this.bossPhase <= 2 && ratio <= DOOM_PHASE_3_RATIO) {
        this.triggerBossPhaseTransition(3);
      }
    }
  }

  private triggerBossPhaseTransition(next: BossPhase): void {
    this.bossPhase = next;
    this.stats.bossPhaseReached = next;
    this.doom.state = 'phase_transition';
    this.doom.stateTimer = 1.15;
    this.doom.invulnTimer = 1.25;
    this.doom.moveId = null;
    this.doom.vx = 0;
    this.doom.shieldActive = next === 2;
    if (next === 2) {
      this.doom.shieldHp = DOOM_SHIELD_MAX_HP * 0.85;
      this.doom.shieldDuration = 6.0;
    }
    this.vfx.spawnShockwave(this.doom.x, 0.2, 0x10b981, 8.2, 0.72);
    this.vfx.spawnBurst(this.doom.x, 1.4, 0, 0x4ade80, 26, 11.5, 0.95, -10);
    this.ambientLightningFlash = 0.9;
    this.audio.playAwaken(this.doom.x);
    this.audio.setMusicState(next === 3 ? 'phase3' : 'phase2');
    this.addShake(0.75, 0, 1);

    // Push player slightly out so transition feels cinematic and fair
    const pushDir = this.thor.x >= this.doom.x ? 1 : -1;
    this.thor.vx = pushDir * 10.5;

    this.showBanner(
      next === 2 ? 'PHASE II · MASTER OF SORCERY' : 'PHASE III · DOOM UNLEASHED',
      'green',
      2.2
    );
  }

  private integrateFighterPhysics(f: FighterEntity, dt: number): void {
    if (!f.grounded && !f.levitating) {
      f.vy += GRAVITY * dt;
    }
    f.x += f.vx * dt;
    f.y += f.vy * dt;

    // Ground containment
    if (f.y <= 0) {
      f.y = 0;
      if (f.vy < -10) {
        this.vfx.spawnBurst(f.x, 0.08, 0, 0x94a3b8, 6, 4.2, 0.5, -12);
        this.audio.playImpact(0.32, false);
      }
      f.vy = 0;
      f.grounded = true;
      if (f.state === 'jump' || f.state === 'fly') {
        f.state = 'idle';
      }
    }

    // Arena wall collision clamp
    if (f.x < -ARENA_HALF_WIDTH) {
      f.x = -ARENA_HALF_WIDTH;
      if (f.vx < 0) f.vx = -f.vx * 0.25;
    } else if (f.x > ARENA_HALF_WIDTH) {
      f.x = ARENA_HALF_WIDTH;
      if (f.vx > 0) f.vx = -f.vx * 0.25;
    }
  }

  private enforceFighterSeparation(): void {
    const dx = this.doom.x - this.thor.x;
    const absX = Math.abs(dx);
    const absY = Math.abs(this.doom.y - this.thor.y);
    if (absX < MIN_FIGHTER_SEPARATION && absY < 1.65) {
      const overlap = MIN_FIGHTER_SEPARATION - absX;
      const sign = dx === 0 ? (this.thor.facing >= 0 ? 1 : -1) : dx > 0 ? 1 : -1;
      const push = overlap * 0.5;
      this.thor.x = THREE.MathUtils.clamp(this.thor.x - sign * push, -ARENA_HALF_WIDTH, ARENA_HALF_WIDTH);
      this.doom.x = THREE.MathUtils.clamp(this.doom.x + sign * push, -ARENA_HALF_WIDTH, ARENA_HALF_WIDTH);
    }
  }

  private syncPhysicsBodies(force: boolean): void {
    if (!this.physicsReady || !this.rapierWorld) return;
    if (this.thor.body) {
      this.thor.body.setNextKinematicTranslation({ x: this.thor.x, y: this.thor.y + FIGHTER_HALF_HEIGHT + 0.35, z: 0 });
    }
    if (this.doom.body) {
      this.doom.body.setNextKinematicTranslation({ x: this.doom.x, y: this.doom.y + FIGHTER_HALF_HEIGHT + 0.4, z: 0 });
    }
    if (!force) this.rapierWorld.step();
  }

  private updateVisuals(dt: number): void {
    // Track landing compression & facing turn cues cleanly for both fighters
    for (const f of [this.thor, this.doom]) {
      if (f.grounded && !f.wasGrounded) f.landingTimer = 0.22;
      if (f.facing !== f.prevFacing) f.turnTimer = 0.16;
      f.wasGrounded = f.grounded;
      f.prevFacing = f.facing;
      f.landingTimer = Math.max(0, f.landingTimer - dt);
      f.turnTimer = Math.max(0, f.turnTimer - dt);
    }

    // Pull fighters slightly closer visually on Title for heroic upper-body framing
    const menuPose = this.phase === 'title' || this.phase === 'loading';
    const thorVisX = menuPose ? -1.45 : this.thor.x;
    const doomVisX = menuPose ? 1.55 : this.doom.x;
    this.thorRig.root.position.set(thorVisX, this.thor.y, 0);
    this.doomRig.root.position.set(doomVisX, this.doom.y, 0);

    // Keep 3-point character rig lighting centered on the duel midpoint
    const midX = (thorVisX + doomVisX) * 0.5;
    this.charKeyLight.position.set(midX - 4.2, 4.8, 7.2);
    this.charKeyLight.target.position.set(midX, 1.35, 0);
    this.charKeyLight.target.updateMatrixWorld();
    this.charFillLight.position.set(midX + 4.8, 2.4, 6.2);
    this.charFillLight.target.position.set(midX, 1.25, 0);
    this.charFillLight.target.updateMatrixWorld();
    this.charRimLight.position.set(midX + 0.6, 5.2, -6.5);
    this.charRimLight.target.position.set(midX, 1.55, 0);
    this.charRimLight.target.updateMatrixWorld();

    updateFighterRigPose(this.thorRig, {
      dt,
      elapsed: this.elapsed,
      state: this.thor.state,
      moveId: this.thor.moveId,
      movePhase: this.thor.movePhase,
      moveTimer: this.thor.moveTimer,
      moveProgress: 0.5,
      velX: this.thor.vx,
      velY: this.thor.vy,
      facing: this.thor.facing,
      grounded: this.thor.grounded,
      hitFlash: this.thor.hitFlash,
      awakened: this.thor.awakened,
      shieldActive: false,
      absorbActive: false,
      chargingUltimate: false,
      ultimateCharge: 0,
      isThor: true,
      axeHeld: this.axe.state === 'held',
      lastHitDir: this.thor.lastHitDir,
      lastHitStrength: this.thor.lastHitStrength,
      landingTimer: this.thor.landingTimer,
      turnTimer: this.thor.turnTimer,
      onFootstep: () => this.audio.playFootstep(false, this.thor.x),
    });

    const doomUltCharging =
      this.doom.state === 'attack' &&
      this.doom.moveId === 'ultimate_doom' &&
      this.doom.movePhase === 'startup';
    const doomUltProgress = doomUltCharging
      ? Math.min(1, this.doom.moveTimer / (DOOM_MOVES.ultimate_doom.startup * DIFFICULTY_CONFIGS[this.settings.difficulty].telegraphScale))
      : 0;

    updateFighterRigPose(this.doomRig, {
      dt,
      elapsed: this.elapsed,
      state: this.doom.state,
      moveId: this.doom.moveId,
      movePhase: this.doom.movePhase,
      moveTimer: this.doom.moveTimer,
      moveProgress: doomUltProgress,
      velX: this.doom.vx,
      velY: this.doom.vy,
      facing: this.doom.facing,
      grounded: this.doom.grounded,
      hitFlash: this.doom.hitFlash,
      awakened: false,
      shieldActive: this.doom.shieldActive,
      absorbActive: this.doom.absorbActive,
      chargingUltimate: doomUltCharging,
      ultimateCharge: doomUltProgress,
      isThor: false,
      axeHeld: false,
      lastHitDir: this.doom.lastHitDir,
      lastHitStrength: this.doom.lastHitStrength,
      landingTimer: this.doom.landingTimer,
      turnTimer: this.doom.turnTimer,
      onFootstep: () => this.audio.playFootstep(true, this.doom.x),
    });

    this.arena.update(dt, this.elapsed, this.ambientLightningFlash, this.bossPhase === 3 ? 1.8 : 1.0);
    this.vfx.update(dt, this.elapsed);
    this.updateCamera(dt);
  }

  private updateCamera(dt: number): void {
    const midX = (this.thor.x + this.doom.x) * 0.5;
    const dist = Math.abs(this.thor.x - this.doom.x);
    const maxY = Math.max(this.thor.y, this.doom.y);
    const midY = Math.max(1.22, Math.min(3.1, (this.thor.y + this.doom.y) * 0.42 + 1.18));
    const aspect = this.camera.aspect || 1.77;
    const isPortrait = aspect < 0.85;
    const halfSpan = Math.max(4.1, dist * 0.5 + 1.65);

    if (this.phase === 'title' || this.phase === 'loading') {
      // Dedicated upper-body cinematic menu camera (clearly framed right of left text menu)
      const sway = Math.sin(this.elapsed * 0.22) * 0.16;
      const targetFov = isPortrait ? 50 : 34;
      const tz = this.computeRequiredZ(4.95, 2.75, targetFov, aspect);
      _camPosTarget.set(isPortrait ? 0 : -1.95 + sway, 1.58 + Math.sin(this.elapsed * 0.16) * 0.04, tz);
      _camTarget.set(isPortrait ? 0 : -0.68, 1.48, 0);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4, dt);
      this.camera.updateProjectionMatrix();
    } else if (this.phase === 'intro') {
      const t = 1 - Math.max(0, this.introTimer / 1.25);
      const targetFov = isPortrait ? 54 : 36;
      const baseZ = THREE.MathUtils.lerp(10.6, 7.2, t);
      _camPosTarget.set(THREE.MathUtils.lerp(-0.9, -0.4, t), THREE.MathUtils.lerp(2.4, 1.78, t), this.computeRequiredZ(baseZ, halfSpan, targetFov, aspect));
      _camTarget.set(0, 1.28, 0);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4, dt);
      this.camera.updateProjectionMatrix();
    } else if (this.ultCinemaTimer > 0 && this.ultCinemaOwner) {
      const focus = this.ultCinemaOwner === 'thor' ? this.thor : this.doom;
      const targetFov = isPortrait ? 46 : 30;
      _camPosTarget.set(focus.x * 0.92 + (focus.facing * 0.45), focus.y + 1.82, this.computeRequiredZ(5.2, 2.4, targetFov, aspect));
      _camTarget.set(focus.x, focus.y + 1.38, 0);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    } else {
      // Tight slightly angled 3/4 combat camera minimizing dead space above/below fighters
      const targetFov = isPortrait ? 52 : this.thor.awakened ? 38 : 36;
      const baseZ = THREE.MathUtils.clamp(6.0 + dist * 0.52 + maxY * 0.34, 6.4, 12.8);
      const clampedMidX = THREE.MathUtils.clamp(midX, -8.5, 8.5);
      _camPosTarget.set(
        clampedMidX - 0.38,
        midY + 0.56 + (dist > 8 ? 0.25 : 0),
        this.computeRequiredZ(baseZ, halfSpan, targetFov, aspect)
      );
      _camTarget.set(THREE.MathUtils.clamp(midX, -9.2, 9.2), midY + 0.06, 0);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camPosTarget.x, 6.8, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camPosTarget.y, 6.8, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camPosTarget.z, 6.2, dt);

    // Directional impact screen shake
    const sx = (Math.random() - 0.5) * this.shakeIntensity * 0.75 + this.shakeDirX * this.shakeIntensity * 0.2;
    const sy = (Math.random() - 0.5) * this.shakeIntensity * 0.6 + this.shakeDirY * this.shakeIntensity * 0.16;
    this.camera.position.x += sx;
    this.camera.position.y += sy;

    _lookAt.lerp(_camTarget, Math.min(1, dt * 8.5));
    this.camera.lookAt(_lookAt);
  }

  private emitHud(): void {
    const doomUltCharging =
      this.doom.state === 'attack' &&
      this.doom.moveId === 'ultimate_doom' &&
      this.doom.movePhase === 'startup';
    const doomUltProg = doomUltCharging
      ? Math.min(
          1,
          this.doom.moveTimer /
            (DOOM_MOVES.ultimate_doom.startup * DIFFICULTY_CONFIGS[this.settings.difficulty].telegraphScale)
        )
      : 0;

    const mainInfo = this.audio.music.getMainSoundtrackInfo();
    const lvlDef = getCampaignLevel(this.campaignLevel);

    const powerLevel = getThorPowerLevel(this.playerXp);
    const cdrPercent = Math.round(getThorCooldownReduction(powerLevel) * 100);

    this.onHudUpdate({
      phase: this.phase,
      arena: this.arena.id,
      campaignLevel: this.campaignLevel,
      campaignLevelTitle: lvlDef.title,
      doomTierName: this.doomTier.name,
      playerPowerLevel: powerLevel,
      unlockedAbilities: getUnlockedAbilities(this.effectiveUnlockLevel()),
      newlyUnlockedAbility: this.newlyUnlockedAbility,
      bossPhase: this.bossPhase,
      thorHp: Math.round(this.thor.hp),
      thorMaxHp: this.thor.maxHp,
      thorStamina: Math.round(this.thor.stamina),
      thorMaxStamina: this.thor.maxStamina,
      thorEnergy: Math.round(this.thor.energy),
      thorAwakened: this.thor.awakened,
      thorAwakenTimer: this.thor.awakenTimer,
      thorFlightFuel: this.thor.flightFuel / THOR_FLIGHT_MAX_FUEL,
      flightActive: this.thor.flightActive,
      axeAvailable: this.axe.state === 'held',
      axeState: this.axe.state,
      thorCombo: this.thor.comboCount,
      thorState: this.thor.state,
      doomHp: Math.round(this.doom.hp),
      doomMaxHp: this.doom.maxHp,
      doomShieldActive: this.doom.shieldActive,
      doomShieldHp: Math.round(this.doom.shieldHp),
      doomShieldMaxHp: DOOM_SHIELD_MAX_HP,
      doomAbsorbActive: this.doom.absorbActive,
      doomChargingUltimate: doomUltCharging,
      doomUltimateProgress: doomUltProg,
      doomEnergy: Math.round(this.doom.energy),
      doomState: this.doom.state,
      matchTime: this.matchTime,
      cooldowns: {
        light: this.thor.cooldowns.light ?? 0,
        lightMax: getEffectiveCooldown(THOR_LIGHT_COOLDOWN, powerLevel),
        heavy: this.thor.cooldowns.heavy ?? 0,
        heavyMax: getEffectiveCooldown(THOR_HEAVY_COOLDOWN, powerLevel),
        dodge: this.thor.dodgeCooldown,
        dodgeMax: getEffectiveCooldown(THOR_DODGE_COOLDOWN, powerLevel),
        jump: this.thor.cooldowns.jump ?? 0,
        jumpMax: getEffectiveCooldown(THOR_JUMP_COOLDOWN, powerLevel),
        throw: this.thor.cooldowns.axe_throw ?? 0,
        throwMax: getEffectiveCooldown(THOR_THROW_COOLDOWN, powerLevel),
        lightning: this.thor.cooldowns.lightning_strike ?? 0,
        lightningMax: getEffectiveCooldown(THOR_LIGHTNING_COOLDOWN, powerLevel),
        slam: this.thor.cooldowns.thunder_slam ?? 0,
        slamMax: getEffectiveCooldown(THOR_SLAM_COOLDOWN, powerLevel),
        flight: this.thor.cooldowns.flight ?? 0,
        flightMax: getEffectiveCooldown(THOR_FLIGHT_COOLDOWN, powerLevel),
        awakening: this.thor.cooldowns.awakening ?? 0,
        awakeningMax: getEffectiveCooldown(THOR_AWAKEN_COOLDOWN, powerLevel),
        ultimate: this.thor.cooldowns.ultimate_thor ?? 0,
        ultimateMax: getEffectiveCooldown(THOR_ULTIMATE_COOLDOWN, powerLevel),
        cdrPercent,
      },
      stats: { ...this.stats },
      banner: this.banner ? { ...this.banner } : null,
      damagePopups: [...this.damagePopups],
      tutorial: this.phase === 'tutorial' ? this.tutorial.snapshot() : null,
      adaptiveQualityLabel: this.adaptiveQualityLabel,
      fps: this.reportedFps,
      webglLost: this.webglLost,
      isTouchDevice: this.isTouchDevice,
      customMusicLoaded: this.audio.music.getCustomTrackStatus(),
      mainSoundtrackLoaded: mainInfo.loaded,
      mainSoundtrackName: mainInfo.name,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.bloomPass?.dispose();
    this.composer?.dispose();
    this.thorRig.dispose();
    this.doomRig.dispose();
    this.vfx.dispose();
    this.arena.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.rapierWorld?.free();
    this.renderer.dispose();
  }
}
