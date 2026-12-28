import { useCallback, useEffect, useRef, useState } from 'react';
import { AbilityDock } from './components/AbilityDock';
import { CampaignModal } from './components/CampaignModal';
import { GameHud } from './components/GameHud';
import { MobileControls } from './components/MobileControls';
import { OutcomeModal, PauseModal } from './components/Modals';
import { RotateOverlay } from './components/RotateOverlay';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { TutorialOverlay } from './components/TutorialOverlay';
import { getCampaignLevel, resolveArenaSelection } from './game/campaign';
import {
  DEFAULT_SETTINGS,
  DOOM_MAX_HP,
  DOOM_SHIELD_MAX_HP,
  THOR_MAX_HP,
  THOR_MAX_STAMINA,
} from './game/constants';
import { GameEngine } from './game/engine';
import {
  createDefaultCampaignSave,
  loadCampaignSave,
  loadSettings,
  markAbilityTutorialComplete,
  recordCampaignBattle,
  saveCampaignSave,
  saveSettings,
} from './game/storage';
import type {
  ActionButton,
  ArenaSelection,
  CampaignSave,
  ControlOffset,
  GameSettings,
  HudSnapshot,
  InputSnapshot,
  MusicState,
  UnlockableAbility,
} from './game/types';
import {
  enforceAndroidImmersiveLandscape,
  hideAndroidSplash,
  initAndroidNative,
} from './native/android';

const INITIAL_HUD: HudSnapshot = {
  phase: 'loading',
  arena: 'city',
  campaignLevel: 1,
  campaignLevelTitle: 'First Contact',
  doomTierName: 'Iron Vanguard',
  playerPowerLevel: 1,
  unlockedAbilities: ['move', 'light', 'block'],
  newlyUnlockedAbility: null,
  bossPhase: 1,
  thorHp: THOR_MAX_HP,
  thorMaxHp: THOR_MAX_HP,
  thorStamina: THOR_MAX_STAMINA,
  thorMaxStamina: THOR_MAX_STAMINA,
  thorEnergy: 35,
  thorAwakened: false,
  thorAwakenTimer: 0,
  thorFlightFuel: 1,
  flightActive: false,
  axeAvailable: true,
  axeState: 'held',
  thorCombo: 0,
  thorState: 'idle',
  doomHp: DOOM_MAX_HP,
  doomMaxHp: DOOM_MAX_HP,
  doomShieldActive: false,
  doomShieldHp: 0,
  doomShieldMaxHp: DOOM_SHIELD_MAX_HP,
  doomAbsorbActive: false,
  doomChargingUltimate: false,
  doomUltimateProgress: 0,
  doomEnergy: 20,
  doomState: 'idle',
  matchTime: 0,
  cooldowns: {
    light: 0,
    lightMax: 0.4,
    heavy: 0,
    heavyMax: 1.5,
    dodge: 0,
    dodgeMax: 2.0,
    jump: 0,
    jumpMax: 1.0,
    throw: 0,
    throwMax: 6.0,
    lightning: 0,
    lightningMax: 10.0,
    slam: 0,
    slamMax: 15.0,
    flight: 0,
    flightMax: 12.0,
    awakening: 0,
    awakeningMax: 35.0,
    ultimate: 0,
    ultimateMax: 60.0,
    cdrPercent: 0,
  },
  stats: {
    elapsedSec: 0,
    damageDealt: 0,
    damageTaken: 0,
    parries: 0,
    maxCombo: 0,
    interrupts: 0,
    ultimateUses: 0,
    bossPhaseReached: 1,
    xpEarned: 0,
    levelCleared: 1,
    newlyUnlockedAbility: null,
    nextLevelAvailable: null,
    starsEarned: 0,
  },
  banner: null,
  damagePopups: [],
  tutorial: null,
  adaptiveQualityLabel: 'Auto (High)',
  fps: 60,
  webglLost: false,
  isTouchDevice: false,
  customMusicLoaded: {
    menu: false,
    phase1: false,
    phase2: false,
    phase3: false,
    victory: false,
    defeat: false,
  },
  mainSoundtrackLoaded: false,
  mainSoundtrackName: null,
};

