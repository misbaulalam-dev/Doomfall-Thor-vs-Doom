import * as THREE from 'three';
import { playCustomFighterClip, type FighterRig } from './characters';
import type { CombatState, MoveId, MovePhase } from './types';

export interface PoseInput {
  dt: number;
  elapsed: number;
  state: CombatState;
  moveId: MoveId | null;
  movePhase: MovePhase;
  moveTimer: number;
  moveProgress: number; // 0..1 inside current phase
  velX: number;
  velY: number;
  facing: 1 | -1;
  grounded: boolean;
  hitFlash: number; // 0..1
  awakened: boolean;
  shieldActive: boolean;
  absorbActive: boolean;
  chargingUltimate: boolean;
  ultimateCharge: number; // 0..1
  isThor: boolean;
  axeHeld: boolean;
  lastHitDir?: 1 | -1;
  lastHitStrength?: number; // 0..1
  landingTimer?: number;
  turnTimer?: number;
  onFootstep?: () => void;
}

const damp = THREE.MathUtils.damp;

function setLimb(
  g: THREE.Group,
  rx: number,
  ry: number,
  rz: number,
  lambda: number,
  dt: number
): void {
  g.rotation.x = damp(g.rotation.x, rx, lambda, dt);
  g.rotation.y = damp(g.rotation.y, ry, lambda, dt);
  g.rotation.z = damp(g.rotation.z, rz, lambda, dt);
}

// Track stride phase per rig so footsteps fire crisply with zero GC
const _gaitPhaseMap = new WeakMap<FighterRig, { phase: number; lastSign: number }>();

