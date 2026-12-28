import * as THREE from 'three';
import { ARENA_HALF_WIDTH } from './constants';
import type { ProceduralTextureSet } from './textures';
import type { ArenaId } from './types';

export interface AmbientPlumeAnchor {
  x: number;
  y: number;
  z: number;
  colorHex: number;
  size: number;
  riseSpeed: number;
  driftX: number;
  rate: number;
  opacity: number;
}

export interface ArenaBundle {
  id: ArenaId;
  group: THREE.Group;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  flashLight: THREE.DirectionalLight;
  lightningPoint: THREE.PointLight;
  plumeAnchors: AmbientPlumeAnchor[];
  update: (dt: number, elapsed: number, ambientLightningFlash: number, stormIntensity: number) => void;
  setShadowConfig: (enabled: boolean, mapSize: number) => void;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1103515245 + 12345) >>> 0;
    return (s & 0x7fffffff) / 0x7fffffff;
  };
}

// Deterministic 2D value noise for ridged eroded alpine terrain (zero triangles/cones)
function hash2(ix: number, iz: number, seed: number): number {
  let n = (ix * 374761393 + iz * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  n = n ^ (n >>> 16);
  return (n >>> 0) / 4294967295;
}

function valueNoise2(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function ridgedFbm(x: number, z: number, seed: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  let weight = 1;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(valueNoise2(x * freq, z * freq, seed + i * 31) * 2 - 1);
    const sig = n * n * weight;
    weight = Math.max(0.25, Math.min(1, sig * 1.9));
    sum += sig * amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return sum;
}

function makeSkyDome(
  track: <T extends { dispose: () => void }>(item: T) => T,
  bottomHex: number,
  midHex: number,
  topHex: number,
  radius = 120
): THREE.Mesh {
  const skyGeo = track(new THREE.SphereGeometry(radius, 32, 18));
  const skyPos = skyGeo.attributes.position;
  const skyColors = new Float32Array(skyPos.count * 3);
  const cBottom = new THREE.Color(bottomHex);
  const cMid = new THREE.Color(midHex);
  const cTop = new THREE.Color(topHex);
  const tmpColor = new THREE.Color();
  for (let i = 0; i < skyPos.count; i++) {
    const ny = Math.max(0, skyPos.getY(i) / radius);
    if (ny < 0.34) tmpColor.copy(cBottom).lerp(cMid, ny / 0.34);
    else tmpColor.copy(cMid).lerp(cTop, (ny - 0.34) / 0.66);
    skyColors[i * 3] = tmpColor.r;
    skyColors[i * 3 + 1] = tmpColor.g;
    skyColors[i * 3 + 2] = tmpColor.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(skyColors, 3));
  const skyMat = track(
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    })
  );
  return new THREE.Mesh(skyGeo, skyMat);
}

function makeFlameCluster(
  track: <T extends { dispose: () => void }>(item: T) => T,
  map: THREE.Texture,
  outerHex: number,
  coreHex: number,
  scale = 1.0
): { group: THREE.Group; sprites: THREE.Sprite[] } {
  const g = new THREE.Group();
  const sprites: THREE.Sprite[] = [];
  const specs = [
    { x: 0, y: 0.34 * scale, s: 1.42 * scale, c: outerHex, o: 0.6 },
    { x: -0.15 * scale, y: 0.52 * scale, s: 1.06 * scale, c: outerHex, o: 0.48 },
    { x: 0.14 * scale, y: 0.45 * scale, s: 0.96 * scale, c: outerHex, o: 0.45 },
    { x: 0, y: 0.22 * scale, s: 0.85 * scale, c: coreHex, o: 0.88 },
  ];
  for (const sp of specs) {
    const mat = track(
      new THREE.SpriteMaterial({
        map,
        color: sp.c,
        transparent: true,
        opacity: sp.o,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(sp.x, sp.y, 0);
    sprite.scale.set(sp.s * 0.74, sp.s * 1.18, 1);
    g.add(sprite);
    sprites.push(sprite);
  }
  return { group: g, sprites };
}

function configureKeyShadow(light: THREE.DirectionalLight, enabled: boolean, mapSize: number): void {
  light.castShadow = enabled;
  if (enabled) {
    if (light.shadow.mapSize.width !== mapSize || light.shadow.mapSize.height !== mapSize) {
      light.shadow.mapSize.width = mapSize;
      light.shadow.mapSize.height = mapSize;
      if (light.shadow.map) {
        light.shadow.map.dispose();
        light.shadow.map = null;
      }
    }
    light.shadow.camera.near = 2;
    light.shadow.camera.far = 52;
    light.shadow.camera.left = -16;
    light.shadow.camera.right = 16;
    light.shadow.camera.top = 12;
    light.shadow.camera.bottom = -4;
    light.shadow.bias = -0.0005;
    light.shadow.normalBias = 0.025;
  }
}

function buildWreckedVehicle(
  track: <T extends { dispose: () => void }>(item: T) => T,
  smokeMap: THREE.Texture,
  hullMat: THREE.Material,
  darkMat: THREE.Material,
  tireMat: THREE.Material,
  glassMat: THREE.Material,
  withFire: boolean
): { group: THREE.Group; flame: { group: THREE.Group; sprites: THREE.Sprite[] } | null } {
  const car = new THREE.Group();
  const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 0.34, 1.86)), darkMat);
  chassis.position.y = 0.42;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  car.add(chassis);

  // Sculpted lower body & buckled front fender
  const body = new THREE.Mesh(track(new THREE.BoxGeometry(3.85, 0.46, 1.78)), hullMat);
  body.position.y = 0.78;
  body.castShadow = true;
  car.add(body);

  const hood = new THREE.Mesh(track(new THREE.BoxGeometry(1.45, 0.24, 1.68)), hullMat);
  hood.position.set(1.25, 0.96, 0);
  hood.rotation.z = -0.22;
  car.add(hood);

  const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(1.9, 0.54, 1.52)), hullMat);
  cabin.position.set(-0.26, 1.24, 0);
  cabin.castShadow = true;
  car.add(cabin);

  const glass = new THREE.Mesh(track(new THREE.BoxGeometry(1.56, 0.3, 1.56)), glassMat);
  glass.position.set(-0.26, 1.26, 0);
  car.add(glass);

  const bumperGeo = track(new THREE.BoxGeometry(0.24, 0.24, 1.92));
  const fBump = new THREE.Mesh(bumperGeo, darkMat);
  fBump.position.set(2.05, 0.45, 0);
  fBump.rotation.z = 0.1;
  car.add(fBump);
  const rBump = new THREE.Mesh(bumperGeo, darkMat);
  rBump.position.set(-2.05, 0.48, 0);
  car.add(rBump);

  const tireGeo = track(new THREE.CylinderGeometry(0.37, 0.37, 0.26, 14));
  tireGeo.rotateX(Math.PI / 2);
  for (const [wx, wz] of [
    [1.26, 0.92],
    [1.26, -0.92],
    [-1.26, 0.92],
    [-1.26, -0.92],
  ]) {
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.position.set(wx, 0.37, wz);
    car.add(tire);
  }

  let flame: { group: THREE.Group; sprites: THREE.Sprite[] } | null = null;
  if (withFire) {
    flame = makeFlameCluster(track, smokeMap, 0xff5a18, 0xffcf70, 0.92);
    flame.group.position.set(1.22, 1.08, 0.08);
    car.add(flame.group);
  }
  return { group: car, flame };
}