function requestLandscapeAndFullscreen(): void {
  void enforceAndroidImmersiveLandscape();
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    const p = docEl.requestFullscreen?.() ?? docEl.webkitRequestFullscreen?.();
    if (p && typeof p.then === 'function') {
      p.catch(() => {});
    }
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (mode: string) => Promise<void>;
    };
    orient?.lock?.('landscape')?.catch?.(() => {});
  } catch {
    // Browser may restrict fullscreen/orientation lock outside gesture
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const keysHeldRef = useRef<Set<string>>(new Set());
  const autoStartedRef = useRef(false);
  const wasTutorialPausedRef = useRef(false);
  const splashHiddenRef = useRef(false);
  const uiStateRef = useRef({
    phase: INITIAL_HUD.phase,
    showCampaign: false,
    showSettings: false,
    customizeControls: false,
  });

  const [settings, setSettings] = useState<GameSettings>(() =>
    typeof window !== 'undefined' ? loadSettings() : { ...DEFAULT_SETTINGS }
  );
  const [campaignSave, setCampaignSave] = useState<CampaignSave>(() =>
    typeof window !== 'undefined' ? loadCampaignSave() : createDefaultCampaignSave()
  );
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [showCampaign, setShowCampaign] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [customizeControls, setCustomizeControls] = useState(false);
  const [isPortrait, setIsPortrait] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth * 1.05 : false
  );

  // Track landscape vs portrait orientation cleanly
  useEffect(() => {
    const onResize = () => {
      setIsPortrait(window.innerHeight > window.innerWidth * 1.05);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  // Initialize isolated WebGL + Rapier engine once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialSettings = loadSettings();
    const initialSave = loadCampaignSave();
    const initialArena = resolveArenaSelection(initialSettings.arenaSelection);

    const engine = new GameEngine(
      container,
      { ...initialSettings, arena: initialArena },
      initialSave.currentLevel,
      initialSave.xp,
      (snap) => setHud(snap),
      (ability?: UnlockableAbility | null) => {
        if (ability) {
          setCampaignSave((prev) => markAbilityTutorialComplete(prev, ability));
        }
        setSettings((prev) => {
          const next = { ...prev, tutorialCompleted: true };
          saveSettings(next);
          return next;
        });
      },
      (payload) => {
        setCampaignSave((prev) => {
          const next = recordCampaignBattle(
            prev,
            payload.level,
            payload.victory,
            payload.timeSec,
            payload.maxCombo,
            payload.parries,
            payload.xpEarned,
            payload.starsEarned
          );
          engineRef.current?.syncCampaignState(next.currentLevel, next.xp);
          return next;
        });
      }
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Optional ?autostart=1 deep link
  useEffect(() => {
    if (hud.phase === 'title' && !autoStartedRef.current && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        autoStartedRef.current = true;
        engineRef.current?.startMatch(campaignSave.currentLevel);
      }
    }
  }, [hud.phase, campaignSave.currentLevel]);

  // Mirror phase to document.body.dataset.state for predictable testability
  useEffect(() => {
    const mapped =
      hud.phase === 'loading' || hud.phase === 'title'
        ? 'title'
        : hud.phase === 'paused'
        ? 'paused'
        : hud.phase === 'victory' || hud.phase === 'defeat'
        ? 'gameover'
        : 'playing';
    document.body.dataset.state = mapped;
    uiStateRef.current = {
      phase: hud.phase,
      showCampaign,
      showSettings,
      customizeControls,
    };
    if (hud.phase !== 'loading' && !splashHiddenRef.current) {
      splashHiddenRef.current = true;
      void hideAndroidSplash();
    }
  }, [hud.phase, showCampaign, showSettings, customizeControls]);

  // Android native lifecycle: hardware back button, background pause/audio suspend, foreground resume
  useEffect(() => {
    return initAndroidNative({
      onBackButton: () => {
        const s = uiStateRef.current;
        if (s.customizeControls) {
          setCustomizeControls(false);
          return true;
        }
        if (s.showCampaign) {
          setShowCampaign(false);
          return true;
        }
        if (s.showSettings) {
          setShowSettings(false);
          return true;
        }
        if (s.phase === 'playing' || s.phase === 'tutorial') {
          wasTutorialPausedRef.current = s.phase === 'tutorial';
          engineRef.current?.pauseIfActive();
          return true;
        }
        if (s.phase === 'paused') {
          engineRef.current?.togglePause();
          return true;
        }
        if (s.phase === 'victory' || s.phase === 'defeat') {
          engineRef.current?.returnToTitle();
          return true;
        }
        return false; // On title screen, exit app cleanly
      },
      onBackground: () => {
        keysHeldRef.current.clear();
        engineRef.current?.pauseIfActive();
      },
      onForeground: () => {
        engineRef.current?.resumeAudio();
      },
    });
  }, []);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.applySettings(next);
  }, []);

  const handleApplyArena = useCallback((selection: ArenaSelection) => {
    setSettings((prev) => {
      const next = { ...prev, arenaSelection: selection };
      saveSettings(next);
      engineRef.current?.applyArenaChoice(selection);
      return next;
    });
  }, []);

  const handleLaunchStage = useCallback(
    (level: number) => {
      requestLandscapeAndFullscreen();
      setShowCampaign(false);
      const lvlDef = getCampaignLevel(level);
      engineRef.current?.syncCampaignState(level, campaignSave.xp);

      // Progressive interactive tutorial for newly unlocked ability (when Tutorial Assistance is on)
      const firstUnlock = level === 1 ? 'move' : lvlDef.unlocks[0];
      if (
        settings.tutorialAssistance &&
        firstUnlock &&
        !campaignSave.completedTutorials.includes(firstUnlock)
      ) {
        engineRef.current?.switchArena(lvlDef.arena);
        engineRef.current?.startTutorial(firstUnlock, false);
        return;
      }
      engineRef.current?.startMatch(level);
    },
    [campaignSave.completedTutorials, campaignSave.xp, settings.tutorialAssistance]
  );

  const handleContinue = useCallback(() => {
    handleLaunchStage(campaignSave.currentLevel);
  }, [campaignSave.currentLevel, handleLaunchStage]);

  const handleNewGame = useCallback(() => {
    requestLandscapeAndFullscreen();
    const fresh = createDefaultCampaignSave();
    saveCampaignSave(fresh);
    setCampaignSave(fresh);
    engineRef.current?.syncCampaignState(1, 0);
    if (settings.tutorialAssistance) {
      engineRef.current?.switchArena('city');
      engineRef.current?.startTutorial('move', false);
    } else {
      engineRef.current?.startMatch(1);
    }
  }, [settings.tutorialAssistance]);

  const handleToggleMute = useCallback(() => {
    setSettings((prev) => {
      const next = { ...prev, muted: !prev.muted };
      saveSettings(next);
      engineRef.current?.applySettings(next);
      return next;
    });
  }, []);

  const handleUpdateOffset = useCallback((id: ActionButton | 'joystick', offset: ControlOffset) => {
    setSettings((prev) => {
      const next: GameSettings = {
        ...prev,
        customControlOffsets: { ...prev.customControlOffsets, [id]: offset },
      };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleResetOffsets = useCallback(() => {
    setSettings((prev) => {
      const next: GameSettings = { ...prev, customControlOffsets: {} };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleImportMainSoundtrack = useCallback((file: File) => {
    void engineRef.current?.importMainSoundtrack(file);
  }, []);

  const handleClearMainSoundtrack = useCallback(() => {
    engineRef.current?.clearMainSoundtrack();
  }, []);

  const handleImportMusic = useCallback((state: MusicState, file: File) => {
    void engineRef.current?.importCustomMusic(state, file);
  }, []);

  const handleImportFighterGLB = useCallback(async (fighter: 'thor' | 'doom', files: File | File[]) => {
    if (!engineRef.current) return { ok: false, clipNames: [], matchedIntents: 0, missingTextures: [] };
    return engineRef.current.loadCustomFighterGLB(fighter, files);
  }, []);

  const handleResetFighterGLB = useCallback((fighter: 'thor' | 'doom') => {
    engineRef.current?.resetCustomFighterGLB(fighter);
  }, []);

  const handleContinuous = useCallback((partial: Partial<InputSnapshot>) => {
    engineRef.current?.setContinuousInput(partial);
  }, []);

  const handleAction = useCallback((action: ActionButton) => {
    engineRef.current?.pressAction(action);
  }, []);

  // Keyboard mapping (locked abilities are hard-blocked inside GameEngine.pressAction)
  useEffect(() => {
    const syncMovement = () => {
      const engine = engineRef.current;
      if (!engine) return;
      const k = keysHeldRef.current;
      const left = k.has('KeyA') || k.has('ArrowLeft');
      const right = k.has('KeyD') || k.has('ArrowRight');
      const up = k.has('KeyW') || k.has('ArrowUp');
      const down = k.has('KeyS') || k.has('ArrowDown');
      engine.setContinuousInput({
        moveX: (right ? 1 : 0) - (left ? 1 : 0),
        moveY: (up ? 1 : 0) - (down ? 1 : 0),
        jumpHeld: k.has('Space'),
        blockHeld: k.has('KeyL'),
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      engine.unlockAudio();

      if (e.code === 'Escape') {
        if (customizeControls) {
          setCustomizeControls(false);
          return;
        }
        if (showCampaign) {
          setShowCampaign(false);
          return;
        }
        if (showSettings) {
          setShowSettings(false);
          return;
        }
        if (hud.phase === 'playing' || hud.phase === 'tutorial') {
          wasTutorialPausedRef.current = hud.phase === 'tutorial';
        }
        engine.togglePause();
        return;
      }

      if (hud.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        if (!showCampaign && !showSettings) {
          handleContinue();
        }
        return;
      }

      const wasHeld = keysHeldRef.current.has(e.code);
      keysHeldRef.current.add(e.code);
      syncMovement();
      if (wasHeld || e.repeat) return;

      switch (e.code) {
        case 'KeyJ':
        case 'KeyZ':
          engine.pressAction('light');
          break;
        case 'KeyK':
        case 'KeyX':
          engine.pressAction('heavy');
          break;
        case 'KeyL':
        case 'KeyC':
          engine.pressAction('block');
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'KeyI':
          engine.pressAction('dodge');
          break;
        case 'Space':
          engine.pressAction('jump');
          break;
        case 'KeyU':
          engine.pressAction('throw');
          break;
        case 'KeyO':
          engine.pressAction('lightning');
          break;
        case 'KeyP':
          engine.pressAction('slam');
          break;
        case 'KeyY':
          engine.pressAction('awakening');
          break;
        case 'KeyR':
        case 'Enter':
          engine.pressAction('ultimate');
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
      syncMovement();
    };

    const onBlur = () => {
      keysHeldRef.current.clear();
      engineRef.current?.clearHeldInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [customizeControls, handleContinue, hud.phase, showCampaign, showSettings]);

  const activeCombat = hud.phase === 'playing' || hud.phase === 'tutorial';
  const showTouchControls =
    customizeControls ||
    (activeCombat &&
      (settings.touchMode === 'always' || (settings.touchMode === 'auto' && hud.isTouchDevice)));

  const rootClass = `relative h-screen w-screen overflow-hidden bg-[#101216] select-none ${
    settings.highContrast ? 'high-contrast' : ''
  } ${settings.largeText ? 'large-text' : ''}`;

  return (
    <div className={rootClass}>
      {/* Isolated WebGL canvas */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Polished Rotate-to-Landscape Overlay in Portrait Orientation */}
      {isPortrait && <RotateOverlay onRequestLandscape={requestLandscapeAndFullscreen} />}

      {/* WebGL Context Lost Notice */}
      {hud.webglLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-6 text-center">
          <div className="editorial-panel max-w-sm rounded-sm p-6">
            <h2 className="font-display text-2xl font-bold text-[#c8a45e]">
              Graphics Context Interrupted
            </h2>
            <p className="mt-2 text-xs text-[#9e9b93]">
              Your device paused the 3D renderer. Resume or reload to return to combat.
            </p>
          </div>
        </div>
      )}

      {/* Title Screen */}
      {!isPortrait && (hud.phase === 'loading' || hud.phase === 'title') && !showCampaign && !showSettings && !customizeControls && (
        <TitleScreen
          loading={hud.phase === 'loading'}
          currentArena={hud.arena}
          save={campaignSave}
          onContinue={handleContinue}
          onNewGame={handleNewGame}
          onOpenCampaign={() => setShowCampaign(true)}
          onStartTraining={() => {
            requestLandscapeAndFullscreen();
            engineRef.current?.switchArena(resolveArenaSelection(settings.arenaSelection));
            engineRef.current?.startTutorial(undefined, true);
          }}
          onOpenSettings={() => setShowSettings(true)}
          onMenuHover={() => engineRef.current?.playMenuHover()}
          onMenuConfirm={() => engineRef.current?.playMenuConfirm()}
        />
      )}

      {/* Active Combat HUD */}
      {!isPortrait && (hud.phase === 'intro' || activeCombat || hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          muted={settings.muted}
          showFps={settings.showFps}
          combatHints={settings.combatHints}
          onPause={() => {
            wasTutorialPausedRef.current = hud.phase === 'tutorial';
            engineRef.current?.togglePause();
          }}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Progressive Contextual Tutorial Overlay */}
      {!isPortrait && hud.phase === 'tutorial' && hud.tutorial && (
        <TutorialOverlay
          tutorial={hud.tutorial}
          onSkip={() => engineRef.current?.skipTutorial()}
          onStartFight={() => engineRef.current?.startMatch(campaignSave.currentLevel)}
          onReturnTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Desktop Icon-First Cooldown Dock (shown when touch controls are hidden) */}
      {!isPortrait && activeCombat && !showTouchControls && <AbilityDock hud={hud} />}

      {/* Dynamic Monochrome Touch Controls + Drag Customizer */}
      {!isPortrait && showTouchControls && (
        <MobileControls
          hud={hud}
          scale={settings.controlScale}
          opacity={settings.controlOpacity}
          leftHanded={settings.leftHanded}
          haptics={settings.haptics}
          customOffsets={settings.customControlOffsets}
          editMode={customizeControls}
          onUpdateOffset={handleUpdateOffset}
          onResetOffsets={handleResetOffsets}
          onDoneEditing={() => setCustomizeControls(false)}
          onContinuous={handleContinuous}
          onAction={handleAction}
        />
      )}

      {/* Full-Screen 30-Level Campaign Selector */}
      {!isPortrait && showCampaign && (
        <CampaignModal
          save={campaignSave}
          onSelectLevel={handleLaunchStage}
          onClose={() => setShowCampaign(false)}
        />
      )}

      {/* Pause Modal */}
      {!isPortrait && hud.phase === 'paused' && !showSettings && (
        <PauseModal
          isTutorial={wasTutorialPausedRef.current}
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() =>
            wasTutorialPausedRef.current
              ? engineRef.current?.startTutorial(undefined, true)
              : engineRef.current?.startMatch(campaignSave.currentLevel)
          }
          onSettings={() => setShowSettings(true)}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Victory / Defeat Outcome Modal */}
      {!isPortrait && (hud.phase === 'victory' || hud.phase === 'defeat') && (
        <OutcomeModal
          victory={hud.phase === 'victory'}
          stats={hud.stats}
          onNextStage={handleLaunchStage}
          onRetry={() => engineRef.current?.startMatch(hud.stats.levelCleared)}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Structured Full-Screen Settings */}
      {!isPortrait && showSettings && (
        <SettingsModal
          settings={settings}
          adaptiveLabel={hud.adaptiveQualityLabel}
          fps={hud.fps}
          inActiveBattle={
            hud.phase === 'intro' ||
            hud.phase === 'playing' ||
            hud.phase === 'tutorial' ||
            hud.phase === 'paused'
          }
          customMusicLoaded={hud.customMusicLoaded}
          mainSoundtrackLoaded={hud.mainSoundtrackLoaded}
          mainSoundtrackName={hud.mainSoundtrackName}
          onChange={handleSettingsChange}
          onApplyArena={handleApplyArena}
          onOpenCustomizeControls={() => setCustomizeControls(true)}
          onImportMainSoundtrack={handleImportMainSoundtrack}
          onClearMainSoundtrack={handleClearMainSoundtrack}
          onImportMusic={handleImportMusic}
          onImportFighterGLB={handleImportFighterGLB}
          onResetFighterGLB={handleResetFighterGLB}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
