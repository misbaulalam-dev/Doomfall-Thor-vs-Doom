import type { DoomTierConfig } from './campaign';
import { ARENA_HALF_WIDTH, DIFFICULTY_CONFIGS, DOOM_DODGE_STAMINA_COST, DOOM_MOVES } from './constants';
import type { BossPhase, CombatState, Difficulty, DoomMoveId, ThorMoveId } from './types';

export interface AiContext {
  dt: number;
  difficulty: Difficulty;
  doomTier: DoomTierConfig;
  bossPhase: BossPhase;
  doomX: number;
  doomY: number;
  doomHpRatio: number;
  doomStamina: number;
  doomEnergy: number;
  doomDodgeCooldown: number;
  doomState: CombatState;
  doomShieldActive: boolean;
  doomAbsorbActive: boolean;
  doomCooldowns: Record<string, number>;
  thorX: number;
  thorY: number;
  thorState: CombatState;
  thorMoveId: ThorMoveId | null;
  thorMovePhase: 'startup' | 'active' | 'recovery';
  thorStaminaRatio: number;
  thorAxeAway: boolean;
  thorAwakened: boolean;
}

export interface AiDecision {
  moveX: number;
  wantsBlock: boolean;
  wantsDodge: boolean;
  triggerMove: DoomMoveId | null;
}

export class DoomTacticalAI {
  private decisionTimer = 0.35;
  private reactionQueue: { action: DoomMoveId | 'block' | 'dodge'; delay: number } | null = null;
  private recentPlayerMoves: string[] = [];
  private lastSeenMoveKey = '';
  private strafeDir: -1 | 1 = -1;
  private strafeTimer = 0;
  private ultimateUsedInPhase3 = false;
  private comboFollowup: DoomMoveId | null = null;

  public reset(): void {
    this.decisionTimer = 0.48;
    this.reactionQueue = null;
    this.recentPlayerMoves = [];
    this.lastSeenMoveKey = '';
    this.strafeDir = -1;
    this.strafeTimer = 0;
    this.ultimateUsedInPhase3 = false;
    this.comboFollowup = null;
  }

  public recordPlayerMove(moveId: ThorMoveId): void {
    const key = `${moveId}_${this.recentPlayerMoves.length}`;
    if (key === this.lastSeenMoveKey) return;
    this.lastSeenMoveKey = key;
    this.recentPlayerMoves.push(moveId);
    if (this.recentPlayerMoves.length > 8) this.recentPlayerMoves.shift();
  }

  private countRecent(id: ThorMoveId): number {
    let c = 0;
    for (const m of this.recentPlayerMoves) if (m === id) c++;
    return c;
  }

  private allowed(ctx: AiContext, id: DoomMoveId): boolean {
    if (!ctx.doomTier.allowedMoves.includes(id)) return false;
    if ((ctx.doomCooldowns[id] ?? 0) > 0) return false;
    const def = DOOM_MOVES[id];
    if (ctx.doomStamina < def.staminaCost) return false;
    if (ctx.doomEnergy < def.energyCost) return false;
    return true;
  }

  private canDodge(ctx: AiContext): boolean {
    return ctx.doomTier.canDodge && ctx.doomDodgeCooldown <= 0 && ctx.doomStamina >= DOOM_DODGE_STAMINA_COST;
  }

  private canBlock(ctx: AiContext): boolean {
    return ctx.doomTier.canBlock && ctx.doomStamina >= 8;
  }

