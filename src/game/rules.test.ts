import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAMPAIGN_LEVELS,
  computeStarsEarned,
  getCampaignLevel,
  getDoomTierConfig,
  getThorPowerLevel,
  getThorUpgradeStats,
  getUnlockedAbilities,
  isAbilityUnlocked,
  isActionUnlocked,
  resolveArenaSelection,
  resolveCampaignBattleArena,
} from './campaign';
import {
  REQUIRED_FIGHTER_CLIPS,
  buildGLTFResourceMap,
  resolveAnimationClipName,
  resolveGLTFResourceUrl,
} from './characters';
import { ARENAS, DEFAULT_SETTINGS } from './constants';
import { createDefaultCampaignSave, migrateGraphicsPreset, normalizeSettings } from './storage';
import { ABILITY_TUTORIAL_MAP, LEVEL1_TUTORIAL_STEPS, TutorialController } from './tutorial';

test('default difficulty is hardcore and graphics defaults to auto', () => {
  assert.equal(DEFAULT_SETTINGS.difficulty, 'hardcore');
  assert.equal(DEFAULT_SETTINGS.graphics, 'auto');
  assert.equal(DEFAULT_SETTINGS.tutorialAssistance, true);
  assert.equal(DEFAULT_SETTINGS.damageIndicators, true);
  assert.equal(DEFAULT_SETTINGS.fpsLimit, 60);
});

test('three selectable arenas are configured with unique metadata', () => {
  assert.equal(ARENAS.length, 3);
  const ids = new Set(ARENAS.map((a) => a.id));
  assert.deepEqual(ids, new Set(['empire', 'city', 'mountain']));
});

test('30-level campaign enforces exact progressive ability unlock schedule', () => {
  assert.equal(CAMPAIGN_LEVELS.length, 30);

  // Level 1: ONLY move, light, block
  assert.deepEqual(getUnlockedAbilities(1), ['move', 'light', 'block']);
  assert.equal(isActionUnlocked('light', 1), true);
  assert.equal(isActionUnlocked('block', 1), true);
  assert.equal(isActionUnlocked('heavy', 1), false);
  assert.equal(isActionUnlocked('dodge', 1), false);
  assert.equal(isActionUnlocked('jump', 1), false);
  assert.equal(isActionUnlocked('throw', 1), false);
  assert.equal(isActionUnlocked('lightning', 1), false);
  assert.equal(isActionUnlocked('slam', 1), false);
  assert.equal(isAbilityUnlocked('flight', 1), false);
  assert.equal(isActionUnlocked('awakening', 1), false);
  assert.equal(isActionUnlocked('ultimate', 1), false);

  // Exact unlock milestones
  assert.equal(isActionUnlocked('heavy', 2), true);
  assert.equal(isActionUnlocked('dodge', 3), true);
  assert.equal(isActionUnlocked('jump', 4), true);
  assert.equal(isActionUnlocked('throw', 5), true);
  assert.equal(isActionUnlocked('lightning', 6), false);
  assert.equal(isActionUnlocked('lightning', 7), true);
  assert.equal(isActionUnlocked('slam', 9), false);
  assert.equal(isActionUnlocked('slam', 10), true);
  assert.equal(isAbilityUnlocked('flight', 14), false);
  assert.equal(isAbilityUnlocked('flight', 15), true);
  assert.equal(isActionUnlocked('awakening', 19), false);
  assert.equal(isActionUnlocked('awakening', 20), true);
  assert.equal(isActionUnlocked('ultimate', 24), false);
  assert.equal(isActionUnlocked('ultimate', 25), true);
  assert.equal(getUnlockedAbilities(30).length, 12);
});

test('Doom AI evolves behaviorally across campaign tiers', () => {
  const early = getDoomTierConfig(1);
  const mid = getDoomTierConfig(10);
  const adv = getDoomTierConfig(18);
  const final = getDoomTierConfig(30);

  assert.equal(early.canShield, false);
  assert.equal(early.canTeleport, false);
  assert.equal(early.canAbsorb, false);
  assert.equal(early.canUltimate, false);

  assert.equal(mid.canShield, true);
  assert.equal(mid.canTeleport, true);
  assert.equal(mid.canAbsorb, false);

  assert.equal(adv.canAbsorb, true);
  assert.equal(adv.canLevitate, true);
  assert.equal(adv.canUltimate, false);

  assert.equal(final.canUltimate, true);
  assert.equal(final.maxPhase, 3);
});

