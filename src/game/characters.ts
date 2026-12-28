import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ProceduralTextureSet } from './textures';

export interface CapeSegment {
  pivot: THREE.Group;
  angle: number;
  vel: number;
}

export interface FighterRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  chest: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightHandSocket: THREE.Group;
  leftHandSocket: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  capeSegments: CapeSegment[];
  contactShadow: THREE.Mesh;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  baseEmissiveColors: number[];
  baseEmissiveIntensities: number[];
  axeGroup?: THREE.Group;
  thorEyeMeshes?: THREE.Mesh[];
  thorAura?: THREE.Group;
  thorArcLines?: THREE.Line[];
  thorRuneMat?: THREE.MeshBasicMaterial;
  doomShield?: THREE.Mesh;
  doomAbsorbRing?: THREE.Group;
  doomPalmGlows?: THREE.Mesh[];
  doomEyes?: THREE.Mesh[];
  doomChargeOrb?: THREE.Mesh;
  customModelContainer?: THREE.Group;
  customMixer?: THREE.AnimationMixer;
  customActions?: Record<string, THREE.AnimationAction>;
  activeCustomAction?: THREE.AnimationAction | null;
  customRightHandBone?: THREE.Object3D | null;
  dispose: () => void;
}

export type AnimationIntent =
  | 'idle'
  | 'breath'
  | 'walk_forward'
  | 'walk_back'
  | 'run'
  | 'turn'
  | 'punch_left'
  | 'punch_right'
  | 'uppercut'
  | 'kick'
  | 'heavy_slash'
  | 'block'
  | 'parry'
  | 'dodge'
  | 'jump'
  | 'land'
  | 'air_attack'
  | 'axe_throw'
  | 'axe_recall'
  | 'lightning'
  | 'magic_cast'
  | 'hit_light'
  | 'hit_heavy'
  | 'knockback'
  | 'knockdown'
  | 'recovery'
  | 'victory'
  | 'defeat';

export const REQUIRED_FIGHTER_CLIPS: { intent: AnimationIntent; label: string; aliases: string[] }[] = [
  { intent: 'idle', label: 'Combat Idle', aliases: ['idle', 'combat_idle', 'stand', 'breath'] },
  { intent: 'breath', label: 'Breathing', aliases: ['breath', 'breathing', 'idle'] },
  { intent: 'walk_forward', label: 'Walk Forward', aliases: ['walk_forward', 'walk_fwd', 'walk', 'move'] },
  { intent: 'walk_back', label: 'Walk Backward', aliases: ['walk_back', 'walk_bwd', 'retreat', 'walk'] },
  { intent: 'run', label: 'Run / Sprint', aliases: ['run', 'sprint', 'jog', 'walk'] },
  { intent: 'turn', label: 'Turn', aliases: ['turn', 'pivot', 'idle'] },
  { intent: 'punch_left', label: 'Left Punch', aliases: ['punch_left', 'jab', 'light_1', 'attack'] },
  { intent: 'punch_right', label: 'Right Punch', aliases: ['punch_right', 'cross', 'light_2', 'attack'] },
  { intent: 'uppercut', label: 'Uppercut', aliases: ['uppercut', 'rising', 'heavy', 'attack'] },
  { intent: 'kick', label: 'Kick', aliases: ['kick', 'light_3', 'roundhouse', 'attack'] },
  { intent: 'heavy_slash', label: 'Heavy Weapon Swing', aliases: ['heavy_slash', 'heavy', 'slash', 'smash', 'cleave'] },
  { intent: 'block', label: 'Block / Guard', aliases: ['block', 'guard', 'defend'] },
  { intent: 'parry', label: 'Parry', aliases: ['parry', 'deflect', 'block'] },
  { intent: 'dodge', label: 'Dodge / Evade', aliases: ['dodge', 'roll', 'evade', 'dash'] },
  { intent: 'jump', label: 'Jump', aliases: ['jump', 'leap', 'air'] },
  { intent: 'land', label: 'Landing', aliases: ['land', 'landing', 'idle'] },
  { intent: 'air_attack', label: 'Aerial Attack', aliases: ['air_attack', 'jump_attack', 'slam', 'attack'] },
  { intent: 'axe_throw', label: 'Weapon Throw', aliases: ['axe_throw', 'throw', 'hurl', 'attack'] },
  { intent: 'axe_recall', label: 'Weapon Recall', aliases: ['axe_recall', 'recall', 'catch', 'idle'] },
  { intent: 'lightning', label: 'Lightning Activation', aliases: ['lightning', 'awaken', 'cast', 'taunt'] },
  { intent: 'magic_cast', label: 'Magical Attack', aliases: ['magic_cast', 'blast', 'spell', 'cast', 'attack'] },
  { intent: 'hit_light', label: 'Light Hit Reaction', aliases: ['hit_light', 'hit', 'hurt', 'damage', 'impact'] },
  { intent: 'hit_heavy', label: 'Heavy Hit Reaction', aliases: ['hit_heavy', 'stagger', 'hit', 'hurt'] },
  { intent: 'knockback', label: 'Knockback', aliases: ['knockback', 'pushback', 'hit_heavy', 'hit'] },
  { intent: 'knockdown', label: 'Knockdown', aliases: ['knockdown', 'fall', 'down', 'death'] },
  { intent: 'recovery', label: 'Get-Up Recovery', aliases: ['recovery', 'getup', 'stand_up', 'wakeup', 'idle'] },
  { intent: 'victory', label: 'Victory', aliases: ['victory', 'win', 'cheer', 'celebrate'] },
  { intent: 'defeat', label: 'Defeat / KO', aliases: ['defeat', 'death', 'ko', 'die', 'knockdown'] },
];

const INTENT_ALIAS_MAP = new Map<AnimationIntent, string[]>(
  REQUIRED_FIGHTER_CLIPS.map((c) => [c.intent, c.aliases])
);

/**
 * Pure clip retargeting resolver that maps fighting-game animation intents
 * onto whatever skeletal clip names a supplied GLB/glTF rig exposes.
 */
export function resolveAnimationClipName(
  availableClipKeys: string[],
  intent: AnimationIntent
): string | null {
  if (availableClipKeys.length === 0) return null;
  const aliases = INTENT_ALIAS_MAP.get(intent) ?? [intent];
  const lowerKeys = availableClipKeys.map((k) => k.toLowerCase());
  for (const alias of aliases) {
    const exactIdx = lowerKeys.indexOf(alias);
    if (exactIdx !== -1) return availableClipKeys[exactIdx];
    const subIdx = lowerKeys.findIndex((k) => k.includes(alias));
    if (subIdx !== -1) return availableClipKeys[subIdx];
  }
  return null;
}

/**
 * Strips horizontal root-motion translation from hips/root tracks so imported
 * animations stay locked to the fighter's authoritative physics capsule.
 */
function stripHorizontalRootMotion(clip: THREE.AnimationClip): THREE.AnimationClip {
  const tracks = clip.tracks.map((track) => {
    if (
      track.name.endsWith('.position') &&
      /(hips|root|pelvis|mixamorig:?hips)/i.test(track.name) &&
      track.values.length >= 3
    ) {
      const cloned = track.clone();
      const baseX = cloned.values[0];
      const baseZ = cloned.values[2];
      for (let i = 0; i < cloned.values.length; i += 3) {
        cloned.values[i] = baseX;
        cloned.values[i + 2] = baseZ;
      }
      return cloned;
    }
    return track;
  });
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

const TRANSPARENT_PNG_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

const NORMAL_FALLBACK_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function normalizeAssetPath(raw: string): string {
  let clean = raw;
  try {
    clean = decodeURIComponent(raw);
  } catch {
    // keep raw path if not valid percent-encoding
  }
  return clean
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/^\/+/, '')
    .split('?')[0]
    .split('#')[0]
    .trim()
    .toLowerCase();
}

/**
 * Pure lookup builder mapping relative glTF sidecar paths (e.g. `textures/foo.png`,
 * `model_dir/textures/foo.png`, `foo.png`) to object URLs or strings.
 */
export function buildGLTFResourceMap(
  entries: { path: string; url: string }[]
): Map<string, string> {
  const map = new Map<string, string>();
  for (const entry of entries) {
    const norm = normalizeAssetPath(entry.path);
    if (!norm) continue;
    map.set(norm, entry.url);
    const parts = norm.split('/').filter(Boolean);
    for (let i = 1; i < parts.length; i++) {
      const suffix = parts.slice(i).join('/');
      if (!map.has(suffix)) map.set(suffix, entry.url);
    }
  }
  return map;
}

