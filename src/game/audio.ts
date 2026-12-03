// Procedural Web Audio API sound engine: terrifying atmospheric horror in Dark Mode & serene melodic nature in Light Mode
import { BackgroundGiantKind, ColossalMonsterKind, LightingMode } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientDarkGain: GainNode | null = null;
  private ambientSubGain: GainNode | null = null;
  private ambientShiverGain: GainNode | null = null;
  private ambientLightPadGain: GainNode | null = null;
  private ambientLightBreezeGain: GainNode | null = null;
  private ambientTimerId: number | null = null;
  private ambientStarted = false;
  private muted = false;
  private lightingMode: LightingMode = 'dark';
  private noiseBuffer: AudioBuffer | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setLightingMode(mode: LightingMode): void {
    this.lightingMode = mode;
    this.syncAmbientMix();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.74, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.74;
      this.masterGain.connect(this.ctx.destination);
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.ambientStarted) {
      this.startAmbientSoundscapes();
    }
    this.syncAmbientMix();
  }

  private syncAmbientMix(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const isLight = this.lightingMode === 'light';
    if (this.ambientDarkGain) {
      this.ambientDarkGain.gain.setTargetAtTime(isLight ? 0.0001 : 0.24, now, 0.35);
    }
    if (this.ambientSubGain) {
      this.ambientSubGain.gain.setTargetAtTime(isLight ? 0.0001 : 0.072, now, 0.35);
    }
    if (this.ambientShiverGain) {
      this.ambientShiverGain.gain.setTargetAtTime(isLight ? 0.0001 : 0.032, now, 0.35);
    }
    if (this.ambientLightPadGain) {
      this.ambientLightPadGain.gain.setTargetAtTime(isLight ? 0.052 : 0.0001, now, 0.35);
    }
    if (this.ambientLightBreezeGain) {
      this.ambientLightBreezeGain.gain.setTargetAtTime(isLight ? 0.042 : 0.0001, now, 0.35);
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.025 * white) / 1.025;
      lastOut = data[i];
      data[i] *= 3.4;
    }
    this.noiseBuffer = buffer;
  }

  private playNoiseBurst(
    startTime: number,
    duration: number,
    freqStart: number,
    freqEnd: number,
    q: number,
    peakGain: number,
    filterType: BiquadFilterType = 'bandpass',
    attack = 0.04
  ): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(40, freqStart), startTime);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);
    }
    filter.Q.value = q;

    const gain = this.ctx.createGain();
    const atk = Math.min(duration * 0.45, attack);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(Math.max(0.001, peakGain), startTime + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(startTime, Math.random() * 0.9, duration + 0.04);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  private startAmbientSoundscapes(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    this.ambientStarted = true;
    const isLight = this.lightingMode === 'light';

    // 1. DARK MODE TERRIFYING HORROR AMBIENT LAYERS
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 195;
    filter.Q.value = 2.8;

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.065;
    lfoGain.gain.value = 95;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    this.ambientDarkGain = this.ctx.createGain();
    this.ambientDarkGain.gain.value = isLight ? 0.0001 : 0.24;

    src.connect(filter);
    filter.connect(this.ambientDarkGain);
    this.ambientDarkGain.connect(this.masterGain);
    src.start();

    const subA = this.ctx.createOscillator();
    const subB = this.ctx.createOscillator();
    this.ambientSubGain = this.ctx.createGain();
    subA.type = 'sine';
    subB.type = 'triangle';
    subA.frequency.value = 38;
    subB.frequency.value = 40.9;
    this.ambientSubGain.gain.value = isLight ? 0.0001 : 0.072;

    const subFilter = this.ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.value = 110;

    subA.connect(subFilter);
    subB.connect(subFilter);
    subFilter.connect(this.ambientSubGain);
    this.ambientSubGain.connect(this.masterGain);
    subA.start();
    subB.start();

    // Eerie minor-second bowed metal shimmer for dread
    const dreadA = this.ctx.createOscillator();
    const dreadB = this.ctx.createOscillator();
    dreadA.type = 'sawtooth';
    dreadB.type = 'sawtooth';
    dreadA.frequency.value = 110;
    dreadB.frequency.value = 116.5;
    const dreadBp = this.ctx.createBiquadFilter();
    dreadBp.type = 'bandpass';
    dreadBp.frequency.value = 280;
    dreadBp.Q.value = 3.6;
    const dreadLfo = this.ctx.createOscillator();
    const dreadLfoG = this.ctx.createGain();
    dreadLfo.frequency.value = 0.09;
    dreadLfoG.gain.value = 110;
    dreadLfo.connect(dreadLfoG);
    dreadLfoG.connect(dreadBp.frequency);
    dreadLfo.start();
    this.ambientShiverGain = this.ctx.createGain();
    this.ambientShiverGain.gain.value = isLight ? 0.0001 : 0.032;
    dreadA.connect(dreadBp);
    dreadB.connect(dreadBp);
    dreadBp.connect(this.ambientShiverGain);
    this.ambientShiverGain.connect(this.masterGain);
    dreadA.start();
    dreadB.start();

    // 2. LIGHT MODE SERENE & BEAUTIFUL HARMONIC PAD + SOFT MEADOW BREEZE
    this.ambientLightPadGain = this.ctx.createGain();
    this.ambientLightPadGain.gain.value = isLight ? 0.052 : 0.0001;
    const lightFilter = this.ctx.createBiquadFilter();
    lightFilter.type = 'lowpass';
    lightFilter.frequency.value = 640;
    lightFilter.connect(this.ambientLightPadGain);
    this.ambientLightPadGain.connect(this.masterGain);

    const chordFreqs = [261.63, 329.63, 392.0, 587.33]; // Cmaj9 warm chord
    chordFreqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.value = idx === 0 ? 0.34 : 0.22;
      osc.connect(g);
      g.connect(lightFilter);
      osc.start();
    });

    // Gentle sunny meadow stream / soft leaf breeze layer
    const breezeSrc = this.ctx.createBufferSource();
    breezeSrc.buffer = this.noiseBuffer;
    breezeSrc.loop = true;
    const breezeBp = this.ctx.createBiquadFilter();
    breezeBp.type = 'bandpass';
    breezeBp.frequency.value = 1150;
    breezeBp.Q.value = 0.7;
    const breezeLfo = this.ctx.createOscillator();
    const breezeLfoG = this.ctx.createGain();
    breezeLfo.frequency.value = 0.14;
    breezeLfoG.gain.value = 340;
    breezeLfo.connect(breezeLfoG);
    breezeLfoG.connect(breezeBp.frequency);
    breezeLfo.start();
    this.ambientLightBreezeGain = this.ctx.createGain();
    this.ambientLightBreezeGain.gain.value = isLight ? 0.042 : 0.0001;
    breezeSrc.connect(breezeBp);
    breezeBp.connect(this.ambientLightBreezeGain);
    this.ambientLightBreezeGain.connect(this.masterGain);
    breezeSrc.start();

    // Periodic ambient detail: joyful birdsong & harp in Light Mode, terrifying forest silence/monsters in Dark Mode
    if (this.ambientTimerId === null && typeof window !== 'undefined') {
      this.ambientTimerId = window.setInterval(() => {
        if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
        if (this.lightingMode === 'light') {
          this.playLightAmbientDetail();
        } else {
          this.playDarkAmbientHorrorStinger();
        }
      }, 1900);
    }
  }

  private playLightAmbientDetail(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const roll = Math.random();

    if (roll < 0.42) {
      // Melodic nightingale / songbird warble trill
      const motifs = [
        [2100, 2680, 2320, 2940],
        [1920, 2450, 2750, 2240, 2860],
        [2350, 2850, 2520],
      ];
      const phrase = motifs[Math.floor(Math.random() * motifs.length)];
      let offset = 0;
      for (let i = 0; i < phrase.length; i++) {
        const t = now + offset;
        const dur = 0.09 + Math.random() * 0.04;
        const bird = this.ctx.createOscillator();
        bird.type = 'sine';
        const f0 = phrase[i] * (0.94 + Math.random() * 0.12);
        bird.frequency.setValueAtTime(f0, t);
        bird.frequency.exponentialRampToValueAtTime(f0 * (i % 2 === 0 ? 1.24 : 0.88), t + dur * 0.7);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.032, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        bird.connect(g);
        g.connect(this.masterGain);
        bird.start(t);
        bird.stop(t + dur + 0.02);
        offset += dur + 0.035;
      }
    } else if (roll < 0.68) {
      // Two-bird friendly woodland duet chirp
      const voices = [
        { delay: 0, base: 1850 + Math.random() * 350, count: 2 },
        { delay: 0.48, base: 2480 + Math.random() * 420, count: 3 },
      ];
      for (const v of voices) {
        for (let i = 0; i < v.count; i++) {
          const t = now + v.delay + i * 0.13;
          const bird = this.ctx.createOscillator();
          bird.type = 'sine';
          bird.frequency.setValueAtTime(v.base, t);
          bird.frequency.exponentialRampToValueAtTime(v.base * 1.38, t + 0.045);
          bird.frequency.exponentialRampToValueAtTime(v.base * 0.96, t + 0.095);
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.024, t + 0.016);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.105);
          bird.connect(g);
          g.connect(this.masterGain);
          bird.start(t);
          bird.stop(t + 0.12);
        }
      }
    } else if (roll < 0.88) {
      // Sparkling acoustic harp / kalimba wind chime arpeggio
      const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      const notes = 3;
      for (let i = 0; i < notes; i++) {
        const t = now + i * 0.19;
        const freq = scale[Math.floor(Math.random() * scale.length)];
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.036, t + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.35);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 1.4);
      }
    } else {
      // Gentle pastoral wooden flute sigh
      const notes = [523.25, 659.25, 587.33];
      const freq = notes[Math.floor(Math.random() * notes.length)];
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 1.015, now + 0.6);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.026, now + 0.22);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.3);
    }
  }

  private playDarkAmbientHorrorStinger(): void {
    if (!this.ctx || !this.masterGain || Math.random() > 0.72) return;
    const now = this.ctx.currentTime;
    const roll = Math.random();

    if (roll < 0.28) {
      // Terrifying dead-forest eerie silence breath & cold wind through dead branches
      this.playNoiseBurst(now, 1.85, 860, 260, 4.8, 0.048, 'bandpass', 0.45);
    } else if (roll < 0.56) {
      // Unseen forest monster distant guttural growl / wolf-beast echo in dark woods
      const growl = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoG = this.ctx.createGain();
      growl.type = 'sawtooth';
      const base = 78 + Math.random() * 28;
      growl.frequency.setValueAtTime(base, now);
      growl.frequency.exponentialRampToValueAtTime(base * 0.56, now + 1.25);
      lfo.frequency.value = 18;
      lfoG.gain.value = 16;
      lfo.connect(lfoG);
      lfoG.connect(growl.frequency);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(290, now);
      lp.frequency.exponentialRampToValueAtTime(115, now + 1.25);
      lp.Q.value = 3.2;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.062, now + 0.22);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.32);

      growl.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      lfo.start(now);
      growl.start(now);
      lfo.stop(now + 1.36);
      growl.stop(now + 1.36);
      this.playNoiseBurst(now + 0.08, 0.9, 440, 170, 2.4, 0.036, 'bandpass', 0.15);
    } else if (roll < 0.78) {
      // Dry snapping dead twigs & distant eerie forest crow croak in the dark
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.14;
        this.playNoiseBurst(t, 0.055, 1900 - i * 400, 620, 3.8, 0.052, 'bandpass', 0.005);
      }
      const crow = this.ctx.createOscillator();
      crow.type = 'sawtooth';
      crow.frequency.setValueAtTime(520, now + 0.35);
      crow.frequency.exponentialRampToValueAtTime(290, now + 0.62);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 640;
      bp.Q.value = 3.6;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.0001, now + 0.35);
      cg.gain.linearRampToValueAtTime(0.034, now + 0.39);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.66);
      crow.connect(bp);
      bp.connect(cg);
      cg.connect(this.masterGain);
      crow.start(now + 0.35);
      crow.stop(now + 0.68);
    } else {
      // Creepy distant dissonant bell / rusty forest monolith groan
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      oscA.type = 'triangle';
      oscB.type = 'sawtooth';
      const f = 140 + Math.random() * 60;
      oscA.frequency.setValueAtTime(f, now);
      oscA.frequency.exponentialRampToValueAtTime(f * 0.84, now + 1.45);
      oscB.frequency.setValueAtTime(f * 1.059, now); // minor second dread interval
      oscB.frequency.exponentialRampToValueAtTime(f * 0.89, now + 1.45);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 330;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.04, now + 0.34);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);
      oscA.connect(lp);
      oscB.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      oscA.start(now);
      oscB.start(now);
      oscA.stop(now + 1.6);
      oscB.stop(now + 1.6);
    }
  }

  public playFootstep(heavy = false, quiet = false): void {
    if (this.muted || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const isLight = this.lightingMode === 'light';

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = isLight
      ? heavy
        ? 260
        : 410 + Math.random() * 90
      : heavy
        ? 175
        : 290 + Math.random() * 80;
    filter.Q.value = isLight ? 1.1 : 1.5;

    const vol = (quiet ? 0.03 : heavy ? 0.16 : 0.07) * (isLight ? 0.72 : 1);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.14 : 0.08));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 1.2, 0.16);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  public playLadderStep(isRope = false): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = isRope ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(isRope ? 160 : 320 + Math.random() * 45, now);
    osc.frequency.exponentialRampToValueAtTime(isRope ? 110 : 190, now + 0.055);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  public playRopeCreak(intensity = 0.6): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.025, Math.min(0.11, intensity * 0.1));

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const baseF = 185 + Math.random() * 55;
    osc.frequency.setValueAtTime(baseF, now);
    osc.frequency.linearRampToValueAtTime(baseF * 1.24, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(baseF * 0.78, now + 0.24);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 540;
    bp.Q.value = 5.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

    osc.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.27);
    osc.onended = () => {
      osc.disconnect();
      bp.disconnect();
      gain.disconnect();
    };
    this.playNoiseBurst(now, 0.2, 720, 420, 3.2, vol * 0.55, 'bandpass', 0.03);
  }

  public playJump(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const isLight = this.lightingMode === 'light';

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isLight ? 210 : 135, now);
    osc.frequency.exponentialRampToValueAtTime(isLight ? 345 : 220, now + 0.11);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(isLight ? 0.055 : 0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  public playLand(impactVel: number): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const intensity = Math.min(1, Math.max(0.2, impactVel / 700));
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.13);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.15 * intensity, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
    this.playFootstep(true);
  }

  public playPushScrape(): void {
    if (this.muted || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 135 + Math.random() * 35;
    filter.Q.value = 2.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 0.8, 0.12);
  }

  public playCrusherSlam(proximity = 1): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.05, Math.min(0.32, proximity * 0.3));

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.25);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playElectricZap(proximity = 1): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.02, Math.min(0.11, proximity * 0.1));

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1100 + Math.random() * 600, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.06);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playBridgeCrack(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.12);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 460;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playTrapSnap(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(820, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.09);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playLeverClunk(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.15);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 540;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playRelicCollect(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const isLight = this.lightingMode === 'light';
    const notes = isLight ? [659.25, 880.0, 1174.66] : [523.25, 783.99];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = isLight ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + idx * 0.065);
      gain.gain.linearRampToValueAtTime(isLight ? 0.12 : 0.11, now + idx * 0.065 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.065 + (isLight ? 0.56 : 0.48));

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.6);
    });
  }

  public playRockPickup(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.07);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playRockThrow(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.11);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playRockImpact(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    [0, 0.11].forEach((delay, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 640 : 480, now + delay);
      osc.frequency.exponentialRampToValueAtTime(145, now + delay + 0.07);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(idx === 0 ? 0.24 : 0.11, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.12);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + delay);
      osc.stop(now + delay + 0.13);
    });
  }

  public playGiantFootstep(proximity: number, isBoss = false, kind?: ColossalMonsterKind): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const mult = isBoss ? 0.56 : 0.44;
    const vol = Math.max(0.04, Math.min(mult, proximity * mult));
    const now = this.ctx.currentTime;
    const ctx = this.ctx;
    const out = this.masterGain;

    if (kind === 'giant_spider' || kind === 'towering_centipede' || kind === 'giant_scorpion' || kind === 'mantis_horror') {
      // Crisp multi-leg chitin skitter ticks + light hollow ground tap
      const taps = kind === 'towering_centipede' ? 4 : 3;
      for (let i = 0; i < taps; i++) {
        const t = now + i * 0.038;
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime((kind === 'mantis_horror' ? 1280 : 880) + (i % 2) * 260, t);
        osc.frequency.exponentialRampToValueAtTime(210, t + 0.028);

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = kind === 'giant_scorpion' ? 920 : 1420;
        bp.Q.value = 3.6;

        const g = ctx.createGain();
        g.gain.setValueAtTime(vol * 0.34, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);

        osc.connect(bp);
        bp.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.038);
      }
      this.playNoiseBurst(now, 0.08, 1200, 520, 2.2, vol * 0.22, 'bandpass', 0.01);
      return;
    }

    if (kind === 'winged_locust') {
      // Heavy locust wing-beat gust + light claw brush
      this.playNoiseBurst(now, 0.16, 420, 180, 1.8, vol * 0.35, 'bandpass', 0.03);
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol * 0.45, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.17);
      return;
    }

    if (kind === 'colossal_serpent' || kind === 'abyssal_leviathan') {
      // Heavy wet scale slither / abyssal body drag (no boot stomp)
      const isWater = kind === 'abyssal_leviathan';
      this.playNoiseBurst(now, 0.36, isWater ? 520 : 1250, isWater ? 190 : 420, 2.8, vol * 0.38, 'bandpass', 0.07);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isWater ? 48 : 66, now);
      osc.frequency.exponentialRampToValueAtTime(22, now + 0.34);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol * 0.52, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.38);
      return;
    }

    if (kind === 'bone_colossus') {
      // Hollow skeletal step + dry bone clack
      const clack = ctx.createOscillator();
      clack.type = 'square';
      clack.frequency.setValueAtTime(640, now);
      clack.frequency.exponentialRampToValueAtTime(140, now + 0.055);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 880;
      bp.Q.value = 4.0;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(vol * 0.42, now);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      clack.connect(bp);
      bp.connect(cg);
      cg.connect(out);
      clack.start(now);
      clack.stop(now + 0.08);
    } else if (kind === 'armored_juggernaut' || kind === 'armored_ankylo') {
      // Heavy iron-plate / armored-shell clank
      const clang = ctx.createOscillator();
      clang.type = 'triangle';
      clang.frequency.setValueAtTime(kind === 'armored_juggernaut' ? 310 : 220, now);
      clang.frequency.exponentialRampToValueAtTime(84, now + 0.16);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(vol * 0.38, now);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      clang.connect(cg);
      cg.connect(out);
      clang.start(now);
      clang.stop(now + 0.2);
    } else if (kind === 'raptor_alpha' || kind === 'shadow_wolf') {
      // Sharp claw-on-stone scrape + swift thud
      this.playNoiseBurst(now, 0.12, 1650, 580, 2.4, vol * 0.26, 'bandpass', 0.01);
    } else {
      // Gravel/earth crunch under colossal weight
      this.playNoiseBurst(now, 0.22, 340, 110, 1.5, vol * 0.32, 'lowpass', 0.02);
    }

    const osc = ctx.createOscillator();
    osc.type = kind === 'shadow_trex' || kind === 'titan_giant' || kind === 'final_sovereign' ? 'triangle' : 'sine';
    const startFreq =
      isBoss || kind === 'shadow_trex' || kind === 'titan_giant'
        ? 48
        : kind === 'shadow_wolf' || kind === 'raptor_alpha'
          ? 78
          : 62;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(isBoss ? 15 : 21, now + 0.34);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  // Distinct procedural sound per species: terrifying horror in Dark Mode, calm ordinary wildlife cues in Light Mode
  public playMonsterVoice(kind: ColossalMonsterKind, proximity: number, isBoss = false): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;
    const out = this.masterGain;

    if (this.lightingMode === 'light') {
      // Gentle non-scary natural animal call in Light Mode
      const calmVol = Math.max(0.03, Math.min(0.14, proximity * 0.14));
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const isSmall =
        kind === 'giant_spider' ||
        kind === 'towering_centipede' ||
        kind === 'winged_locust' ||
        kind === 'mantis_horror' ||
        kind === 'raptor_alpha';
      const f0 = isSmall ? 540 : 195;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(isSmall ? 680 : 145, now + 0.28);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(calmVol, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.38);
      return;
    }

    const vol = Math.max(0.05, Math.min(0.36, proximity * (isBoss ? 0.38 : 0.28)));

    switch (kind) {
      case 'titan_giant': {
        // Tectonic cavern-horn bellow + heavy breath rasp
        const oscA = ctx.createOscillator();
        const oscB = ctx.createOscillator();
        oscA.type = 'sawtooth';
        oscB.type = 'triangle';
        oscA.frequency.setValueAtTime(54, now);
        oscA.frequency.exponentialRampToValueAtTime(24, now + 1.15);
        oscB.frequency.setValueAtTime(56.5, now);
        oscB.frequency.exponentialRampToValueAtTime(25.2, now + 1.15);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(220, now);
        filter.frequency.exponentialRampToValueAtTime(68, now + 1.1);
        filter.Q.value = 3.5;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(vol * 1.15, now + 0.14);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);

        oscA.connect(filter);
        oscB.connect(filter);
        filter.connect(gain);
        gain.connect(out);
        oscA.start(now);
        oscB.start(now);
        oscA.stop(now + 1.25);
        oscB.stop(now + 1.25);
        this.playNoiseBurst(now + 0.08, 0.95, 290, 120, 2.4, vol * 0.45, 'bandpass', 0.15);
        break;
      }

      case 'bone_colossus': {
        // Dry skeletal rattle clacks + hollow ribcage groan
        for (let i = 0; i < 5; i++) {
          const t = now + i * 0.068;
          const clack = ctx.createOscillator();
          clack.type = 'square';
          clack.frequency.setValueAtTime(760 + (i % 3) * 210, t);
          clack.frequency.exponentialRampToValueAtTime(160, t + 0.04);

          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 980;
          bp.Q.value = 4.5;

          const g = ctx.createGain();
          g.gain.setValueAtTime(vol * 0.65, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);

          clack.connect(bp);
          bp.connect(g);
          g.connect(out);
          clack.start(t);
          clack.stop(t + 0.055);
        }
        const groan = ctx.createOscillator();
        groan.type = 'triangle';
        groan.frequency.setValueAtTime(118, now + 0.08);
        groan.frequency.exponentialRampToValueAtTime(42, now + 0.85);
        const gg = ctx.createGain();
        gg.gain.setValueAtTime(0.001, now + 0.08);
        gg.gain.linearRampToValueAtTime(vol * 0.9, now + 0.2);
        gg.gain.exponentialRampToValueAtTime(0.0001, now + 0.88);
        groan.connect(gg);
        gg.connect(out);
        groan.start(now + 0.08);
        groan.stop(now + 0.9);
        this.playNoiseBurst(now + 0.12, 0.72, 640, 280, 3.2, vol * 0.38, 'bandpass', 0.1);
        break;
      }

      case 'armored_juggernaut': {
        // Iron helmet-echoing roar + metallic clang overtone
        const carrier = ctx.createOscillator();
        const mod = ctx.createOscillator();
        const modGain = ctx.createGain();
        carrier.type = 'sawtooth';
        carrier.frequency.setValueAtTime(74, now);
        carrier.frequency.exponentialRampToValueAtTime(32, now + 0.9);
        mod.type = 'square';
        mod.frequency.setValueAtTime(192, now);
        modGain.gain.setValueAtTime(65, now);
        modGain.gain.exponentialRampToValueAtTime(8, now + 0.8);
        mod.connect(modGain);
        modGain.connect(carrier.frequency);

        const metal = ctx.createOscillator();
        metal.type = 'triangle';
        metal.frequency.setValueAtTime(385, now);
        metal.frequency.exponentialRampToValueAtTime(295, now + 0.35);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 460;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(vol, now + 0.09);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);

        const mg = ctx.createGain();
        mg.gain.setValueAtTime(vol * 0.42, now);
        mg.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

        carrier.connect(lp);
        lp.connect(g);
        g.connect(out);
        metal.connect(mg);
        mg.connect(out);
        mod.start(now);
        carrier.start(now);
        metal.start(now);
        mod.stop(now + 0.98);
        carrier.stop(now + 0.98);
        metal.stop(now + 0.4);
        break;
      }

      case 'giant_spider': {
        // Rapid wet mandible chittering clicks + venomous hiss
        for (let i = 0; i < 7; i++) {
          const t = now + i * 0.044;
          const osc = ctx.createOscillator();
          osc.type = 'square';
          osc.frequency.setValueAtTime(1450 + (i % 2) * 480 + Math.random() * 240, t);
          osc.frequency.exponentialRampToValueAtTime(290, t + 0.03);

          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 1750;
          bp.Q.value = 4.2;

          const g = ctx.createGain();
          g.gain.setValueAtTime(vol * 0.72, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);

          osc.connect(bp);
          bp.connect(g);
          g.connect(out);
          osc.start(t);
          osc.stop(t + 0.042);
        }
        if (this.noiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(2200, now + 0.12);
          bp.frequency.exponentialRampToValueAtTime(850, now + 0.55);
          bp.Q.value = 3.0;
          const ng = ctx.createGain();
          ng.gain.setValueAtTime(0.001, now + 0.12);
          ng.gain.linearRampToValueAtTime(vol * 0.48, now + 0.22);
          ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
          src.connect(bp);
          bp.connect(ng);
          ng.connect(out);
          src.start(now + 0.12, 0.2, 0.5);
        }
        break;
      }

      case 'towering_centipede': {
        // Cascading 9-segment chitinous click wave + low rustle buzz
        for (let i = 0; i < 9; i++) {
          const t = now + i * 0.036;
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(720 + i * 110, t);
          osc.frequency.exponentialRampToValueAtTime(240, t + 0.028);

          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 1150 + i * 80;
          bp.Q.value = 3.8;

          const g = ctx.createGain();
          g.gain.setValueAtTime(vol * 0.58, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);

          osc.connect(bp);
          bp.connect(g);
          g.connect(out);
          osc.start(t);
          osc.stop(t + 0.04);
        }
        this.playNoiseBurst(now + 0.04, 0.45, 1650, 720, 2.6, vol * 0.36, 'bandpass', 0.05);
        break;
      }

      case 'giant_scorpion': {
        // Heavy pincer snap + tail-stinger rattle hiss
        for (let snap = 0; snap < 2; snap++) {
          const t = now + snap * 0.19;
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(640, t);
          osc.frequency.exponentialRampToValueAtTime(85, t + 0.065);
          const g = ctx.createGain();
          g.gain.setValueAtTime(vol * 0.92, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
          osc.connect(g);
          g.connect(out);
          osc.start(t);
          osc.stop(t + 0.09);
        }
        if (this.noiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const hp = ctx.createBiquadFilter();
          hp.type = 'bandpass';
          hp.frequency.setValueAtTime(2900, now + 0.25);
          hp.Q.value = 5.0;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.001, now + 0.25);
          g.gain.linearRampToValueAtTime(vol * 0.52, now + 0.33);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
          src.connect(hp);
          hp.connect(g);
          g.connect(out);
          src.start(now + 0.25, 0.4, 0.5);
        }
        break;
      }

      case 'winged_locust': {
        // Swarming wing-beat nightmare buzz + piercing locust screech
        const wing = ctx.createOscillator();
        wing.type = 'sawtooth';
        wing.frequency.setValueAtTime(162, now);

        const lfo = ctx.createOscillator();
        const lfoG = ctx.createGain();
        lfo.frequency.value = 42;
        lfoG.gain.value = 46;
        lfo.connect(lfoG);
        lfoG.connect(wing.frequency);

        const shriek = ctx.createOscillator();
        shriek.type = 'square';
        shriek.frequency.setValueAtTime(1680, now);
        shriek.frequency.exponentialRampToValueAtTime(920, now + 0.55);

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 960;
        bp.Q.value = 2.6;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(vol * 0.85, now + 0.07);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.001, now);
        sg.gain.linearRampToValueAtTime(vol * 0.25, now + 0.1);
        sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);

        wing.connect(bp);
        bp.connect(g);
        g.connect(out);
        shriek.connect(sg);
        sg.connect(out);
        lfo.start(now);
        wing.start(now);
        shriek.start(now);
        lfo.stop(now + 0.75);
        wing.stop(now + 0.75);
        shriek.stop(now + 0.58);
        this.playNoiseBurst(now, 0.65, 1100, 620, 2.0, vol * 0.34, 'bandpass', 0.08);
        break;
      }

      case 'mantis_horror': {
        // Razor scythe-blade metallic scrape + double insect shriek
        for (let i = 0; i < 2; i++) {
          const t = now + i * 0.18;
          const blade = ctx.createOscillator();
          blade.type = 'sawtooth';
          blade.frequency.setValueAtTime(2150, t);
          blade.frequency.exponentialRampToValueAtTime(640, t + 0.15);

          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(1950, t);
          bp.frequency.exponentialRampToValueAtTime(820, t + 0.15);
          bp.Q.value = 6.2;

          const g = ctx.createGain();
          g.gain.setValueAtTime(vol * 0.78, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

          blade.connect(bp);
          bp.connect(g);
          g.connect(out);
          blade.start(t);
          blade.stop(t + 0.17);
        }
        this.playNoiseBurst(now + 0.02, 0.34, 2800, 1200, 3.8, vol * 0.38, 'bandpass', 0.02);
        break;
      }

      case 'shadow_wolf': {
        // Guttural FM throat snarl + chilling descending howl
        const snarl = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoG = ctx.createGain();
        snarl.type = 'sawtooth';
        snarl.frequency.setValueAtTime(138, now);
        snarl.frequency.linearRampToValueAtTime(74, now + 0.68);
        lfo.frequency.value = 29;
        lfoG.gain.value = 34;
        lfo.connect(lfoG);
        lfoG.connect(snarl.frequency);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 460;
        lp.Q.value = 4.6;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(vol, now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.74);

        const howl = ctx.createOscillator();
        howl.type = 'triangle';
        howl.frequency.setValueAtTime(360, now + 0.12);
        howl.frequency.exponentialRampToValueAtTime(195, now + 0.86);
        const hg = ctx.createGain();
        hg.gain.setValueAtTime(0.001, now + 0.12);
        hg.gain.linearRampToValueAtTime(vol * 0.55, now + 0.25);
        hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.88);

        snarl.connect(lp);
        lp.connect(g);
        g.connect(out);
        howl.connect(hg);
        hg.connect(out);
        lfo.start(now);
        snarl.start(now);
        howl.start(now + 0.12);
        lfo.stop(now + 0.76);
        snarl.stop(now + 0.76);
        howl.stop(now + 0.9);
        this.playNoiseBurst(now + 0.03, 0.52, 680, 320, 2.4, vol * 0.42, 'bandpass', 0.05);
        break;
      }

      case 'abyssal_bear': {
        // Chest-shaking grizzly demon roar + wet throat rasp noise
        const roar = ctx.createOscillator();
        roar.type = 'sawtooth';
        roar.frequency.setValueAtTime(86, now);
        roar.frequency.exponentialRampToValueAtTime(34, now + 0.88);

        const sub = ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(52, now);
        sub.frequency.exponentialRampToValueAtTime(24, now + 0.9);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(340, now);
        lp.frequency.exponentialRampToValueAtTime(125, now + 0.88);
        lp.Q.value = 3.8;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(vol * 1.12, now + 0.07);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.92);

        roar.connect(lp);
        sub.connect(lp);
        lp.connect(g);
        g.connect(out);
        roar.start(now);
        sub.start(now);
        roar.stop(now + 0.95);
        sub.stop(now + 0.95);

        if (this.noiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 420;
          bp.Q.value = 2.0;
          const ng = ctx.createGain();
          ng.gain.setValueAtTime(0.001, now);
          ng.gain.linearRampToValueAtTime(vol * 0.55, now + 0.1);
          ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
          src.connect(bp);
          bp.connect(ng);
          ng.connect(out);
          src.start(now, 0.1, 0.8);
        }
        break;
      }

      case 'colossal_serpent': {
        // Sibilant dual-band viper hiss + dry tail rattle
        if (this.noiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const hp = ctx.createBiquadFilter();
          hp.type = 'bandpass';
          hp.frequency.setValueAtTime(2600, now);
          hp.frequency.linearRampToValueAtTime(3800, now + 0.35);
          hp.frequency.linearRampToValueAtTime(1900, now + 0.85);
          hp.Q.value = 3.4;

          const g = ctx.createGain();
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(vol * 0.7, now + 0.1);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.88);

          src.connect(hp);
          hp.connect(g);
          g.connect(out);
          src.start(now, 0, 0.92);
        }
        for (let r = 0; r < 6; r++) {
          const t = now + r * 0.055;
          const rat = ctx.createOscillator();
          rat.type = 'triangle';
          rat.frequency.setValueAtTime(2800 + (r % 2) * 500, t);
          const rg = ctx.createGain();
          rg.gain.setValueAtTime(vol * 0.28, t);
          rg.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
          rat.connect(rg);
          rg.connect(out);
          rat.start(t);
          rat.stop(t + 0.035);
        }
        break;
      }

      case 'abyssal_leviathan': {
        // Haunting abyssal deep-water whale-horror moan + low bubble thrum
        const oscA = ctx.createOscillator();
        const oscB = ctx.createOscillator();
        oscA.type = 'sine';
        oscB.type = 'triangle';
        oscA.frequency.setValueAtTime(148, now);
        oscA.frequency.exponentialRampToValueAtTime(46, now + 0.95);
        oscA.frequency.linearRampToValueAtTime(62, now + 1.32);
        oscB.frequency.setValueAtTime(74, now);
        oscB.frequency.exponentialRampToValueAtTime(23, now + 1.32);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 310;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(vol * 0.95, now + 0.28);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.36);

        oscA.connect(lp);
        oscB.connect(lp);
        lp.connect(g);
        g.connect(out);
        oscA.start(now);
        oscB.start(now);
        oscA.stop(now + 1.4);
        oscB.stop(now + 1.4);
        break;
      }

      case 'shadow_trex': {
        // Apex Tyrannosaur earth-shaking roar: high brassy shriek dropping into sub-bellow
        const shriek = ctx.createOscillator();
        const sub = ctx.createOscillator();
        shriek.type = 'sawtooth';
        sub.type = 'sawtooth';
        shriek.frequency.setValueAtTime(188, now);
        shriek.frequency.exponentialRampToValueAtTime(52, now + 1.05);
        sub.frequency.setValueAtTime(66, now);
        sub.frequency.exponentialRampToValueAtTime(22, now + 1.1);

        const lfo = ctx.createOscillator();
        const lfoG = ctx.createGain();
        lfo.frequency.value = 24;
        lfoG.gain.value = 28;
        lfo.connect(lfoG);
        lfoG.connect(shriek.frequency);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(780, now);
        filter.frequency.exponentialRampToValueAtTime(140, now + 1.08);
        filter.Q.value = 3.8;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(vol * 1.2, now + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

        shriek.connect(filter);
        sub.connect(filter);
        filter.connect(g);
        g.connect(out);
        lfo.start(now);
        shriek.start(now);
        sub.start(now);
        lfo.stop(now + 1.18);
        shriek.stop(now + 1.18);
        sub.stop(now + 1.18);
        break;
      }

      case 'raptor_alpha': {
        // Sharp Velociraptor screech-bark bursts + predatory hiss
        for (let i = 0; i < 4; i++) {
          const t = now + i * 0.115;
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(540 + i * 65, t);
          osc.frequency.exponentialRampToValueAtTime(195, t + 0.09);

          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.value = 720;
          filter.Q.value = 3.4;

          const g = ctx.createGain();
          g.gain.setValueAtTime(vol * 0.85, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);

          osc.connect(filter);
          filter.connect(g);
          g.connect(out);
          osc.start(t);
          osc.stop(t + 0.11);
        }
        this.playNoiseBurst(now + 0.04, 0.5, 1950, 920, 2.8, vol * 0.36, 'bandpass', 0.04);
        break;
      }

      case 'spined_spinosaurus': {
        // Serrated crocodilian-spinosaur throat roar + wet hiss blast
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(142, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.92);

        const lfo = ctx.createOscillator();
        const lfoG = ctx.createGain();
        lfo.frequency.value = 17;
        lfoG.gain.value = 22;
        lfo.connect(lfoG);
        lfoG.connect(osc.frequency);

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(480, now);
        bp.frequency.exponentialRampToValueAtTime(175, now + 0.9);
        bp.Q.value = 4.2;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(vol * 1.05, now + 0.09);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.96);

        osc.connect(bp);
        bp.connect(g);
        g.connect(out);
        lfo.start(now);
        osc.start(now);
        lfo.stop(now + 0.98);
        osc.stop(now + 0.98);
        this.playNoiseBurst(now + 0.06, 0.82, 1350, 380, 2.5, vol * 0.46, 'bandpass', 0.08);
        break;
      }

      case 'armored_ankylo': {
        // Heavy armored rhino-ankylosaur double snort-bellow
        for (let b = 0; b < 2; b++) {
          const t = now + b * 0.24;
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(92 - b * 14, t);
          osc.frequency.exponentialRampToValueAtTime(30, t + 0.2);

          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 240;

          const g = ctx.createGain();
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(vol * 1.05, t + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);

          osc.connect(lp);
          lp.connect(g);
          g.connect(out);
          osc.start(t);
          osc.stop(t + 0.24);
          this.playNoiseBurst(t, 0.19, 520, 210, 2.1, vol * 0.44, 'bandpass', 0.02);
        }
        break;
      }

      case 'eldritch_eye_horror': {
        // Uncanny dissonant minor-second dimensional shriek
        const oscA = ctx.createOscillator();
        const oscB = ctx.createOscillator();
        oscA.type = 'sawtooth';
        oscB.type = 'sawtooth';
        oscA.frequency.setValueAtTime(340, now);
        oscA.frequency.exponentialRampToValueAtTime(490, now + 0.42);
        oscA.frequency.exponentialRampToValueAtTime(190, now + 0.85);
        oscB.frequency.setValueAtTime(361, now);
        oscB.frequency.exponentialRampToValueAtTime(519, now + 0.42);
        oscB.frequency.exponentialRampToValueAtTime(204, now + 0.85);

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(760, now);
        bp.Q.value = 3.2;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(vol * 0.9, now + 0.14);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);

        oscA.connect(bp);
        oscB.connect(bp);
        bp.connect(g);
        g.connect(out);
        oscA.start(now);
        oscB.start(now);
        oscA.stop(now + 0.92);
        oscB.stop(now + 0.92);
        this.playNoiseBurst(now + 0.05, 0.82, 1900, 650, 4.2, vol * 0.34, 'bandpass', 0.14);
        break;
      }

      case 'final_sovereign': {
        // Apocalyptic tritone Sovereign chord + abyssal sub roar
        const freqs = [36, 51, 108, 226];
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          osc.type = idx < 2 ? 'sawtooth' : 'triangle';
          osc.frequency.setValueAtTime(f, now);
          osc.frequency.exponentialRampToValueAtTime(f * 0.58, now + 1.35);

          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(420, now);
          lp.frequency.exponentialRampToValueAtTime(110, now + 1.35);

          const g = ctx.createGain();
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(vol * (idx === 0 ? 1.15 : 0.48), now + 0.16);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);

          osc.connect(lp);
          lp.connect(g);
          g.connect(out);
          osc.start(now);
          osc.stop(now + 1.45);
        });
        this.playNoiseBurst(now + 0.06, 1.3, 420, 130, 2.2, vol * 0.48, 'bandpass', 0.18);
        break;
      }
    }
  }

  public playHeartbeat(intensity: number): void {
    if (this.muted || !this.ctx || !this.masterGain || this.lightingMode === 'light') return;
    const vol = Math.max(0.05, Math.min(0.28, intensity * 0.28));
    const now = this.ctx.currentTime;

    [0, 0.15].forEach((offset, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 58 : 48, now + offset);
      osc.frequency.exponentialRampToValueAtTime(26, now + offset + 0.11);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol * (idx === 0 ? 1 : 0.72), now + offset);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.13);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.14);
    });
  }

  public playDistantRoar(): void {
    this.playBackgroundGiantVoice('ribbed_titan');
  }

  // Distinct cavernous horizon calls for all 10 colossal background titan species (Dark Mode only)
  public playBackgroundGiantVoice(kind: BackgroundGiantKind): void {
    if (this.muted || !this.ctx || !this.masterGain || this.lightingMode === 'light') return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;
    const out = this.masterGain;

    switch (kind) {
      case 'eldritch_spider': {
        // Distant echoing cave-spider clicks + windy hollow hiss
        for (let i = 0; i < 6; i++) {
          const t = now + i * 0.08;
          const osc = ctx.createOscillator();
          osc.type = 'square';
          osc.frequency.setValueAtTime(980 + (i % 2) * 320, t);
          osc.frequency.exponentialRampToValueAtTime(220, t + 0.05);
          const lp = ctx.createBiquadFilter();
          lp.type = 'bandpass';
          lp.frequency.value = 680;
          lp.Q.value = 2.6;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.085, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
          osc.connect(lp);
          lp.connect(g);
          g.connect(out);
          osc.start(t);
          osc.stop(t + 0.1);
        }
        this.playNoiseBurst(now + 0.12, 1.35, 920, 320, 2.8, 0.085, 'bandpass', 0.22);
        break;
      }

      case 'ribbed_titan': {
        // Colossal mournful foghorn groan across the mist
        const oscA = ctx.createOscillator();
        const oscB = ctx.createOscillator();
        oscA.type = 'sawtooth';
        oscB.type = 'triangle';
        oscA.frequency.setValueAtTime(62, now);
        oscA.frequency.exponentialRampToValueAtTime(25, now + 1.85);
        oscB.frequency.setValueAtTime(93, now);
        oscB.frequency.exponentialRampToValueAtTime(38, now + 1.8);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 155;
        lp.Q.value = 2.6;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.16, now + 0.38);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
        oscA.connect(lp);
        oscB.connect(lp);
        lp.connect(g);
        g.connect(out);
        oscA.start(now);
        oscB.start(now);
        oscA.stop(now + 1.95);
        oscB.stop(now + 1.95);
        this.playNoiseBurst(now + 0.1, 1.5, 220, 95, 2.2, 0.09, 'bandpass', 0.3);
        break;
      }

      case 'horned_stag_horror': {
        // Uncanny eerie forest-demon stag bugle
        const a = ctx.createOscillator();
        const b = ctx.createOscillator();
        a.type = 'sawtooth';
        b.type = 'sawtooth';
        a.frequency.setValueAtTime(215, now);
        a.frequency.linearRampToValueAtTime(280, now + 0.45);
        a.frequency.exponentialRampToValueAtTime(112, now + 1.55);
        b.frequency.setValueAtTime(227, now);
        b.frequency.linearRampToValueAtTime(296, now + 0.45);
        b.frequency.exponentialRampToValueAtTime(118, now + 1.55);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 460;
        lp.Q.value = 3.2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.25);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);
        a.connect(lp);
        b.connect(lp);
        lp.connect(g);
        g.connect(out);
        a.start(now);
        b.start(now);
        a.stop(now + 1.7);
        b.stop(now + 1.7);
        break;
      }

      case 'sky_wyrm': {
        // Sweeping high-altitude dragon-serpent wind shriek + cloud rumble
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(145, now + 0.75);
        osc.frequency.exponentialRampToValueAtTime(72, now + 1.75);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(580, now);
        bp.frequency.exponentialRampToValueAtTime(190, now + 1.75);
        bp.Q.value = 3.6;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.12, now + 0.28);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
        osc.connect(bp);
        bp.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 1.85);
        this.playNoiseBurst(now, 1.7, 780, 210, 2.0, 0.1, 'bandpass', 0.35);
        break;
      }

      case 'colossal_rex': {
        // Horizon-shaking distant Tyrannosaur bellow
        const roar = ctx.createOscillator();
        const sub = ctx.createOscillator();
        roar.type = 'sawtooth';
        sub.type = 'sine';
        roar.frequency.setValueAtTime(132, now);
        roar.frequency.exponentialRampToValueAtTime(38, now + 1.6);
        sub.frequency.setValueAtTime(56, now);
        sub.frequency.exponentialRampToValueAtTime(22, now + 1.65);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(360, now);
        lp.frequency.exponentialRampToValueAtTime(95, now + 1.6);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.17, now + 0.18);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.7);
        roar.connect(lp);
        sub.connect(lp);
        lp.connect(g);
        g.connect(out);
        roar.start(now);
        sub.start(now);
        roar.stop(now + 1.74);
        sub.stop(now + 1.74);
        break;
      }

      case 'sauropod_phantom': {
        // Massive haunting whale-sauropod resonant song
        const oscA = ctx.createOscillator();
        const oscB = ctx.createOscillator();
        oscA.type = 'sine';
        oscB.type = 'triangle';
        oscA.frequency.setValueAtTime(118, now);
        oscA.frequency.exponentialRampToValueAtTime(52, now + 1.2);
        oscA.frequency.linearRampToValueAtTime(68, now + 2.1);
        oscB.frequency.setValueAtTime(59, now);
        oscB.frequency.exponentialRampToValueAtTime(26, now + 2.1);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 180;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.14, now + 0.45);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 2.15);
        oscA.connect(lp);
        oscB.connect(lp);
        lp.connect(g);
        g.connect(out);
        oscA.start(now);
        oscB.start(now);
        oscA.stop(now + 2.2);
        oscB.stop(now + 2.2);
        break;
      }

      case 'multi_limbed_crawler': {
        // Wet dragging scrape + hollow agonized drone
        this.playNoiseBurst(now, 1.4, 540, 170, 3.0, 0.11, 'bandpass', 0.2);
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(84, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 1.45);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 190;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.12, now + 0.28);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
        osc.connect(lp);
        lp.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 1.55);
        break;
      }

      case 'winged_nightmare': {
        // Two colossal leathery wing-whooshes + distant gargoyle cry
        for (let w = 0; w < 2; w++) {
          this.playNoiseBurst(now + w * 0.52, 0.44, 310, 95, 1.5, 0.13, 'lowpass', 0.14);
        }
        const cry = ctx.createOscillator();
        cry.type = 'sawtooth';
        cry.frequency.setValueAtTime(410, now + 0.18);
        cry.frequency.exponentialRampToValueAtTime(165, now + 1.25);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 480;
        bp.Q.value = 3.2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now + 0.18);
        g.gain.linearRampToValueAtTime(0.09, now + 0.34);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);
        cry.connect(bp);
        bp.connect(g);
        g.connect(out);
        cry.start(now + 0.18);
        cry.stop(now + 1.35);
        break;
      }

      case 'centipede_arch': {
        // Sweeping distant segmented chitter + cavern drone
        for (let i = 0; i < 8; i++) {
          const t = now + i * 0.065;
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(460 + i * 55, t);
          osc.frequency.exponentialRampToValueAtTime(175, t + 0.05);
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 620;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.07, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
          osc.connect(lp);
          lp.connect(g);
          g.connect(out);
          osc.start(t);
          osc.stop(t + 0.09);
        }
        this.playNoiseBurst(now + 0.1, 1.3, 420, 180, 2.5, 0.08, 'bandpass', 0.2);
        break;
      }

      case 'watcher_monolith': {
        // Ominous dissonant monolith pulse + whisper static
        const oscA = ctx.createOscillator();
        const oscB = ctx.createOscillator();
        oscA.type = 'sine';
        oscB.type = 'sawtooth';
        oscA.frequency.setValueAtTime(98, now);
        oscA.frequency.linearRampToValueAtTime(86, now + 1.9);
        oscB.frequency.setValueAtTime(104.5, now);
        oscB.frequency.linearRampToValueAtTime(91, now + 1.9);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 280;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.13, now + 0.45);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.95);
        oscA.connect(lp);
        oscB.connect(lp);
        lp.connect(g);
        g.connect(out);
        oscA.start(now);
        oscB.start(now);
        oscA.stop(now + 2.0);
        oscB.stop(now + 2.0);
        this.playNoiseBurst(now + 0.15, 1.6, 1500, 700, 4.0, 0.065, 'bandpass', 0.35);
        break;
      }
    }
  }

  public playMonsterAlert(kind?: ColossalMonsterKind, isBoss = false): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const ctx = this.ctx;
    const out = this.masterGain;
    if (this.lightingMode === 'light') {
      // Gentle surprised wildlife chirp/rustle instead of terrifying kill-shriek
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(175, now + 0.22);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.26);
      return;
    }
    const boost = isBoss ? 1.15 : 1.0;

    if (
      kind === 'giant_spider' ||
      kind === 'towering_centipede' ||
      kind === 'giant_scorpion' ||
      kind === 'winged_locust' ||
      kind === 'mantis_horror'
    ) {
      // Piercing insectoid kill-shriek + rapid mandible crunch
      const shriek = ctx.createOscillator();
      shriek.type = 'sawtooth';
      shriek.frequency.setValueAtTime(kind === 'mantis_horror' ? 2100 : 1480, now);
      shriek.frequency.exponentialRampToValueAtTime(280, now + 0.42);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1280;
      bp.Q.value = 3.2;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.32 * boost, now);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      shriek.connect(bp);
      bp.connect(sg);
      sg.connect(out);
      shriek.start(now);
      shriek.stop(now + 0.47);
      for (let i = 0; i < 4; i++) {
        this.playNoiseBurst(now + i * 0.055, 0.06, 2400, 800, 3.0, 0.22 * boost, 'bandpass', 0.008);
      }
    } else if (kind === 'colossal_serpent' || kind === 'abyssal_leviathan') {
      // Explosive viper strike hiss / abyssal maw surge + sub slam
      this.playNoiseBurst(now, 0.5, 3400, 750, 2.4, 0.36 * boost, 'bandpass', 0.015);
      const sub = ctx.createOscillator();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(145, now);
      sub.frequency.exponentialRampToValueAtTime(26, now + 0.52);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 320;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.34 * boost, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);
      sub.connect(lp);
      lp.connect(g);
      g.connect(out);
      sub.start(now);
      sub.stop(now + 0.56);
    } else if (kind === 'shadow_wolf' || kind === 'abyssal_bear') {
      // Ferocious lunging maul snarl + jaw snap
      const snarl = ctx.createOscillator();
      snarl.type = 'sawtooth';
      snarl.frequency.setValueAtTime(kind === 'shadow_wolf' ? 280 : 145, now);
      snarl.frequency.exponentialRampToValueAtTime(36, now + 0.5);
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      lfo.frequency.value = 36;
      lfoG.gain.value = 48;
      lfo.connect(lfoG);
      lfoG.connect(snarl.frequency);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 640;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.36 * boost, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);
      snarl.connect(lp);
      lp.connect(g);
      g.connect(out);
      lfo.start(now);
      snarl.start(now);
      lfo.stop(now + 0.56);
      snarl.stop(now + 0.56);
      this.playNoiseBurst(now, 0.42, 1100, 320, 2.2, 0.28 * boost, 'bandpass', 0.02);
    } else if (
      kind === 'shadow_trex' ||
      kind === 'raptor_alpha' ||
      kind === 'spined_spinosaurus' ||
      kind === 'armored_ankylo'
    ) {
      // Apex dinosaur lethal roar + jaw slam
      const shriek = ctx.createOscillator();
      const bass = ctx.createOscillator();
      shriek.type = 'sawtooth';
      bass.type = 'triangle';
      shriek.frequency.setValueAtTime(kind === 'raptor_alpha' ? 680 : 290, now);
      shriek.frequency.exponentialRampToValueAtTime(42, now + 0.54);
      bass.frequency.setValueAtTime(92, now);
      bass.frequency.exponentialRampToValueAtTime(20, now + 0.56);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(920, now);
      lp.frequency.exponentialRampToValueAtTime(160, now + 0.55);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.38 * boost, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
      shriek.connect(lp);
      bass.connect(lp);
      lp.connect(g);
      g.connect(out);
      shriek.start(now);
      bass.start(now);
      shriek.stop(now + 0.6);
      bass.stop(now + 0.6);
      this.playNoiseBurst(now, 0.48, 1300, 280, 2.0, 0.26 * boost, 'bandpass', 0.02);
    } else {
      // Giants, Bone Colossus, Armored Juggernaut, Eldritch & Final Sovereign
      const shriek = ctx.createOscillator();
      const bass = ctx.createOscillator();
      shriek.type = 'sawtooth';
      bass.type = 'triangle';
      shriek.frequency.setValueAtTime(kind === 'eldritch_eye_horror' || kind === 'final_sovereign' ? 540 : 340, now);
      shriek.frequency.exponentialRampToValueAtTime(44, now + 0.52);
      bass.frequency.setValueAtTime(88, now);
      bass.frequency.exponentialRampToValueAtTime(21, now + 0.55);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.36 * boost, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);

      shriek.connect(gain);
      bass.connect(gain);
      gain.connect(out);
      shriek.start(now);
      bass.start(now);
      shriek.stop(now + 0.58);
      bass.stop(now + 0.58);
      this.playNoiseBurst(now, 0.4, 960, 220, 2.4, 0.24 * boost, 'bandpass', 0.02);
    }
  }

  public playDeath(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (this.lightingMode === 'light') {
      // Soft melodic sigh chime in Light Mode
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(293.66, now);
      osc.frequency.exponentialRampToValueAtTime(146.83, now + 0.35);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.4);
      return;
    }

    // Terrifying horror impact screech + sub slam in Dark Mode
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.48);

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(64, now);
    sub.frequency.exponentialRampToValueAtTime(20, now + 0.52);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    sub.start(now);
    osc.stop(now + 0.56);
    sub.stop(now + 0.56);
    this.playNoiseBurst(now, 0.34, 880, 140, 2.2, 0.22, 'bandpass', 0.015);
  }

  public playCheckpoint(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const isLight = this.lightingMode === 'light';
    const freqs = isLight ? [392.0, 523.25, 659.25] : [261.63, 392];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = isLight ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.11);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
      gain.gain.linearRampToValueAtTime(isLight ? 0.095 : 0.085, now + idx * 0.11 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.85);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.9);
    });
  }

  public playVictory(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const isLight = this.lightingMode === 'light';
    const freqs = isLight ? [261.63, 329.63, 392.0, 523.25, 659.25] : [220, 277.18, 329.63, 440];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = isLight ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.14);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
      gain.gain.linearRampToValueAtTime(isLight ? 0.11 : 0.095, now + idx * 0.14 + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 1.9);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 2.0);
    });
  }

  public playFlashlightClick(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.025);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    filter.Q.value = 2.0;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  public playMonsterBreath(proximity: number, kind?: ColossalMonsterKind): void {
    if (this.muted || !this.ctx || !this.masterGain || !this.noiseBuffer || this.lightingMode === 'light') return;
    const vol = Math.max(0.02, Math.min(0.22, proximity * 0.22));
    const now = this.ctx.currentTime;

    if (
      kind === 'giant_spider' ||
      kind === 'towering_centipede' ||
      kind === 'giant_scorpion' ||
      kind === 'mantis_horror'
    ) {
      // Quiet predatory mandible ticks + dry chitin breath
      for (let i = 0; i < 3; i++) {
        const t = now + i * 0.085;
        const tick = this.ctx.createOscillator();
        tick.type = 'square';
        tick.frequency.setValueAtTime(1400 + i * 240, t);
        tick.frequency.exponentialRampToValueAtTime(420, t + 0.025);
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1650;
        bp.Q.value = 4.5;
        const tg = this.ctx.createGain();
        tg.gain.setValueAtTime(vol * 0.5, t);
        tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
        tick.connect(bp);
        bp.connect(tg);
        tg.connect(this.masterGain);
        tick.start(t);
        tick.stop(t + 0.036);
      }
      this.playNoiseBurst(now + 0.08, 0.52, 1800, 950, 4.0, vol * 0.6, 'bandpass', 0.08);
      return;
    }

    if (kind === 'winged_locust') {
      // Nervous wing-flutter breath hum
      this.playNoiseBurst(now, 0.55, 860, 480, 3.0, vol * 0.72, 'bandpass', 0.08);
      return;
    }

    if (kind === 'colossal_serpent' || kind === 'abyssal_leviathan') {
      // Cold sibilant snake exhale or deep aquatic rumble breath
      const fStart = kind === 'colossal_serpent' ? 2100 : 280;
      const fEnd = kind === 'colossal_serpent' ? 3200 : 120;
      this.playNoiseBurst(now, 0.9, fStart, fEnd, 3.8, vol * 0.85, 'bandpass', 0.2);
      return;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq =
      kind === 'shadow_trex' || kind === 'titan_giant' || kind === 'final_sovereign'
        ? 220
        : kind === 'shadow_wolf' || kind === 'raptor_alpha'
          ? 460
          : kind === 'eldritch_eye_horror'
            ? 880
            : 340;
    filter.frequency.setValueAtTime(baseFreq, now);
    filter.frequency.linearRampToValueAtTime(baseFreq * 1.75, now + 0.35);
    filter.frequency.linearRampToValueAtTime(baseFreq * 0.62, now + 0.9);
    filter.Q.value = kind === 'eldritch_eye_horror' ? 5.2 : 3.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 0.6, 0.98);
  }
}

export const soundEngine = new SoundEngine();
