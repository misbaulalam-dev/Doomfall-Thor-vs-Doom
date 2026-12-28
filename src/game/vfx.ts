import * as THREE from 'three';
import type { AmbientPlumeAnchor } from './arena';
import { createStormbreakerMesh } from './characters';
import type { ProceduralTextureSet } from './textures';
import type { ArenaId } from './types';

interface ParticleItem {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
  gravity: number;
}

interface SmokeItem {
  sprite: THREE.Sprite;
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  startScale: number;
  endScale: number;
  maxOpacity: number;
}

interface ShockwaveItem {
  mesh: THREE.Mesh;
  active: boolean;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface BoltItem {
  group: THREE.Group;
  lines: THREE.Line[];
  active: boolean;
  life: number;
  maxLife: number;
}

interface TelegraphItem {
  mesh: THREE.Mesh;
  active: boolean;
  life: number;
  maxLife: number;
  radius: number;
  kind: 'lightning' | 'doom_trap' | 'doom_wrath';
}

export interface ProjectileVisual {
  mesh: THREE.Mesh;
  active: boolean;
  kind: 'doom_orb' | 'doom_bolt';
}

const MAX_PARTICLES = 190;
const MAX_SMOKE = 28;
const MAX_RAIN = 280;
const MAX_SHOCKWAVES = 10;
const MAX_BOLTS = 8;
const MAX_TELEGRAPHS = 8;
const MAX_PROJECTILES = 14;

const _dummy = new THREE.Object3D();

export class VfxSystem {
  private group = new THREE.Group();
  private disposables: { dispose: () => void }[] = [];

  private particles: ParticleItem[] = [];
  private particleMesh: THREE.InstancedMesh;

  private smokePool: SmokeItem[] = [];
  private smokeDensityRatio = 0.85;
  private plumeAnchors: AmbientPlumeAnchor[] = [];
  private plumeTimers: number[] = [];

  private rainMesh: THREE.InstancedMesh;
  private rainMat: THREE.MeshBasicMaterial;
  private rainPositions: Float32Array;
  private rainSpeeds: Float32Array;
  private baseRainCount = MAX_RAIN;
  private arenaRainScale = 1.0;
  private rainWindX = -3.2;

  private shockwaves: ShockwaveItem[] = [];
  private bolts: BoltItem[] = [];
  private telegraphs: TelegraphItem[] = [];
  public projectiles: ProjectileVisual[] = [];
  public thrownAxeMesh: THREE.Group;

  private trailPoints: THREE.Vector3[] = [];
  private trailLine: THREE.Line;
  private trailLife = 0;

  private textures: ProceduralTextureSet;