  public update(ctx: AiContext): AiDecision {
    const cfg = DIFFICULTY_CONFIGS[ctx.difficulty];
    const tier = ctx.doomTier;
    const aggro = cfg.doomAggression * tier.aggressionMult;
    const reactionDelay = Math.max(0.11, cfg.reactionDelay + tier.reactionOffset);
    const dx = ctx.thorX - ctx.doomX;
    const absDist = Math.abs(dx);
    const towardPlayer = dx >= 0 ? 1 : -1;
    const nearEdge = Math.abs(ctx.doomX) > ARENA_HALF_WIDTH - 2.6;

    // Never instantaneous frame-0 input read: queue defensive reactions behind fair reactionDelay
    if (this.reactionQueue) {
      this.reactionQueue.delay -= ctx.dt;
      if (this.reactionQueue.delay <= 0) {
        const queued = this.reactionQueue.action;
        this.reactionQueue = null;
        if (queued === 'block') {
          if (this.canBlock(ctx)) return { moveX: 0, wantsBlock: true, wantsDodge: false, triggerMove: null };
          return { moveX: -towardPlayer * 0.6, wantsBlock: false, wantsDodge: false, triggerMove: null };
        }
        if (queued === 'dodge') {
          if (this.canDodge(ctx)) return { moveX: -towardPlayer, wantsBlock: false, wantsDodge: true, triggerMove: null };
          return { moveX: -towardPlayer * 0.6, wantsBlock: this.canBlock(ctx), wantsDodge: false, triggerMove: null };
        }
        if (this.allowed(ctx, queued)) {
          return { moveX: 0, wantsBlock: false, wantsDodge: false, triggerMove: queued };
        }
      }
    }

    // Combo chaining when free
    if (this.comboFollowup && (ctx.doomState === 'idle' || ctx.doomState === 'move')) {
      const next = this.comboFollowup;
      this.comboFollowup = null;
      if (this.allowed(ctx, next)) {
        return { moveX: towardPlayer, wantsBlock: false, wantsDodge: false, triggerMove: next };
      }
    }

    // Fair delayed reactive defense based on Doom's campaign evolution tier
    if (
      ctx.thorState === 'attack' &&
      ctx.thorMovePhase === 'startup' &&
      ctx.thorMoveId &&
      !this.reactionQueue &&
      (ctx.doomState === 'idle' || ctx.doomState === 'move')
    ) {
      const isHeavyOrSpecial =
        ctx.thorMoveId === 'heavy_slash' ||
        ctx.thorMoveId === 'thunder_slam' ||
        ctx.thorMoveId === 'uppercut';
      const isLightning = ctx.thorMoveId === 'lightning_strike';
      const isThrow = ctx.thorMoveId === 'axe_throw';

      if (
        isLightning &&
        tier.canAbsorb &&
        ctx.bossPhase >= 2 &&
        this.allowed(ctx, 'doom_absorb') &&
        !ctx.doomAbsorbActive
      ) {
        if (Math.random() < (ctx.difficulty === 'hardcore' ? 0.58 : 0.35)) {
          this.reactionQueue = { action: 'doom_absorb', delay: reactionDelay + 0.04 };
        }
      } else if (
        isThrow &&
        tier.canShield &&
        this.allowed(ctx, 'doom_shield') &&
        !ctx.doomShieldActive
      ) {
        if (Math.random() < 0.5 * aggro) {
          this.reactionQueue = { action: 'doom_shield', delay: reactionDelay };
        }
      } else if (isHeavyOrSpecial && absDist < 4.5) {
        const roll = Math.random();
        if (tier.canDodge && roll < 0.36 * aggro) {
          this.reactionQueue = { action: 'dodge', delay: reactionDelay };
        } else if (tier.canCounter && roll < 0.66 * aggro && this.allowed(ctx, 'doom_counter')) {
          this.reactionQueue = { action: 'doom_counter', delay: reactionDelay + 0.06 };
        } else if (tier.canBlock && roll < 0.88 * aggro) {
          this.reactionQueue = { action: 'block', delay: reactionDelay };
        }
      }
    }

    // Periodic spacing strafe / pacing
    this.strafeTimer -= ctx.dt;
    if (this.strafeTimer <= 0) {
      this.strafeTimer = 0.6 + Math.random() * 0.9;
      this.strafeDir = Math.random() < 0.65 ? towardPlayer : ((towardPlayer * -1) as -1 | 1);
    }

    this.decisionTimer -= ctx.dt;
    if (this.decisionTimer > 0) {
      const moveX =
        absDist > 5.4
          ? towardPlayer
          : absDist < 2.1
          ? this.strafeDir * 0.28
          : this.strafeDir * 0.72;
      return { moveX, wantsBlock: false, wantsDodge: false, triggerMove: null };
    }

    this.decisionTimer = (cfg.aiDecisionInterval / Math.max(0.7, tier.aggressionMult)) * (0.82 + Math.random() * 0.42);

    // Corner escape teleport (intermediate+ tiers)
    if (
      tier.canTeleport &&
      nearEdge &&
      absDist < 3.4 &&
      this.allowed(ctx, 'doom_teleport') &&
      Math.random() < 0.68 * aggro
    ) {
      return { moveX: 0, wantsBlock: false, wantsDodge: false, triggerMove: 'doom_teleport' };
    }

    // Sovereign tier ultimate in Phase 3
    if (
      tier.canUltimate &&
      ctx.bossPhase === 3 &&
      this.allowed(ctx, 'ultimate_doom') &&
      (!this.ultimateUsedInPhase3 || Math.random() < 0.25 * aggro) &&
      absDist >= 2.2
    ) {
      this.ultimateUsedInPhase3 = true;
      return { moveX: 0, wantsBlock: false, wantsDodge: false, triggerMove: 'ultimate_doom' };
    }

    // Pattern recognition counter against jab spam (tactician+ tiers)
    const jabSpam = this.countRecent('light_1') + this.countRecent('light_2') >= 4;
    if (
      tier.canCounter &&
      jabSpam &&
      absDist < 3.2 &&
      this.allowed(ctx, 'doom_counter') &&
      Math.random() < 0.56 * aggro
    ) {
      return { moveX: 0, wantsBlock: false, wantsDodge: false, triggerMove: 'doom_counter' };
    }

    // Punish thrown axe or exhausted stamina (obeys cooldowns & stamina)
    if ((ctx.thorAxeAway || ctx.thorStaminaRatio < 0.22) && absDist < 3.6) {
      if (this.allowed(ctx, 'doom_grapple') && Math.random() < 0.52) {
        return { moveX: towardPlayer, wantsBlock: false, wantsDodge: false, triggerMove: 'doom_grapple' };
      }
      if (this.allowed(ctx, 'doom_punch_2')) {
        this.comboFollowup = 'doom_kick';
        return { moveX: towardPlayer, wantsBlock: false, wantsDodge: false, triggerMove: 'doom_punch_2' };
      }
    }

    // Strategic shield activation (tactician+ tiers)
    if (
      tier.canShield &&
      !ctx.doomShieldActive &&
      this.allowed(ctx, 'doom_shield') &&
      (ctx.thorAwakened || Math.random() < 0.22 * aggro)
    ) {
      return { moveX: 0, wantsBlock: false, wantsDodge: false, triggerMove: 'doom_shield' };
    }

    // Close range (< 2.85)
    if (absDist < 2.85) {
      const r = Math.random();
      if (r < 0.36 && this.allowed(ctx, 'doom_punch_1')) {
        if (Math.random() < (tier.id === 'iron' ? 0.35 : 0.72)) {
          this.comboFollowup = Math.random() < 0.5 ? 'doom_punch_2' : 'doom_kick';
        }
        return { moveX: towardPlayer, wantsBlock: false, wantsDodge: false, triggerMove: 'doom_punch_1' };
      }
      if (r < 0.56 && this.allowed(ctx, 'doom_kick')) {
        return { moveX: towardPlayer, wantsBlock: false, wantsDodge: false, triggerMove: 'doom_kick' };
      }
      if (r < 0.72 && this.allowed(ctx, 'doom_grapple')) {
        return { moveX: towardPlayer, wantsBlock: false, wantsDodge: false, triggerMove: 'doom_grapple' };
      }
      if (r < 0.88 && this.allowed(ctx, 'doom_energy_strike')) {
        return { moveX: 0, wantsBlock: false, wantsDodge: false, triggerMove: 'doom_energy_strike' };
      }
      if (this.canDodge(ctx)) {
        return { moveX: -towardPlayer, wantsBlock: false, wantsDodge: true, triggerMove: null };
      }
      return { moveX: -towardPlayer, wantsBlock: this.canBlock(ctx), wantsDodge: false, triggerMove: null };
    }

    // Mid range (< 6.5)
    if (absDist < 6.5) {
      const r = Math.random();
      if (r < 0.28 && this.allowed(ctx, 'doom_trap')) {
        return { moveX: 0, wantsBlock: false, wantsDodge: false, triggerMove: 'doom_trap' };
      }
      if (r < 0.48 && this.allowed(ctx, 'doom_barrage')) {
        return { moveX: 0, wantsBlock: false, wantsDodge: false, triggerMove: 'doom_barrage' };
      }
      if (r < 0.72 && this.allowed(ctx, 'doom_blast')) {
        return { moveX: 0, wantsBlock: false, wantsDodge: false, triggerMove: 'doom_blast' };
      }
      if (tier.canLevitate && r < 0.86 && this.allowed(ctx, 'doom_levitate')) {
        return { moveX: 0, wantsBlock: false, wantsDodge: false, triggerMove: 'doom_levitate' };
      }
      return { moveX: towardPlayer, wantsBlock: false, wantsDodge: false, triggerMove: null };
    }

    // Long range
    const r = Math.random();
    if (tier.canTeleport && r < 0.36 && this.allowed(ctx, 'doom_teleport')) {
      return { moveX: 0, wantsBlock: false, wantsDodge: false, triggerMove: 'doom_teleport' };
    }
    if (r < 0.58 && this.allowed(ctx, 'doom_trap')) {
      return { moveX: 0, wantsBlock: false, wantsDodge: false, triggerMove: 'doom_trap' };
    }
    if (r < 0.82 && this.allowed(ctx, 'doom_blast')) {
      return { moveX: 0, wantsBlock: false, wantsDodge: false, triggerMove: 'doom_blast' };
    }
    return { moveX: towardPlayer, wantsBlock: false, wantsDodge: false, triggerMove: null };
  }
}