/**
 * Builds an architecturally varied stepped/sheared ruined skyscraper with setbacks,
 * exposed floor slabs, parapet ledges, and protruding rebar (no plain rectangular blocks).
 */
function buildRuinedBuilding(
  track: <T extends { dispose: () => void }>(item: T) => T,
  rand: () => number,
  width: number,
  depth: number,
  height: number,
  buildingMat: THREE.Material,
  concreteMat: THREE.Material,
  darkConcreteMat: THREE.Material,
  rebarMat: THREE.Material,
  seedTilt: number
): THREE.Group {
  const b = new THREE.Group();

  // Podium base (wider lower lobby floors)
  const podiumH = Math.min(5.2, height * 0.24);
  const podium = new THREE.Mesh(
    track(new THREE.BoxGeometry(width * 1.12, podiumH, depth * 1.08)),
    darkConcreteMat
  );
  podium.position.y = podiumH * 0.5;
  podium.castShadow = true;
  podium.receiveShadow = true;
  b.add(podium);

  const podiumLedge = new THREE.Mesh(
    track(new THREE.BoxGeometry(width * 1.18, 0.42, depth * 1.14)),
    concreteMat
  );
  podiumLedge.position.y = podiumH + 0.16;
  b.add(podiumLedge);

  // Main tower shaft
  const shaftH = height * 0.52;
  const shaft = new THREE.Mesh(track(new THREE.BoxGeometry(width, shaftH, depth)), buildingMat);
  shaft.position.y = podiumH + shaftH * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  b.add(shaft);

  // Vertical concrete corner pilasters for architectural depth
  const pilasterGeo = track(new THREE.BoxGeometry(width * 0.09, shaftH + 0.6, depth * 0.09));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = new THREE.Mesh(pilasterGeo, concreteMat);
      p.position.set(sx * width * 0.47, podiumH + shaftH * 0.5, sz * depth * 0.47);
      b.add(p);
    }
  }

  // Horizontal cornice / setback floor bands
  const floors = Math.max(2, Math.floor(shaftH / 5.2));
  for (let f = 1; f <= floors; f++) {
    const band = new THREE.Mesh(
      track(new THREE.BoxGeometry(width * 1.04, 0.28, depth * 1.04)),
      concreteMat
    );
    band.position.y = podiumH + f * (shaftH / floors);
    b.add(band);
  }

  // Stepped upper Art-Deco setback crown with sheared/damaged silhouette
  const topY = podiumH + shaftH;
  const upperW = width * (0.62 + rand() * 0.18);
  const upperH = height * (0.2 + rand() * 0.16);
  const upperShiftX = (rand() - 0.5) * width * 0.26;
  const upper = new THREE.Mesh(track(new THREE.BoxGeometry(upperW, upperH, depth * 0.78)), buildingMat);
  upper.position.set(upperShiftX, topY + upperH * 0.46, (rand() - 0.5) * 0.8);
  upper.rotation.z = seedTilt * 0.04;
  b.add(upper);

  // Fractured exposed concrete slab shelves at damaged roof edge
  for (let s = 0; s < 3; s++) {
    const slab = new THREE.Mesh(
      track(new THREE.BoxGeometry(upperW * (0.55 + rand() * 0.4), 0.32, depth * 0.65)),
      concreteMat
    );
    slab.position.set(
      upperShiftX + (rand() - 0.5) * upperW * 0.38,
      topY + upperH * (0.72 + s * 0.13),
      (rand() - 0.5) * 0.7
    );
    slab.rotation.z = (rand() - 0.5) * 0.16;
    b.add(slab);
  }

  // Protruding jagged steel rebar rods & rooftop antenna silhouettes
  const rebarCount = 5 + Math.floor(rand() * 4);
  for (let r = 0; r < rebarCount; r++) {
    const len = 1.6 + rand() * 2.8;
    const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.055, len, 5)), rebarMat);
    rod.position.set(
      upperShiftX + (rand() - 0.5) * upperW * 0.75,
      topY + upperH * 0.92 + len * 0.32,
      (rand() - 0.5) * depth * 0.55
    );
    rod.rotation.z = (rand() - 0.5) * 0.5;
    rod.rotation.x = (rand() - 0.5) * 0.35;
    b.add(rod);
  }

  // Subtle base tilt for collapsed wreckage realism
  b.rotation.z = seedTilt * 0.018;
  return b;
}