test('XP progression and upgrade scaling grow smoothly', () => {
  assert.equal(getThorPowerLevel(0), 1);
  assert.ok(getThorPowerLevel(350) > 1);
  const base = getThorUpgradeStats(0);
  const grown = getThorUpgradeStats(2500);
  assert.ok(grown.maxHp > base.maxHp);
  assert.ok(grown.damageMult > base.damageMult);
  assert.ok(grown.defenseMult < base.defenseMult);
  assert.equal(computeStarsEarned(0.9, 3, 45), 3);
  assert.equal(computeStarsEarned(0.2, 0, 140), 1);
});

test('graphics preset migration and settings normalization clamp ranges', () => {
  assert.equal(migrateGraphicsPreset('performance'), 'low');
  assert.equal(migrateGraphicsPreset('balanced'), 'medium');
  assert.equal(migrateGraphicsPreset('ultra'), 'ultra');
  assert.equal(migrateGraphicsPreset('unknown'), 'auto');

  const norm = normalizeSettings({
    arena: 'nonexistent',
    difficulty: 'invalid',
    graphics: 'performance',
    musicVolume: 4,
    renderScale: 0.1,
    controlOpacity: 0.1,
    fpsLimit: 30,
    highContrast: true,
    largeText: true,
  });
  assert.equal(norm.arena, 'city');
  assert.equal(norm.difficulty, 'hardcore');
  assert.equal(norm.graphics, 'low');
  assert.equal(norm.musicVolume, 1);
  assert.equal(norm.renderScale, 0.5);
  assert.equal(norm.controlOpacity, 0.35);
  assert.equal(norm.fpsLimit, 30);
  assert.equal(norm.highContrast, true);
  assert.equal(norm.largeText, true);

  const defSave = createDefaultCampaignSave();
  assert.equal(defSave.highestUnlockedLevel, 1);
  assert.equal(defSave.currentLevel, 1);
});

test('Level 1 tutorial teaches ONLY move, strike, and guard; unlocked abilities have focused lessons', () => {
  assert.equal(LEVEL1_TUTORIAL_STEPS.length, 3);
  assert.deepEqual(
    LEVEL1_TUTORIAL_STEPS.map((s) => s.abilityFocus),
    ['move', 'light', 'block']
  );

  const ctrl = new TutorialController();
  ctrl.start();
  assert.equal(ctrl.currentStep().id, 'move');
  assert.equal(ctrl.record({ type: 'move', distance: 2.4 }), true);
  ctrl.tick(0.8);
  assert.equal(ctrl.currentStep().id, 'light');
  ctrl.record({ type: 'light_attack' });
  ctrl.record({ type: 'light_attack' });
  assert.equal(ctrl.record({ type: 'light_attack' }), true);
  ctrl.tick(0.8);
  assert.equal(ctrl.currentStep().id, 'block');
  assert.equal(ctrl.record({ type: 'block_hit' }), true);
  const done = ctrl.tick(0.8);
  assert.equal(done.finished, true);

  // Verify focused tutorial for heavy attack
  assert.ok(ABILITY_TUTORIAL_MAP.heavy);
  ctrl.start('heavy');
  assert.equal(ctrl.snapshot().totalSteps, 1);
  assert.equal(ctrl.currentStep().abilityFocus, 'heavy');
});

