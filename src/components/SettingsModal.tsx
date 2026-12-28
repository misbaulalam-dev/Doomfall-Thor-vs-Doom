import { useState } from 'react';
import {
  Accessibility,
  AudioLines,
  Check,
  FolderCog,
  Gamepad2,
  Map as MapIcon,
  MonitorCog,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import empirePreview from '../assets/images/arena_empire_preview_1798486349281.jpg';
import cityPreview from '../assets/images/arena_city_preview_1798486350499.jpg';
import mountainPreview from '../assets/images/arena_mountain_preview_1798486350178.jpg';
import { REQUIRED_FIGHTER_CLIPS } from '../game/characters';
import { DEFAULT_SETTINGS } from '../game/constants';
import type {
  ArenaSelection,
  Difficulty,
  FpsLimit,
  GameSettings,
  GraphicsPreset,
  MusicState,
  QualityTier,
  ShadowQuality,
  TouchMode,
} from '../game/types';

type SettingsTab =
  | 'gameplay'
  | 'arena'
  | 'graphics'
  | 'audio'
  | 'controls'
  | 'accessibility'
  | 'assets';

interface SettingsModalProps {
  settings: GameSettings;
  adaptiveLabel: string;
  fps: number;
  inActiveBattle: boolean;
  customMusicLoaded: Record<MusicState, boolean>;
  mainSoundtrackLoaded: boolean;
  mainSoundtrackName: string | null;
  onChange: (next: GameSettings) => void;
  onApplyArena: (selection: ArenaSelection) => void;
  onOpenCustomizeControls: () => void;
  onImportMainSoundtrack: (file: File) => void;
  onClearMainSoundtrack: () => void;
  onImportMusic: (state: MusicState, file: File) => void;
  onImportFighterGLB: (
    fighter: 'thor' | 'doom',
    files: File | File[]
  ) => Promise<{ ok: boolean; clipNames: string[]; matchedIntents: number; missingTextures: string[] }>;
  onResetFighterGLB: (fighter: 'thor' | 'doom') => void;
  onClose: () => void;
}

const PRIMARY_TABS: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
  { id: 'gameplay', label: 'Gameplay', icon: <Gamepad2 className="h-4 w-4" /> },
  { id: 'arena', label: 'Arena', icon: <MapIcon className="h-4 w-4" /> },
  { id: 'graphics', label: 'Graphics', icon: <MonitorCog className="h-4 w-4" /> },
  { id: 'audio', label: 'Audio', icon: <AudioLines className="h-4 w-4" /> },
  { id: 'controls', label: 'Controls', icon: <SlidersHorizontal className="h-4 w-4" /> },
  { id: 'accessibility', label: 'Accessibility', icon: <Accessibility className="h-4 w-4" /> },
];

const ARENA_CARDS: {
  id: ArenaSelection;
  name: string;
  subtitle: string;
  description: string;
  image?: string;
}[] = [
  {
    id: 'empire',
    name: "Doom's Empire",
    subtitle: 'Latverian throne hall',
    description: 'Torchlit gothic nave with obsidian marble, crimson banners, and moonlight lancets.',
    image: empirePreview,
  },
  {
    id: 'city',
    name: 'Destroyed City',
    subtitle: 'Shattered urban battlefield',
    description: 'Rain-soaked boulevard beneath ruined Art-Deco towers, collapsed overpass, and wreckage fires.',
    image: cityPreview,
  },
  {
    id: 'mountain',
    name: 'Thunder Mountain',
    subtitle: 'Storm-covered plateau',
    description: 'High basalt ledge framed by carved monoliths and layered jagged alpine storm ridges.',
    image: mountainPreview,
  },
  {
    id: 'random',
    name: 'Random Arena',
    subtitle: 'Rotates each eligible battle',
    description: 'Automatically chooses between all three arenas for training and non-story battles.',
  },
];

const MUSIC_SLOTS: { state: MusicState; label: string }[] = [
  { state: 'menu', label: 'Main Menu' },
  { state: 'phase1', label: 'Combat Phase I' },
  { state: 'phase2', label: 'Combat Phase II' },
  { state: 'phase3', label: 'Combat Phase III' },
  { state: 'victory', label: 'Victory' },
  { state: 'defeat', label: 'Defeat' },
];

function SliderRow({
  label,
  value,
  min = 0,
  max = 1,
  step = 0.05,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  display?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex flex-col gap-2 py-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#ebe6dc]">{label}</span>
        <span className="font-num text-[#c8a45e]">{display ?? `${Math.round(value * 100)}%`}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="game-slider"
      />
    </label>
  );
}

