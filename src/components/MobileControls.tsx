import { useRef, useState } from 'react';
import {
  ArrowUp,
  Axe,
  Flame,
  Hammer,
  MoveRight,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import type { ActionButton, ControlOffset, HudSnapshot, InputSnapshot, UnlockableAbility } from '../game/types';
import { triggerNativeHaptic } from '../native/android';

interface MobileControlsProps {
  hud: HudSnapshot;
  scale: number;
  opacity: number;
  leftHanded: boolean;
  haptics: boolean;
  customOffsets: Partial<Record<ActionButton | 'joystick', ControlOffset>>;
  editMode?: boolean;
  onUpdateOffset?: (id: ActionButton | 'joystick', offset: ControlOffset) => void;
  onResetOffsets?: () => void;
  onDoneEditing?: () => void;
  onContinuous: (partial: Partial<InputSnapshot>) => void;
  onAction: (action: ActionButton) => void;
}

interface ActionSpec {
  id: ActionButton;
  ability: UnlockableAbility;
  aria: string;
  size: 'lg' | 'md' | 'sm';
  dx: number;
  dy: number;
  accent?: 'ivory' | 'gold' | 'thor';
  cooldown?: number;
  cooldownMax?: number;
  disabled?: boolean;
  ready?: boolean;
  icon: React.ReactNode;
}

function triggerHaptic(enabled: boolean, ms = 10): void {
  if (!enabled) return;
  triggerNativeHaptic(ms);
}

function PadButton({
  spec,
  highlighted,
  newlyUnlocked,
  haptics,
  editMode,
  offset,
  mirror,
  anchorX,
  anchorY,
  onPress,
  onRelease,
  onDragOffset,
}: {
  spec: ActionSpec;
  highlighted: boolean;
  newlyUnlocked: boolean;
  haptics: boolean;
  editMode: boolean;
  offset: ControlOffset;
  mirror: number;
  anchorX: number;
  anchorY: number;
  onPress: () => void;
  onRelease?: () => void;
  onDragOffset: (o: ControlOffset) => void;
}) {
  const [active, setActive] = useState(false);
  const pointerIdRef = useRef<number | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  const sizePx = spec.size === 'lg' ? 74 : spec.size === 'md' ? 56 : 46;
  const r = sizePx / 2 - 4;
  const circ = 2 * Math.PI * r;
  const cdRatio =
    spec.cooldown && spec.cooldownMax && spec.cooldownMax > 0
      ? Math.max(0, Math.min(1, spec.cooldown / spec.cooldownMax))
      : 0;

  const accentBorder =
    spec.accent === 'gold' && spec.ready
      ? 'border-[#c8a45e] shadow-[0_0_16px_rgba(200,164,94,0.45)]'
      : spec.accent === 'thor' && spec.ready
      ? 'border-[#7fb3d5]/85 shadow-[0_0_14px_rgba(127,179,213,0.38)]'
      : '';

  return (
    <div
      style={{
        left: `${anchorX + spec.dx * mirror + offset.dx}px`,
        top: `${anchorY + spec.dy + offset.dy}px`,
        transform: 'translate(-50%, -50%)',
      }}
      className="absolute"
    >
      <button
        type="button"
        data-active={active}
        aria-label={spec.aria}
        disabled={!editMode && spec.disabled && cdRatio <= 0}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (pointerIdRef.current !== null) return;
          pointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          if (editMode) {
            dragStartRef.current = { x: e.clientX, y: e.clientY, ox: offset.dx, oy: offset.dy };
            return;
          }
          setActive(true);
          triggerHaptic(haptics, spec.size === 'lg' ? 14 : 9);
          onPress();
        }}
        onPointerMove={(e) => {
          if (!editMode || pointerIdRef.current !== e.pointerId || !dragStartRef.current) return;
          const nx = Math.max(-160, Math.min(160, dragStartRef.current.ox + (e.clientX - dragStartRef.current.x)));
          const ny = Math.max(-140, Math.min(90, dragStartRef.current.oy + (e.clientY - dragStartRef.current.y)));
          onDragOffset({ dx: Math.round(nx), dy: Math.round(ny) });
        }}
        onPointerUp={(e) => {
          e.preventDefault();
          if (pointerIdRef.current !== e.pointerId) return;
          pointerIdRef.current = null;
          dragStartRef.current = null;
          if (!editMode) {
            setActive(false);
            onRelease?.();
          }
        }}
        onPointerCancel={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          pointerIdRef.current = null;
          dragStartRef.current = null;
          if (!editMode) {
            setActive(false);
            onRelease?.();
          }
        }}
        style={{ width: sizePx, height: sizePx }}
        className={`combat-pad relative flex items-center justify-center rounded-full touch-none select-none ${accentBorder} ${
          spec.disabled && !editMode ? 'opacity-45' : ''
        } ${highlighted ? 'tutorial-highlight z-20' : ''} ${newlyUnlocked ? 'unlock-pop' : ''} ${
          editMode ? 'cursor-move border-dashed border-[#c8a45e]/80' : ''
        }`}
      >
        {cdRatio > 0 && (
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
            viewBox={`0 0 ${sizePx} ${sizePx}`}
          >
            <circle
              cx={sizePx / 2}
              cy={sizePx / 2}
              r={r}
              fill="none"
              stroke="#c8a45e"
              strokeWidth="2.5"
              strokeDasharray={circ}
              strokeDashoffset={circ * (1 - cdRatio)}
            />
          </svg>
        )}
        <span className="pointer-events-none flex items-center justify-center">
          {cdRatio > 0 ? (
            <span className="font-num text-[11px] font-semibold text-[#ebe6dc]">
              {spec.cooldown?.toFixed(1)}
            </span>
          ) : (
            spec.icon
          )}
        </span>
      </button>
    </div>
  );
}