test('arenaSelection normalizes cleanly and preserves story-locked milestone arenas', () => {
  assert.equal(DEFAULT_SETTINGS.arenaSelection, 'city');
  assert.equal(normalizeSettings({ arenaSelection: 'empire' }).arenaSelection, 'empire');
  assert.equal(normalizeSettings({ arenaSelection: 'random' }).arenaSelection, 'random');
  assert.equal(
    normalizeSettings({ arena: 'mountain', arenaSelection: 'bogus' }).arenaSelection,
    'mountain'
  );

  // Random selection resolves deterministically with seeded rng (['city', 'empire', 'mountain'])
  assert.equal(resolveArenaSelection('random', () => 0), 'city');
  assert.equal(resolveArenaSelection('random', () => 0.4), 'empire');
  assert.equal(resolveArenaSelection('random', () => 0.9), 'mountain');

  // Story-locked milestone stages keep their canonical arena
  for (const milestone of [1, 5, 10, 15, 20, 25, 30]) {
    const def = getCampaignLevel(milestone);
    assert.equal(def.storyLockedArena, true);
    const other = def.arena === 'empire' ? 'mountain' : 'empire';
    assert.equal(resolveCampaignBattleArena(milestone, other), def.arena);
  }

  // Non-milestone stages respect player arenaSelection override
  assert.equal(resolveCampaignBattleArena(2, 'empire'), 'empire');
  assert.equal(resolveCampaignBattleArena(3, 'mountain'), 'mountain');
  assert.equal(resolveCampaignBattleArena(4, 'random', () => 0.4), 'empire');
});

test('GLB animation clip retargeter matches exact names, aliases, and handles empty lists', () => {
  assert.equal(REQUIRED_FIGHTER_CLIPS.length, 28);
  assert.equal(resolveAnimationClipName([], 'idle'), null);

  // Exact match across all 28 required intents
  const allNames = REQUIRED_FIGHTER_CLIPS.map((c) => c.intent);
  for (const clip of REQUIRED_FIGHTER_CLIPS) {
    assert.equal(resolveAnimationClipName(allNames, clip.intent), clip.intent);
  }

  // Alias / mixed-case fallback matching
  const customClips = [
    'Armature|Combat_Idle',
    'Walk_Fwd_Loop',
    'Retreat_Cycle',
    'Jab_Left',
    'Heavy_Smash',
    'Guard_Hold',
    'Take_Hit',
    'KO_Die',
  ];
  assert.equal(resolveAnimationClipName(customClips, 'idle'), 'Armature|Combat_Idle');
  assert.equal(resolveAnimationClipName(customClips, 'walk_forward'), 'Walk_Fwd_Loop');
  assert.equal(resolveAnimationClipName(customClips, 'walk_back'), 'Retreat_Cycle');
  assert.equal(resolveAnimationClipName(customClips, 'punch_left'), 'Jab_Left');
  assert.equal(resolveAnimationClipName(customClips, 'heavy_slash'), 'Heavy_Smash');
  assert.equal(resolveAnimationClipName(customClips, 'block'), 'Guard_Hold');
  assert.equal(resolveAnimationClipName(customClips, 'hit_light'), 'Take_Hit');
  assert.equal(resolveAnimationClipName(customClips, 'defeat'), 'KO_Die');
});

test('glTF sidecar resource resolver matches relative textures, folder prefixes, and flags missing files', () => {
  const map = buildGLTFResourceMap([
    { path: 'thor_pack/textures/MI_1039506_Eyes_01_baseColor.png', url: 'blob:eyes' },
    { path: 'thor_pack\\textures\\MI_1039506_Hair_01_normal.png', url: 'blob:hair-norm' },
    { path: 'scene.bin', url: 'blob:scene-bin' },
  ]);

  assert.equal(
    resolveGLTFResourceUrl('textures/MI_1039506_Eyes_01_baseColor.png', map),
    'blob:eyes'
  );
  assert.equal(
    resolveGLTFResourceUrl(
      'blob:https://example.com/textures/MI_1039506_Hair_01_normal.png',
      map
    ),
    'blob:hair-norm'
  );
  assert.equal(resolveGLTFResourceUrl('./scene.bin', map), 'blob:scene-bin');
  assert.equal(
    resolveGLTFResourceUrl('MI_1039506_Eyes_01_baseColor.png', map),
    'blob:eyes'
  );
  assert.equal(
    resolveGLTFResourceUrl('textures/MI_1039506_Equip_02_baseColor.png', map),
    null
  );
});
