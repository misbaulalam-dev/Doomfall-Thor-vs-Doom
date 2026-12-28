import type { TutorialHighlight, TutorialSnapshot, UnlockableAbility } from './types';

export interface TutorialStepDef {
  id: string;
  title: string;
  instruction: string;
  cooldownHint?: string;
  goal: number;
  highlight: TutorialHighlight;
  abilityFocus: UnlockableAbility;
  doomMode: 'hold_space' | 'telegraph_attack';
}

export const LEVEL1_TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    id: 'move',
    title: 'Footwork',
    instruction: 'Move left or right to close the distance with Doctor Doom.',
    cooldownHint: 'No cooldown · Always ready',
    goal: 2.0,
    highlight: 'joystick',
    abilityFocus: 'move',
    doomMode: 'hold_space',
  },
  {
    id: 'light',
    title: 'Basic Strike',
    instruction: 'Press Strike (J / Attack) three times on rhythm. Watch its brief cooldown ring.',
    cooldownHint: '0.4s CD · Builds energy',
    goal: 3,
    highlight: 'light',
    abilityFocus: 'light',
    doomMode: 'hold_space',
  },
  {
    id: 'block',
    title: 'Guard',
    instruction: 'Hold Guard (L / Guard) to absorb Doom’s strike. Guard uses stamina instead of a cooldown.',
    cooldownHint: 'Uses stamina · No cooldown',
    goal: 1,
    highlight: 'block',
    abilityFocus: 'block',
    doomMode: 'telegraph_attack',
  },
];

export const ABILITY_TUTORIAL_MAP: Partial<Record<UnlockableAbility, TutorialStepDef>> = {
  heavy: {
    id: 'heavy',
    title: 'Heavy Stormbreaker',
    instruction: 'Use Heavy (K) to shatter Doom’s guard. Wait for the 1.5s ring before striking again.',
    cooldownHint: '1.5s CD · Stamina 20',
    goal: 2,
    highlight: 'heavy',
    abilityFocus: 'heavy',
    doomMode: 'hold_space',
  },
  dodge: {
    id: 'dodge',
    title: 'Evade Roll',
    instruction: 'Time Dodge (Shift) through danger. Its 2s cooldown only starts after a successful evade.',
    cooldownHint: '2.0s CD · Stamina 14',
    goal: 2,
    highlight: 'dodge',
    abilityFocus: 'dodge',
    doomMode: 'telegraph_attack',
  },
  jump: {
    id: 'jump',
    title: 'Aerial Assault',
    instruction: 'Jump (Space) and press Strike in mid-air. Jump resets after a 1s cooldown.',
    cooldownHint: '1.0s CD · Airborne strike',
    goal: 1,
    highlight: 'jump',
    abilityFocus: 'jump',
    doomMode: 'hold_space',
  },
  throw: {
    id: 'throw',
    title: 'Stormbreaker Throw',
    instruction: 'Hurl Stormbreaker (U) through Doom and recall it. Manage its 6s cooldown wisely.',
    cooldownHint: '6.0s CD · Requires axe',
    goal: 1,
    highlight: 'throw',
    abilityFocus: 'throw',
    doomMode: 'hold_space',
  },
  lightning: {
    id: 'lightning',
    title: 'Lightning Strike',
    instruction: 'Call a sky bolt (O) onto Doom’s position. High damage with a 10s cooldown.',
    cooldownHint: '10s CD · Unblockable',
    goal: 1,
    highlight: 'lightning',
    abilityFocus: 'lightning',
    doomMode: 'hold_space',
  },
  slam: {
    id: 'slam',
    title: 'Thunder Slam',
    instruction: 'Vault forward with Thunder Slam (P). Requires Stormbreaker and has a 15s cooldown.',
    cooldownHint: '15s CD · Stamina 28',
    goal: 1,
    highlight: 'slam',
    abilityFocus: 'slam',
    doomMode: 'hold_space',
  },
  flight: {
    id: 'flight',
    title: 'Controlled Flight',
    instruction: 'Hold Jump (Space) in mid-air to hover above sorcery. Flight enters a 12s cooldown once used.',
    cooldownHint: '12s CD · Hold Jump airborne',
    goal: 1,
    highlight: 'jump',
    abilityFocus: 'flight',
    doomMode: 'hold_space',
  },
  awakening: {
    id: 'awakening',
    title: 'Thunder Awakening',
    instruction: 'Activate Awakening (Y) at 55% energy for amplified speed and damage (35s cooldown).',
    cooldownHint: '35s CD · 55 Energy',
    goal: 1,
    highlight: 'awakening',
    abilityFocus: 'awakening',
    doomMode: 'hold_space',
  },
  ultimate: {
    id: 'ultimate',
    title: 'God of Thunder',
    instruction: 'Unleash your Ultimate (R / Enter) at full 100% energy. Recharges after a 60s cooldown.',
    cooldownHint: '60s CD · 100 Energy',
    goal: 1,
    highlight: 'ultimate',
    abilityFocus: 'ultimate',
    doomMode: 'hold_space',
  },
};

// Full combined lesson list for Training replay
export const TUTORIAL_STEPS: TutorialStepDef[] = [
  ...LEVEL1_TUTORIAL_STEPS,
  ABILITY_TUTORIAL_MAP.heavy!,
  ABILITY_TUTORIAL_MAP.dodge!,
  ABILITY_TUTORIAL_MAP.jump!,
  ABILITY_TUTORIAL_MAP.throw!,
  ABILITY_TUTORIAL_MAP.lightning!,
  ABILITY_TUTORIAL_MAP.slam!,
  ABILITY_TUTORIAL_MAP.flight!,
  ABILITY_TUTORIAL_MAP.awakening!,
  ABILITY_TUTORIAL_MAP.ultimate!,
];