function buildCityArena(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): ArenaBundle {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const rand = seededRand(42911);

  // Rich overcast storm twilight sky (not crushed black, strong atmospheric depth)
  scene.background = new THREE.Color(0x0c131d);
  scene.fog = new THREE.FogExp2(0x141e2b, 0.0145);

  group.add(makeSkyDome(track, 0x263547, 0x162232, 0x090f18));

  // Rolling volumetric storm cloud bank
  const cloudMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1c2736,
      emissive: 0x121d2b,
      emissiveIntensity: 0.35,
      roughness: 0.98,
      metalness: 0.02,
    })
  );
  const cloudGeo = track(new THREE.DodecahedronGeometry(1, 1));
  const cloudMesh = new THREE.InstancedMesh(cloudGeo, cloudMat, 32);
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  for (let i = 0; i < 32; i++) {
    dummy.position.set((rand() - 0.5) * 108, 22 + rand() * 14, -18 - rand() * 54);
    dummy.scale.set(8 + rand() * 12, 2.2 + rand() * 2.5, 5 + rand() * 6);
    dummy.rotation.set(rand() * 0.25, rand() * Math.PI, rand() * 0.2);
    dummy.updateMatrix();
    cloudMesh.setMatrixAt(i, dummy.matrix);
    const tint = 0.65 + rand() * 0.35;
    tmpColor.setRGB(tint * 0.85, tint * 0.92, tint * 1.08);
    cloudMesh.setColorAt(i, tmpColor);
  }
  cloudMesh.instanceMatrix.needsUpdate = true;
  if (cloudMesh.instanceColor) cloudMesh.instanceColor.needsUpdate = true;
  cloudMesh.computeBoundingSphere();
  group.add(cloudMesh);

  // Rain-soaked cracked asphalt boulevard (balanced contrast, seamless with apron)
  const roadMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x313842,
      map: textures.asphaltMap,
      normalMap: textures.asphaltNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: textures.asphaltRoughness,
      roughness: 0.84,
      metalness: 0.08,
      clearcoat: 0.18,
      clearcoatRoughness: 0.56,
    })
  );
  const road = new THREE.Mesh(track(new THREE.PlaneGeometry(140, 26)), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.receiveShadow = true;
  group.add(road);

  // Seamless UV-matched foreground apron
  const outerMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x262c34,
      normalMap: textures.asphaltNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughnessMap: textures.asphaltRoughness,
      roughness: 0.88,
      metalness: 0.06,
      clearcoat: 0.14,
      clearcoatRoughness: 0.62,
    })
  );
  const outerGeo = track(new THREE.PlaneGeometry(200, 170));
  const outerUv = outerGeo.attributes.uv;
  for (let i = 0; i < outerUv.count; i++) {
    outerUv.setXY(i, outerUv.getX(i) * (200 / 140), outerUv.getY(i) * (170 / 26));
  }
  outerUv.needsUpdate = true;
  const outerGround = new THREE.Mesh(outerGeo, outerMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(0, -0.02, 24);
  outerGround.receiveShadow = true;
  group.add(outerGround);

  const concreteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b424c,
      roughness: 0.9,
      metalness: 0.06,
      normalMap: textures.asphaltNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
    })
  );
  const darkConcreteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x222831,
      roughness: 0.94,
      metalness: 0.08,
    })
  );
  const metalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.4,
      metalness: 0.82,
      normalMap: textures.armorPlateNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
    })
  );
  const hullMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x333c48,
      roughness: 0.52,
      metalness: 0.65,
      normalMap: textures.armorPlateNormal,
      normalScale: new THREE.Vector2(0.3, 0.3),
    })
  );
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.95 }));
  const glassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e3044,
      roughness: 0.16,
      metalness: 0.84,
      transparent: true,
      opacity: 0.72,
    })
  );

  // Rear sidewalk curb only (leaves foreground clean)
  const rearCurb = new THREE.Mesh(track(new THREE.BoxGeometry(120, 0.3, 4.4)), concreteMat);
  rearCurb.position.set(0, 0.15, -7.4);
  rearCurb.receiveShadow = true;
  group.add(rearCurb);

  // Arena edge barriers + tilted damaged streetlights
  const beaconMat = track(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  const lampGlowMat = track(new THREE.MeshBasicMaterial({ color: 0xffd599 }));

  for (const side of [-1, 1]) {
    const bx = side * (ARENA_HALF_WIDTH + 1.0);
    const bar = new THREE.Group();
    const base = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 1.08, 6.8)), concreteMat);
    base.position.y = 0.54;
    base.castShadow = true;
    base.receiveShadow = true;
    bar.add(base);

    const girder = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 4.5, 0.28)), metalMat);
    girder.position.set(side * 0.22, 2.25, -2.2);
    girder.rotation.z = side * 0.18;
    bar.add(girder);

    const beacon = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.16, 0.55)), beaconMat);
    beacon.position.set(-side * 0.44, 1.3, 0);
    bar.add(beacon);

    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.12, 6.8, 8)), metalMat);
    pole.position.set(side * 0.12, 3.35, 2.8);
    pole.rotation.z = side * -0.11;
    bar.add(pole);

    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.1, 0.12)), metalMat);
    arm.position.set(-side * 0.58, 6.62, 2.8);
    bar.add(arm);

    const head = new THREE.Mesh(track(new THREE.BoxGeometry(0.6, 0.08, 0.24)), lampGlowMat);
    head.position.set(-side * 1.18, 6.55, 2.8);
    bar.add(head);

    bar.position.x = bx;
    group.add(bar);
  }

  // Varied ruined Art-Deco skyscrapers + fractured background skyline
  const buildingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x566270,
      map: textures.buildingMap,
      emissiveMap: textures.buildingEmissive,
      normalMap: textures.buildingNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      emissive: new THREE.Color(0xffdfa6),
      emissiveIntensity: 0.78,
      roughness: 0.74,
      metalness: 0.3,
    })
  );

  const citySpecs = [
    { x: -34, z: -22, w: 9.2, d: 8.6, h: 30, tilt: -0.9 },
    { x: -21, z: -18, w: 8.2, d: 7.4, h: 22, tilt: 0.5 },
    { x: -10, z: -25, w: 10.6, d: 9.2, h: 35, tilt: -0.4 },
    { x: 4, z: -29, w: 9.8, d: 8.8, h: 32, tilt: 0.7 },
    { x: 17, z: -19, w: 8.8, d: 8.0, h: 25, tilt: -0.6 },
    { x: 30, z: -23, w: 10.2, d: 9.0, h: 31, tilt: 0.8 },
    { x: -28, z: -38, w: 12.0, d: 10.0, h: 42, tilt: -0.2 },
    { x: -4, z: -42, w: 13.5, d: 10.5, h: 46, tilt: 0.3 },
    { x: 22, z: -40, w: 11.8, d: 9.8, h: 39, tilt: -0.3 },
  ];

  for (const s of citySpecs) {
    const b = buildRuinedBuilding(
      track,
      rand,
      s.w,
      s.d,
      s.h,
      buildingMat,
      concreteMat,
      darkConcreteMat,
      metalMat,
      s.tilt
    );
    b.position.set(s.x, 0, s.z);
    group.add(b);
  }

  // Collapsed elevated concrete overpass spanning the mid-background
  for (const ox of [-18, 16]) {
    const pier = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 7.6, 2.2)), concreteMat);
    pier.position.set(ox, 3.8, -12.6);
    group.add(pier);
    const cap = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.8, 3.2)), darkConcreteMat);
    cap.position.set(ox, 7.4, -12.6);
    group.add(cap);
  }
  const deckL = new THREE.Mesh(track(new THREE.BoxGeometry(19, 0.9, 4.4)), darkConcreteMat);
  deckL.position.set(-14, 7.1, -12.6);
  deckL.rotation.z = -0.14;
  group.add(deckL);
  const deckR = new THREE.Mesh(track(new THREE.BoxGeometry(17, 0.9, 4.4)), darkConcreteMat);
  deckR.position.set(13, 6.7, -12.6);
  deckR.rotation.z = 0.2;
  group.add(deckR);
  // Exposed girders & broken steel rebar jutting from snapped overpass ends
  const rebarGeo = track(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6));
  rebarGeo.rotateZ(Math.PI * 0.5);
  for (let r = 0; r < 6; r++) {
    const rbL = new THREE.Mesh(rebarGeo, metalMat);
    rbL.position.set(-4.3 + (r % 2) * 0.25, 5.75 + (r % 3) * 0.12, -13.9 + r * 0.52);
    rbL.rotation.z = -0.32 + (r % 2) * 0.18;
    group.add(rbL);
    const rbR = new THREE.Mesh(rebarGeo, metalMat);
    rbR.position.set(4.5 - (r % 2) * 0.2, 5.15 + (r % 3) * 0.12, -13.8 + r * 0.52);
    rbR.rotation.z = 0.35 - (r % 2) * 0.14;
    group.add(rbR);
  }
  const barrierGeo = track(new THREE.BoxGeometry(18.6, 0.58, 0.24));
  const railL = new THREE.Mesh(barrierGeo, concreteMat);
  railL.position.set(-14, 7.75, -10.5);
  railL.rotation.z = -0.14;
  group.add(railL);
  const railR = new THREE.Mesh(track(new THREE.BoxGeometry(16.6, 0.58, 0.24)), concreteMat);
  railR.position.set(13, 7.35, -10.5);
  railR.rotation.z = 0.2;
  group.add(railR);

  // Wrecked armored vehicles with soft layered flame plumes
  const flames: { group: THREE.Group; sprites: THREE.Sprite[] }[] = [];
  const fireLights: THREE.PointLight[] = [];
  const carSpecs = [
    { x: -10.8, z: -6.4, rot: 0.34, fire: true },
    { x: 10.6, z: -6.6, rot: -2.42, fire: true },
    { x: -2.6, z: -9.8, rot: -0.22, fire: false },
    { x: 5.4, z: -10.2, rot: 0.14, fire: false },
  ];
  for (const cs of carSpecs) {
    const wreck = buildWreckedVehicle(
      track,
      textures.smokeMap,
      hullMat,
      darkConcreteMat,
      tireMat,
      glassMat,
      cs.fire
    );
    wreck.group.position.set(cs.x, 0, cs.z);
    wreck.group.rotation.y = cs.rot;
    group.add(wreck.group);
    if (wreck.flame) {
      flames.push(wreck.flame);
      const fl = new THREE.PointLight(0xff7728, 7.8, 17, 2);
      fl.position.set(cs.x, 1.9, cs.z + 0.5);
      group.add(fl);
      fireLights.push(fl);
    }
  }

  // Scattered concrete rubble (strictly outside main combat line)
  const rockGeo = track(new THREE.DodecahedronGeometry(0.45, 0));
  const rubble = new THREE.InstancedMesh(rockGeo, concreteMat, 48);
  for (let i = 0; i < 48; i++) {
    const zSide = i % 3 === 0 ? 5.8 + rand() * 3.2 : -4.4 - rand() * 7.0;
    const x = (rand() - 0.5) * 44;
    dummy.position.set(x, 0.14 + rand() * 0.22, zSide);
    const sc = 0.45 + rand() * 1.1;
    dummy.scale.set(sc * (0.9 + rand() * 0.5), sc * 0.55, sc);
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    dummy.updateMatrix();
    rubble.setMatrixAt(i, dummy.matrix);
  }
  rubble.instanceMatrix.needsUpdate = true;
  rubble.computeBoundingSphere();
  group.add(rubble);

  // Balanced cinematic lighting: cool moonlit overcast sky + warm amber fire bounce
  const hemiLight = new THREE.HemisphereLight(0x7ca2cc, 0x2c221a, 0.72);
  group.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xeef3fb, 2.25);
  keyLight.position.set(-10, 17, 13);
  configureKeyShadow(keyLight, !isSoftwareGl, 1024);
  group.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x88b4e2, 2.1);
  rimLight.position.set(12, 13, -12);
  group.add(rimLight);

  const warmFill = new THREE.DirectionalLight(0xf6b877, 0.75);
  warmFill.position.set(-14, 5, 8);
  group.add(warmFill);

  const flashLight = new THREE.DirectionalLight(0xe0f2fe, 0);
  flashLight.position.set(0, 24, 5);
  group.add(flashLight);

  const lightningPoint = new THREE.PointLight(0x8bc9ff, 0, 28, 2);
  lightningPoint.position.set(0, 4, 2);
  group.add(lightningPoint);

  scene.add(group);

  const plumeAnchors: AmbientPlumeAnchor[] = [
    { x: -10.8, y: 1.5, z: -6.4, colorHex: 0x3b4452, size: 3.1, riseSpeed: 1.3, driftX: 0.48, rate: 0.24, opacity: 0.36 },
    { x: 10.6, y: 1.5, z: -6.6, colorHex: 0x353e4a, size: 2.9, riseSpeed: 1.25, driftX: 0.42, rate: 0.22, opacity: 0.34 },
    { x: -1.5, y: 1.1, z: -12.0, colorHex: 0x263140, size: 5.0, riseSpeed: 0.65, driftX: 0.7, rate: 0.14, opacity: 0.24 },
  ];

  return {
    id: 'city',
    group,
    keyLight,
    rimLight,
    flashLight,
    lightningPoint,
    plumeAnchors,
    update(dt: number, elapsed: number, ambientLightningFlash: number, stormIntensity: number) {
      cloudMesh.rotation.y += dt * 0.008 * stormIntensity;
      flashLight.intensity = ambientLightningFlash * 4.5;
      hemiLight.intensity = 0.72 + ambientLightningFlash * 0.85;
      cloudMat.emissiveIntensity = 0.35 + ambientLightningFlash * 1.4;
      lightningPoint.intensity = Math.max(0, lightningPoint.intensity - dt * 45);
      for (let i = 0; i < flames.length; i++) {
        const flicker = 0.86 + Math.sin(elapsed * 13 + i * 2.1) * 0.14 + Math.cos(elapsed * 21 + i) * 0.08;
        flames[i].group.scale.set(0.95 + flicker * 0.08, flicker, 1);
        if (fireLights[i]) fireLights[i].intensity = 6.2 + flicker * 3.8;
      }
    },
    setShadowConfig(enabled: boolean, mapSize: number) {
      configureKeyShadow(keyLight, enabled && !isSoftwareGl, mapSize);
    },
    dispose() {
      scene.remove(group);
      for (const d of disposables) d.dispose();
    },
  };
}