/**
 * Resolves a texture/buffer URI requested by Three.js GLTFLoader against
 * user-selected local sidecar files.
 */
export function resolveGLTFResourceUrl(
  requestedUrl: string,
  resourceMap: Map<string, string>
): string | null {
  if (!requestedUrl) return null;
  if (/^data:/i.test(requestedUrl)) return requestedUrl;

  // Strip browser base/blob prefix that LoadingManager may prepend to relative URIs
  const stripped = requestedUrl
    .replace(/^blob:https?:\/\/[^/]+\//i, '')
    .replace(/^https?:\/\/[^/]+\//i, '');
  const norm = normalizeAssetPath(stripped);
  if (resourceMap.has(norm)) return resourceMap.get(norm)!;

  const baseName = norm.split('/').pop() ?? '';
  if (baseName && resourceMap.has(baseName)) return resourceMap.get(baseName)!;

  return null;
}

export interface LoadFighterGLBResult {
  ok: boolean;
  clipNames: string[];
  matchedIntents: number;
  missingTextures: string[];
}

/**
 * Optional local GLB/glTF replacement pipeline with skeletal AnimationMixer,
 * sidecar texture/buffer resolution, PBR texture tuning, root-motion stabilization,
 * and hand-socket lookup. Never fabricates external URLs.
 */
export async function loadOptionalFighterGLB(
  rig: FighterRig,
  input: string | File | File[],
  maxAnisotropy = 4
): Promise<LoadFighterGLBResult> {
  const createdUrls: string[] = [];
  const missingTextures: string[] = [];
  const missingSet = new Set<string>();
  const resourceMap = new Map<string, string>();
  let mainUrl: string;

  try {
    if (typeof input === 'string') {
      mainUrl = input;
    } else {
      const files = Array.isArray(input) ? input : [input];
      if (files.length === 0) {
        return { ok: false, clipNames: [], matchedIntents: 0, missingTextures: [] };
      }
      const modelFile =
        files.find((f) => /\.(glb|gltf)$/i.test(f.name)) ?? files[0];

      const entries: { path: string; url: string }[] = [];
      for (const f of files) {
        const url = URL.createObjectURL(f);
        createdUrls.push(url);
        const rel =
          (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
        entries.push({ path: rel, url });
        if (f === modelFile) mainUrl = url;
      }
      const built = buildGLTFResourceMap(entries);
      for (const [k, v] of built) resourceMap.set(k, v);
      mainUrl = mainUrl!;
    }

    const manager = new THREE.LoadingManager();
    manager.setURLModifier((url) => {
      if (url === mainUrl || url.startsWith('data:')) return url;

      const resolved = resolveGLTFResourceUrl(url, resourceMap);
      if (resolved) return resolved;

      // Strip browser/blob origin prefix to inspect the requested relative asset path
      const label = url
        .replace(/^blob:https?:\/\/[^/]+\//i, '')
        .replace(/^https?:\/\/[^/]+\//i, '')
        .replace(/^\.\//, '');
      const key = label.toLowerCase();
      const isExternalAsset = /\.(png|jpe?g|webp|tga|bmp|ktx2|bin)(\?|#|$)/i.test(key);

      // Leave internal GLB-decoded blob URLs (UUIDs without file extensions) untouched
      if (url.startsWith('blob:') && !isExternalAsset) {
        return url;
      }

      if (!missingSet.has(key) && isExternalAsset) {
        missingSet.add(key);
        missingTextures.push(label);
      }

      if (/\.bin(\?|#|$)/i.test(key)) {
        return url;
      }
      if (/normal/i.test(key)) {
        return NORMAL_FALLBACK_DATA_URI;
      }
      return TRANSPARENT_PNG_DATA_URI;
    });

    const loader = new GLTFLoader(manager);
    const gltf = await loader.loadAsync(mainUrl);
    if (!rig.customModelContainer) {
      rig.customModelContainer = new THREE.Group();
      rig.root.add(rig.customModelContainer);
    }
    rig.customModelContainer.clear();

    // Auto-normalize fighter height to ~2.18 world units so combat hitboxes match seamlessly
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const size = new THREE.Vector3();
    box.getSize(size);
    if (size.y > 0.05) {
      const scale = 2.18 / size.y;
      gltf.scene.scale.setScalar(scale);
      gltf.scene.position.y = -box.min.y * scale;
    }

    let rightHandBone: THREE.Object3D | null = null;
    gltf.scene.traverse((obj) => {
      if (!rightHandBone && /(righthand|hand_r|r_hand|mixamorig:?righthand)/i.test(obj.name)) {
        rightHandBone = obj;
      }
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          const std = mat as THREE.MeshStandardMaterial;
          if (!std || !std.isMeshStandardMaterial) continue;
          if (std.map) std.map.anisotropy = maxAnisotropy;
          if (std.normalMap) std.normalMap.anisotropy = maxAnisotropy;
          if (std.roughnessMap) std.roughnessMap.anisotropy = maxAnisotropy;
          if (std.metalnessMap) std.metalnessMap.anisotropy = maxAnisotropy;
          std.envMapIntensity = 1.05;
        }
      }
    });
    rig.customRightHandBone = rightHandBone;
    rig.customModelContainer.add(gltf.scene);

    // Bind skeletal animations with horizontal root-motion locked
    if (rig.customMixer) {
      rig.customMixer.stopAllAction();
      rig.customMixer = undefined;
    }
    rig.customActions = {};
    rig.activeCustomAction = null;
    const clipNames: string[] = [];
    if (gltf.animations && gltf.animations.length > 0) {
      const mixer = new THREE.AnimationMixer(gltf.scene);
      rig.customMixer = mixer;
      for (const rawClip of gltf.animations) {
        const stabilized = stripHorizontalRootMotion(rawClip);
        const key = rawClip.name.toLowerCase();
        clipNames.push(rawClip.name);
        rig.customActions[key] = mixer.clipAction(stabilized);
      }
      const idleKey = resolveAnimationClipName(Object.keys(rig.customActions), 'idle');
      const idleClip =
        (idleKey ? rig.customActions[idleKey] : Object.values(rig.customActions)[0]) ?? null;
      if (idleClip) {
        idleClip.play();
        rig.activeCustomAction = idleClip;
      }
    }

    const keys = Object.keys(rig.customActions);
    const matchedIntents = REQUIRED_FIGHTER_CLIPS.filter(
      (spec) => resolveAnimationClipName(keys, spec.intent) !== null
    ).length;

    // Hide procedural body while keeping root positioning, facing & contact shadow active
    rig.hips.visible = false;
    return { ok: true, clipNames, matchedIntents, missingTextures };
  } catch {
    return { ok: false, clipNames: [], matchedIntents: 0, missingTextures };
  } finally {
    // Textures and buffers are already decoded into GPU/memory; revoke temporary object URLs
    if (createdUrls.length > 0) {
      window.setTimeout(() => {
        for (const u of createdUrls) URL.revokeObjectURL(u);
      }, 2000);
    }
  }
}

export function unloadCustomFighterGLB(rig: FighterRig): void {
  if (rig.customMixer) {
    rig.customMixer.stopAllAction();
    rig.customMixer = undefined;
  }
  if (rig.customModelContainer) {
    rig.customModelContainer.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry?.dispose?.();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) m?.dispose?.();
      }
    });
    rig.customModelContainer.clear();
  }
  rig.customActions = undefined;
  rig.activeCustomAction = null;
  rig.customRightHandBone = null;
  rig.hips.visible = true;
}

export function playCustomFighterClip(
  rig: FighterRig,
  intent: AnimationIntent,
  loop = true,
  fadeSec = 0.12
): void {
  if (!rig.customMixer || !rig.customActions) return;
  const keys = Object.keys(rig.customActions);
  if (keys.length === 0) return;
  const matchedKey = resolveAnimationClipName(keys, intent);
  const match = matchedKey ? rig.customActions[matchedKey] : null;
  if (!match || match === rig.activeCustomAction) return;
  match.reset();
  match.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
  match.clampWhenFinished = !loop;
  match.fadeIn(fadeSec).play();
  rig.activeCustomAction?.fadeOut(fadeSec);
  rig.activeCustomAction = match;
}

function makeBeveledAxeBlade(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.08, -0.17);
  shape.lineTo(0.24, -0.24);
  shape.lineTo(0.54, -0.45);
  shape.lineTo(0.68, -0.16);
  shape.lineTo(0.7, 0.14);
  shape.lineTo(0.58, 0.36);
  shape.lineTo(0.42, 0.45);
  shape.lineTo(0.18, 0.24);
  shape.lineTo(-0.08, 0.16);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.085,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.022,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

function makeSculptedLimb(topR: number, midR: number, botR: number, len: number, radialSegs = 14): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(Math.max(0.015, botR * 0.72), -len),
    new THREE.Vector2(botR, -len * 0.88),
    new THREE.Vector2(midR, -len * 0.45),
    new THREE.Vector2(topR, -len * 0.12),
    new THREE.Vector2(topR * 0.82, 0),
  ];
  return new THREE.LatheGeometry(pts, radialSegs);
}