export function updateFighterRigPose(rig: FighterRig, p: PoseInput): void {
  const { dt, elapsed, state, moveId, movePhase, moveProgress, velX, velY, facing, isThor } = p;
  const speed = Math.abs(velX);
  const breath = Math.sin(elapsed * (isThor ? 2.6 : 2.0));
  const weightShift = Math.sin(elapsed * (isThor ? 1.3 : 0.95));
  const lambda = state === 'attack' || state === 'parry_success' ? 20 : 13;

  // Smooth facing snap for crisp fighting-game response
  const targetRotY = facing === 1 ? 0 : Math.PI;
  rig.root.rotation.y = targetRotY;

  // If a custom rigged GLB/glTF fighter is loaded, retarget & crossfade its skeletal clips cleanly
  if (rig.customMixer) {
    const movingBackward = velX * facing < -0.35;
    if (state === 'idle') {
      playCustomFighterClip(rig, (p.landingTimer ?? 0) > 0.02 ? 'land' : (p.turnTimer ?? 0) > 0.02 ? 'turn' : 'idle', true, 0.16);
    } else if (state === 'move') {
      if (movingBackward) playCustomFighterClip(rig, 'walk_back', true, 0.14);
      else if (speed > 5.5) playCustomFighterClip(rig, 'run', true, 0.12);
      else playCustomFighterClip(rig, 'walk_forward', true, 0.14);
    } else if (state === 'jump' || state === 'fly') {
      playCustomFighterClip(rig, 'jump', true, 0.1);
    } else if (state === 'block') {
      playCustomFighterClip(rig, 'block', true, 0.08);
    } else if (state === 'parry_success') {
      playCustomFighterClip(rig, 'parry', false, 0.06);
    } else if (state === 'dodge') {
      playCustomFighterClip(rig, 'dodge', false, 0.07);
    } else if (state === 'hitstun') {
      const heavy = (p.lastHitStrength ?? 0) >= 0.65;
      playCustomFighterClip(rig, heavy ? 'hit_heavy' : 'hit_light', false, 0.06);
    } else if (state === 'knockdown') {
      playCustomFighterClip(rig, 'knockdown', false, 0.08);
    } else if (state === 'wakeup') {
      playCustomFighterClip(rig, 'recovery', false, 0.12);
    } else if (state === 'defeat') {
      playCustomFighterClip(rig, 'defeat', false, 0.1);
    } else if (state === 'victory') {
      playCustomFighterClip(rig, 'victory', true, 0.18);
    } else if (state === 'attack' && moveId) {
      if (moveId === 'light_1' || moveId === 'doom_punch_1') playCustomFighterClip(rig, 'punch_left', false, 0.07);
      else if (moveId === 'light_2' || moveId === 'doom_punch_2') playCustomFighterClip(rig, 'punch_right', false, 0.07);
      else if (moveId === 'light_3' || moveId === 'doom_kick') playCustomFighterClip(rig, 'kick', false, 0.08);
      else if (moveId === 'uppercut') playCustomFighterClip(rig, 'uppercut', false, 0.07);
      else if (moveId === 'air_light' || moveId === 'air_slam') playCustomFighterClip(rig, 'air_attack', false, 0.08);
      else if (moveId === 'axe_throw') playCustomFighterClip(rig, 'axe_throw', false, 0.08);
      else if (moveId === 'lightning_strike' || moveId === 'awakening' || moveId === 'ultimate_thor') {
        playCustomFighterClip(rig, 'lightning', false, 0.09);
      } else if (moveId.startsWith('doom_')) {
        playCustomFighterClip(rig, 'magic_cast', false, 0.08);
      } else {
        playCustomFighterClip(rig, 'heavy_slash', false, 0.08);
      }
    }
    rig.customMixer.update(dt);
    return;
  }

  let hipsY = isThor ? 0.98 : 1.03;
  let torsoZ = -0.05;
  let torsoY = -0.18;
  let chestZ = 0.03;
  let chestY = 0;
  let headZ = -0.03;
  let lShX = 0.14, lShZ = 0.42, lElZ = 1.04;
  let rShX = -0.14, rShZ = -0.26, rElZ = 0.72;
  let lHipZ = 0.16, lKneeZ = -0.18;
  let rHipZ = -0.16, rKneeZ = -0.14;

  let gait = _gaitPhaseMap.get(rig);
  if (!gait) {
    gait = { phase: 0, lastSign: 1 };
    _gaitPhaseMap.set(rig, gait);
  }

  if (state === 'idle') {
    const landDip = Math.min(1, (p.landingTimer ?? 0) * 5.0);
    const turnLean = (p.turnTimer ?? 0) > 0 ? 0.14 : 0;
    hipsY += breath * 0.024 - landDip * 0.16;
    torsoZ = -0.06 + breath * 0.024 - landDip * 0.22;
    torsoY = -0.18 + weightShift * 0.07 + turnLean;
    chestZ = 0.04 + breath * 0.018;
    lShZ = 0.46 + breath * 0.045;
    rShZ = isThor ? -0.3 + breath * 0.04 : -0.18 + breath * 0.03;
    lElZ = 1.12;
    rElZ = isThor ? 0.85 : 0.65;
    lHipZ = 0.16 + weightShift * 0.04 + landDip * 0.28;
    lKneeZ = -0.18 - landDip * 0.44;
    rHipZ = -0.16 - weightShift * 0.04 + landDip * 0.18;
    rKneeZ = -0.14 - landDip * 0.38;
  } else if (state === 'move') {
    // Distance-coupled stride cycle with distinct forward advance vs backward tactical retreat
    const movingBack = velX * facing < -0.35;
    const dirSign = movingBack ? -1 : 1;
    gait.phase += (speed * 1.7 + 1.2) * dt * dirSign;
    const stride = Math.sin(gait.phase);
    const sign = stride >= 0 ? 1 : -1;
    if (sign !== gait.lastSign && p.grounded && speed > 1.2) {
      gait.lastSign = sign;
      p.onFootstep?.();
    }
    const bob = Math.abs(Math.cos(gait.phase));
    hipsY += bob * 0.068 - 0.028 - (movingBack ? 0.04 : 0);
    torsoZ = movingBack ? 0.08 : -0.17 - Math.min(0.12, speed * 0.012);
    torsoY = -stride * 0.19;
    chestY = stride * 0.15;
    lHipZ = stride * (movingBack ? 0.52 : 0.68);
    lKneeZ = stride * dirSign > 0 ? -0.16 : -0.82 * Math.abs(stride);
    rHipZ = -stride * (movingBack ? 0.52 : 0.68);
    rKneeZ = -stride * dirSign > 0 ? -0.16 : -0.82 * Math.abs(stride);
    lShZ = movingBack ? 0.68 + stride * 0.18 : -stride * 0.48 + 0.16;
    lElZ = movingBack ? 1.18 : 0.88;
    rShZ = movingBack ? 0.24 - stride * 0.14 : stride * 0.36 - 0.12;
    rElZ = movingBack ? 0.92 : 0.72;
  } else if (state === 'jump' || state === 'fly') {
    hipsY += 0.04;
    torsoZ = state === 'fly' ? -0.4 : velY > 0 ? -0.14 : 0.12;
    lHipZ = 0.46;
    lKneeZ = -0.96;
    rHipZ = -0.22;
    rKneeZ = -0.35;
    lShZ = 0.82;
    lElZ = 0.65;
    rShZ = state === 'fly' ? 1.55 : -0.5;
    rElZ = state === 'fly' ? 0.2 : 0.82;
  } else if (state === 'dodge') {
    torsoZ = -0.56;
    hipsY -= 0.19;
    lHipZ = 0.68;
    lKneeZ = -0.92;
    rHipZ = -0.6;
    rKneeZ = -0.42;
    lShZ = -0.62;
    rShZ = -0.78;
    lElZ = 0.9;
    rElZ = 0.9;
  } else if (state === 'block') {
    hipsY -= 0.1;
    torsoZ = 0.08;
    torsoY = -0.28;
    lShZ = 1.24;
    lShX = -0.36;
    lElZ = 1.38;
    rShZ = 1.08;
    rShX = 0.35;
    rElZ = 1.22;
    lHipZ = 0.34;
    rHipZ = -0.32;
  } else if (state === 'parry_success') {
    torsoZ = 0.2;
    torsoY = 0.42;
    rShZ = 2.02;
    rElZ = 0.18;
    lShZ = -0.72;
    lElZ = 0.48;
  } else if (state === 'hitstun') {
    // Directional light vs heavy impact stagger reaction
    const str = THREE.MathUtils.clamp(p.lastHitStrength ?? 0.45, 0.25, 1.0);
    const awaySign = (p.lastHitDir ?? -facing) === facing ? -1 : 1;
    torsoZ = awaySign * (0.28 + str * 0.38);
    torsoY = awaySign * str * 0.32;
    headZ = awaySign * (0.18 + str * 0.28);
    hipsY -= str * 0.1;
    lShZ = -0.35 - str * 0.38;
    rShZ = -0.42 - str * 0.4;
    lElZ = 0.45;
    rElZ = 0.45;
    lHipZ = -0.12 - str * 0.18;
    lKneeZ = -0.22 - str * 0.28;
    rHipZ = -0.26 - str * 0.14;
  } else if (state === 'knockdown') {
    hipsY = 0.24;
    torsoZ = 1.48;
    headZ = 0.22;
    lShZ = 0.45;
    rShZ = -0.35;
    lElZ = 0.2;
    rElZ = 0.25;
    lHipZ = 1.32;
    lKneeZ = -0.12;
    rHipZ = 1.44;
    rKneeZ = -0.18;
  } else if (state === 'wakeup') {
    hipsY = 0.62;
    torsoZ = -0.42;
    lHipZ = 0.88;
    lKneeZ = -1.1;
    rHipZ = 0.32;
    rKneeZ = -0.68;
  } else if (state === 'absorb') {
    torsoZ = 0.12;
    lShZ = 1.18;
    lShX = -0.44;
    lElZ = 1.45;
    rShZ = 1.18;
    rShX = 0.44;
    rElZ = 1.45;
    lHipZ = 0.28;
    rHipZ = -0.28;
  } else if (state === 'phase_transition') {
    torsoZ = 0.18;
    hipsY += 0.36 + Math.sin(elapsed * 8) * 0.08;
    lShZ = 1.98;
    rShZ = 1.98;
    lElZ = 0.18;
    rElZ = 0.18;
    lHipZ = -0.12;
    rHipZ = -0.22;
  } else if (state === 'victory') {
    torsoZ = 0.08;
    rShZ = 2.68;
    rElZ = 0.18;
    lShZ = -0.22;
    lElZ = 0.4;
  } else if (state === 'defeat') {
    hipsY = 0.24;
    torsoZ = 1.5;
    lShZ = -0.4;
    rShZ = 0.5;
    lHipZ = 1.4;
    rHipZ = 1.3;
  } else if (state === 'attack' && moveId) {
    if (moveId === 'light_1' || moveId === 'doom_punch_1') {
      if (movePhase === 'startup') {
        torsoY = -0.48;
        lShZ = 0.68;
        lElZ = 1.42;
      } else if (movePhase === 'active') {
        torsoY = 0.56;
        torsoZ = -0.24;
        lShZ = 1.54;
        lElZ = 0.1;
      } else {
        torsoY = 0.18;
        lShZ = 0.9;
        lElZ = 0.72;
      }
    } else if (moveId === 'light_2' || moveId === 'doom_punch_2') {
      if (movePhase === 'startup') {
        torsoY = 0.56;
        rShZ = -0.68;
        rElZ = 1.12;
      } else if (movePhase === 'active') {
        torsoY = -0.62;
        torsoZ = -0.28;
        rShZ = 1.58;
        rElZ = 0.12;
      } else {
        torsoY = -0.24;
        rShZ = 0.86;
        rElZ = 0.75;
      }
    } else if (moveId === 'light_3' || moveId === 'doom_kick') {
      if (movePhase === 'startup') {
        torsoZ = 0.15;
        rHipZ = -0.52;
        rKneeZ = -1.28;
      } else if (movePhase === 'active') {
        torsoZ = 0.44;
        rHipZ = 1.46;
        rKneeZ = -0.06;
        lShZ = -0.52;
        rShZ = -0.72;
      } else {
        torsoZ = 0.1;
        rHipZ = 0.48;
        rKneeZ = -0.58;
      }
    } else if (moveId === 'heavy_slash') {
      if (movePhase === 'startup') {
        torsoY = -0.62;
        torsoZ = 0.28;
        rShZ = 2.7;
        rElZ = 0.22;
        lShZ = 1.88;
      } else if (movePhase === 'active') {
        torsoY = 0.68;
        torsoZ = -0.36;
        rShZ = 0.7;
        rElZ = 0.16;
        lShZ = -0.32;
      } else {
        torsoZ = -0.22;
        rShZ = 0.36;
      }
    } else if (moveId === 'uppercut') {
      if (movePhase === 'startup') {
        hipsY -= 0.2;
        torsoZ = -0.3;
        rShZ = -0.48;
        rElZ = 1.32;
      } else {
        hipsY += 0.2;
        torsoZ = 0.24;
        rShZ = 2.72;
        rElZ = 0.16;
        rHipZ = 0.82;
        rKneeZ = -1.12;
      }
    } else if (moveId === 'air_light') {
      torsoZ = -0.36;
      rShZ = 1.56;
      rElZ = 0.18;
      lHipZ = 0.62;
      rHipZ = -0.5;
    } else if (moveId === 'air_slam' || moveId === 'thunder_slam') {
      if (movePhase === 'startup') {
        torsoZ = 0.34;
        rShZ = 2.78;
        lShZ = 2.28;
        rElZ = 0.18;
        lElZ = 0.22;
      } else {
        hipsY -= 0.24;
        torsoZ = -0.7;
        rShZ = 0.54;
        lShZ = 0.64;
        rElZ = 0.24;
        lHipZ = 0.68;
        lKneeZ = -1.12;
        rHipZ = -0.56;
        rKneeZ = -0.9;
      }
    } else if (moveId === 'axe_throw') {
      if (movePhase === 'startup') {
        torsoY = -0.74;
        rShZ = -0.98;
        rElZ = 0.44;
      } else {
        torsoY = 0.62;
        torsoZ = -0.22;
        rShZ = 1.64;
        rElZ = 0.06;
      }
    } else if (moveId === 'lightning_strike' || moveId === 'awakening') {
      torsoZ = 0.18;
      rShZ = 2.82;
      lShZ = moveId === 'awakening' ? 2.48 : -0.32;
      rElZ = 0.12;
      lElZ = 0.2;
    } else if (moveId === 'ultimate_thor') {
      if (movePhase === 'startup') {
        torsoZ = 0.24;
        rShZ = 2.94;
        lShZ = 1.94;
        rElZ = 0.08;
        lHipZ = 0.36;
        lKneeZ = -0.82;
        rHipZ = -0.15;
      } else {
        hipsY -= 0.24;
        torsoZ = -0.74;
        rShZ = 0.44;
        lShZ = 0.5;
        rElZ = 0.14;
        lHipZ = 0.74;
        lKneeZ = -1.18;
        rHipZ = -0.56;
        rKneeZ = -0.92;
      }
    } else if (moveId === 'doom_blast' || moveId === 'doom_barrage' || moveId === 'doom_levitate') {
      if (movePhase === 'startup') {
        rShZ = 1.42;
        lShZ = 1.42;
        rElZ = 0.92;
        lElZ = 0.92;
      } else {
        torsoZ = -0.18;
        rShZ = 1.64;
        lShZ = 1.56;
        rElZ = 0.08;
        lElZ = 0.1;
      }
    } else if (moveId === 'doom_grapple' || moveId === 'doom_energy_strike' || moveId === 'doom_counter') {
      if (movePhase === 'startup') {
        torsoZ = 0.24;
        rShZ = -0.72;
        lShZ = -0.68;
      } else {
        torsoZ = -0.36;
        rShZ = 1.66;
        lShZ = 1.66;
        rElZ = 0.1;
        lElZ = 0.1;
      }
    } else if (moveId === 'doom_trap' || moveId === 'doom_shield') {
      torsoZ = 0.12;
      rShZ = 2.04;
      lShZ = 2.04;
      rElZ = 0.48;
      lElZ = 0.48;
    } else if (moveId === 'ultimate_doom') {
      if (movePhase === 'startup') {
        torsoZ = 0.28 + Math.sin(elapsed * 20) * 0.04;
        rShZ = 2.44;
        lShZ = 2.44;
        rElZ = 0.16;
        lElZ = 0.16;
      } else {
        torsoZ = -0.34;
        rShZ = 1.58;
        lShZ = 1.58;
        rElZ = 0.1;
        lElZ = 0.1;
      }
    }
  }

  rig.hips.position.y = damp(rig.hips.position.y, hipsY, lambda, dt);
  setLimb(rig.torso, 0, torsoY, torsoZ, lambda, dt);
  setLimb(rig.chest, 0, chestY, chestZ, lambda, dt);
  setLimb(rig.head, 0, -torsoY * 0.45, headZ, lambda, dt);
  setLimb(rig.leftShoulder, lShX, 0, lShZ, lambda, dt);
  setLimb(rig.leftElbow, 0, 0, lElZ, lambda, dt);
  setLimb(rig.rightShoulder, rShX, 0, rShZ, lambda, dt);
  setLimb(rig.rightElbow, 0, 0, rElZ, lambda, dt);
  setLimb(rig.leftHip, 0, 0, lHipZ, lambda, dt);
  setLimb(rig.leftKnee, 0, 0, lKneeZ, lambda, dt);
  setLimb(rig.rightHip, 0, 0, rHipZ, lambda, dt);
  setLimb(rig.rightKnee, 0, 0, rKneeZ, lambda, dt);

  // Heavy draped cloth secondary spring simulation
  const windForce = 0.24 + Math.min(0.95, speed * 0.095) + (velY > 1 ? 0.35 : 0);
  const flutter = Math.sin(elapsed * 6.8 + (isThor ? 0 : 1.7)) * 0.12;
  for (let i = 0; i < rig.capeSegments.length; i++) {
    const seg = rig.capeSegments[i];
    const targetAngle =
      state === 'knockdown' || state === 'defeat'
        ? 0.06
        : windForce * (0.4 + i * 0.16) + flutter * (0.45 + i * 0.26) + (velY < -2 ? -0.32 : 0);
    const stiffness = 36 - i * 3.5;
    const dampingC = 6.2;
    const force = (targetAngle - seg.angle) * stiffness - seg.vel * dampingC;
    seg.vel += force * dt;
    seg.angle = THREE.MathUtils.clamp(seg.angle + seg.vel * dt, -0.45, 1.32);
    seg.pivot.rotation.x = seg.angle;
  }

  // Contact shadow remains grounded beneath fighter
  const heightAboveGround = Math.max(0, rig.root.position.y);
  const shadowScale = Math.max(0.45, 1 - heightAboveGround * 0.1);
  rig.contactShadow.position.y = 0.02 - rig.root.position.y;
  rig.contactShadow.scale.set(shadowScale, shadowScale, 1);
  const smat = rig.contactShadow.material as THREE.MeshBasicMaterial;
  smat.opacity = Math.max(0.14, 0.66 - heightAboveGround * 0.09);

  // Hit flash & awakened armor sheen
  for (let i = 0; i < rig.hitFlashMaterials.length; i++) {
    const m = rig.hitFlashMaterials[i];
    if (p.hitFlash > 0.02) {
      m.emissive.setHex(0xffffff);
      m.emissiveIntensity = p.hitFlash * 1.1;
    } else if (isThor && p.awakened) {
      m.emissive.setHex(0x0284c7);
      m.emissiveIntensity = 0.18 + Math.sin(elapsed * 14) * 0.09;
    } else {
      m.emissive.setHex(rig.baseEmissiveColors[i]);
      m.emissiveIntensity = rig.baseEmissiveIntensities[i];
    }
  }

  if (isThor) {
    if (rig.axeGroup) rig.axeGroup.visible = p.axeHeld;
    const energized = p.awakened || (state === 'attack' && (moveId === 'lightning_strike' || moveId === 'ultimate_thor' || moveId === 'thunder_slam'));
    if (rig.thorAura && rig.thorArcLines) {
      rig.thorAura.visible = true;
      for (let i = 0; i < rig.thorArcLines.length; i++) {
        const line = rig.thorArcLines[i];
        const attr = line.geometry.attributes.position as THREE.BufferAttribute;
        const speed = energized ? 6.5 : 3.2;
        const angleBase = elapsed * speed + i * (Math.PI * 0.5);
        for (let s = 0; s < attr.count; s++) {
          const t = s / (attr.count - 1);
          if (i < 2) {
            // Subtle crown/helmet lightning framing Thor's head
            const r = 0.22 + (energized ? 0.12 : 0.06) + Math.sin(t * Math.PI) * 0.08 + (Math.random() - 0.5) * 0.05;
            const a = angleBase + t * 2.2;
            attr.setXYZ(s, Math.cos(a) * r, 1.78 + t * 0.44 + (Math.random() - 0.5) * 0.05, Math.sin(a) * r);
          } else {
            // Golden lightning crackling along Thor's free arm & torso
            const r = (energized ? 0.36 : 0.24) + Math.sin(t * Math.PI) * 0.14 + (Math.random() - 0.5) * 0.08;
            const a = angleBase * 0.9 + t * 1.9 + (i === 2 ? -1.4 : 0.6);
            attr.setXYZ(s, Math.cos(a) * r, (energized ? 0.45 : 0.86) + t * (energized ? 1.4 : 0.72) + (Math.random() - 0.5) * 0.07, Math.sin(a) * r + (i === 2 ? -0.34 : 0.22));
          }
        }
        attr.needsUpdate = true;
      }
    }
    if (rig.thorEyeMeshes) {
      for (const eye of rig.thorEyeMeshes) {
        eye.visible = true;
      }
    }
    if (rig.thorRuneMat) {
      rig.thorRuneMat.color.setHex(energized ? 0x9aa2ad : 0x454b54);
    }
  } else {
    if (rig.doomShield) {
      rig.doomShield.visible = p.shieldActive;
      rig.doomShield.rotation.y += dt * 0.7;
      rig.doomShield.rotation.x += dt * 0.32;
    }
    if (rig.doomAbsorbRing) {
      rig.doomAbsorbRing.visible = p.absorbActive;
      rig.doomAbsorbRing.rotation.z += dt * 5.2;
      rig.doomAbsorbRing.scale.setScalar(1 + Math.sin(elapsed * 15) * 0.12);
    }
    if (rig.doomPalmGlows) {
      const glowOn =
        state === 'attack' &&
        (moveId === 'doom_blast' ||
          moveId === 'doom_barrage' ||
          moveId === 'doom_energy_strike' ||
          moveId === 'doom_levitate' ||
          moveId === 'doom_trap' ||
          moveId === 'ultimate_doom');
      for (const g of rig.doomPalmGlows) {
        g.visible = glowOn || p.absorbActive;
        g.scale.setScalar(glowOn ? 1.0 + Math.sin(elapsed * 22) * 0.28 : 0.8);
      }
    }
    if (rig.doomChargeOrb) {
      rig.doomChargeOrb.visible = p.chargingUltimate;
      if (p.chargingUltimate) {
        const s = 0.55 + p.ultimateCharge * 2.1 + Math.sin(elapsed * 26) * 0.12;
        rig.doomChargeOrb.scale.setScalar(s);
        rig.doomChargeOrb.rotation.y += dt * 4.5;
        rig.doomChargeOrb.rotation.x += dt * 3.1;
      }
    }
    if (rig.doomEyes) {
      const intense = p.chargingUltimate || p.absorbActive || (moveProgress > 0.1 && state === 'attack');
      for (const eye of rig.doomEyes) {
        (eye.material as THREE.MeshBasicMaterial).color.setHex(intense ? 0x6ee7b7 : 0x261a16);
      }
    }
  }
}