/**
 * Doom's Empire — Serious warm torchlit gothic Latverian imperial throne hall.
 * Eliminates overwhelming green flood lighting; reserves emerald strictly for Doom's dais sigil.
 */
function buildEmpireArena(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): ArenaBundle {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  scene.background = new THREE.Color(0x100e11);
  scene.fog = new THREE.FogExp2(0x181519, 0.0145);

  group.add(makeSkyDome(track, 0x242c3b, 0x161c28, 0x0b0e14));

  const marbleMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x3b3d44,
      map: textures.marbleFloorMap,
      roughnessMap: textures.marbleFloorRoughness,
      normalMap: textures.castleStoneNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.42,
      metalness: 0.18,
      clearcoat: 0.48,
      clearcoatRoughness: 0.26,
    })
  );
  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(76, 48)), marbleMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle dark crimson-charcoal imperial aisle carpet leading to throne
  const carpetMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x3d1418,
      roughness: 0.9,
      metalness: 0.04,
      sheen: 0.45,
      sheenColor: new THREE.Color(0x7a2b30),
      normalMap: textures.fabricNormal,
      normalScale: new THREE.Vector2(0.42, 0.42),
    })
  );
  const carpet = new THREE.Mesh(track(new THREE.PlaneGeometry(34, 3.8)), carpetMat);
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set(0, 0.01, -2.5);
  carpet.receiveShadow = true;
  group.add(carpet);

  // Warm limestone / dark granite castle stone (neutral charcoal-ivory, NOT green!)
  const stoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4b4744,
      map: textures.castleStoneMap,
      normalMap: textures.castleStoneNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: textures.castleStoneRoughness,
      roughness: 0.88,
      metalness: 0.08,
    })
  );
  const stoneDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2d2b2b,
      normalMap: textures.castleStoneNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.92,
      metalness: 0.1,
    })
  );
  const brassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xa67e36,
      roughness: 0.34,
      metalness: 0.9,
      clearcoat: 0.25,
    })
  );
  const ironMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x262930,
      normalMap: textures.armorPlateNormal,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.4,
      metalness: 0.86,
    })
  );
  const bannerMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x4f181c,
      roughness: 0.86,
      sheen: 0.55,
      sheenColor: new THREE.Color(0x9b363c),
      normalMap: textures.fabricNormal,
      normalScale: new THREE.Vector2(0.48, 0.48),
      side: THREE.DoubleSide,
    })
  );
  const glassStormMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x3b5878,
      transparent: true,
      opacity: 0.48,
    })
  );

  // Brass carpet trim rails
  const trimGeo = track(new THREE.BoxGeometry(34, 0.02, 0.12));
  for (const tz of [-0.6, -4.4]) {
    const t = new THREE.Mesh(trimGeo, brassMat);
    t.position.set(0, 0.015, tz);
    group.add(t);
  }

  // Grand rear gothic wall with moonlit slate-blue lancet windows
  const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(58, 22, 1.8)), stoneMat);
  backWall.position.set(0, 11, -13.4);
  backWall.receiveShadow = true;
  group.add(backWall);

  const winLights: THREE.Mesh[] = [];
  for (const wx of [-17.5, -10.5, 10.5, 17.5]) {
    const frame = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 12.2, 0.85)), stoneDarkMat);
    frame.position.set(wx, 9.2, -12.3);
    group.add(frame);

    const pane = new THREE.Mesh(track(new THREE.PlaneGeometry(2.35, 10.6)), glassStormMat);
    pane.position.set(wx, 9.1, -12.05);
    group.add(pane);
    winLights.push(pane);

    // Tracery mullions
    const mV = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 10.8, 0.18)), ironMat);
    mV.position.set(wx, 9.1, -11.98);
    group.add(mV);
    for (const my of [6.4, 9.1, 11.8]) {
      const mH = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 0.14, 0.18)), ironMat);
      mH.position.set(wx, my, -11.98);
      group.add(mH);
    }

    // Cool moonlit shaft falling gently onto rear floor
    const shaftMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x7ba4cc,
        transparent: true,
        opacity: 0.055,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    const shaft = new THREE.Mesh(track(new THREE.PlaneGeometry(2.7, 13.8)), shaftMat);
    shaft.position.set(wx, 6.2, -7.8);
    shaft.rotation.x = 0.62;
    group.add(shaft);
  }

  // Ribbed overhead gothic stone arches
  for (let i = -2; i <= 2; i++) {
    const ax = i * 9.5;
    const arch = new THREE.Mesh(track(new THREE.TorusGeometry(11.8, 0.42, 8, 28, Math.PI)), stoneDarkMat);
    arch.position.set(ax, 10.2, -6.4);
    arch.rotation.y = Math.PI * 0.5;
    group.add(arch);
  }

  // Massive fluted stone columns with carved capitals & crimson-brass heraldic banners
  const flameClusters: { group: THREE.Group; sprites: THREE.Sprite[] }[] = [];
  const torchLights: THREE.PointLight[] = [];
  const bannerMeshes: THREE.Mesh[] = [];

  for (const px of [-20, -13.8, -7.2, 7.2, 13.8, 20]) {
    const col = new THREE.Group();
    const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(2.35, 1.35, 2.35)), stoneDarkMat);
    plinth.position.y = 0.675;
    col.add(plinth);

    const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.88, 1.0, 17.5, 16)), stoneMat);
    shaft.position.y = 9.9;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    col.add(shaft);

    const band = new THREE.Mesh(track(new THREE.TorusGeometry(0.98, 0.11, 8, 18)), brassMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 7.4;
    col.add(band);

    const cap = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 1.15, 2.6)), stoneDarkMat);
    cap.position.y = 18.8;
    col.add(cap);

    // Tall crimson-charcoal velvet banner with brass rod & gold trim
    const banner = new THREE.Mesh(track(new THREE.PlaneGeometry(1.45, 5.8, 1, 5)), bannerMat);
    banner.position.set(0, 11.4, 1.15);
    col.add(banner);
    bannerMeshes.push(banner);

    const bRod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 8)), brassMat);
    bRod.rotation.z = Math.PI / 2;
    bRod.position.set(0, 14.35, 1.15);
    col.add(bRod);

    col.position.set(px, 0, -10.8);
    group.add(col);
  }

  // Sculpted Gothic Iron & Brass Imperial Throne (central focal landmark)
  const dais = new THREE.Group();
  const step1 = new THREE.Mesh(track(new THREE.BoxGeometry(9.6, 0.45, 5.2)), stoneDarkMat);
  step1.position.y = 0.225;
  step1.receiveShadow = true;
  dais.add(step1);
  const step2 = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 0.45, 3.8)), stoneMat);
  step2.position.y = 0.675;
  dais.add(step2);

  // Restrained emerald arcane crest ring inlaid ONLY on Doom's throne dais
  const daisCrest = new THREE.Mesh(
    track(new THREE.RingGeometry(1.65, 1.92, 32)),
    track(new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.42, side: THREE.DoubleSide }))
  );
  daisCrest.rotation.x = -Math.PI / 2;
  daisCrest.position.set(0, 0.92, 0.8);
  dais.add(daisCrest);

  const seat = new THREE.Mesh(track(new THREE.BoxGeometry(2.55, 0.9, 2.05)), ironMat);
  seat.position.set(0, 1.35, -0.35);
  dais.add(seat);

  const backMain = new THREE.Mesh(track(new THREE.BoxGeometry(2.7, 5.2, 0.42)), ironMat);
  backMain.position.set(0, 3.85, -1.25);
  dais.add(backMain);

  const backInlay = new THREE.Mesh(track(new THREE.BoxGeometry(1.9, 4.1, 0.16)), brassMat);
  backInlay.position.set(0, 3.85, -1.04);
  dais.add(backInlay);

  const backCore = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 3.5, 0.12)), stoneDarkMat);
  backCore.position.set(0, 3.85, -0.98);
  dais.add(backCore);

  // Restrained emerald emblem gem inside throne crest
  const emblemMat = track(new THREE.MeshBasicMaterial({ color: 0x34d399 }));
  const emblem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.28, 0)), emblemMat);
  emblem.position.set(0, 4.85, -0.88);
  dais.add(emblem);

  for (const sx of [-1.25, 1.25]) {
    const buttress = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 6.2, 0.65)), ironMat);
    buttress.position.set(sx, 4.0, -1.2);
    dais.add(buttress);
    const finial = new THREE.Mesh(track(new THREE.ConeGeometry(0.28, 1.35, 6)), brassMat);
    finial.position.set(sx, 7.65, -1.2);
    dais.add(finial);
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, 1.15, 2.05)), ironMat);
    arm.position.set(sx, 2.1, -0.35);
    dais.add(arm);
  }
  dais.position.set(0, 0, -9.8);
  group.add(dais);

  // Warm AMBER-IVORY torchlight braziers flanking the hall (cinematic gothic mood!)
  for (const bx of [-14.2, -5.8, 5.8, 14.2]) {
    const brazier = new THREE.Group();
    const stand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.42, 1.9, 10)), ironMat);
    stand.position.y = 0.95;
    brazier.add(stand);

    const bowl = new THREE.Mesh(track(new THREE.CylinderGeometry(0.68, 0.34, 0.56, 12)), brassMat);
    bowl.position.y = 2.05;
    brazier.add(bowl);

    const fire = makeFlameCluster(track, textures.smokeMap, 0xff6b1f, 0xffe09c, 0.85);
    fire.group.position.y = 2.38;
    brazier.add(fire.group);
    flameClusters.push(fire);

    brazier.position.set(bx, 0, -5.4);
    group.add(brazier);

    const tl = new THREE.PointLight(0xffa452, 8.8, 18, 2);
    tl.position.set(bx, 3.3, -4.6);
    group.add(tl);
    torchLights.push(tl);
  }

  // Subtle emerald rim ONLY behind throne emblem
  const daisGlow = new THREE.PointLight(0x10b981, 3.2, 7.5, 2);
  daisGlow.position.set(0, 4.4, -8.8);
  group.add(daisGlow);

  // Side armored sentinel statues framing combat edge
  for (const side of [-1, 1]) {
    const st = new THREE.Group();
    const ped = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 1.4, 2.1)), stoneDarkMat);
    ped.position.y = 0.7;
    st.add(ped);
    const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.62, 2.4, 12)), stoneMat);
    body.position.y = 2.6;
    st.add(body);
    const chest = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.82, 0.62)), ironMat);
    chest.position.y = 3.2;
    st.add(chest);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.35, 12, 10)), stoneMat);
    head.position.y = 4.2;
    st.add(head);
    const halberd = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 5.2, 6)), brassMat);
    halberd.position.set(-side * 0.75, 3.3, 0.3);
    st.add(halberd);
    st.position.set(side * (ARENA_HALF_WIDTH + 1.4), 0, -2.5);
    st.rotation.y = side * -0.42;
    group.add(st);
  }

  // Balanced warm torchlight key + cool moonlit lancet rim (serious gothic contrast!)
  const hemiLight = new THREE.HemisphereLight(0x6e85a3, 0x3b2818, 0.64);
  group.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffead2, 2.25);
  keyLight.position.set(-9, 16, 12);
  configureKeyShadow(keyLight, !isSoftwareGl, 1024);
  group.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x7aa6d6, 1.85);
  rimLight.position.set(12, 14, -10);
  group.add(rimLight);

  const flashLight = new THREE.DirectionalLight(0xbadbff, 0);
  flashLight.position.set(0, 22, -6);
  group.add(flashLight);

  const lightningPoint = new THREE.PointLight(0x7dd3fc, 0, 28, 2);
  lightningPoint.position.set(0, 4, 2);
  group.add(lightningPoint);

  scene.add(group);

  const plumeAnchors: AmbientPlumeAnchor[] = [
    { x: -14.2, y: 2.9, z: -5.4, colorHex: 0x3a322d, size: 1.8, riseSpeed: 0.78, driftX: 0.14, rate: 0.18, opacity: 0.24 },
    { x: 14.2, y: 2.9, z: -5.4, colorHex: 0x3a322d, size: 1.8, riseSpeed: 0.78, driftX: -0.14, rate: 0.18, opacity: 0.24 },
    { x: -5.8, y: 2.9, z: -5.4, colorHex: 0x473a32, size: 1.6, riseSpeed: 0.85, driftX: 0.1, rate: 0.16, opacity: 0.22 },
    { x: 5.8, y: 2.9, z: -5.4, colorHex: 0x473a32, size: 1.6, riseSpeed: 0.85, driftX: -0.1, rate: 0.16, opacity: 0.22 },
  ];

  return {
    id: 'empire',
    group,
    keyLight,
    rimLight,
    flashLight,
    lightningPoint,
    plumeAnchors,
    update(dt: number, elapsed: number, ambientLightningFlash: number) {
      flashLight.intensity = ambientLightningFlash * 2.8;
      glassStormMat.color.setHex(ambientLightningFlash > 0.25 ? 0x9ec9f5 : 0x3b5878);
      lightningPoint.intensity = Math.max(0, lightningPoint.intensity - dt * 45);
      for (let i = 0; i < flameClusters.length; i++) {
        const flick = 0.88 + Math.sin(elapsed * 11 + i * 1.9) * 0.12 + Math.cos(elapsed * 19 + i) * 0.06;
        flameClusters[i].group.scale.set(0.95 + flick * 0.08, flick, 1);
        if (torchLights[i]) torchLights[i].intensity = 7.4 + flick * 3.0;
      }
      for (let i = 0; i < bannerMeshes.length; i++) {
        bannerMeshes[i].rotation.x = Math.sin(elapsed * 1.3 + i * 0.9) * 0.025;
      }
    },
    setShadowConfig(enabled: boolean, mapSize: number) {
      configureKeyShadow(keyLight, enabled && !isSoftwareGl, mapSize);
    },
    dispose() {
      scene.remove(group);
      for (const d of disposables) d.dispose();
    },
  };
}