export type TutorialEvent =
  | { type: 'move'; distance: number }
  | { type: 'light_attack' }
  | { type: 'heavy_attack' }
  | { type: 'block_hit' }
  | { type: 'parry' }
  | { type: 'dodge' }
  | { type: 'jump_attack' }
  | { type: 'flight' }
  | { type: 'axe_return' }
  | { type: 'lightning_strike' }
  | { type: 'thunder_slam' }
  | { type: 'awakening' }
  | { type: 'ultimate' };

export class TutorialController {
  public active = false;
  public stepIndex = 0;
  public progress = 0;
  public confirmTimer = 0;
  public completedAll = false;
  public sparTimer = 0;
  private steps: TutorialStepDef[] = LEVEL1_TUTORIAL_STEPS;

  public start(focusAbility?: UnlockableAbility): void {
    this.active = true;
    this.stepIndex = 0;
    this.progress = 0;
    this.confirmTimer = 0;
    this.completedAll = false;
    this.sparTimer = 0.9;
    if (focusAbility && ABILITY_TUTORIAL_MAP[focusAbility]) {
      this.steps = [ABILITY_TUTORIAL_MAP[focusAbility]!];
    } else if (focusAbility === 'move' || focusAbility === 'light' || focusAbility === 'block') {
      this.steps = LEVEL1_TUTORIAL_STEPS;
    } else {
      this.steps = LEVEL1_TUTORIAL_STEPS;
    }
  }

  public startFullPractice(): void {
    this.active = true;
    this.stepIndex = 0;
    this.progress = 0;
    this.confirmTimer = 0;
    this.completedAll = false;
    this.sparTimer = 0.9;
    this.steps = TUTORIAL_STEPS;
  }

  public startForSteps(steps: TutorialStepDef[]): void {
    this.active = true;
    this.stepIndex = 0;
    this.progress = 0;
    this.confirmTimer = 0;
    this.completedAll = false;
    this.sparTimer = 0.9;
    this.steps = steps.length > 0 ? steps : LEVEL1_TUTORIAL_STEPS;
  }

  public stop(): void {
    this.active = false;
    this.confirmTimer = 0;
  }

  public currentStep(): TutorialStepDef {
    return this.steps[Math.min(this.stepIndex, this.steps.length - 1)];
  }

  public record(event: TutorialEvent): boolean {
    if (!this.active || this.completedAll || this.confirmTimer > 0) return false;
    const step = this.currentStep();
    let gain = 0;
    switch (step.id) {
      case 'move':
        if (event.type === 'move') gain = event.distance;
        break;
      case 'light':
        if (event.type === 'light_attack') gain = 1;
        break;
      case 'heavy':
        if (event.type === 'heavy_attack') gain = 1;
        break;
      case 'block':
        if (event.type === 'block_hit' || event.type === 'parry') gain = 1;
        break;
      case 'dodge':
        if (event.type === 'dodge') gain = 1;
        break;
      case 'jump':
        if (event.type === 'jump_attack' || event.type === 'light_attack') gain = 1;
        break;
      case 'throw':
        if (event.type === 'axe_return') gain = 1;
        break;
      case 'lightning':
        if (event.type === 'lightning_strike') gain = 1;
        break;
      case 'slam':
        if (event.type === 'thunder_slam') gain = 1;
        break;
      case 'flight':
        if (event.type === 'flight') gain = 1;
        break;
      case 'awakening':
        if (event.type === 'awakening') gain = 1;
        break;
      case 'ultimate':
        if (event.type === 'ultimate') gain = 1;
        break;
    }

    if (gain <= 0) return false;
    this.progress = Math.min(step.goal, this.progress + gain);
    if (this.progress >= step.goal) {
      this.confirmTimer = 0.72;
      return true;
    }
    return false;
  }

  public tick(dt: number): { advanced: boolean; finished: boolean; completedAbility: UnlockableAbility | null } {
    if (!this.active || this.completedAll) {
      return { advanced: false, finished: false, completedAbility: null };
    }
    this.sparTimer = Math.max(0, this.sparTimer - dt);
    if (this.confirmTimer <= 0) {
      return { advanced: false, finished: false, completedAbility: null };
    }
    this.confirmTimer -= dt;
    if (this.confirmTimer <= 0) {
      const doneAbility = this.currentStep().abilityFocus;
      if (this.stepIndex >= this.steps.length - 1) {
        this.completedAll = true;
        return { advanced: false, finished: true, completedAbility: doneAbility };
      }
      this.stepIndex++;
      this.progress = 0;
      this.sparTimer = 0.85;
      return { advanced: true, finished: false, completedAbility: doneAbility };
    }
    return { advanced: false, finished: false, completedAbility: null };
  }

  public snapshot(): TutorialSnapshot {
    const step = this.currentStep();
    return {
      active: this.active,
      stepIndex: this.stepIndex,
      totalSteps: this.steps.length,
      title: step.title,
      instruction: step.instruction,
      progress: step.id === 'move' ? Number(this.progress.toFixed(1)) : Math.floor(this.progress),
      goal: step.goal,
      highlight: this.confirmTimer > 0 ? null : step.highlight,
      justCompleted: this.confirmTimer > 0,
      completedAll: this.completedAll,
      abilityFocus: step.abilityFocus,
      cooldownHint: step.cooldownHint ?? null,
    };
  }
}