export function MobileControls({
  hud,
  scale,
  opacity,
  leftHanded,
  haptics,
  customOffsets,
  editMode = false,
  onUpdateOffset,
  onResetOffsets,
  onDoneEditing,
  onContinuous,
  onAction,
}: MobileControlsProps) {
  const zoneRef = useRef<HTMLDivElement>(null);
  const joyPointerId = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number } | null>(null);
  const [joyActive, setJoyActive] = useState(false);
  const [basePos, setBasePos] = useState<{ x: number; y: number } | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const maxR = 40;

  const unlocked = new Set(hud.unlockedAbilities);
  const hi = hud.tutorial?.highlight ?? null;
  const canAwaken = hud.thorEnergy >= 55 && hud.cooldowns.awakening <= 0 && !hud.thorAwakened;
  const canUlt = hud.thorEnergy >= 100;

  // Dynamic monochrome control roster — ZERO greyed-out locked slots shown!
  const allActions: ActionSpec[] = [
    {
      id: 'light',
      ability: 'light',
      aria: 'Basic Attack',
      size: 'lg',
      dx: 0,
      dy: 0,
      accent: 'ivory',
      icon: <Swords className="h-7 w-7 stroke-[1.75]" />,
    },
    {
      id: 'block',
      ability: 'block',
      aria: 'Guard',
      size: 'md',
      dx: -78,
      dy: -16,
      icon: <Shield className="h-5 w-5 stroke-[1.75]" />,
    },
    {
      id: 'heavy',
      ability: 'heavy',
      aria: 'Heavy Stormbreaker',
      size: 'md',
      dx: -42,
      dy: -76,
      icon: <Hammer className="h-5 w-5 stroke-[1.75]" />,
    },
    {
      id: 'dodge',
      ability: 'dodge',
      aria: 'Dodge',
      size: 'md',
      dx: -140,
      dy: -4,
      cooldown: hud.cooldowns.dodge,
      cooldownMax: hud.cooldowns.dodgeMax,
      icon: <MoveRight className="h-5 w-5 stroke-[1.75]" />,
    },
    {
      id: 'jump',
      ability: 'jump',
      aria: 'Jump',
      size: 'md',
      dx: 24,
      dy: -78,
      icon: <ArrowUp className="h-5 w-5 stroke-[1.75]" />,
    },
    {
      id: 'throw',
      ability: 'throw',
      aria: 'Throw Stormbreaker',
      size: 'sm',
      dx: -108,
      dy: -74,
      accent: 'thor',
      ready: hud.axeAvailable && hud.cooldowns.throw <= 0,
      disabled: !hud.axeAvailable,
      cooldown: hud.cooldowns.throw,
      cooldownMax: hud.cooldowns.throwMax,
      icon: <Axe className="h-4.5 w-4.5 stroke-[1.8]" />,
    },
    {
      id: 'lightning',
      ability: 'lightning',
      aria: 'Lightning Strike',
      size: 'sm',
      dx: -84,
      dy: -130,
      accent: 'thor',
      ready: hud.cooldowns.lightning <= 0,
      cooldown: hud.cooldowns.lightning,
      cooldownMax: hud.cooldowns.lightningMax,
      icon: <Zap className="h-4.5 w-4.5 stroke-[1.8]" />,
    },
    {
      id: 'slam',
      ability: 'slam',
      aria: 'Thunder Slam',
      size: 'sm',
      dx: -30,
      dy: -136,
      accent: 'thor',
      ready: hud.axeAvailable && hud.cooldowns.slam <= 0,
      disabled: !hud.axeAvailable,
      cooldown: hud.cooldowns.slam,
      cooldownMax: hud.cooldowns.slamMax,
      icon: <Flame className="h-4.5 w-4.5 stroke-[1.8]" />,
    },
    {
      id: 'awakening',
      ability: 'awakening',
      aria: 'Thunder Awakening',
      size: 'sm',
      dx: -138,
      dy: -124,
      accent: 'gold',
      ready: canAwaken,
      disabled: !canAwaken,
      cooldown: hud.cooldowns.awakening,
      cooldownMax: hud.cooldowns.awakeningMax,
      icon: <Sparkles className="h-4 w-4 stroke-[1.8]" />,
    },
    {
      id: 'ultimate',
      ability: 'ultimate',
      aria: 'God of Thunder Ultimate',
      size: 'md',
      dx: 28,
      dy: -140,
      accent: 'gold',
      ready: canUlt,
      disabled: !canUlt,
      icon: <Zap className="h-6 w-6 stroke-[2]" />,
    },
  ];

  // Show ONLY unlocked abilities (no greyed-out locked buttons)
  const visibleActions = allActions.filter((a) => editMode || unlocked.has(a.ability));

  const updateJoystick = (clientX: number, clientY: number) => {
    const origin = originRef.current;
    if (!origin) return;
    let dx = clientX - origin.x;
    let dy = clientY - origin.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    const nx = Math.abs(dx / maxR) < 0.14 ? 0 : dx / maxR;
    const ny = Math.abs(dy / maxR) < 0.22 ? 0 : -dy / maxR;
    onContinuous({ moveX: nx, moveY: ny });
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    originRef.current = null;
    setJoyActive(false);
    setBasePos(null);
    setKnob({ x: 0, y: 0 });
    onContinuous({ moveX: 0, moveY: 0 });
  };

  const mirror = leftHanded ? -1 : 1;
  const anchorX = leftHanded ? 56 : 182;
  const anchorY = 160;

  const joyZone = (
    <div
      ref={zoneRef}
      onPointerDown={(e) => {
        if (editMode) return;
        e.preventDefault();
        if (joyPointerId.current !== null || !zoneRef.current) return;
        joyPointerId.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        const rect = zoneRef.current.getBoundingClientRect();
        originRef.current = { x: e.clientX, y: e.clientY };
        setBasePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        setJoyActive(true);
        setKnob({ x: 0, y: 0 });
        triggerHaptic(haptics, 8);
      }}
      onPointerMove={(e) => {
        if (editMode || joyPointerId.current !== e.pointerId) return;
        updateJoystick(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (joyPointerId.current !== e.pointerId) return;
        resetJoystick();
      }}
      onPointerCancel={(e) => {
        if (joyPointerId.current !== e.pointerId) return;
        resetJoystick();
      }}
      className="pointer-events-auto relative h-[200px] w-[200px] touch-none"
    >
      <div
        style={{
          left: basePos ? `${basePos.x}px` : leftHanded ? 'calc(100% - 76px)' : '76px',
          top: basePos ? `${basePos.y}px` : 'calc(100% - 74px)',
          transform: `translate(-50%, -50%) scale(${scale})`,
        }}
        className={`pointer-events-none absolute flex h-[112px] w-[112px] items-center justify-center rounded-full border border-[#ebe6dc]/24 bg-[#101216]/70 ${
          joyActive ? 'border-[#c8a45e]/60' : ''
        } ${hi === 'joystick' ? 'tutorial-highlight' : ''}`}
      >
        <div className="pointer-events-none absolute inset-3 rounded-full border border-[#ebe6dc]/10" />
        <div
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          className="pointer-events-none h-11 w-11 rounded-full border border-[#ebe6dc]/60 bg-[#2b313c]/85 shadow-md"
        />
      </div>
    </div>
  );

  const actionCluster = (
    <div
      style={{
        transform: `scale(${scale})`,
        transformOrigin: leftHanded ? 'bottom left' : 'bottom right',
      }}
      className="pointer-events-auto relative h-[206px] w-[240px] shrink-0 touch-none"
    >
      {visibleActions.map((spec) => (
        <PadButton
          key={spec.id}
          spec={spec}
          highlighted={hi === spec.id}
          newlyUnlocked={hud.newlyUnlockedAbility === spec.ability}
          haptics={haptics}
          editMode={editMode}
          offset={customOffsets[spec.id] ?? { dx: 0, dy: 0 }}
          mirror={mirror}
          anchorX={anchorX}
          anchorY={anchorY}
          onPress={() => {
            if (spec.id === 'block') onContinuous({ blockHeld: true });
            if (spec.id === 'jump') onContinuous({ jumpHeld: true });
            onAction(spec.id);
          }}
          onRelease={() => {
            if (spec.id === 'block') onContinuous({ blockHeld: false });
            if (spec.id === 'jump') onContinuous({ jumpHeld: false });
          }}
          onDragOffset={(next) => onUpdateOffset?.(spec.id, next)}
        />
      ))}
    </div>
  );

  return (
    <div
      style={{ opacity: editMode ? 1 : opacity }}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 safe-area-hud"
    >
      {editMode && (
        <div className="pointer-events-auto fixed left-1/2 top-4 z-50 flex -translate-x-1/2 items-center gap-3 rounded-sm border border-[#c8a45e]/55 bg-[#101216]/96 px-4 py-2">
          <span className="text-xs text-[#ebe6dc]">Drag any combat button to reposition</span>
          <button
            type="button"
            onClick={onResetOffsets}
            className="editorial-button flex items-center gap-1 rounded-sm px-2.5 py-1 text-xs"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
          <button
            type="button"
            onClick={onDoneEditing}
            className="rounded-sm bg-[#c8a45e] px-3 py-1 text-xs font-semibold text-[#101216]"
          >
            Done
          </button>
        </div>
      )}
      <div className="flex items-end justify-between px-1 sm:px-3">
        {leftHanded ? (
          <>
            {actionCluster}
            {joyZone}
          </>
        ) : (
          <>
            {joyZone}
            {actionCluster}
          </>
        )}
      </div>
    </div>
  );
}