/**
 * Builds natural multi-octave ridged fBM alpine terrain ranges (NO triangular cone peaks!).
 */
function buildMountainRangeMesh(
  track: <T extends { dispose: () => void }>(item: T) => T,
  width: number,
  depth: number,
  segsX: number,
  segsZ: number,
  maxHeight: number,
  seed: number,
  lowHex: number,
  midHex: number,
  ridgeHex: number,
  rockNormal: THREE.Texture
): THREE.Mesh {
  const geo = track(new THREE.PlaneGeometry(width, depth, segsX, segsZ));
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cLow = new THREE.Color(lowHex);
  const cMid = new THREE.Color(midHex);
  const cRidge = new THREE.Color(ridgeHex);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = x / (width * 0.5); // -1..1
    const nz = (z + depth * 0.5) / depth; // 0 far back .. 1 front edge

    // Smooth amphitheater silhouette: lower in front, high craggy ridges behind
    const backEnvelope = Math.pow(Math.max(0, 1 - nz), 0.72);
    const sideEnvelope = 0.62 + 0.38 * Math.min(1, Math.abs(nx) * 1.15);
    const fbm = ridgedFbm(x * 0.055, z * 0.06, seed, 5);
    const erosion = valueNoise2(x * 0.22, z * 0.14, seed + 99) * 0.22;
    const h = Math.max(0, (fbm - erosion * 0.45) * maxHeight * backEnvelope * sideEnvelope);

    pos.setY(i, h);

    // Rock strata & frost elevation coloring
    const hNorm = Math.min(1, h / Math.max(1, maxHeight * 0.8));
    if (hNorm < 0.48) tmp.copy(cLow).lerp(cMid, hNorm / 0.48);
    else tmp.copy(cMid).lerp(cRidge, (hNorm - 0.48) / 0.52);
    // Subtle horizontal sedimentary bands
    const strata = 0.92 + Math.sin(h * 1.4) * 0.08;
    colors[i * 3] = tmp.r * strata;
    colors[i * 3 + 1] = tmp.g * strata;
    colors[i * 3 + 2] = tmp.b * strata;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      normalMap: rockNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.9,
      metalness: 0.06,
    })
  );
  return new THREE.Mesh(geo, mat);
}

