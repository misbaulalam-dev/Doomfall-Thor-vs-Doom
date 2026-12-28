import type { MusicState } from './types';

/**
 * Original adaptive orchestral battle soundtrack engine (zero copyrighted melodies).
 * Synthesizes serious dark-heroic orchestral textures:
 * - Low brass swells (detuned sawtooth through warm low-pass filter)
 * - Driving string ostinato pulses in D minor
 * - Cinematic taiko / timpani war percussion
 * - Dark choir-like formant pad
 *
 * Also provides a working Audio Asset Import Pipeline so players can drop in
 * licensed local audio files (.mp3/.ogg/.wav) for any musical state at runtime.
 */
const D_MINOR = {
  D1: 36.71,
  F1: 43.65,
  G1: 49.0,
  A1: 55.0,
  Bb1: 58.27,
  C2: 65.41,
  D2: 73.42,
  E2: 82.41,
  F2: 87.31,
  G2: 98.0,
  A2: 110.0,
  Bb2: 116.54,
  C3: 130.81,
  D3: 146.83,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
};

export class OrchestralMusicEngine {
  private ctx: AudioContext | null = null;
  private output: GainNode | null = null;
  private bus: GainNode | null = null;
  private state: MusicState = 'menu';
  private step = 0;
  private timerId: number | null = null;
  private customBuffers = new Map<MusicState, AudioBuffer>();
  private mainSoundtrackBuffer: AudioBuffer | null = null;
  private mainSoundtrackName: string | null = null;
  private customSource: AudioBufferSourceNode | null = null;
  private customGain: GainNode | null = null;
  private duckGain: GainNode | null = null;

  public init(ctx: AudioContext, destination: AudioNode): void {
    this.ctx = ctx;
    this.duckGain = ctx.createGain();
    this.duckGain.gain.value = 1.0;
    this.duckGain.connect(destination);

    this.output = ctx.createGain();
    this.output.gain.value = 1.0;
    this.output.connect(this.duckGain);

    this.bus = ctx.createGain();
    this.bus.gain.value = 0.85;
    this.bus.connect(this.output);

    this.startSequencer();
  }

  public duck(amount = 0.48, holdSec = 0.32): void {
    if (!this.ctx || !this.duckGain) return;
    const now = this.ctx.currentTime;
    const g = this.duckGain.gain;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(Math.max(0.2, Math.min(1, amount)), now, 0.03);
    g.setTargetAtTime(1.0, now + holdSec, 0.28);
  }

  public getMainSoundtrackInfo(): { loaded: boolean; name: string | null } {
    return { loaded: this.mainSoundtrackBuffer !== null, name: this.mainSoundtrackName };
  }

  public async importMainSoundtrack(file: File): Promise<boolean> {
    if (!this.ctx) return false;
    try {
      const arrayBuf = await file.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(arrayBuf);
      this.mainSoundtrackBuffer = decoded;
      this.mainSoundtrackName = file.name;
      if (this.state !== 'victory' && this.state !== 'defeat') {
        this.playCustomIfAvailable(this.state);
      }
      return true;
    } catch {
      return false;
    }
  }

  public clearMainSoundtrack(): void {
    this.mainSoundtrackBuffer = null;
    this.mainSoundtrackName = null;
    this.stopCustomSource();
  }

  public getCustomTrackStatus(): Record<MusicState, boolean> {
    return {
      menu: this.customBuffers.has('menu'),
      phase1: this.customBuffers.has('phase1'),
      phase2: this.customBuffers.has('phase2'),
      phase3: this.customBuffers.has('phase3'),
      victory: this.customBuffers.has('victory'),
      defeat: this.customBuffers.has('defeat'),
    };
  }

  public async importCustomTrack(state: MusicState, file: File): Promise<boolean> {
    if (!this.ctx) return false;
    try {
      const arrayBuf = await file.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(arrayBuf);
      this.customBuffers.set(state, decoded);
      if (this.state === state) {
        this.playCustomIfAvailable(state);
      }
      return true;
    } catch {
      return false;
    }
  }