function ToggleRow({
  label,
  desc,
  checked,
  onToggle,
}: {
  label: string;
  desc?: string;
  checked: boolean;
  onToggle: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div>
        <div className="text-sm font-medium text-[#ebe6dc]">{label}</div>
        {desc && <div className="mt-0.5 text-xs text-[#9e9b93]">{desc}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        data-checked={checked}
        onClick={() => onToggle(!checked)}
        className="game-toggle shrink-0"
      >
        <span className="game-toggle-thumb" />
      </button>
    </div>
  );
}

function SegmentedRow<T extends string | number>({
  label,
  value,
  options,
  onSelect,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onSelect: (v: T) => void;
}) {
  return (
    <div className="py-2.5">
      <div className="mb-2 text-xs font-medium text-[#ebe6dc]">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <button
            key={String(opt.value)}
            type="button"
            onClick={() => onSelect(opt.value)}
            className={`rounded-[2px] border px-3 py-1.5 text-xs font-medium transition-colors ${
              value === opt.value
                ? 'border-[#c8a45e]/75 bg-[#c8a45e]/18 text-[#ebe6dc]'
                : 'border-[#ebe6dc]/14 bg-[#171b21] text-[#9e9b93] hover:text-[#ebe6dc]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SettingsModal({
  settings,
  adaptiveLabel,
  fps,
  inActiveBattle,
  customMusicLoaded,
  mainSoundtrackLoaded,
  mainSoundtrackName,
  onChange,
  onApplyArena,
  onOpenCustomizeControls,
  onImportMainSoundtrack,
  onClearMainSoundtrack,
  onImportMusic,
  onImportFighterGLB,
  onResetFighterGLB,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>('gameplay');
  const [draft, setDraft] = useState<GameSettings>({ ...settings });
  const [pendingArena, setPendingArena] = useState<ArenaSelection>(settings.arenaSelection);
  const [arenaAppliedMsg, setArenaAppliedMsg] = useState<string | null>(null);
  const [glbStatus, setGlbStatus] = useState<{ thor: string; doom: string }>({
    thor: 'Procedural fallback rig active',
    doom: 'Procedural fallback rig active',
  });
  const [glbLoaded, setGlbLoaded] = useState<{ thor: boolean; doom: boolean }>({
    thor: false,
    doom: false,
  });

  const patch = (partial: Partial<GameSettings>) => {
    const next = { ...draft, ...partial };
    setDraft(next);
    onChange(next);
  };

  const handleApplyArena = () => {
    setDraft((prev) => ({ ...prev, arenaSelection: pendingArena }));
    onApplyArena(pendingArena);
    setArenaAppliedMsg(
      inActiveBattle
        ? 'Saved for the next eligible battle (current match unchanged).'
        : 'Arena applied to main menu and upcoming eligible battles.'
    );
  };

  const resetDefaults = () => {
    const fresh: GameSettings = {
      ...DEFAULT_SETTINGS,
      arena: draft.arena,
      arenaSelection: draft.arenaSelection,
      tutorialCompleted: draft.tutorialCompleted,
      customControlOffsets: {},
    };
    setDraft(fresh);
    onChange(fresh);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#101216] text-[#ebe6dc]">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-[#ebe6dc]/12 px-5 py-3 sm:px-8">
        <div>
          <h2 className="font-display text-3xl font-semibold leading-none text-[#ebe6dc]">
            Settings
          </h2>
          <p className="mt-0.5 text-[11px] text-[#9e9b93]">
            {adaptiveLabel} · <span className="font-num">{fps} FPS</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetDefaults}
            className="editorial-button flex items-center gap-1.5 rounded-[2px] px-3 py-1.5 text-xs font-medium text-[#9e9b93]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="editorial-button flex h-9 w-9 items-center justify-center rounded-[2px]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Body: left rail + right scrollable pane */}
      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        <aside className="flex shrink-0 gap-1 overflow-x-auto border-b border-[#ebe6dc]/10 bg-[#14171d] px-3 py-2 sm:w-52 sm:flex-col sm:border-b-0 sm:border-r sm:p-3">
          {PRIMARY_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex shrink-0 items-center gap-2.5 rounded-[2px] px-3 py-2 text-left text-xs font-medium transition-colors ${
                tab === t.id
                  ? 'border border-[#c8a45e]/50 bg-[#c8a45e]/14 text-[#ebe6dc]'
                  : 'border border-transparent text-[#9e9b93] hover:bg-[#1c2028] hover:text-[#ebe6dc]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}

          <div className="my-2 hidden border-t border-[#ebe6dc]/10 sm:block" />
          <button
            type="button"
            onClick={() => setTab('assets')}
            className={`flex shrink-0 items-center gap-2.5 rounded-[2px] px-3 py-2 text-left text-xs font-medium transition-colors ${
              tab === 'assets'
                ? 'border border-[#c8a45e]/50 bg-[#c8a45e]/14 text-[#ebe6dc]'
                : 'border border-transparent text-[#9e9b93] hover:bg-[#1c2028] hover:text-[#ebe6dc]'
            }`}
          >
            <FolderCog className="h-4 w-4" />
            <span>Advanced</span>
          </button>
        </aside>

        <main className="scroll-thin flex-1 overflow-y-auto px-5 py-4 sm:px-9 sm:py-5">
          <div className="mx-auto max-w-3xl">
            {tab === 'gameplay' && (
              <div className="divide-y divide-[#ebe6dc]/10">
                <SegmentedRow<Difficulty>
                  label="Difficulty"
                  value={draft.difficulty}
                  options={[
                    { value: 'hardcore', label: 'Hardcore' },
                    { value: 'balanced', label: 'Balanced' },
                    { value: 'forgiving', label: 'Forgiving' },
                  ]}
                  onSelect={(difficulty) => patch({ difficulty })}
                />
                <ToggleRow
                  label="Tutorial Assistance"
                  desc="Show guided training objectives when unlocking a new ability."
                  checked={draft.tutorialAssistance}
                  onToggle={(tutorialAssistance) => patch({ tutorialAssistance })}
                />
                <ToggleRow
                  label="Damage Indicators"
                  desc="Display floating numeric hit damage above fighters."
                  checked={draft.damageIndicators}
                  onToggle={(damageIndicators) => patch({ damageIndicators })}
                />
                <ToggleRow
                  label="Combat Hints"
                  desc="Show concise phase and counterplay prompts during battles."
                  checked={draft.combatHints}
                  onToggle={(combatHints) => patch({ combatHints })}
                />
                <SliderRow
                  label="Camera Shake"
                  value={draft.shakeIntensity}
                  onChange={(shakeIntensity) => patch({ shakeIntensity })}
                />
              </div>
            )}

            {tab === 'arena' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h3 className="font-display text-2xl font-semibold leading-none text-[#ebe6dc]">
                      Battle Arena
                    </h3>
                    <p className="mt-1 text-xs text-[#9e9b93]">
                      Main menu, training, and eligible campaign stages. Milestone story battles retain their narrative arena.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {ARENA_CARDS.map((card) => {
                    const selected = pendingArena === card.id;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => {
                          setPendingArena(card.id);
                          setArenaAppliedMsg(null);
                        }}
                        className={`group overflow-hidden rounded-[2px] border text-left transition-colors ${
                          selected
                            ? 'border-[#c8a45e] bg-[#1a1d24]'
                            : 'border-[#ebe6dc]/14 bg-[#15181e] hover:border-[#ebe6dc]/34'
                        }`}
                      >
                        <div className="relative h-28 w-full overflow-hidden bg-[#0e1116] sm:h-32">
                          {card.image ? (
                            <img
                              src={card.image}
                              alt={card.name}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                          ) : (
                            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[radial-gradient(circle_at_center,#222731_0%,#111419_100%)] text-[#c8a45e]">
                              <Shuffle className="h-7 w-7 opacity-85" />
                              <span className="text-[11px] font-medium text-[#ebe6dc]/80">
                                Rotate All Arenas
                              </span>
                            </div>
                          )}
                          {selected && (
                            <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-[2px] border border-[#c8a45e]/80 bg-[#101216]/90 px-2 py-0.5 text-[10px] font-medium text-[#c8a45e]">
                              <Check className="h-3 w-3" /> Selected
                            </span>
                          )}
                        </div>
                        <div className="px-3 py-2">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-display text-base font-semibold leading-tight text-[#ebe6dc]">
                              {card.name}
                            </span>
                            <span className="text-[10px] text-[#9e9b93]">{card.subtitle}</span>
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-[#9e9b93]">
                            {card.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ebe6dc]/10 pt-2.5">
                  <div className="text-xs text-[#c8a45e]">
                    {arenaAppliedMsg ??
                      (pendingArena === draft.arenaSelection
                        ? 'Current selection is active.'
                        : 'Unsaved arena change.')}
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyArena}
                    className="rounded-[2px] border border-[#c8a45e]/75 bg-[#c8a45e]/20 px-5 py-2 text-xs font-semibold text-[#ebe6dc] transition-colors hover:bg-[#c8a45e]/30"
                  >
                    Apply Arena
                  </button>
                </div>
              </div>
            )}

            {tab === 'graphics' && (
              <div className="divide-y divide-[#ebe6dc]/10">
                <SegmentedRow<GraphicsPreset>
                  label="Graphics Preset"
                  value={draft.graphics}
                  options={[
                    { value: 'auto', label: 'Auto' },
                    { value: 'low', label: 'Low' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'high', label: 'High' },
                    { value: 'ultra', label: 'Ultra' },
                  ]}
                  onSelect={(graphics) => patch({ graphics })}
                />
                <SliderRow
                  label="Render Resolution"
                  value={draft.renderScale}
                  min={0.5}
                  max={1.0}
                  step={0.05}
                  onChange={(renderScale) => patch({ renderScale })}
                />
                <SegmentedRow<QualityTier>
                  label="Texture Quality"
                  value={draft.textureQuality}
                  options={[
                    { value: 'low', label: 'Low' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'high', label: 'High' },
                  ]}
                  onSelect={(textureQuality) => patch({ textureQuality })}
                />
                <SegmentedRow<ShadowQuality>
                  label="Shadow Quality"
                  value={draft.shadowQuality}
                  options={[
                    { value: 'off', label: 'Off' },
                    { value: 'low', label: 'Low' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'high', label: 'High' },
                  ]}
                  onSelect={(shadowQuality) => patch({ shadowQuality })}
                />
                <SegmentedRow<QualityTier>
                  label="Environmental Effects"
                  value={draft.effectsQuality}
                  options={[
                    { value: 'low', label: 'Low' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'high', label: 'High' },
                  ]}
                  onSelect={(effectsQuality) => patch({ effectsQuality })}
                />
                <SegmentedRow<FpsLimit>
                  label="Frame-Rate Limit"
                  value={draft.fpsLimit}
                  options={[
                    { value: 30, label: '30 FPS' },
                    { value: 60, label: '60 FPS' },
                    { value: 0, label: 'Uncapped' },
                  ]}
                  onSelect={(fpsLimit) => patch({ fpsLimit })}
                />
                <ToggleRow
                  label="Anti-Aliasing"
                  desc="Smooths jagged edges (applies fully on restart)."
                  checked={draft.antiAliasing}
                  onToggle={(antiAliasing) => patch({ antiAliasing })}
                />
                <ToggleRow
                  label="Show FPS Counter"
                  desc="Display live frame rate in the upper corner during combat."
                  checked={draft.showFps}
                  onToggle={(showFps) => patch({ showFps })}
                />
              </div>
            )}

            {tab === 'audio' && (
              <div className="divide-y divide-[#ebe6dc]/10">
                <ToggleRow
                  label="Mute All Audio"
                  checked={draft.muted}
                  onToggle={(muted) => patch({ muted })}
                />
                <SliderRow
                  label="Master Volume"
                  value={draft.masterVolume}
                  onChange={(masterVolume) => patch({ masterVolume })}
                />
                <SliderRow
                  label="Music Volume"
                  value={draft.musicVolume}
                  onChange={(musicVolume) => patch({ musicVolume })}
                />
                <SliderRow
                  label="Combat Effects"
                  value={draft.sfxVolume}
                  onChange={(sfxVolume) => patch({ sfxVolume })}
                />
                <SliderRow
                  label="Environmental Ambience"
                  value={draft.stormVolume}
                  onChange={(stormVolume) => patch({ stormVolume })}
                />
              </div>
            )}

            {tab === 'controls' && (
              <div className="divide-y divide-[#ebe6dc]/10">
                <SegmentedRow<TouchMode>
                  label="Touch Control Visibility"
                  value={draft.touchMode}
                  options={[
                    { value: 'auto', label: 'Auto' },
                    { value: 'always', label: 'Always On' },
                    { value: 'hidden', label: 'Hidden' },
                  ]}
                  onSelect={(touchMode) => patch({ touchMode })}
                />
                <SliderRow
                  label="Button Size"
                  value={draft.controlScale}
                  min={0.75}
                  max={1.3}
                  step={0.05}
                  display={`${Math.round(draft.controlScale * 100)}%`}
                  onChange={(controlScale) => patch({ controlScale })}
                />
                <SliderRow
                  label="Button Opacity"
                  value={draft.controlOpacity}
                  min={0.35}
                  max={1.0}
                  step={0.05}
                  onChange={(controlOpacity) => patch({ controlOpacity })}
                />
                <SliderRow
                  label="Joystick Sensitivity"
                  value={draft.joystickSensitivity}
                  min={0.6}
                  max={1.5}
                  step={0.05}
                  display={`${Math.round(draft.joystickSensitivity * 100)}%`}
                  onChange={(joystickSensitivity) => patch({ joystickSensitivity })}
                />
                <ToggleRow
                  label="Left-Handed Layout"
                  desc="Swap movement joystick and action pad sides."
                  checked={draft.leftHanded}
                  onToggle={(leftHanded) => patch({ leftHanded })}
                />
                <ToggleRow
                  label="Haptic Feedback"
                  desc="Trigger subtle device vibration on strikes and blocks."
                  checked={draft.haptics}
                  onToggle={(haptics) => patch({ haptics })}
                />
                <div className="flex flex-wrap items-center gap-3 py-3">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCustomizeControls();
                    }}
                    className="rounded-[2px] border border-[#c8a45e]/60 bg-[#c8a45e]/16 px-4 py-2 text-xs font-medium text-[#ebe6dc]"
                  >
                    Customize Control Positions
                  </button>
                  <button
                    type="button"
                    onClick={() => patch({ customControlOffsets: {} })}
                    className="editorial-button rounded-[2px] px-4 py-2 text-xs font-medium text-[#9e9b93]"
                  >
                    Reset Positions
                  </button>
                </div>
              </div>
            )}

            {tab === 'accessibility' && (
              <div className="divide-y divide-[#ebe6dc]/10">
                <ToggleRow
                  label="Reduced Screen Shake"
                  desc="Greatly lowers impact camera jolt while keeping combat readable."
                  checked={draft.reducedShake}
                  onToggle={(reducedShake) => patch({ reducedShake })}
                />
                <ToggleRow
                  label="Reduced Lightning Flashes"
                  desc="Softens ambient sky lightning intensity and suppresses bright flash arcs."
                  checked={draft.reducedFlashes}
                  onToggle={(reducedFlashes) => patch({ reducedFlashes })}
                />
                <ToggleRow
                  label="High-Contrast Interface"
                  desc="Increases border opacity and text clarity across menus and HUD."
                  checked={draft.highContrast}
                  onToggle={(highContrast) => patch({ highContrast })}
                />
                <ToggleRow
                  label="Larger Interface Text"
                  desc="Increases baseline text sizing across menus and tutorials."
                  checked={draft.largeText}
                  onToggle={(largeText) => patch({ largeText })}
                />
              </div>
            )}

            {tab === 'assets' && (
              <div className="space-y-4 py-1">
                <p className="text-xs text-[#9e9b93]">
                  Developer import tools for local assets only. No external URLs or copyrighted audio are bundled.
                </p>

                {/* Rigged GLB/glTF Fighter Model Pipeline */}
                <section className="rounded-[2px] border border-[#ebe6dc]/14 bg-[#15181e] p-4">
                  <h3 className="font-display text-xl font-semibold text-[#ebe6dc]">
                    Rigged Character Models (GLB / glTF)
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#9e9b93]">
                    Replace procedural fallback rigs at runtime without altering physics capsules or hitboxes. Imported models auto-scale to ~2.18m height, lock horizontal root motion, and retarget across {REQUIRED_FIGHTER_CLIPS.length} skeletal animation intents.
                  </p>
                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {(['thor', 'doom'] as const).map((f) => {
                      const handleFiles = async (fileList: FileList | null) => {
                        if (!fileList || fileList.length === 0) return;
                        const files = Array.from(fileList);
                        const res = await onImportFighterGLB(f, files);
                        setGlbLoaded((prev) => ({ ...prev, [f]: res.ok }));
                        setGlbStatus((prev) => ({
                          ...prev,
                          [f]: res.ok
                            ? res.missingTextures.length > 0
                              ? `Active · ${res.clipNames.length} clips · ${res.missingTextures.length} external textures missing (use self-contained .glb or Folder)`
                              : `Active · ${res.clipNames.length} clips (${res.matchedIntents}/${REQUIRED_FIGHTER_CLIPS.length} intents)`
                            : 'Failed to parse GLB/glTF file (ensure .bin and textures are included)',
                        }));
                      };
                      return (
                        <div key={f} className="rounded-[2px] border border-[#ebe6dc]/10 bg-[#111419] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#ebe6dc]">
                              {f === 'thor' ? 'Thor (.glb / .gltf)' : 'Doctor Doom (.glb / .gltf)'}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <label className="editorial-button cursor-pointer rounded-[2px] px-2.5 py-1 text-[11px]">
                                Import
                                <input
                                  type="file"
                                  multiple
                                  accept=".glb,.gltf,.bin,.png,.jpg,.jpeg,.webp,.tga"
                                  className="hidden"
                                  onChange={async (e) => {
                                    await handleFiles(e.target.files);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                              <label
                                className="editorial-button cursor-pointer rounded-[2px] px-2 py-1 text-[11px] text-[#c8a45e]"
                                title="Import a folder containing model.gltf, .bin, and textures/"
                              >
                                Folder
                                <input
                                  type="file"
                                  multiple
                                  {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
                                  className="hidden"
                                  onChange={async (e) => {
                                    await handleFiles(e.target.files);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                              {glbLoaded[f] && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onResetFighterGLB(f);
                                    setGlbLoaded((prev) => ({ ...prev, [f]: false }));
                                    setGlbStatus((prev) => ({
                                      ...prev,
                                      [f]: 'Procedural fallback rig active',
                                    }));
                                  }}
                                  className="editorial-button rounded-[2px] px-2 py-1 text-[11px] text-[#9e9b93]"
                                >
                                  Reset
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="mt-1.5 text-[11px] text-[#9e9b93]">{glbStatus[f]}</div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-3 border-t border-[#ebe6dc]/10 pt-2.5 text-[11px] leading-relaxed text-[#9e9b93]">
                    Recommended clip names:{' '}
                    <span className="text-[#ebe6dc]/75">
                      idle, breath, walk_forward, walk_back, run, turn, punch_left, punch_right, uppercut, kick, heavy_slash, block, parry, dodge, jump, land, air_attack, axe_throw, axe_recall, lightning, magic_cast, hit_light, hit_heavy, knockback, knockdown, recovery, victory, defeat.
                    </span>
                  </div>
                </section>

                {/* Dedicated User-Supplied Soundtrack Slot */}
                <section className="rounded-[2px] border border-[#ebe6dc]/14 bg-[#15181e] p-4">
                  <h3 className="font-display text-xl font-semibold text-[#ebe6dc]">
                    Main Soundtrack Slot
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#9e9b93]">
                    Supply your own legally obtained audio file (MP3/WAV/OGG) for local playback across menus and combat. When empty, the original procedural score plays automatically.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2.5">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[2px] border border-[#c8a45e]/60 bg-[#c8a45e]/16 px-3.5 py-1.5 text-xs font-medium text-[#ebe6dc]">
                      <Upload className="h-3.5 w-3.5" />
                      {mainSoundtrackLoaded ? 'Replace Soundtrack' : 'Load Audio File'}
                      <input
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) onImportMainSoundtrack(file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {mainSoundtrackLoaded && (
                      <>
                        <span className="max-w-[200px] truncate text-xs text-[#c8a45e]">
                          {mainSoundtrackName ?? 'Custom track loaded'}
                        </span>
                        <button
                          type="button"
                          onClick={onClearMainSoundtrack}
                          className="editorial-button inline-flex items-center gap-1 rounded-[2px] px-2.5 py-1.5 text-xs text-[#9e9b93]"
                        >
                          <Trash2 className="h-3 w-3" /> Clear
                        </button>
                      </>
                    )}
                  </div>
                </section>

                {/* Per-State Soundtrack Overrides */}
                <section className="rounded-[2px] border border-[#ebe6dc]/14 bg-[#15181e] p-4">
                  <h3 className="font-display text-lg font-semibold text-[#ebe6dc]">
                    Per-State Audio Tracks
                  </h3>
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {MUSIC_SLOTS.map((slot) => (
                      <label
                        key={slot.state}
                        className="editorial-button flex cursor-pointer items-center justify-between rounded-[2px] px-3 py-2 text-xs"
                      >
                        <span className="text-[#ebe6dc]">{slot.label}</span>
                        <span className={customMusicLoaded[slot.state] ? 'text-[#c8a45e]' : 'text-[#9e9b93]'}>
                          {customMusicLoaded[slot.state] ? 'Loaded' : 'Import'}
                        </span>
                        <input
                          type="file"
                          accept="audio/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) onImportMusic(slot.state, f);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    ))}
                  </div>
                </section>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