  constructor(scene: THREE.Scene, textures: ProceduralTextureSet) {
    this.textures = textures;
    const track = <T extends { dispose: () => void }>(item: T): T => {
      this.disposables.push(item);
      return item;
    };

    // Pooled spark/debris InstancedMesh
    const pGeo = track(new THREE.BoxGeometry(0.14, 0.14, 0.14));
    const pMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.94,
      })
    );
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Vector3(),
        life: 0,
        maxLife: 0.5,
        scale: 1,
        color: new THREE.Color(0x38bdf8),
        gravity: -22,
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, this.particles[i].color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.group.add(this.particleMesh);

    // Pooled soft smoke / mist / ember plume sprites
    for (let i = 0; i < MAX_SMOKE; i++) {
      const mat = track(
        new THREE.SpriteMaterial({
          map: textures.smokeMap,
          color: 0x4b5563,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      this.smokePool.push({
        sprite,
        active: false,
        life: 0,
        maxLife: 3.5,
        vx: 0,
        vy: 0.8,
        startScale: 1,
        endScale: 3,
        maxOpacity: 0.25,
      });
    }

    // Pooled angled rain streaks (kept behind close foreground camera plane)
    const rainGeo = track(new THREE.BoxGeometry(0.011, 0.72, 0.011));
    this.rainMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x9ec5e8,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      })
    );
    this.rainMesh = new THREE.InstancedMesh(rainGeo, this.rainMat, MAX_RAIN);
    this.rainMesh.frustumCulled = false;
    this.rainPositions = new Float32Array(MAX_RAIN * 3);
    this.rainSpeeds = new Float32Array(MAX_RAIN);
    for (let i = 0; i < MAX_RAIN; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 42;
      this.rainPositions[i * 3 + 1] = Math.random() * 19;
      this.rainPositions[i * 3 + 2] = -10 + Math.random() * 11.8;
      this.rainSpeeds[i] = 22 + Math.random() * 11;
    }
    this.group.add(this.rainMesh);

    // Pooled Ground Shockwave Rings
    const swGeo = track(new THREE.RingGeometry(0.68, 1.0, 32));
    swGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const mat = track(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const mesh = new THREE.Mesh(swGeo, mat);
      mesh.visible = false;
      mesh.position.y = 0.08;
      this.group.add(mesh);
      this.shockwaves.push({ mesh, active: false, life: 0, maxLife: 0.45, maxScale: 4 });
    }

    // Pooled Branching Lightning Bolts (main + 2 forks)
    for (let i = 0; i < MAX_BOLTS; i++) {
      const bGroup = new THREE.Group();
      bGroup.visible = false;
      const lines: THREE.Line[] = [];
      for (let b = 0; b < 3; b++) {
        const segs = b === 0 ? 12 : 6;
        const arr = new Float32Array((segs + 1) * 3);
        const geo = track(new THREE.BufferGeometry());
        geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
        const mat = track(
          new THREE.LineBasicMaterial({
            color: b === 0 ? 0xf0f9ff : 0x38bdf8,
            transparent: true,
            opacity: 0.95,
          })
        );
        const line = new THREE.Line(geo, mat);
        bGroup.add(line);
        lines.push(line);
      }
      this.group.add(bGroup);
      this.bolts.push({ group: bGroup, lines, active: false, life: 0, maxLife: 0.24 });
    }

    // Pooled Ground Telegraph Decals
    const tgGeo = track(new THREE.PlaneGeometry(2, 2));
    tgGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < MAX_TELEGRAPHS; i++) {
      const mat = track(
        new THREE.MeshBasicMaterial({
          map: textures.lightningRingMap,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      const mesh = new THREE.Mesh(tgGeo, mat);
      mesh.visible = false;
      mesh.position.y = 0.04;
      this.group.add(mesh);
      this.telegraphs.push({ mesh, active: false, life: 0, maxLife: 0.5, radius: 2.5, kind: 'lightning' });
    }

    // Pooled Emerald Energy Projectiles
    const orbGeo = track(new THREE.IcosahedronGeometry(0.36, 1));
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const mat = track(
        new THREE.MeshBasicMaterial({
          color: 0x34d399,
          transparent: true,
          opacity: 0.95,
        })
      );
      const mesh = new THREE.Mesh(orbGeo, mat);
      mesh.visible = false;
      const halo = new THREE.Mesh(
        track(new THREE.IcosahedronGeometry(0.5, 0)),
        track(
          new THREE.MeshBasicMaterial({
            color: 0x10b981,
            wireframe: true,
            transparent: true,
            opacity: 0.6,
          })
        )
      );
      mesh.add(halo);
      this.group.add(mesh);
      this.projectiles.push({ mesh, active: false, kind: 'doom_orb' });
    }

    // Thrown Stormbreaker standalone world mesh
    this.thrownAxeMesh = createStormbreakerMesh(track);
    this.thrownAxeMesh.visible = false;
    this.thrownAxeMesh.scale.setScalar(1.18);
    this.group.add(this.thrownAxeMesh);

    // Weapon swing/throw trail ribbon
    const tArr = new Float32Array(12 * 3);
    const tGeo = track(new THREE.BufferGeometry());
    tGeo.setAttribute('position', new THREE.BufferAttribute(tArr, 3));
    const tMat = track(
      new THREE.LineBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.trailLine = new THREE.Line(tGeo, tMat);
    this.trailLine.visible = false;
    this.group.add(this.trailLine);

    scene.add(this.group);
  }

  public configureForArena(arenaId: ArenaId, anchors: AmbientPlumeAnchor[]): void {
    this.plumeAnchors = anchors;
    this.plumeTimers = anchors.map(() => Math.random() * 0.5);

    // Clear active smoke sprites cleanly when switching environments
    for (const s of this.smokePool) {
      s.active = false;
      s.sprite.visible = false;
    }

    if (arenaId === 'empire') {
      // Indoor gothic throne hall — zero rain
      this.arenaRainScale = 0;
      this.rainWindX = 0;
    } else if (arenaId === 'mountain') {
      // Windswept alpine mist rain
      this.arenaRainScale = 0.65;
      this.rainWindX = -7.8;
      this.rainMat.color.setHex(0xb8dcf5);
      this.rainMat.opacity = 0.24;
    } else {
      // Heavy urban storm
      this.arenaRainScale = 1.0;
      this.rainWindX = -3.2;
      this.rainMat.color.setHex(0x9ec5e8);
      this.rainMat.opacity = 0.3;
    }
    this.applyRainCount();
  }

  public setRainDensityRatio(ratio: number): void {
    this.baseRainCount = Math.floor(MAX_RAIN * THREE.MathUtils.clamp(ratio, 0, 1));
    this.applyRainCount();
  }

  public setSmokeDensityRatio(ratio: number): void {
    this.smokeDensityRatio = THREE.MathUtils.clamp(ratio, 0, 1);
  }

  private applyRainCount(): void {
    const count = Math.floor(this.baseRainCount * this.arenaRainScale);
    this.rainMesh.count = count;
    this.rainMesh.visible = count > 0;
  }

  public spawnSmoke(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    startScale: number,
    endScale: number,
    vx: number,
    vy: number,
    maxOpacity = 0.28,
    duration = 3.2
  ): void {
    for (const s of this.smokePool) {
      if (s.active) continue;
      s.active = true;
      s.life = duration;
      s.maxLife = duration;
      s.vx = vx + (Math.random() - 0.5) * 0.25;
      s.vy = vy * (0.85 + Math.random() * 0.3);
      s.startScale = startScale;
      s.endScale = endScale;
      s.maxOpacity = maxOpacity;
      s.sprite.position.set(x + (Math.random() - 0.5) * 0.55, y, z + (Math.random() - 0.5) * 0.45);
      s.sprite.scale.setScalar(startScale);
      s.sprite.material.color.setHex(colorHex);
      s.sprite.material.opacity = 0;
      s.sprite.visible = true;
      return;
    }
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed: number,
    scale = 1.0,
    gravity = -22
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.pos.set(x + (Math.random() - 0.5) * 0.35, y + (Math.random() - 0.5) * 0.35, z + (Math.random() - 0.5) * 0.35);
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.85);
      p.vel.set(Math.cos(angle) * spd, (0.35 + Math.random() * 0.9) * spd, Math.sin(angle) * spd * 0.65);
      p.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      p.maxLife = 0.25 + Math.random() * 0.42;
      p.life = p.maxLife;
      p.scale = scale * (0.65 + Math.random() * 0.75);
      p.color.setHex(colorHex);
      p.gravity = gravity;
      this.particleMesh.setColorAt(i, p.color);
      spawned++;
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  public spawnShockwave(x: number, y: number, colorHex: number, maxScale: number, duration = 0.42): void {
    for (const sw of this.shockwaves) {
      if (sw.active) continue;
      sw.active = true;
      sw.life = duration;
      sw.maxLife = duration;
      sw.maxScale = maxScale;
      sw.mesh.position.set(x, Math.max(0.08, y), 0);
      sw.mesh.scale.setScalar(0.35);
      (sw.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = 0.95;
      sw.mesh.visible = true;
      return;
    }
  }

  public spawnLightningBolt(
    startX: number,
    startY: number,
    startZ: number,
    endX: number,
    endY: number,
    endZ: number,
    colorHex = 0x38bdf8,
    duration = 0.22
  ): void {
    for (const bolt of this.bolts) {
      if (bolt.active) continue;
      bolt.active = true;
      bolt.life = duration;
      bolt.maxLife = duration;
      bolt.group.visible = true;

      const mainLine = bolt.lines[0];
      const mainAttr = mainLine.geometry.attributes.position as THREE.BufferAttribute;
      const segs = mainAttr.count - 1;
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const j = s === 0 || s === segs ? 0 : 1.0 - Math.abs(t - 0.5) * 1.1;
        mainAttr.setXYZ(
          s,
          THREE.MathUtils.lerp(startX, endX, t) + (Math.random() - 0.5) * 1.45 * j,
          THREE.MathUtils.lerp(startY, endY, t) + (Math.random() - 0.5) * 0.45 * j,
          THREE.MathUtils.lerp(startZ, endZ, t) + (Math.random() - 0.5) * 1.1 * j
        );
      }
      mainAttr.needsUpdate = true;
      (mainLine.material as THREE.LineBasicMaterial).color.setHex(0xe0f2fe);
      (mainLine.material as THREE.LineBasicMaterial).opacity = 1;

      for (let b = 1; b < bolt.lines.length; b++) {
        const bl = bolt.lines[b];
        const attr = bl.geometry.attributes.position as THREE.BufferAttribute;
        const branchT = 0.25 + Math.random() * 0.45;
        const idx = Math.floor(branchT * segs);
        const bx = mainAttr.getX(idx);
        const by = mainAttr.getY(idx);
        const bz = mainAttr.getZ(idx);
        const dirX = (Math.random() < 0.5 ? -1 : 1) * (1.8 + Math.random() * 2.2);
        const dirY = -(1.5 + Math.random() * 2.8);
        const bSegs = attr.count - 1;
        for (let s = 0; s <= bSegs; s++) {
          const t = s / bSegs;
          attr.setXYZ(
            s,
            bx + dirX * t + (Math.random() - 0.5) * 0.55 * t,
            by + dirY * t,
            bz + (Math.random() - 0.5) * 0.85 * t
          );
        }
        attr.needsUpdate = true;
        (bl.material as THREE.LineBasicMaterial).color.setHex(colorHex);
        (bl.material as THREE.LineBasicMaterial).opacity = 0.85;
      }
      return;
    }
  }

  public spawnTelegraph(
    x: number,
    radius: number,
    duration: number,
    kind: 'lightning' | 'doom_trap' | 'doom_wrath'
  ): void {
    for (const tg of this.telegraphs) {
      if (tg.active) continue;
      tg.active = true;
      tg.life = duration;
      tg.maxLife = duration;
      tg.radius = radius;
      tg.kind = kind;
      tg.mesh.position.set(x, 0.045, 0);
      const mat = tg.mesh.material as THREE.MeshBasicMaterial;
      mat.map = kind === 'lightning' ? this.textures.lightningRingMap : this.textures.sigilMap;
      mat.color.setHex(kind === 'lightning' ? 0x7dd3fc : kind === 'doom_wrath' ? 0x4ade80 : 0x10b981);
      mat.opacity = 0.9;
      tg.mesh.scale.setScalar(radius);
      tg.mesh.visible = true;
      return;
    }
  }

  public clearTelegraphsByKind(kind: 'doom_wrath' | 'doom_trap' | 'lightning'): void {
    for (const tg of this.telegraphs) {
      if (tg.active && tg.kind === kind) {
        tg.active = false;
        tg.mesh.visible = false;
      }
    }
  }

  public recordTrailPoint(x: number, y: number, z: number, colorHex = 0x7dd3fc): void {
    this.trailPoints.push(new THREE.Vector3(x, y, z));
    if (this.trailPoints.length > 12) this.trailPoints.shift();
    this.trailLife = 0.16;
    const attr = this.trailLine.geometry.attributes.position as THREE.BufferAttribute;
    const last = this.trailPoints[this.trailPoints.length - 1];
    for (let i = 0; i < 12; i++) {
      const p = this.trailPoints[Math.min(i, this.trailPoints.length - 1)] ?? last;
      attr.setXYZ(i, p.x, p.y, p.z);
    }
    attr.needsUpdate = true;
    (this.trailLine.material as THREE.LineBasicMaterial).color.setHex(colorHex);
    this.trailLine.visible = true;
  }

  public resetProjectiles(): void {
    for (const p of this.projectiles) {
      p.active = false;
      p.mesh.visible = false;
    }
    for (const tg of this.telegraphs) {
      tg.active = false;
      tg.mesh.visible = false;
    }
    this.thrownAxeMesh.visible = false;
  }

  public update(dt: number, elapsed: number): void {
    // Emit ambient plumes (wreckage fire smoke / emerald brazier wisps / mountain mist)
    if (this.smokeDensityRatio > 0.05) {
      for (let i = 0; i < this.plumeAnchors.length; i++) {
        const a = this.plumeAnchors[i];
        this.plumeTimers[i] -= dt * this.smokeDensityRatio * a.rate * 2.2;
        if (this.plumeTimers[i] <= 0) {
          this.plumeTimers[i] = 0.8 + Math.random() * 0.65;
          this.spawnSmoke(a.x, a.y, a.z, a.colorHex, a.size * 0.55, a.size * 1.45, a.driftX, a.riseSpeed, a.opacity, 3.8);
        }
      }
    }

    // Update smoke/mist sprites
    for (const s of this.smokePool) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        s.sprite.visible = false;
        continue;
      }
      const prog = 1 - s.life / s.maxLife;
      s.sprite.position.x += s.vx * dt;
      s.sprite.position.y += s.vy * dt;
      const sc = THREE.MathUtils.lerp(s.startScale, s.endScale, prog);
      s.sprite.scale.setScalar(sc);
      const fade = prog < 0.22 ? prog / 0.22 : (1 - prog) / 0.78;
      s.sprite.material.opacity = fade * s.maxOpacity;
    }

    // Update particles
    let dirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vel.y += p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < 0.06) {
        p.pos.y = 0.06;
        p.vel.y = Math.abs(p.vel.y) * 0.38;
        p.vel.x *= 0.72;
        p.vel.z *= 0.72;
      }
      const s = p.scale * (p.life / p.maxLife);
      _dummy.position.copy(p.pos);
      _dummy.rotation.set(p.rot.x + elapsed * 8, p.rot.y + elapsed * 6, p.rot.z);
      _dummy.scale.setScalar(Math.max(0.01, s));
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (dirty) this.particleMesh.instanceMatrix.needsUpdate = true;

    // Update rain streaks
    const activeRain = this.rainMesh.count;
    if (activeRain > 0) {
      const tilt = THREE.MathUtils.clamp(this.rainWindX * 0.042, -0.35, 0.35);
      for (let i = 0; i < activeRain; i++) {
        const idx = i * 3;
        this.rainPositions[idx] += this.rainWindX * dt;
        this.rainPositions[idx + 1] -= this.rainSpeeds[i] * dt;
        if (this.rainPositions[idx + 1] < 0) {
          this.rainPositions[idx] = (Math.random() - 0.5) * 44 + 2;
          this.rainPositions[idx + 1] = 17 + Math.random() * 5;
        }
        _dummy.position.set(
          this.rainPositions[idx],
          this.rainPositions[idx + 1],
          this.rainPositions[idx + 2]
        );
        _dummy.rotation.set(0, 0, tilt);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }

    // Update shockwaves
    for (const sw of this.shockwaves) {
      if (!sw.active) continue;
      sw.life -= dt;
      if (sw.life <= 0) {
        sw.active = false;
        sw.mesh.visible = false;
        continue;
      }
      const prog = 1 - sw.life / sw.maxLife;
      const eased = 1 - Math.pow(1 - prog, 2.5);
      sw.mesh.scale.setScalar(0.4 + eased * sw.maxScale);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.9;
    }

    // Update lightning bolts
    for (const bolt of this.bolts) {
      if (!bolt.active) continue;
      bolt.life -= dt;
      if (bolt.life <= 0) {
        bolt.active = false;
        bolt.group.visible = false;
        continue;
      }
      const alpha = bolt.life / bolt.maxLife;
      for (const l of bolt.lines) {
        (l.material as THREE.LineBasicMaterial).opacity = alpha;
      }
    }

    // Update telegraph decals
    for (const tg of this.telegraphs) {
      if (!tg.active) continue;
      tg.life -= dt;
      if (tg.life <= 0) {
        tg.active = false;
        tg.mesh.visible = false;
        continue;
      }
      const prog = 1 - tg.life / tg.maxLife;
      tg.mesh.rotation.y += dt * (tg.kind === 'doom_wrath' ? 3.5 : 2.1);
      const pulse = 0.88 + Math.sin(elapsed * 24) * 0.12;
      tg.mesh.scale.setScalar(tg.radius * (0.72 + prog * 0.28) * pulse);
      (tg.mesh.material as THREE.MeshBasicMaterial).opacity = 0.45 + prog * 0.5;
    }

    // Fade weapon trail
    if (this.trailLife > 0) {
      this.trailLife -= dt;
      (this.trailLine.material as THREE.LineBasicMaterial).opacity = Math.max(0, this.trailLife / 0.16);
      if (this.trailLife <= 0) {
        this.trailLine.visible = false;
        this.trailPoints.length = 0;
      }
    }
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