  public setState(next: MusicState): void {
    if (this.state === next) return;
    this.state = next;
    this.step = 0;
    if (!this.ctx || !this.bus) return;
    const hasPerState = this.customBuffers.has(next);
    const useMain = !hasPerState && this.mainSoundtrackBuffer !== null && next !== 'victory' && next !== 'defeat';
    if (hasPerState) {
      this.playCustomIfAvailable(next);
    } else if (useMain) {
      // Keep main soundtrack playing smoothly across menu/combat phase changes without restarting
      if (!this.customSource) {
        this.playCustomIfAvailable(next);
      }
    } else {
      this.stopCustomSource();
      if (next === 'victory') this.playVictoryCadence();
      else if (next === 'defeat') this.playDefeatCadence();
    }
  }

  private playCustomIfAvailable(state: MusicState): void {
    if (!this.ctx || !this.output) return;
    const buf =
      this.customBuffers.get(state) ??
      (state !== 'victory' && state !== 'defeat' ? this.mainSoundtrackBuffer : null);
    if (!buf) return;
    this.stopCustomSource();
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = state !== 'victory' && state !== 'defeat';
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, this.ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.88, this.ctx.currentTime + 0.55);
    src.connect(g);
    g.connect(this.output);
    src.start();
    this.customSource = src;
    this.customGain = g;
  }

  private stopCustomSource(): void {
    if (this.customSource && this.customGain && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.customGain.gain.cancelScheduledValues(now);
        this.customGain.gain.setTargetAtTime(0.001, now, 0.14);
        this.customSource.stop(now + 0.5);
      } catch {
        // Already stopped
      }
    }
    this.customSource = null;
    this.customGain = null;
  }

  private startSequencer(): void {
    if (this.timerId !== null) window.clearInterval(this.timerId);
    // 16th-note pulse tick adapted dynamically by current music state
    this.timerId = window.setInterval(() => {
      if (!this.ctx || !this.bus || this.ctx.state !== 'running') return;
      if (this.customBuffers.has(this.state)) return;
      if (this.state === 'victory' || this.state === 'defeat') return;

      const s = this.step;
      const now = this.ctx.currentTime;
      const barStep = s % 16;

      if (this.state === 'menu') {
        // Dark, atmospheric, slow cinematic tension in D minor
        if (barStep === 0) {
          const roots = [D_MINOR.D2, D_MINOR.Bb1, D_MINOR.G1, D_MINOR.A1];
          const r = roots[Math.floor(s / 16) % roots.length];
          this.playBrassPad(r, 2.8, 0.08, now, 420);
          this.playChoirPad(r * 2, 3.0, 0.055, now);
          this.playTaiko(0.28, now);
        }
        if (barStep === 8) {
          this.playTaiko(0.16, now);
        }
        this.step++;
        return;
      }

      // Combat states share heroic-minor driving motif with escalating layers
      const barIndex = Math.floor(s / 16) % 4;
      const progression = [D_MINOR.D2, D_MINOR.Bb1, D_MINOR.F1, D_MINOR.A1];
      const root = progression[barIndex];

      // Low string rhythmic ostinato
      const ostFreq = barStep % 4 === 2 ? root * 1.5 : root * 2;
      const ostVol = this.state === 'phase1' ? 0.065 : this.state === 'phase2' ? 0.095 : 0.125;
      if (this.state === 'phase1' && barStep % 2 === 0) {
        this.playStringPulse(ostFreq, 0.22, ostVol, now);
      } else if (this.state === 'phase2' && (barStep % 2 === 0 || barStep % 8 === 7)) {
        this.playStringPulse(ostFreq, 0.17, ostVol, now);
      } else if (this.state === 'phase3') {
        this.playStringPulse(ostFreq, 0.14, ostVol, now);
      }

      // Cinematic taiko percussion
      if (barStep === 0) this.playTaiko(this.state === 'phase3' ? 0.56 : 0.42, now);
      if (barStep === 8) this.playTaiko(this.state === 'phase1' ? 0.26 : 0.44, now);
      if (this.state !== 'phase1' && (barStep === 6 || barStep === 14)) {
        this.playTaiko(0.32, now);
      }
      if (this.state === 'phase3' && (barStep === 3 || barStep === 11 || barStep === 15)) {
        this.playTaiko(0.28, now);
      }

      // Heroic original horn motif on bars 0 & 2
      if (barStep === 0) {
        const brassVol = this.state === 'phase3' ? 0.11 : this.state === 'phase2' ? 0.088 : 0.068;
        this.playBrassPad(root, 1.8, brassVol, now, this.state === 'phase3' ? 1150 : 780);
        if (this.state !== 'phase1') {
          this.playBrassPad(root * 1.5, 1.6, brassVol * 0.72, now, 950);
        }
        if (this.state === 'phase3') {
          this.playChoirPad(D_MINOR.D3, 2.0, 0.065, now);
        }
      }

      if (barIndex === 0 && (barStep === 0 || barStep === 6 || barStep === 10) && this.state !== 'phase1') {
        const leadNotes: Record<number, number> = { 0: D_MINOR.A2, 6: D_MINOR.C3, 10: D_MINOR.D3 };
        this.playBrassLead(leadNotes[barStep], 0.36, 0.065, now);
      }

      this.step++;
    }, 185);
  }

  private playBrassPad(freq: number, dur: number, vol: number, t: number, cutoff = 760): void {
    if (!this.ctx || !this.bus) return;
    for (const detune of [-7, 0, 7]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.detune.value = detune;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(cutoff * 0.38, t);
      lp.frequency.exponentialRampToValueAtTime(cutoff, t + dur * 0.25);
      lp.frequency.exponentialRampToValueAtTime(cutoff * 0.45, t + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol * 0.4, t + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.bus);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }
  }

  private playBrassLead(freq: number, dur: number, vol: number, t: number): void {
    if (!this.ctx || !this.bus) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(1650, t + 0.08);
    lp.frequency.exponentialRampToValueAtTime(620, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.bus);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private playStringPulse(freq: number, dur: number, vol: number, t: number): void {
    if (!this.ctx || !this.bus) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.setValueAtTime(840, t);
    bp.frequency.exponentialRampToValueAtTime(260, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.bus);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private playChoirPad(freq: number, dur: number, vol: number, t: number): void {
    if (!this.ctx || !this.bus) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.value = 620; // warm dark "ah/oh" formant
    f1.Q.value = 3.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.55);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(f1);
    f1.connect(g);
    g.connect(this.bus);
    osc.start(t);
    osc.stop(t + dur + 0.08);
  }

  private playTaiko(vol: number, t: number): void {
    if (!this.ctx || !this.bus) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(98, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.24);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(g);
    g.connect(this.bus);
    osc.start(t);
    osc.stop(t + 0.31);
  }

  private playVictoryCadence(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Heroic major resolution (D major brass & choir swell)
    this.playBrassPad(D_MINOR.D2, 3.6, 0.14, now, 1300);
    this.playBrassPad(185.0, 3.2, 0.1, now + 0.12, 1200); // F#3
    this.playBrassPad(D_MINOR.A2, 3.4, 0.12, now + 0.2, 1300);
    this.playChoirPad(293.66, 3.8, 0.09, now + 0.25);
    this.playTaiko(0.65, now);
    this.playTaiko(0.45, now + 0.45);
  }

  private playDefeatCadence(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Somber descending low brass
    this.playBrassPad(D_MINOR.D2, 2.2, 0.11, now, 520);
    this.playBrassPad(D_MINOR.C2, 2.2, 0.1, now + 0.75, 440);
    this.playBrassPad(D_MINOR.Bb1, 3.2, 0.12, now + 1.5, 380);
    this.playChoirPad(D_MINOR.D3 * 0.5, 3.6, 0.07, now + 1.5);
  }

  public dispose(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.stopCustomSource();
    this.ctx = null;
  }
}