function buildMountainArena(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): ArenaBundle {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const rand = seededRand(88217);

  scene.background = new THREE.Color(0x0c1623);
  scene.fog = new THREE.FogExp2(0x162436, 0.0115);

  group.add(makeSkyDome(track, 0x2f4968, 0x182b42, 0x09111d));

  // Tempest cloud ceiling
  const cloudMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e2f44,
      emissive: 0x112136,
      emissiveIntensity: 0.35,
      roughness: 0.98,
    })
  );
  const cloudGeo = track(new THREE.DodecahedronGeometry(1, 1));
  const cloudMesh = new THREE.InstancedMesh(cloudGeo, cloudMat, 30);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 30; i++) {
    dummy.position.set((rand() - 0.5) * 116, 20 + rand() * 14, -18 - rand() * 54);
    dummy.scale.set(9 + rand() * 12, 2.1 + rand() * 2.4, 5 + rand() * 6);
    dummy.rotation.set(rand() * 0.25, rand() * Math.PI, rand() * 0.2);
    dummy.updateMatrix();
    cloudMesh.setMatrixAt(i, dummy.matrix);
  }
  cloudMesh.instanceMatrix.needsUpdate = true;
  cloudMesh.computeBoundingSphere();
  group.add(cloudMesh);

  // Clean planar basalt storm plateau floor (zero obstructing rocks in combat lane)
  const rockFloorMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x45505e,
      map: textures.rockMap,
      normalMap: textures.rockNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: textures.rockRoughness,
      roughness: 0.88,
      metalness: 0.06,
      clearcoat: 0.12,
      clearcoatRoughness: 0.68,
    })
  );
  const plateau = new THREE.Mesh(track(new THREE.PlaneGeometry(88, 52)), rockFloorMat);
  plateau.rotation.x = -Math.PI / 2;
  plateau.receiveShadow = true;
  group.add(plateau);

  // Eroded cliff drop-off skirt along rear edge of plateau
  const cliffRange = buildMountainRangeMesh(
    track,
    92,
    24,
    64,
    18,
    9.5,
    1024,
    0x161f2c,
    0x273445,
    0x45566c,
    textures.rockNormal
  );
  cliffRange.position.set(0, -1.8, -22);
  group.add(cliffRange);

  // Midground rugged alpine amphitheater ridge
  const midRange = buildMountainRangeMesh(
    track,
    150,
    46,
    78,
    24,
    28,
    4421,
    0x141d29,
    0x243347,
    0x566c86,
    textures.rockNormal
  );
  midRange.position.set(0, -3.2, -46);
  group.add(midRange);

  // Far misty high mountain horizon silhouette
  const farRange = buildMountainRangeMesh(
    track,
    220,
    58,
    84,
    22,
    46,
    7773,
    0x121d2d,
    0x1f3047,
    0x617c9c,
    textures.rockNormal
  );
  farRange.position.set(0, -4.5, -78);
  group.add(farRange);

  // Weathered carved Norse monoliths framing outer edges
  const monolithMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b4452,
      map: textures.rockMap,
      normalMap: textures.rockNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.88,
      metalness: 0.1,
    })
  );
  const runeGlowMat = track(new THREE.MeshBasicMaterial({ color: 0x7ec8f2 }));
  for (const [mx, mz, h, tilt] of [
    [-13.4, -2.8, 5.8, -0.09],
    [-8.1, -6.9, 7.4, 0.06],
    [8.2, -6.8, 7.2, -0.06],
    [13.4, -2.8, 5.6, 0.09],
  ] as [number, number, number, number][]) {
    const stone = new THREE.Group();
    const bodyGeo = track(new THREE.BoxGeometry(1.5, h, 0.95, 2, 5, 2));
    const bp = bodyGeo.attributes.position;
    for (let v = 0; v < bp.count; v++) {
      const py = bp.getY(v);
      const t = (py + h * 0.5) / h;
      const taper = 1 - t * 0.24;
      bp.setX(v, bp.getX(v) * taper + Math.sin(t * 7 + mx) * 0.08);
      bp.setZ(v, bp.getZ(v) * taper);
    }
    bodyGeo.computeVertexNormals();
    const body = new THREE.Mesh(bodyGeo, monolithMat);
    body.position.y = h * 0.48;
    body.castShadow = true;
    stone.add(body);

    const rune = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, h * 0.56, 0.06)), runeGlowMat);
    rune.position.set(0, h * 0.48, 0.48);
    stone.add(rune);

    stone.position.set(mx, 0, mz);
    stone.rotation.z = tilt;
    group.add(stone);
  }

  // Angular fractured basalt shale outcrops strictly off the combat strip
  const rockInst = new THREE.InstancedMesh(track(new THREE.DodecahedronGeometry(0.45, 0)), monolithMat, 36);
  for (let i = 0; i < 36; i++) {
    const zPos = i % 3 === 0 ? 5.8 + rand() * 3.8 : -7.6 - rand() * 8.0;
    dummy.position.set((rand() - 0.5) * 44, 0.08 + rand() * 0.1, zPos);
    const sc = 0.5 + rand() * 1.1;
    dummy.scale.set(sc * 1.75, sc * 0.34, sc * 1.15);
    dummy.rotation.set(rand() * 0.35, rand() * Math.PI, rand() * 0.35);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.computeBoundingSphere();
  group.add(rockInst);

  // Crisp alpine storm lighting
  const hemiLight = new THREE.HemisphereLight(0x7ca7d6, 0x1a222c, 0.72);
  group.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xf1f5ff, 2.3);
  keyLight.position.set(-12, 18, 12);
  configureKeyShadow(keyLight, !isSoftwareGl, 1024);
  group.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x76b0f0, 2.25);
  rimLight.position.set(14, 15, -14);
  group.add(rimLight);

  const flashLight = new THREE.DirectionalLight(0xe0f2fe, 0);
  flashLight.position.set(2, 26, 4);
  group.add(flashLight);

  const lightningPoint = new THREE.PointLight(0x8bc9ff, 0, 30, 2);
  lightningPoint.position.set(0, 4, 2);
  group.add(lightningPoint);

  scene.add(group);

  const plumeAnchors: AmbientPlumeAnchor[] = [
    { x: -14, y: 0.9, z: -8.5, colorHex: 0x56718c, size: 5.8, riseSpeed: 0.25, driftX: 1.75, rate: 0.22, opacity: 0.2 },
    { x: 5, y: 0.8, z: -11.0, colorHex: 0x4f6a84, size: 6.4, riseSpeed: 0.2, driftX: 1.9, rate: 0.2, opacity: 0.18 },
  ];

  return {
    id: 'mountain',
    group,
    keyLight,
    rimLight,
    flashLight,
    lightningPoint,
    plumeAnchors,
    update(dt: number, _elapsed: number, ambientLightningFlash: number, stormIntensity: number) {
      cloudMesh.rotation.y += dt * 0.01 * stormIntensity;
      flashLight.intensity = ambientLightningFlash * 4.6;
      hemiLight.intensity = 0.72 + ambientLightningFlash * 0.8;
      cloudMat.emissiveIntensity = 0.35 + ambientLightningFlash * 1.4;
      lightningPoint.intensity = Math.max(0, lightningPoint.intensity - dt * 45);
    },
    setShadowConfig(enabled: boolean, mapSize: number) {
      configureKeyShadow(keyLight, enabled && !isSoftwareGl, mapSize);
    },
    dispose() {
      scene.remove(group);
      for (const d of disposables) d.dispose();
    },
  };
}

export function buildArena(
  scene: THREE.Scene,
  arenaId: ArenaId,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): ArenaBundle {
  if (arenaId === 'empire') return buildEmpireArena(scene, textures, isSoftwareGl);
  if (arenaId === 'mountain') return buildMountainArena(scene, textures, isSoftwareGl);
  return buildCityArena(scene, textures, isSoftwareGl);
}