function makeSculptedTorso(waistW: number, chestW: number, shoulderW: number, height: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(waistW * 0.82, 0),
    new THREE.Vector2(waistW, height * 0.18),
    new THREE.Vector2(chestW * 0.94, height * 0.48),
    new THREE.Vector2(chestW, height * 0.72),
    new THREE.Vector2(shoulderW, height * 0.9),
    new THREE.Vector2(shoulderW * 0.56, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  // Broaden laterally (Z axis = left/right shoulders in +X facing rig)
  geo.scale(0.74, 1, 1.18);
  return geo;
}

export function createStormbreakerMesh(
  track: <T extends { dispose: () => void }>(item: T) => T
): THREE.Group {
  const axe = new THREE.Group();

  // Twisted organic dark-walnut Groot-wood shaft with wrapped bark vine
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.62, 0),
    new THREE.Vector3(0.028, -0.22, 0.016),
    new THREE.Vector3(-0.022, 0.18, -0.018),
    new THREE.Vector3(0.008, 0.62, 0),
  ]);
  const handleGeo = track(new THREE.TubeGeometry(handleCurve, 22, 0.04, 12, false));
  const handleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3f2a1a,
      roughness: 0.92,
      metalness: 0.04,
    })
  );
  const handle = new THREE.Mesh(handleGeo, handleMat);
  handle.castShadow = true;
  axe.add(handle);

  // Secondary intertwined bark tendrils wrapping tightly around the forged head
  const vineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.042, 0.02, 0.028),
    new THREE.Vector3(0.046, 0.22, -0.028),
    new THREE.Vector3(-0.036, 0.42, -0.024),
    new THREE.Vector3(0.06, 0.58, 0.025),
    new THREE.Vector3(-0.02, 0.66, -0.02),
  ]);
  const vine = new THREE.Mesh(
    track(new THREE.TubeGeometry(vineCurve, 18, 0.021, 8, false)),
    handleMat
  );
  axe.add(vine);

  // Brushed dark gunmetal Uru forged steel (matches film-accurate reference silhouette)
  const uruDarkMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x2c323a,
      roughness: 0.44,
      metalness: 0.88,
      clearcoat: 0.08,
      clearcoatRoughness: 0.5,
    })
  );
  const uruEdgeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x565e68,
      roughness: 0.34,
      metalness: 0.92,
      clearcoat: 0.14,
      clearcoatRoughness: 0.38,
    })
  );

  // Forged central collar clamping around wood shaft
  const collar = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.2, 0.145)), uruDarkMat);
  collar.position.set(0.01, 0.56, 0);
  collar.castShadow = true;
  axe.add(collar);

  // Chunky rectangular beveled rear hammer poll (matches reference hammerhead)
  const hammerPoll = new THREE.Mesh(track(new THREE.BoxGeometry(0.25, 0.31, 0.21)), uruDarkMat);
  hammerPoll.position.set(-0.22, 0.56, 0);
  hammerPoll.castShadow = true;
  axe.add(hammerPoll);

  const pollBevel = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.25, 0.17)), uruEdgeMat);
  pollBevel.position.set(-0.36, 0.56, 0);
  axe.add(pollBevel);

  // Broad dark-gunmetal beveled axe blade
  const bladeGeo = track(makeBeveledAxeBlade());
  const blade = new THREE.Mesh(bladeGeo, uruDarkMat);
  blade.scale.set(0.95, 0.92, 0.92);
  blade.position.set(0.32, 0.56, 0);
  blade.castShadow = true;
  axe.add(blade);

  // Subtle honed metallic cutting bevel (no neon white octagon)
  const edgeGlowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.54, 0.18, 0),
    new THREE.Vector3(0.64, 0.44, 0),
    new THREE.Vector3(0.62, 0.72, 0),
    new THREE.Vector3(0.52, 0.92, 0),
  ]);
  const edgeBevel = new THREE.Mesh(
    track(new THREE.TubeGeometry(edgeGlowCurve, 12, 0.016, 6, false)),
    uruEdgeMat
  );
  axe.add(edgeBevel);

  return axe;
}

function buildDrapedCape(
  colorHex: number,
  widthTop: number,
  widthBottom: number,
  segmentLength: number,
  segments: number,
  fabricNormal: THREE.CanvasTexture,
  track: <T extends { dispose: () => void }>(item: T) => T
): { root: THREE.Group; list: CapeSegment[] } {
  const capeRoot = new THREE.Group();
  const list: CapeSegment[] = [];
  const mat = track(
    new THREE.MeshPhysicalMaterial({
      color: colorHex,
      roughness: 0.88,
      metalness: 0.02,
      sheen: 0.55,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(colorHex).offsetHSL(0, 0.1, 0.2),
      normalMap: fabricNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      side: THREE.DoubleSide,
    })
  );

  let parent: THREE.Object3D = capeRoot;
  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const w0 = THREE.MathUtils.lerp(widthTop, widthBottom, t0);
    const w1 = THREE.MathUtils.lerp(widthTop, widthBottom, t1);

    const pivot = new THREE.Group();
    if (i > 0) pivot.position.set(0, -segmentLength, 0);

    // Curved cloth cross-section plane so capes have natural vertical folds
    const segGeo = track(new THREE.PlaneGeometry(1, segmentLength * 1.12, 8, 2));
    const pos = segGeo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const px = pos.getX(v); // -0.5..0.5
      const py = pos.getY(v); // -len/2..len/2
      const rowT = 0.5 - py / (segmentLength * 1.12); // 0 top -> 1 bottom
      const widthHere = THREE.MathUtils.lerp(w0, w1, rowT);
      const fold = Math.sin((px + 0.5) * Math.PI * 5) * 0.028 * (0.4 + t0 * 0.8);
      const arch = -Math.pow(px * 2, 2) * 0.045;
      pos.setXYZ(v, px * widthHere, py - segmentLength * 0.54, fold + arch);
    }
    segGeo.computeVertexNormals();

    const mesh = new THREE.Mesh(segGeo, mat);
    mesh.castShadow = i < 4;
    mesh.receiveShadow = true;
    pivot.add(mesh);

    parent.add(pivot);
    list.push({ pivot, angle: 0.14 + i * 0.035, vel: 0 });
    parent = pivot;
  }

  return { root: capeRoot, list };
}

