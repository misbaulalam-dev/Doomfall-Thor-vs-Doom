import type { ArenaId, GameSettings, MusicState } from './types';
import { OrchestralMusicEngine } from './music';

/**
 * Serious, multi-layered cinematic Web Audio foley & spatial combat engine.
 * Zero arcade beeps or single-oscillator cartoon pops:
 * - Synthesized convolution hall reverb for arena depth (empire stone hall vs open storm)
 * - Stereo panning + distance attenuation relative to camera center
 * - Layered low-end sub drops, mid-body thuds, filtered noise transients, and metallic clang partials
 * - Distinct Thor storm/Uru-metal audio vs Doctor Doom dark arcane/armor audio
 * - Arena-specific ambient beds (Latverian hearth/wind drone, rainy city storm, howling alpine peak)
 */
export class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private brownNoiseBuffer: AudioBuffer | null = null;
  private ambientNodes: AudioNode[] = [];
  private currentArena: ArenaId = 'city';
  private ambientStarted = false;

  public readonly music = new OrchestralMusicEngine();

  private settings: Pick<
    GameSettings,
    'muted' | 'masterVolume' | 'musicVolume' | 'sfxVolume' | 'stormVolume'
  > = {
    muted: false,
    masterVolume: 0.85,
    musicVolume: 0.68,
    sfxVolume: 0.92,
    stormVolume: 0.48,
  };

  public applySettings(
    s: Pick<GameSettings, 'muted' | 'masterVolume' | 'musicVolume' | 'sfxVolume' | 'stormVolume'>
  ): void {
    this.settings = { ...s };
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.ambientGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const master = s.muted ? 0 : s.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(s.sfxVolume, now, 0.04);
    this.musicGain.gain.setTargetAtTime(s.musicVolume * 0.72, now, 0.08);
    this.ambientGain.gain.setTargetAtTime(s.stormVolume * 0.42, now, 0.12);
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      // Mastering dynamics bus so heavy impacts & thunder never clip on mobile speakers
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4.5;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.18;

      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();

      // Local procedural impulse response reverb (no external IR files needed)
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createImpulseResponse(this.ctx, 2.2, 2.6);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.3;

      this.sfxGain.connect(this.compressor);
      this.sfxGain.connect(this.reverbSend);
      this.reverbSend.connect(this.reverbNode);
      this.reverbNode.connect(this.compressor);

      this.musicGain.connect(this.compressor);
      this.ambientGain.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 3.5, false);
      this.brownNoiseBuffer = this.createNoiseBuffer(this.ctx, 4.0, true);

      this.music.init(this.ctx, this.musicGain);
      this.applySettings(this.settings);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.ambientStarted && this.ctx && this.ambientGain) {
      this.startAmbientBed(this.currentArena);
      this.ambientStarted = true;
    }
  }

  public suspend(): void {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  public resume(): void {
    if (this.ctx && this.ctx.state === 'suspended' && !this.settings.muted) {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMusicState(state: MusicState): void {
    this.music.setState(state);
  }

  public setArena(arena: ArenaId): void {
    if (this.currentArena === arena && this.ambientStarted) return;
    this.currentArena = arena;
    if (this.ctx && this.reverbSend) {
      // Deeper cathedral reverb inside Doom's Empire throne hall
      const wet = arena === 'empire' ? 0.44 : arena === 'mountain' ? 0.34 : 0.24;
      this.reverbSend.gain.setTargetAtTime(wet, this.ctx.currentTime, 0.2);
    }
    if (this.ctx && this.ambientStarted) {
      this.stopAmbientBed();
      this.startAmbientBed(arena);
    }
  }

  private createImpulseResponse(ctx: AudioContext, duration: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        const white = Math.random() * 2 - 1;
        lp = lp * 0.72 + white * 0.28; // warm dark stone reflections
        data[i] = lp * env * 0.7;
      }
    }
    return buffer;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number, brown: boolean): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        if (brown) {
          last = (last + 0.02 * white) / 1.02;
          data[i] = Math.max(-1, Math.min(1, last * 3.1));
        } else {
          last = (last + 0.03 * white) / 1.03;
          data[i] = white * 0.55 + last * 1.1;
        }
      }
    }
    return buf;
  }

  private makeSpatialBus(worldX = 0, distance = 0): AudioNode {
    if (!this.ctx || !this.sfxGain) return this.sfxGain!;
    const atten = Math.max(0.28, 1 - Math.abs(distance) * 0.04);
    const gain = this.ctx.createGain();
    gain.gain.value = atten;

    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.85, Math.min(0.85, worldX / 13.5));
      gain.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      gain.connect(this.sfxGain);
    }
    return gain;
  }

  private stopAmbientBed(): void {
    for (const node of this.ambientNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Already stopped
      }
    }
    this.ambientNodes = [];
  }

  private startAmbientBed(arena: ArenaId): void {
    if (!this.ctx || !this.ambientGain || !this.noiseBuffer || !this.brownNoiseBuffer) return;

    const addNode = <T extends AudioNode>(n: T): T => {
      this.ambientNodes.push(n);
      return n;
    };

    if (arena === 'empire') {
      // Gothic cathedral hall: deep stone wind resonance + crackling emerald braziers
      const drone = addNode(this.ctx.createBufferSource());
      drone.buffer = this.brownNoiseBuffer;
      drone.loop = true;
      const lp = addNode(this.ctx.createBiquadFilter());
      lp.type = 'lowpass';
      lp.frequency.value = 145;
      lp.Q.value = 2.2;
      const dg = addNode(this.ctx.createGain());
      dg.gain.value = 0.65;
      drone.connect(lp);
      lp.connect(dg);
      dg.connect(this.ambientGain);
      drone.start();

      // Subtle low C1 harmonic room hum
      const osc = addNode(this.ctx.createOscillator());
      osc.type = 'sawtooth';
      osc.frequency.value = 41.2;
      const olp = addNode(this.ctx.createBiquadFilter());
      olp.type = 'lowpass';
      olp.frequency.value = 92;
      const og = addNode(this.ctx.createGain());
      og.gain.value = 0.14;
      osc.connect(olp);
      olp.connect(og);
      og.connect(this.ambientGain);
      osc.start();
      return;
    }

    // Outdoor storm layers (City = heavier rain, Mountain = stronger howling wind)
    const isMountain = arena === 'mountain';
    const rain = addNode(this.ctx.createBufferSource());
    rain.buffer = this.noiseBuffer;
    rain.loop = true;
    const rainBP = addNode(this.ctx.createBiquadFilter());
    rainBP.type = 'bandpass';
    rainBP.frequency.value = isMountain ? 2200 : 1450;
    rainBP.Q.value = 0.55;
    const rainG = addNode(this.ctx.createGain());
    rainG.gain.value = isMountain ? 0.14 : 0.34;
    rain.connect(rainBP);
    rainBP.connect(rainG);
    rainG.connect(this.ambientGain);
    rain.start();

    const wind = addNode(this.ctx.createBufferSource());
    wind.buffer = this.brownNoiseBuffer;
    wind.loop = true;
    const windFilter = addNode(this.ctx.createBiquadFilter());
    windFilter.type = 'bandpass';
    windFilter.frequency.value = isMountain ? 340 : 210;
    windFilter.Q.value = isMountain ? 2.8 : 1.5;
    const lfo = addNode(this.ctx.createOscillator());
    const lfoGain = addNode(this.ctx.createGain());
    lfo.frequency.value = isMountain ? 0.16 : 0.11;
    lfoGain.gain.value = isMountain ? 190 : 85;
    lfo.connect(lfoGain);
    lfoGain.connect(windFilter.frequency);
    const windG = addNode(this.ctx.createGain());
    windG.gain.value = isMountain ? 0.68 : 0.52;
    wind.connect(windFilter);
    windFilter.connect(windG);
    windG.connect(this.ambientGain);
    wind.start();
    lfo.start();
  }

  public playFootstep(heavyArmor = false, worldX = 0): void {
    if (!this.ctx || !this.brownNoiseBuffer || !this.noiseBuffer || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const bus = this.makeSpatialBus(worldX, 0);

    // Boot thud
    const thud = this.ctx.createBufferSource();
    thud.buffer = this.brownNoiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(heavyArmor ? 165 : 220, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(heavyArmor ? 0.22 : 0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    thud.connect(lp);
    lp.connect(g);
    g.connect(bus);
    thud.start(now, Math.random() * 2.0, 0.11);

    // Subtle metallic armor clink on Doom's greaves / Thor's boots
    const clink = this.ctx.createBufferSource();
    clink.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(heavyArmor ? 2900 : 3800, now);
    bp.Q.value = 5.5;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(heavyArmor ? 0.05 : 0.025, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    clink.connect(bp);
    bp.connect(cg);
    cg.connect(bus);
    clink.start(now, Math.random() * 2.0, 0.06);
  }

  public playThunder(intensity = 0.9, worldX = 0): void {
    if (!this.ctx || !this.brownNoiseBuffer || !this.noiseBuffer || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const bus = this.makeSpatialBus(worldX, Math.abs(worldX) * 0.4);

    // Rolling atmospheric low-frequency roar
    const rumble = this.ctx.createBufferSource();
    rumble.buffer = this.brownNoiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420 + intensity * 380, now);
    lp.frequency.exponentialRampToValueAtTime(58, now + 2.4);
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.001, now);
    rg.gain.linearRampToValueAtTime(0.62 * intensity, now + 0.06);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 2.5 + intensity * 0.8);
    rumble.connect(lp);
    lp.connect(rg);
    rg.connect(bus);
    rumble.start(now, Math.random() * 1.2, 3.4);

    // Sub-bass seismic tail (very low sine drop, not a synth beep)
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(64, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.9);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.38 * intensity, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.98);
    sub.connect(sg);
    sg.connect(bus);
    sub.start(now);
    sub.stop(now + 1.0);
  }

  public playLightningCrack(strength = 1.0, worldX = 0): void {
    if (!this.ctx || !this.noiseBuffer || this.settings.muted) return;
    this.music.duck(0.45, 0.42);
    const now = this.ctx.currentTime;
    const bus = this.makeSpatialBus(worldX, 0);

    // Razor air-snap transient
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2100, now);
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.58 * strength, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    crack.connect(hp);
    hp.connect(cg);
    cg.connect(bus);
    crack.start(now, Math.random() * 1.5, 0.19);

    // Secondary electric arc fizzle bursts
    for (let i = 0; i < 3; i++) {
      const t = now + 0.03 + i * 0.045;
      const arc = this.ctx.createBufferSource();
      arc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3200 + i * 950, t);
      bp.Q.value = 3.2;
      const ag = this.ctx.createGain();
      ag.gain.setValueAtTime(0.24 * strength, t);
      ag.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      arc.connect(bp);
      bp.connect(ag);
      ag.connect(bus);
      arc.start(t, Math.random() * 2.0, 0.1);
    }

    this.playThunder(0.88 * strength, worldX);
  }

  public playImpact(weight = 0.65, metallic = false, worldX = 0): void {
    if (!this.ctx || !this.noiseBuffer || !this.brownNoiseBuffer || this.settings.muted) return;
    if (weight >= 0.6) this.music.duck(0.56, 0.24);
    const now = this.ctx.currentTime;
    const bus = this.makeSpatialBus(worldX, 0);

    // Layer 1: Low-frequency chest/armor punch
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(108 + weight * 26, now);
    sub.frequency.exponentialRampToValueAtTime(29, now + 0.16 + weight * 0.12);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.46 * (0.55 + weight * 0.55), now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.19 + weight * 0.14);
    sub.connect(sg);
    sg.connect(bus);
    sub.start(now);
    sub.stop(now + 0.36);

    // Layer 2: Mid-range physical body crunch (noise, never comical oscillator boing)
    const body = this.ctx.createBufferSource();
    body.buffer = this.brownNoiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(metallic ? 520 : 340, now);
    bp.Q.value = 1.25;
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.48 * weight, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.13 + weight * 0.06);
    body.connect(bp);
    bp.connect(bg);
    bg.connect(bus);
    body.start(now, Math.random() * 2.0, 0.22);

    // Layer 3: Forged Uru/steel transient ring on weapon/armor strikes
    if (metallic) {
      const ratios = [1, 1.47, 2.09];
      const base = 740 + (Math.random() - 0.5) * 80;
      for (const r of ratios) {
        const ring = this.ctx.createOscillator();
        ring.type = 'triangle';
        ring.frequency.setValueAtTime(base * r, now);
        ring.frequency.exponentialRampToValueAtTime(base * r * 0.94, now + 0.18);
        const rg = this.ctx.createGain();
        rg.gain.setValueAtTime(0.08 * weight, now);
        rg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        ring.connect(rg);
        rg.connect(bus);
        ring.start(now);
        ring.stop(now + 0.2);
      }

      const scrape = this.ctx.createBufferSource();
      scrape.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(3400, now);
      hp.Q.value = 3.6;
      const scg = this.ctx.createGain();
      scg.gain.setValueAtTime(0.18 * weight, now);
      scg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      scrape.connect(hp);
      hp.connect(scg);
      scg.connect(bus);
      scrape.start(now, Math.random() * 1.5, 0.12);
    }
  }

  public playWhoosh(pitch = 1.0, heavy = false, worldX = 0): void {
    if (!this.ctx || !this.noiseBuffer || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const bus = this.makeSpatialBus(worldX, 0);

    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime((heavy ? 180 : 320) * pitch, now);
    f.frequency.exponentialRampToValueAtTime((heavy ? 760 : 1120) * pitch, now + (heavy ? 0.11 : 0.07));
    f.frequency.exponentialRampToValueAtTime((heavy ? 120 : 210) * pitch, now + (heavy ? 0.34 : 0.22));
    f.Q.value = heavy ? 1.15 : 1.55;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(heavy ? 0.34 : 0.22, now + (heavy ? 0.09 : 0.05));
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.36 : 0.24));
    n.connect(f);
    f.connect(g);
    g.connect(bus);
    n.start(now, Math.random() * 1.6, 0.4);
  }

  public playParry(worldX = 0): void {
    if (!this.ctx || !this.noiseBuffer || this.settings.muted) return;
    this.music.duck(0.5, 0.3);
    const now = this.ctx.currentTime;
    const bus = this.makeSpatialBus(worldX, 0);

    // Real heavy steel-on-steel deflection resonance (no high-pitched synth chime)
    const clangPartials = [415, 682, 1108, 1792];
    for (const freq of clangPartials) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + 0.42);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq;
      bp.Q.value = 6.5;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(bp);
      bp.connect(g);
      g.connect(bus);
      osc.start(now);
      osc.stop(now + 0.5);
    }
    this.playImpact(0.95, true, worldX);
  }

  public playEnergyBlast(isEmerald = true, worldX = 0): void {
    if (!this.ctx || !this.brownNoiseBuffer || !this.noiseBuffer || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const bus = this.makeSpatialBus(worldX, 0);

    // Dark sub-harmonic resonance blast (replacing sawtooth laser pew)
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isEmerald ? 132 : 168, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.36);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.32, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sub.connect(sg);
    sg.connect(bus);
    sub.start(now);
    sub.stop(now + 0.4);

    // Filtered arcane air roar
    const roar = this.ctx.createBufferSource();
    roar.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(isEmerald ? 640 : 980, now);
    lp.frequency.exponentialRampToValueAtTime(isEmerald ? 190 : 320, now + 0.34);
    lp.Q.value = 2.0;
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.3, now);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    roar.connect(lp);
    lp.connect(rg);
    rg.connect(bus);
    roar.start(now, Math.random() * 1.4, 0.38);
  }

  public playTeleport(worldX = 0): void {
    if (!this.ctx || !this.brownNoiseBuffer || !this.noiseBuffer || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const bus = this.makeSpatialBus(worldX, 0);

    // Deep spatial vacuum implosion
    const warp = this.ctx.createBufferSource();
    warp.buffer = this.brownNoiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(920, now);
    bp.frequency.exponentialRampToValueAtTime(95, now + 0.24);
    bp.Q.value = 2.4;
    const wg = this.ctx.createGain();
    wg.gain.setValueAtTime(0.001, now);
    wg.gain.linearRampToValueAtTime(0.42, now + 0.05);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    warp.connect(bp);
    bp.connect(wg);
    wg.connect(bus);
    warp.start(now, Math.random() * 1.5, 0.36);

    const boom = this.ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(78, now + 0.04);
    boom.frequency.exponentialRampToValueAtTime(28, now + 0.32);
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.28, now + 0.04);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    boom.connect(bg);
    bg.connect(bus);
    boom.start(now + 0.04);
    boom.stop(now + 0.38);
  }

  public playShieldHit(broken = false, worldX = 0): void {
    if (!this.ctx || !this.noiseBuffer || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const bus = this.makeSpatialBus(worldX, 0);

    if (broken) {
      // Shattering arcane force-field burst
      const shatter = this.ctx.createBufferSource();
      shatter.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1400, now);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.42, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      shatter.connect(hp);
      hp.connect(sg);
      sg.connect(bus);
      shatter.start(now, Math.random() * 1.5, 0.48);
      this.playImpact(0.8, true, worldX);
      return;
    }

    // Resonant low metallic/energy deflection thud
    const sub = this.ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(195, now);
    sub.frequency.exponentialRampToValueAtTime(72, now + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    sub.connect(g);
    g.connect(bus);
    sub.start(now);
    sub.stop(now + 0.22);
  }

  public playAwaken(worldX = 0): void {
    if (!this.ctx || !this.brownNoiseBuffer || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const bus = this.makeSpatialBus(worldX, 0);

    // Cinematic brassy horn swell + deep thunder crack
    const chord = [73.42, 110.0, 146.83, 220.0]; // D2 power chord
    for (const f of chord) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 0.985, now);
      osc.frequency.exponentialRampToValueAtTime(f, now + 0.35);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(240, now);
      lp.frequency.exponentialRampToValueAtTime(1250, now + 0.45);
      lp.frequency.exponentialRampToValueAtTime(320, now + 1.45);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.16);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
      osc.connect(lp);
      lp.connect(g);
      g.connect(bus);
      osc.start(now);
      osc.stop(now + 1.6);
    }
    this.playLightningCrack(1.15, worldX);
  }

  public playTutorialConfirm(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    // Restrained warm brass fifth (not a squeaky arcade chime)
    for (const f of [220, 329.63]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.5);
    }
  }

  public playMenuHover(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.045);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.032, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playMenuConfirm(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(196, now);
    osc.frequency.exponentialRampToValueAtTime(147, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playOutcome(victory: boolean): void {
    this.setMusicState(victory ? 'victory' : 'defeat');
    this.playThunder(victory ? 0.8 : 1.0, 0);
  }

  public dispose(): void {
    this.music.dispose();
    this.stopAmbientBed();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