export function createThorRig(textures: ProceduralTextureSet): FighterRig {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const regMat = (params: THREE.MeshPhysicalMaterialParameters) => {
    const m = track(new THREE.MeshPhysicalMaterial({ flatShading: false, ...params }));
    hitFlashMaterials.push(m);
    return m;
  };

  // Reference-matched matte charcoal vest & ribbed tactical leather materials
  const vestMat = regMat({
    color: 0x202226,
    map: textures.armorPlateMap,
    normalMap: textures.armorPlateNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.76,
    metalness: 0.22,
  });
  const vestTrimMat = regMat({
    color: 0x16181c,
    roughness: 0.68,
    metalness: 0.3,
  });
  const armorSilverMat = regMat({
    color: 0x6f7680,
    normalMap: textures.armorPlateNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.34,
    metalness: 0.88,
    clearcoat: 0.25,
  });
  const pantsMat = regMat({
    color: 0x1b1d21,
    normalMap: textures.fabricNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.88,
    metalness: 0.05,
  });
  const leatherBracerMat = regMat({
    color: 0x251a14,
    normalMap: textures.fabricNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.84,
    metalness: 0.06,
  });
  const bootMat = regMat({
    color: 0x191513,
    roughness: 0.82,
    metalness: 0.08,
  });
  const skinMat = regMat({
    color: 0xc28a68,
    roughness: 0.64,
    metalness: 0.01,
    sheen: 0.16,
    sheenColor: new THREE.Color(0xf0c9ad),
  });
  const hairMat = regMat({
    color: 0x9c7b40,
    roughness: 0.82,
    metalness: 0.02,
  });
  const beardMat = regMat({
    color: 0x76572b,
    roughness: 0.86,
    metalness: 0.02,
  });

  // Golden-yellow winged energy helmet + crackling lightning matching reference image
  const energyHelmMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf4ef59,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const energyHelmEdgeMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfff59d,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const eyeMat = track(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  const irisMat = track(new THREE.MeshStandardMaterial({ color: 0x2d5b88, roughness: 0.18, metalness: 0.08 }));
  // Metallic gunmetal rune-disc core (no cyan glow on chest)
  const thorRuneMat = track(new THREE.MeshBasicMaterial({ color: 0x454b54 }));

  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.set(0, 0.98, 0);
  root.add(hips);

  // Pelvis & wide tactical leather belt with lower disc plates
  const pelvis = new THREE.Mesh(track(new THREE.CylinderGeometry(0.245, 0.215, 0.26, 16)), pantsMat);
  pelvis.scale.set(0.82, 1, 1.15);
  pelvis.castShadow = true;
  hips.add(pelvis);

  const belt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.26, 0.252, 0.11, 16)), vestTrimMat);
  belt.scale.set(0.84, 1, 1.18);
  belt.position.y = 0.09;
  hips.add(belt);

  // Center belt buckle seam + two small lower belt discs (matches reference)
  const buckle = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.1, 0.12)), vestMat);
  buckle.position.set(0.205, 0.09, 0);
  hips.add(buckle);

  for (const dz of [-0.145, 0.145]) {
    const waistDisc = new THREE.Mesh(track(new THREE.CylinderGeometry(0.044, 0.048, 0.028, 16)), armorSilverMat);
    waistDisc.rotation.z = Math.PI / 2;
    waistDisc.position.set(0.205, 0.1, dz);
    hips.add(waistDisc);

    const inner = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.032, 12)), vestTrimMat);
    inner.rotation.z = Math.PI / 2;
    inner.position.set(0.209, 0.1, dz);
    hips.add(inner);
  }

  // Muscular V-taper sleeveless tactical vest torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.12, 0);
  hips.add(torso);

  const waist = new THREE.Mesh(track(makeSculptedTorso(0.215, 0.255, 0.285, 0.33)), vestMat);
  waist.castShadow = true;
  torso.add(waist);

  const chest = new THREE.Group();
  chest.position.set(0, 0.25, 0);
  torso.add(chest);

  const chestCore = new THREE.Mesh(track(makeSculptedTorso(0.23, 0.315, 0.335, 0.51)), vestMat);
  chestCore.castShadow = true;
  chest.add(chestCore);

  // Raised stand-up vest collar (iconic Infinity War vest detail)
  const collarRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145, 0.165, 0.11, 16, 1, true)), vestTrimMat);
  collarRing.position.set(0, 0.52, 0);
  chest.add(collarRing);

  // Structured angled sternum strip & pectoral seam panels
  const sternum = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.48, 0.05)), vestTrimMat);
  sternum.position.set(0.228, 0.26, 0);
  chest.add(sternum);

  for (const side of [-1, 1]) {
    const pec = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.17, 0.22)), vestMat);
    pec.position.set(0.16, 0.34, side * 0.13);
    pec.rotation.y = side * -0.18;
    pec.rotation.z = 0.08;
    pec.castShadow = true;
    chest.add(pec);
  }

  // 4 sculpted metallic silver chest/rib discs (plus 2 waist discs on belt = 6 total)
  const discSpecs: [number, number, number][] = [
    [0.4, 0.068, 0.17],   // Upper chest cape-clasp discs (larger)
    [0.14, 0.054, 0.155], // Mid-rib discs (medium)
  ];
  for (const [dy, radius, dzAbs] of discSpecs) {
    for (const side of [-1, 1]) {
      const disc = new THREE.Mesh(
        track(new THREE.CylinderGeometry(radius, radius * 1.08, 0.032, 18)),
        armorSilverMat
      );
      disc.rotation.z = Math.PI / 2;
      disc.position.set(0.232, dy, side * dzAbs);
      chest.add(disc);

      const core = new THREE.Mesh(
        track(new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, 0.038, 12)),
        thorRuneMat
      );
      core.rotation.z = Math.PI / 2;
      core.position.set(0.236, dy, side * dzAbs);
      chest.add(core);
    }
  }

  // Detailed Sculpted Head + Jaw + Brow + Beard + Swept Blonde Hair + Golden Winged Energy Helmet
  const head = new THREE.Group();
  head.position.set(0.015, 0.54, 0);
  chest.add(head);

  const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.078, 0.098, 0.14, 14)), skinMat);
  neck.position.y = 0.025;
  head.add(neck);

  // Cranium + defined cheekbones & square heroic jaw
  const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.138, 20, 18)), skinMat);
  skull.scale.set(1.02, 1.18, 0.9);
  skull.position.set(0, 0.195, 0);
  skull.castShadow = true;
  head.add(skull);

  const jaw = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.11, 0.165)), skinMat);
  jaw.position.set(0.042, 0.115, 0);
  head.add(jaw);

  // Sculpted nose bridge
  const nose = new THREE.Mesh(track(new THREE.ConeGeometry(0.022, 0.068, 6)), skinMat);
  nose.rotation.z = -Math.PI / 2 + 0.15;
  nose.position.set(0.148, 0.19, 0);
  head.add(nose);

  // Cropped full rugged beard & mustache contour
  const beard = new THREE.Mesh(track(new THREE.BoxGeometry(0.125, 0.095, 0.172)), beardMat);
  beard.position.set(0.056, 0.095, 0);
  head.add(beard);

  const chinBeard = new THREE.Mesh(track(new THREE.SphereGeometry(0.072, 12, 10)), beardMat);
  chinBeard.scale.set(1.05, 0.78, 1.12);
  chinBeard.position.set(0.09, 0.078, 0);
  head.add(chinBeard);

  const mustache = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.022, 0.105, 8)), beardMat);
  mustache.rotation.x = Math.PI / 2;
  mustache.position.set(0.128, 0.14, 0);
  head.add(mustache);

  // Swept-up textured golden-blonde short hair
  const hairCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.144, 16, 14)), hairMat);
  hairCap.scale.set(1.04, 0.82, 0.96);
  hairCap.position.set(-0.022, 0.268, 0);
  head.add(hairCap);
  for (let i = -2; i <= 2; i++) {
    const lock = new THREE.Mesh(track(new THREE.ConeGeometry(0.038, 0.135, 7)), hairMat);
    lock.position.set(0.015 + Math.abs(i) * -0.01, 0.34, i * 0.038);
    lock.rotation.z = 0.65 + Math.abs(i) * 0.08;
    lock.rotation.x = i * 0.09;
    head.add(lock);
  }

  // Natural eyes + golden lightning glow overlay
  const thorEyeMeshes: THREE.Mesh[] = [];
  for (const ez of [-0.048, 0.048]) {
    const sclera = new THREE.Mesh(track(new THREE.SphereGeometry(0.018, 10, 8)), irisMat);
    sclera.position.set(0.124, 0.214, ez);
    head.add(sclera);

    const glow = new THREE.Mesh(track(new THREE.SphereGeometry(0.021, 10, 8)), eyeMat);
    glow.position.set(0.127, 0.214, ez);
    glow.visible = true;
    head.add(glow);
    thorEyeMeshes.push(glow);

    const brow = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.019, 0.052)), beardMat);
    brow.position.set(0.124, 0.242, ez);
    brow.rotation.x = ez > 0 ? 0.16 : -0.16;
    head.add(brow);
  }

  // Translucent golden-yellow winged energy helmet framing cheeks, brow & crown (matches reference)
  const energyHelmGroup = new THREE.Group();
  const helmCrown = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.15, 0.012, 6, 18, Math.PI * 1.1)),
    energyHelmEdgeMat
  );
  helmCrown.position.set(0.035, 0.255, 0);
  helmCrown.rotation.y = Math.PI / 2;
  helmCrown.rotation.z = -0.05;
  energyHelmGroup.add(helmCrown);

  for (const side of [-1, 1]) {
    // Cheek guard framing the face
    const cheekCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.095, 0.06, side * 0.11),
      new THREE.Vector3(0.085, 0.18, side * 0.155),
      new THREE.Vector3(0.065, 0.31, side * 0.165),
      new THREE.Vector3(-0.02, 0.43, side * 0.195),
    ]);
    const cheekGuard = new THREE.Mesh(
      track(new THREE.TubeGeometry(cheekCurve, 12, 0.014, 6, false)),
      energyHelmEdgeMat
    );
    energyHelmGroup.add(cheekGuard);

    // Swept translucent winged blade rising past temples
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(-0.05, 0.16);
    wingShape.lineTo(-0.18, 0.34);
    wingShape.lineTo(-0.14, 0.18);
    wingShape.lineTo(-0.24, 0.26);
    wingShape.lineTo(-0.11, 0.06);
    wingShape.closePath();

    const wingGeo = track(new THREE.ShapeGeometry(wingShape));
    const wing = new THREE.Mesh(wingGeo, energyHelmMat);
    wing.position.set(0.05, 0.16, side * 0.158);
    wing.rotation.y = side * 0.24;
    wing.rotation.x = side * -0.14;
    energyHelmGroup.add(wing);
  }
  head.add(energyHelmGroup);

  // Articulated BARE MUSCULAR ARMS (sleeveless vest!) + dark leather ribbed bracers
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(0, 0.39, side * 0.36);
    chest.add(shoulder);

    // Sculpted bare muscular deltoid & bicep
    const deltoid = new THREE.Mesh(track(new THREE.SphereGeometry(0.118, 16, 14)), skinMat);
    deltoid.scale.set(1.02, 1.08, 0.96);
    deltoid.position.set(0, -0.02, side * 0.01);
    deltoid.castShadow = true;
    shoulder.add(deltoid);

    const bicep = new THREE.Mesh(track(makeSculptedLimb(0.104, 0.116, 0.088, 0.34, 14)), skinMat);
    bicep.castShadow = true;
    shoulder.add(bicep);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.34, 0);
    shoulder.add(elbow);

    // Bare upper forearm transitioning into dark textured leather bracer gauntlet
    const upperForearm = new THREE.Mesh(track(makeSculptedLimb(0.092, 0.088, 0.078, 0.13, 14)), skinMat);
    upperForearm.castShadow = true;
    elbow.add(upperForearm);

    const bracer = new THREE.Mesh(track(makeSculptedLimb(0.086, 0.082, 0.068, 0.21, 14)), leatherBracerMat);
    bracer.position.y = -0.11;
    bracer.castShadow = true;
    elbow.add(bracer);

    // Horizontal leather straps wrapping the bracer
    for (const sy of [-0.15, -0.22, -0.29]) {
      const strap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.083, 0.022, 12)), vestTrimMat);
      strap.position.y = sy;
      elbow.add(strap);
    }

    const handSocket = new THREE.Group();
    handSocket.position.set(0, -0.34, 0);
    elbow.add(handSocket);

    // Leather knuckle wrap + bare fingers/fist tone
    const palm = new THREE.Mesh(track(new THREE.BoxGeometry(0.082, 0.078, 0.072)), leatherBracerMat);
    palm.position.y = 0.01;
    handSocket.add(palm);

    const knuckles = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.048, 0.068)), skinMat);
    knuckles.position.set(0.018, -0.028, 0);
    handSocket.add(knuckles);

    return { shoulder, elbow, handSocket };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  const axeGroup = createStormbreakerMesh(track);
  axeGroup.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
  axeGroup.position.set(0.08, -0.02, 0.03);
  rightArm.handSocket.add(axeGroup);

  // Dark matte ribbed tactical trousers + sculpted matte knee pads + tall dark leather boots
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(0, -0.08, side * 0.155);
    hips.add(hip);

    const thigh = new THREE.Mesh(track(makeSculptedLimb(0.136, 0.13, 0.096, 0.44, 14)), pantsMat);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.44, 0);
    hip.add(knee);

    // Sculpted matte dark knee pad (no shiny silver ball)
    const kneeCop = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.125, 0.12)), vestTrimMat);
    kneeCop.position.set(0.065, 0, 0);
    knee.add(kneeCop);

    // Tall matte dark-leather mid-calf boot
    const shin = new THREE.Mesh(track(makeSculptedLimb(0.106, 0.11, 0.08, 0.42, 14)), bootMat);
    shin.castShadow = true;
    knee.add(shin);

    // Subtle boot cuff + ankle strap
    const cuff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.112, 0.106, 0.045, 14)), vestTrimMat);
    cuff.position.y = -0.08;
    knee.add(cuff);

    const strap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.088, 0.086, 0.032, 12)), vestTrimMat);
    strap.position.y = -0.34;
    knee.add(strap);

    // Heavy matte boot foot & rounded toe
    const boot = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, 0.105, 0.14)), bootMat);
    boot.position.set(0.072, -0.445, 0);
    boot.castShadow = true;
    knee.add(boot);

    const toeCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.072, 10, 8)), bootMat);
    toeCap.scale.set(1.22, 0.68, 0.96);
    toeCap.position.set(0.195, -0.455, 0);
    knee.add(toeCap);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Heavy deep-crimson cloth cape draping wide behind shoulders
  const cape = buildDrapedCape(0x7c1414, 0.66, 1.02, 0.27, 6, textures.fabricNormal, track);
  cape.root.position.set(-0.2, 0.46, 0);
  cape.root.rotation.y = Math.PI / 2;
  chest.add(cape.root);

  // Golden-yellow crackling lightning arcs (matches reference energy around helmet & right arm)
  const thorAura = new THREE.Group();
  const thorArcLines: THREE.Line[] = [];
  for (let i = 0; i < 4; i++) {
    const arr = new Float32Array(7 * 3);
    const geo = track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = track(
      new THREE.LineBasicMaterial({
        color: i % 2 === 0 ? 0xfef08a : 0xfacc15,
        transparent: true,
        opacity: 0.92,
      })
    );
    const line = new THREE.Line(geo, mat);
    thorAura.add(line);
    thorArcLines.push(line);
  }
  thorAura.visible = true;
  root.add(thorAura);

  // Contact shadow disc
  const shadowGeo = track(new THREE.PlaneGeometry(1.78, 1.35));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    })
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  return {
    root,
    hips,
    torso,
    chest,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightHandSocket: rightArm.handSocket,
    leftHandSocket: leftArm.handSocket,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    capeSegments: cape.list,
    contactShadow,
    hitFlashMaterials,
    baseEmissiveColors: hitFlashMaterials.map((m) => m.emissive.getHex()),
    baseEmissiveIntensities: hitFlashMaterials.map((m) => m.emissiveIntensity),
    axeGroup,
    thorEyeMeshes,
    thorAura,
    thorArcLines,
    thorRuneMat,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

function createDoomGridTextures(
  track: <T extends { dispose: () => void }>(item: T) => T
): { gridMap: THREE.CanvasTexture; gridBump: THREE.CanvasTexture; mailMap: THREE.CanvasTexture; mailBump: THREE.CanvasTexture } {
  // 1) Embossed square-grid lamellar chestplate texture
  const gc = document.createElement('canvas');
  gc.width = 256;
  gc.height = 256;
  const gctx = gc.getContext('2d')!;
  const gbc = document.createElement('canvas');
  gbc.width = 256;
  gbc.height = 256;
  const gbctx = gbc.getContext('2d')!;

  gctx.fillStyle = '#252629';
  gctx.fillRect(0, 0, 256, 256);
  gbctx.fillStyle = '#181818';
  gbctx.fillRect(0, 0, 256, 256);

  const cols = 8;
  const rows = 8;
  const cw = 256 / cols;
  const ch = 256 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw + 3;
      const y = r * ch + 3;
      const w = cw - 6;
      const h = ch - 6;

      // Outer raised bevel plate
      const shade = 74 + ((r * 13 + c * 7) % 18);
      gctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 4})`;
      gctx.fillRect(x, y, w, h);
      gbctx.fillStyle = '#cfcfcf';
      gbctx.fillRect(x, y, w, h);

      // Subtle inner recessed frame
      gctx.strokeStyle = 'rgba(20, 22, 24, 0.72)';
      gctx.lineWidth = 2;
      gctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
      gbctx.strokeStyle = '#5a5a5a';
      gbctx.lineWidth = 2;
      gbctx.strokeRect(x + 4, y + 4, w - 8, h - 8);

      // Center metallic stud/boss
      gctx.fillStyle = 'rgba(130, 134, 140, 0.65)';
      gctx.fillRect(x + w * 0.36, y + h * 0.36, w * 0.28, h * 0.28);
      gbctx.fillStyle = '#f2f2f2';
      gbctx.fillRect(x + w * 0.36, y + h * 0.36, w * 0.28, h * 0.28);
    }
  }
  // Subtle micro-scratches across steel
  gctx.strokeStyle = 'rgba(200, 205, 212, 0.14)';
  gctx.lineWidth = 1;
  for (let i = 0; i < 65; i++) {
    const sx = (i * 47) % 256;
    const sy = (i * 83) % 256;
    gctx.beginPath();
    gctx.moveTo(sx, sy);
    gctx.lineTo(sx + ((i % 7) - 3) * 6, sy + 5);
    gctx.stroke();
  }

  const gridMap = track(new THREE.CanvasTexture(gc));
  gridMap.wrapS = THREE.RepeatWrapping;
  gridMap.wrapT = THREE.RepeatWrapping;
  gridMap.colorSpace = THREE.SRGBColorSpace;
  const gridBump = track(new THREE.CanvasTexture(gbc));
  gridBump.wrapS = THREE.RepeatWrapping;
  gridBump.wrapT = THREE.RepeatWrapping;

  // 2) Ribbed dark metallic chainmail sleeve texture
  const mc = document.createElement('canvas');
  mc.width = 128;
  mc.height = 128;
  const mctx = mc.getContext('2d')!;
  const mbc = document.createElement('canvas');
  mbc.width = 128;
  mbc.height = 128;
  const mbctx = mbc.getContext('2d')!;

  mctx.fillStyle = '#181a1c';
  mctx.fillRect(0, 0, 128, 128);
  mbctx.fillStyle = '#101010';
  mbctx.fillRect(0, 0, 128, 128);

  for (let y = 0; y < 128; y += 8) {
    mctx.fillStyle = '#2d3136';
    mctx.fillRect(0, y, 128, 5);
    mbctx.fillStyle = '#bcbcbc';
    mbctx.fillRect(0, y, 128, 5);
    for (let x = (y % 16 === 0 ? 0 : 4); x < 128; x += 8) {
      mctx.fillStyle = '#4e545c';
      mctx.fillRect(x, y + 1, 4, 3);
      mbctx.fillStyle = '#f0f0f0';
      mbctx.fillRect(x, y + 1, 4, 3);
    }
  }

  const mailMap = track(new THREE.CanvasTexture(mc));
  mailMap.wrapS = THREE.RepeatWrapping;
  mailMap.wrapT = THREE.RepeatWrapping;
  mailMap.repeat.set(2, 2);
  mailMap.colorSpace = THREE.SRGBColorSpace;
  const mailBump = track(new THREE.CanvasTexture(mbc));
  mailBump.wrapS = THREE.RepeatWrapping;
  mailBump.wrapT = THREE.RepeatWrapping;
  mailBump.repeat.set(2, 2);

  return { gridMap, gridBump, mailMap, mailBump };
}

export function createDoomRig(textures: ProceduralTextureSet): FighterRig {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const regMat = (params: THREE.MeshPhysicalMaterialParameters) => {
    const m = track(new THREE.MeshPhysicalMaterial({ flatShading: false, ...params }));
    hitFlashMaterials.push(m);
    return m;
  };

  const { gridMap, gridBump, mailMap, mailBump } = createDoomGridTextures(track);

  // Weathered brushed silver steel (mask, pauldrons, clasps, chain, gauntlets, greaves)
  const silverArmorMat = regMat({
    color: 0x7c828a,
    map: textures.armorPlateMap,
    normalMap: textures.armorPlateNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: textures.armorPlateRoughness,
    roughness: 0.36,
    metalness: 0.9,
    clearcoat: 0.24,
    clearcoatRoughness: 0.32,
  });
  const silverBrightMat = regMat({
    color: 0x9aa0a8,
    normalMap: textures.armorPlateNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.28,
    metalness: 0.94,
  });
  // Embossed lamellar chestplate & hip-plate steel
  const gridArmorMat = regMat({
    color: 0x80848a,
    map: gridMap,
    bumpMap: gridBump,
    bumpScale: 0.04,
    roughness: 0.48,
    metalness: 0.78,
  });
  // Ribbed dark chainmail sleeves
  const chainmailMat = regMat({
    color: 0x5c6066,
    map: mailMap,
    bumpMap: mailBump,
    bumpScale: 0.032,
    roughness: 0.56,
    metalness: 0.74,
  });
  // Darker gunmetal trim, articulated boot joints & gloves
  const gunmetalMat = regMat({
    color: 0x26292e,
    normalMap: textures.armorPlateNormal,
    roughness: 0.46,
    metalness: 0.82,
  });
  const gloveLeatherMat = regMat({
    color: 0x1d2023,
    normalMap: textures.fabricNormal,
    roughness: 0.86,
    metalness: 0.08,
  });
  // Muted dark forest-olive-emerald cloth matching the reference cloak & hood
  const cloakClothMat = regMat({
    color: 0x1e382b,
    normalMap: textures.fabricNormal,
    normalScale: new THREE.Vector2(0.68, 0.68),
    roughness: 0.92,
    metalness: 0.02,
    sheen: 0.42,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0x3a634f),
  });
  const trousersMat = regMat({
    color: 0x1f2825,
    normalMap: textures.fabricNormal,
    normalScale: new THREE.Vector2(0.58, 0.58),
    roughness: 0.9,
    metalness: 0.03,
  });
  const beltLeatherMat = regMat({
    color: 0x17191a,
    normalMap: textures.fabricNormal,
    roughness: 0.84,
    metalness: 0.14,
  });
  const wrapClothMat = regMat({
    color: 0x45504a,
    normalMap: textures.fabricNormal,
    roughness: 0.94,
    metalness: 0.02,
  });
  const emeraldGlowMat = track(new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
  // Restrained eye slit material (dark stern shadow at rest, green only when casting)
  const eyeSlitMat = track(new THREE.MeshBasicMaterial({ color: 0x2a1d19 }));
  const hoodShadowMat = track(new THREE.MeshBasicMaterial({ color: 0x050807 }));

  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.set(0, 1.02, 0);
  root.add(hips);

  // Pelvis + tunic hem + wide ribbed tactical belt with chunky silver rectangular buckle
  const pelvis = new THREE.Mesh(track(new THREE.CylinderGeometry(0.245, 0.225, 0.28, 16)), trousersMat);
  pelvis.scale.set(0.84, 1, 1.15);
  hips.add(pelvis);

  // Forest-green lower tunic skirt wrapping upper hips
  const tunicSkirt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.262, 0.278, 0.34, 16)), cloakClothMat);
  tunicSkirt.scale.set(0.82, 1, 1.18);
  tunicSkirt.position.y = -0.09;
  tunicSkirt.castShadow = true;
  hips.add(tunicSkirt);

  // Embossed lamellar side-tasset armor plates tucked flush beneath tunic flaps
  for (const side of [-1, 1]) {
    const tasset = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.26, 0.04)), gridArmorMat);
    tasset.position.set(0.01, -0.14, side * 0.235);
    tasset.rotation.x = side * 0.08;
    tasset.castShadow = true;
    hips.add(tasset);

    const trim = new THREE.Mesh(track(new THREE.BoxGeometry(0.235, 0.28, 0.032)), cloakClothMat);
    trim.position.set(0.01, -0.14, side * 0.246);
    trim.rotation.x = side * 0.08;
    hips.add(trim);
  }

  // Wide ribbed dark tactical belt
  const belt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.268, 0.265, 0.145, 18)), beltLeatherMat);
  belt.scale.set(0.85, 1, 1.2);
  belt.position.y = 0.09;
  hips.add(belt);
  for (const ry of [0.04, 0.09, 0.14]) {
    const rib = new THREE.Mesh(track(new THREE.CylinderGeometry(0.272, 0.272, 0.014, 18)), gunmetalMat);
    rib.scale.set(0.85, 1, 1.2);
    rib.position.y = ry;
    hips.add(rib);
  }

  // Chunky weathered-silver framed rectangular belt buckle (matches reference!)
  const buckleOuter = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 0.155, 0.195)), silverArmorMat);
  buckleOuter.position.set(0.215, 0.09, 0);
  hips.add(buckleOuter);
  const buckleInner = new THREE.Mesh(track(new THREE.BoxGeometry(0.062, 0.095, 0.125)), beltLeatherMat);
  buckleInner.position.set(0.22, 0.09, 0);
  hips.add(buckleInner);
  const buckleProng = new THREE.Mesh(track(new THREE.BoxGeometry(0.066, 0.022, 0.095)), silverBrightMat);
  buckleProng.position.set(0.222, 0.09, -0.015);
  hips.add(buckleProng);

  // Signature muted forest-green cloth sash hanging down left hip/thigh
  const sash = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.68, 0.115)), cloakClothMat);
  sash.position.set(0.222, -0.26, 0.175);
  sash.rotation.x = 0.06;
  sash.rotation.z = -0.04;
  sash.castShadow = true;
  hips.add(sash);

  // Torso & High-Detail Embossed Lamellar Cuirass framed by Green Shoulder Drapes
  const torso = new THREE.Group();
  torso.position.set(0, 0.14, 0);
  hips.add(torso);

  const tunicMid = new THREE.Mesh(track(makeSculptedTorso(0.23, 0.27, 0.3, 0.36)), cloakClothMat);
  torso.add(tunicMid);

  const chest = new THREE.Group();
  chest.position.set(0, 0.28, 0);
  torso.add(chest);

  const cuirass = new THREE.Mesh(track(makeSculptedTorso(0.238, 0.328, 0.352, 0.56)), gridArmorMat);
  cuirass.castShadow = true;
  chest.add(cuirass);

  // Sculpted embossed steel front chestplate panel for crisp grid definition
  const frontPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 0.48, 0.34)), gridArmorMat);
  frontPlate.position.set(0.215, 0.24, 0);
  frontPlate.rotation.z = 0.06;
  frontPlate.castShadow = true;
  chest.add(frontPlate);

  // Muted forest-green vertical cloak trim lapels flanking the square-grid cuirass
  for (const side of [-1, 1]) {
    const lapel = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.56, 0.095)), cloakClothMat);
    lapel.position.set(0.205, 0.25, side * 0.21);
    lapel.rotation.y = side * -0.18;
    lapel.castShadow = true;
    chest.add(lapel);
  }

  // Thick draped green fabric cowl/scarf wrapping across the neck & collarbones
  const neckScarf = new THREE.Mesh(track(new THREE.TorusGeometry(0.2, 0.088, 12, 22)), cloakClothMat);
  neckScarf.rotation.x = Math.PI / 2 + 0.12;
  neckScarf.scale.set(0.86, 1.18, 0.85);
  neckScarf.position.set(0.02, 0.51, 0);
  neckScarf.castShadow = true;
  chest.add(neckScarf);

  const scarfFold = new THREE.Mesh(track(new THREE.TorusGeometry(0.17, 0.062, 10, 20)), cloakClothMat);
  scarfFold.rotation.x = Math.PI / 2 + 0.24;
  scarfFold.scale.set(0.95, 1.1, 0.82);
  scarfFold.position.set(0.06, 0.46, 0);
  chest.add(scarfFold);

  // Iconic twin ornate engraved silver circular cloak medallions (NO neon green gems!)
  for (const side of [-1, 1]) {
    const clasp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.086, 0.094, 0.042, 20)), silverBrightMat);
    clasp.rotation.z = Math.PI / 2;
    clasp.position.set(0.235, 0.415, side * 0.22);
    clasp.castShadow = true;
    chest.add(clasp);

    // Recessed engraved radial star/ring detail on each medallion
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.056, 0.008, 6, 16)), gunmetalMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(0.258, 0.415, side * 0.22);
    chest.add(ring);

    const boss = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.026, 0.018, 12)), gunmetalMat);
    boss.rotation.z = Math.PI / 2;
    boss.position.set(0.258, 0.415, side * 0.22);
    chest.add(boss);
  }

  // Draped multi-link metallic silver cloak chain connecting both chest medallions
  const chainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.248, 0.415, -0.18),
    new THREE.Vector3(0.268, 0.378, -0.09),
    new THREE.Vector3(0.274, 0.365, 0),
    new THREE.Vector3(0.268, 0.378, 0.09),
    new THREE.Vector3(0.248, 0.415, 0.18),
  ]);
  for (let i = 0; i <= 10; i++) {
    const pt = chainCurve.getPoint(i / 10);
    const link = new THREE.Mesh(track(new THREE.TorusGeometry(0.018, 0.0055, 6, 10)), silverBrightMat);
    link.position.copy(pt);
    link.rotation.y = i % 2 === 0 ? Math.PI / 2 : 0.25;
    link.rotation.x = i % 2 === 0 ? 0.15 : Math.PI / 2;
    chest.add(link);
  }

  // Head: Deep Pointed Forest-Green Fabric Hood framing Intricate Weathered-Steel Mask
  const head = new THREE.Group();
  head.position.set(0.02, 0.56, 0);
  chest.add(head);

  // Outer draped green hood shell tilted back so the front opening frames the steel mask cleanly
  const hoodShell = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.214, 20, 18, 0, Math.PI * 2, 0, Math.PI * 0.66)),
    cloakClothMat
  );
  hoodShell.scale.set(1.12, 1.15, 0.98);
  hoodShell.position.set(-0.075, 0.215, 0);
  hoodShell.rotation.z = Math.PI * 0.36;
  hoodShell.castShadow = true;
  head.add(hoodShell);

  // Side hood drapes behind the cheek plane so the sculpted mask reads clearly in profile & 3/4 view
  for (const side of [-1, 1]) {
    const drape = new THREE.Mesh(track(new THREE.BoxGeometry(0.15, 0.32, 0.042)), cloakClothMat);
    drape.position.set(-0.04, 0.175, side * 0.158);
    drape.rotation.y = side * 0.34;
    drape.rotation.z = 0.08;
    drape.castShadow = true;
    head.add(drape);
  }

  // Pointed draped hood peak at crown/rear
  const hoodPeak = new THREE.Mesh(track(new THREE.ConeGeometry(0.165, 0.29, 14)), cloakClothMat);
  hoodPeak.position.set(-0.175, 0.365, 0);
  hoodPeak.rotation.z = 1.05;
  hoodPeak.castShadow = true;
  head.add(hoodPeak);

  // Dark shadowed inner hood recess behind the steel mask
  const innerShadow = new THREE.Mesh(track(new THREE.SphereGeometry(0.148, 14, 12)), hoodShadowMat);
  innerShadow.position.set(0.015, 0.195, 0);
  head.add(innerShadow);

  // Intricate Weathered-Steel Faceplate Mask (angular cheekplanes, nose bridge, brow, chin guard)
  const maskPlate = new THREE.Mesh(track(new THREE.CylinderGeometry(0.128, 0.1, 0.275, 14)), silverArmorMat);
  maskPlate.scale.set(0.86, 1, 0.94);
  maskPlate.position.set(0.112, 0.19, 0);
  maskPlate.castShadow = true;
  head.add(maskPlate);

  // Angular metallic brow ridge + cheekplates
  const brow = new THREE.Mesh(track(new THREE.BoxGeometry(0.088, 0.046, 0.215)), silverBrightMat);
  brow.position.set(0.172, 0.256, 0);
  brow.rotation.z = -0.14;
  head.add(brow);

  const noseBridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.056, 0.095, 0.038)), silverBrightMat);
  noseBridge.position.set(0.198, 0.198, 0);
  noseBridge.rotation.z = 0.22;
  head.add(noseBridge);

  // Heavy metallic chin guard & jaw bevel
  const chinGuard = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.072, 0.145)), silverArmorMat);
  chinGuard.position.set(0.178, 0.075, 0);
  head.add(chinGuard);

  // Recessed shadowed eye sockets + restrained dark eyes (green only when casting/charging)
  const doomEyes: THREE.Mesh[] = [];
  for (const ez of [-0.048, 0.048]) {
    const socket = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.034, 0.062)), hoodShadowMat);
    socket.position.set(0.192, 0.22, ez);
    head.add(socket);

    const eye = new THREE.Mesh(track(new THREE.BoxGeometry(0.034, 0.014, 0.042)), eyeSlitMat);
    eye.position.set(0.199, 0.22, ez);
    head.add(eye);
    doomEyes.push(eye);
  }

  // Stern metallic mouth grill with horizontal slit and vertical vents
  const mouthRecess = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.066, 0.125)), hoodShadowMat);
  mouthRecess.position.set(0.198, 0.118, 0);
  head.add(mouthRecess);
  for (let gi = -2; gi <= 2; gi++) {
    const slat = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.068, 0.011)), silverArmorMat);
    slat.position.set(0.208, 0.118, gi * 0.024);
    head.add(slat);
  }

  // Layered Silver Shoulder Pauldrons, Chainmail Sleeves, Fluted Gauntlets & Leather Gloves
  const doomPalmGlows: THREE.Mesh[] = [];
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(0, 0.4, side * 0.41);
    chest.add(shoulder);

    // Layered ribbed silver shoulder pauldron (matches segmented reference plates)
    const pauldron = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.168, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      silverBrightMat
    );
    pauldron.position.set(0, 0.055, side * 0.025);
    pauldron.rotation.x = side * -0.44;
    pauldron.castShadow = true;
    shoulder.add(pauldron);

    for (const rOff of [-0.04, 0.02]) {
      const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.022, 0.18)), silverArmorMat);
      band.position.set(0, rOff, side * 0.105);
      band.rotation.x = side * -0.42;
      shoulder.add(band);
    }

    // Subtle forest-green cloak shoulder cap draping over top of pauldron
    const shoulderDrape = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.29, 0.06, 0.16)),
      cloakClothMat
    );
    shoulderDrape.position.set(-0.02, 0.145, side * -0.025);
    shoulderDrape.rotation.x = side * -0.22;
    shoulder.add(shoulderDrape);

    // Dark ribbed chainmail upper sleeve
    const upper = new THREE.Mesh(track(makeSculptedLimb(0.108, 0.112, 0.092, 0.36, 14)), chainmailMat);
    upper.castShadow = true;
    shoulder.add(upper);

    // Subtle pale cloth armband wrap on left arm (matches reference detail)
    if (side === 1) {
      for (let w = 0; w < 2; w++) {
        const wrap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.115, 0.11, 0.032, 14)), wrapClothMat);
        wrap.position.y = -0.17 - w * 0.042;
        wrap.rotation.z = w === 0 ? 0.1 : -0.08;
        shoulder.add(wrap);
      }
    }

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.36, 0);
    shoulder.add(elbow);

    // Sculpted fluted brushed-silver armored vambrace/gauntlet
    const forearm = new THREE.Mesh(track(makeSculptedLimb(0.104, 0.096, 0.074, 0.34, 14)), silverBrightMat);
    forearm.castShadow = true;
    elbow.add(forearm);

    // Vertical fluted steel ridges around forearm
    for (let f = 0; f < 4; f++) {
      const ang = (f / 4) * Math.PI * 2;
      const flute = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.25, 0.02)), gunmetalMat);
      flute.position.set(Math.cos(ang) * 0.084, -0.18, Math.sin(ang) * 0.084);
      flute.rotation.y = -ang;
      elbow.add(flute);
    }

    const cuff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.108, 0.102, 0.055, 14)), gunmetalMat);
    cuff.position.y = -0.03;
    elbow.add(cuff);

    const handSocket = new THREE.Group();
    handSocket.position.set(0, -0.36, 0);
    elbow.add(handSocket);

    // Articulated dark leather armored glove + engraved silver back-of-hand plate
    const gauntlet = new THREE.Mesh(track(new THREE.BoxGeometry(0.092, 0.105, 0.082)), gloveLeatherMat);
    handSocket.add(gauntlet);

    const knucklePlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.098, 0.058, 0.086)), silverArmorMat);
    knucklePlate.position.set(0.012, 0.025, 0);
    handSocket.add(knucklePlate);

    const palmGlow = new THREE.Mesh(track(new THREE.SphereGeometry(0.082, 12, 10)), emeraldGlowMat);
    palmGlow.position.set(0.08, -0.02, 0);
    palmGlow.visible = false;
    handSocket.add(palmGlow);
    doomPalmGlows.push(palmGlow);

    return { shoulder, elbow, handSocket };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Dark Slate-Green Tactical Trousers + Tall Articulated Brushed-Steel Greaves & Boots
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(0, -0.08, side * 0.165);
    hips.add(hip);

    const thigh = new THREE.Mesh(track(makeSculptedLimb(0.142, 0.134, 0.102, 0.45, 14)), trousersMat);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.45, 0);
    hip.add(knee);

    // Tall articulated segmented silver-gunmetal knee guard extending above shin
    const kneeCop = new THREE.Mesh(track(new THREE.BoxGeometry(0.125, 0.16, 0.145)), silverArmorMat);
    kneeCop.position.set(0.068, 0.02, 0);
    kneeCop.castShadow = true;
    knee.add(kneeCop);
    const kneeRidge = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.165, 0.038)), gunmetalMat);
    kneeRidge.position.set(0.125, 0.02, 0);
    knee.add(kneeRidge);

    // Tall fluted brushed-gunmetal shin greave
    const greave = new THREE.Mesh(track(makeSculptedLimb(0.114, 0.112, 0.086, 0.44, 14)), silverArmorMat);
    greave.castShadow = true;
    knee.add(greave);

    // Center shin spine & side armor straps
    const shinSpine = new THREE.Mesh(track(new THREE.BoxGeometry(0.042, 0.36, 0.046)), silverBrightMat);
    shinSpine.position.set(0.092, -0.22, 0);
    knee.add(shinSpine);

    const ankleRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.094, 0.098, 0.05, 14)), gunmetalMat);
    ankleRing.position.y = -0.38;
    knee.add(ankleRing);

    // Heavy armored steel boot with dark sole & layered toe plate
    const boot = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.11, 0.165)), gunmetalMat);
    boot.position.set(0.075, -0.46, 0);
    boot.castShadow = true;
    knee.add(boot);

    const bootUpper = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.065, 0.15)), silverArmorMat);
    bootUpper.position.set(0.12, -0.425, 0);
    knee.add(bootUpper);

    const sabaton = new THREE.Mesh(track(new THREE.SphereGeometry(0.076, 12, 10)), silverBrightMat);
    sabaton.scale.set(1.26, 0.65, 0.94);
    sabaton.position.set(0.215, -0.465, 0);
    knee.add(sabaton);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Heavy muted forest-green imperial floor-length cloak (6 curved cloth segments)
  const cape = buildDrapedCape(0x1c3429, 0.72, 1.18, 0.295, 6, textures.fabricNormal, track);
  cape.root.position.set(-0.22, 0.48, 0);
  cape.root.rotation.y = Math.PI / 2;
  chest.add(cape.root);

  // Hexagonal Mystic Force Field Dome
  const shieldGeo = track(new THREE.IcosahedronGeometry(1.56, 2));
  const shieldMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const doomShield = new THREE.Mesh(shieldGeo, shieldMat);
  doomShield.position.y = 1.28;
  doomShield.visible = false;
  doomShield.add(
    new THREE.Mesh(
      track(new THREE.IcosahedronGeometry(1.58, 1)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0x6ee7b7,
          wireframe: true,
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
        })
      )
    )
  );
  root.add(doomShield);

  // Energy Absorption Siphon Ring
  const doomAbsorbRing = new THREE.Group();
  const absTorus = new THREE.Mesh(
    track(new THREE.TorusGeometry(1.12, 0.048, 10, 28)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  absTorus.rotation.y = Math.PI / 2;
  absTorus.position.set(0.32, 1.35, 0);
  doomAbsorbRing.add(absTorus);
  doomAbsorbRing.visible = false;
  root.add(doomAbsorbRing);

  // Doom's Wrath overhead arcane singularity orb
  const doomChargeOrb = new THREE.Mesh(
    track(new THREE.IcosahedronGeometry(0.42, 2)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0x6ee7b7,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  doomChargeOrb.position.set(0, 2.95, 0);
  doomChargeOrb.visible = false;
  root.add(doomChargeOrb);

  // Ground contact shadow
  const shadowGeo = track(new THREE.PlaneGeometry(1.94, 1.44));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    })
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  return {
    root,
    hips,
    torso,
    chest,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightHandSocket: rightArm.handSocket,
    leftHandSocket: leftArm.handSocket,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    capeSegments: cape.list,
    contactShadow,
    hitFlashMaterials,
    baseEmissiveColors: hitFlashMaterials.map((m) => m.emissive.getHex()),
    baseEmissiveIntensities: hitFlashMaterials.map((m) => m.emissiveIntensity),
    doomShield,
    doomAbsorbRing,
    doomPalmGlows,
    doomEyes,
    doomChargeOrb,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
