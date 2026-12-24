// Audio engine: Main Menu Avengers theme loop, FIFA-style Stadium Crowd Ambiance & Match SFX

const MENU_THEME_URL = '/assets/aistudio/avengers_hockey_a0a296cb.mp3';
const MENU_MUSIC_TARGET_VOLUME = 0.42;
const CROWD_BASE_GAIN = 0.14;

export type AudioMode = 'none' | 'menu' | 'match';

class RetroSoundEngine {
  private ctx: AudioContext | null = null;
  private _muted = false;
  private currentMode: AudioMode = 'none';

  // Main menu HTMLAudioElement (loops indefinitely across menu & matchmaking)
  private menuAudio: HTMLAudioElement | null = null;
  private menuFadeTimer: number | null = null;

  // Live stadium crowd ambiance Web Audio graph
  private crowdBuffer: AudioBuffer | null = null;
  private crowdSource: AudioBufferSourceNode | null = null;
  private crowdMasterGain: GainNode | null = null;
  private crowdLfos: OscillatorNode[] = [];
  private crowdWaveTimer: number | null = null;
  private crowdActive = false;

  // Autoplay unlock & tab visibility listeners
  private unlockBound = false;
  private visibilityBound = false;
  private pausedByVisibility = false;

  public get muted(): boolean {
    return this._muted;
  }

  public set muted(value: boolean) {
    if (this._muted === value) return;
    this._muted = value;
    if (value) {
      this.pauseMenuMusic(false);
      this.stopMatchAmbience(true);
    } else {
      this.applyCurrentMode();
    }
  }

  private ensureContext(): AudioContext | null {
    if (this._muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private bindGlobalLifecycle() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    if (!this.visibilityBound) {
      this.visibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.pausedByVisibility = true;
          this.pauseMenuMusic(false);
          this.stopMatchAmbience(true);
        } else if (this.pausedByVisibility) {
          this.pausedByVisibility = false;
          if (!this._muted) {
            this.applyCurrentMode();
          }
        }
      });
    }
  }

  private unlockHandler: (() => void) | null = null;

  private disarmAutoplayUnlock() {
    if (!this.unlockBound || !this.unlockHandler || typeof window === 'undefined') return;
    window.removeEventListener('pointerdown', this.unlockHandler, true);
    window.removeEventListener('touchstart', this.unlockHandler, true);
    window.removeEventListener('keydown', this.unlockHandler, true);
    window.removeEventListener('click', this.unlockHandler, true);
    this.unlockBound = false;
    this.unlockHandler = null;
  }

  private armAutoplayUnlock() {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;

    const unlock = () => {
      if (this._muted) return;
      const ctx = this.ctx;
      const isCtxPaused =
        ctx !== null && (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted');

      const finishUnlock = () => {
        if (this._muted) return;
        if (this.currentMode === 'menu') {
          this.startMenuMusic();
        } else if (this.currentMode === 'match') {
          this.startMatchAmbience();
          if (this.crowdActive && this.ctx?.state === 'running') {
            this.disarmAutoplayUnlock();
          }
        }
      };

      if (ctx && isCtxPaused) {
        ctx
          .resume()
          .then(finishUnlock)
          .catch(() => {});
      } else {
        finishUnlock();
      }
    };

    this.unlockHandler = unlock;
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('touchstart', unlock, true);
    window.addEventListener('keydown', unlock, true);
    window.addEventListener('click', unlock, true);
  }

  /**
   * Switches between Menu/Matchmaking theme music ('menu'), Live Stadium Crowd ('match'), or silent ('none').
   * Calling setAudioMode('menu') repeatedly while already in 'menu' keeps the track looping seamlessly without restarting.
   */
  public setAudioMode(mode: AudioMode) {
    this.bindGlobalLifecycle();
    if (this.currentMode === mode) {
      if (!this._muted && !this.pausedByVisibility) {
        if (mode === 'menu' && (!this.menuAudio || this.menuAudio.paused)) {
          this.startMenuMusic();
        } else if (mode === 'match' && !this.crowdActive) {
          this.startMatchAmbience();
        }
      }
      return;
    }

    this.currentMode = mode;
    if (this._muted || this.pausedByVisibility) {
      if (mode !== 'menu') this.pauseMenuMusic(true);
      if (mode !== 'match') this.stopMatchAmbience(true);
      return;
    }

    this.applyCurrentMode();
  }

  private applyCurrentMode() {
    if (this._muted || this.pausedByVisibility) return;
    if (this.currentMode === 'menu') {
      this.stopMatchAmbience(false);
      this.startMenuMusic();
    } else if (this.currentMode === 'match') {
      this.fadeOutAndStopMenuMusic();
      this.startMatchAmbience();
    } else {
      this.fadeOutAndStopMenuMusic();
      this.stopMatchAmbience(false);
    }
  }

  private clearMenuFade() {
    if (this.menuFadeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.menuFadeTimer);
      this.menuFadeTimer = null;
    }
  }

  private ensureMenuAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.menuAudio) {
      const audio = new Audio(MENU_THEME_URL);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0;
      // Safety loop fallback for mobile WebViews where HTMLAudioElement.loop occasionally stalls
      audio.addEventListener('ended', () => {
        if (this.currentMode === 'menu' && !this._muted && !this.pausedByVisibility) {
          try {
            audio.currentTime = 0;
          } catch {
            // Ignore seek errors
          }
          void audio.play().catch(() => {});
        }
      });
      this.menuAudio = audio;
    }
    return this.menuAudio;
  }

  private startMenuMusic() {
    if (this._muted || this.currentMode !== 'menu') return;
    const audio = this.ensureMenuAudio();
    if (!audio) return;

    this.clearMenuFade();
    audio.loop = true;

    if (!audio.paused) {
      // Already playing seamlessly — just ensure volume is at target
      this.fadeMenuVolume(audio, MENU_MUSIC_TARGET_VOLUME, 350);
      return;
    }

    audio.volume = 0.02;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          this.disarmAutoplayUnlock();
          if (this.currentMode === 'menu' && !this._muted && !this.pausedByVisibility) {
            this.fadeMenuVolume(audio, MENU_MUSIC_TARGET_VOLUME, 480);
          } else {
            audio.pause();
          }
        })
        .catch(() => {
          // Browser blocked autoplay until first user interaction
          this.armAutoplayUnlock();
        });
    } else {
      this.disarmAutoplayUnlock();
      this.fadeMenuVolume(audio, MENU_MUSIC_TARGET_VOLUME, 480);
    }
  }

  private fadeMenuVolume(
    audio: HTMLAudioElement,
    target: number,
    durationMs: number,
    onDone?: () => void,
  ) {
    this.clearMenuFade();
    const startVol = audio.volume;
    const steps = Math.max(4, Math.round(durationMs / 30));
    let step = 0;
    this.menuFadeTimer = window.setInterval(() => {
      step += 1;
      const frac = Math.min(1, step / steps);
      audio.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * frac));
      if (frac >= 1) {
        this.clearMenuFade();
        onDone?.();
      }
    }, 30);
  }

  private fadeOutAndStopMenuMusic() {
    const audio = this.menuAudio;
    if (!audio || audio.paused) {
      this.clearMenuFade();
      if (audio) {
        try {
          audio.currentTime = 0;
        } catch {
          // Ignore seek errors before metadata loads
        }
      }
      return;
    }

    this.fadeMenuVolume(audio, 0, 320, () => {
      if (this.currentMode !== 'menu' || this._muted) {
        audio.pause();
        try {
          audio.currentTime = 0;
        } catch {
          // Ignore seek errors
        }
      }
    });
  }

  private pauseMenuMusic(resetPosition: boolean) {
    this.clearMenuFade();
    const audio = this.menuAudio;
    if (!audio) return;
    audio.pause();
    if (resetPosition) {
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore seek errors
      }
    }
  }

  /** Builds a seamless 4-second stereo pink-noise buffer for realistic stadium crowd bed */
  private getCrowdBuffer(ctx: AudioContext): AudioBuffer {
    if (this.crowdBuffer && this.crowdBuffer.sampleRate === ctx.sampleRate) {
      return this.crowdBuffer;
    }
    const seconds = 4;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      // Paul Kellet's warm pink-noise filter
      let b0 = 0,
        b1 = 0,
        b2 = 0,
        b3 = 0,
        b4 = 0,
        b5 = 0,
        b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.095;
        b6 = white * 0.115926;
      }
      // Crossfade last 0.25s with first 0.25s for 100% click-free infinite loop
      const fadeSamples = Math.floor(ctx.sampleRate * 0.25);
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples;
        const tailIdx = len - fadeSamples + i;
        data[tailIdx] = data[tailIdx] * (1 - t) + data[i] * t;
      }
    }

    this.crowdBuffer = buf;
    return buf;
  }

  private startMatchAmbience() {
    if (this._muted || this.currentMode !== 'match') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
      this.armAutoplayUnlock();
      ctx.resume().catch(() => {});
    }
    if (this.crowdActive) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getCrowdBuffer(ctx);
    src.loop = true;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0008, now);
    master.gain.linearRampToValueAtTime(CROWD_BASE_GAIN, now + 0.75);

    // Layer 1: Warm deep stadium rumble & murmur (350Hz)
    const lowFilter = ctx.createBiquadFilter();
    lowFilter.type = 'bandpass';
    lowFilter.frequency.setValueAtTime(350, now);
    lowFilter.Q.setValueAtTime(0.65, now);
    const lowGain = ctx.createGain();
    lowGain.gain.setValueAtTime(0.82, now);

    // Layer 2: Mid-tier fan chatter & arena presence (920Hz)
    const midFilter = ctx.createBiquadFilter();
    midFilter.type = 'bandpass';
    midFilter.frequency.setValueAtTime(920, now);
    midFilter.Q.setValueAtTime(0.95, now);
    const midGain = ctx.createGain();
    midGain.gain.setValueAtTime(0.52, now);

    // Layer 3: Subtle upper-deck arena air (1950Hz)
    const highFilter = ctx.createBiquadFilter();
    highFilter.type = 'bandpass';
    highFilter.frequency.setValueAtTime(1950, now);
    highFilter.Q.setValueAtTime(1.25, now);
    const highGain = ctx.createGain();
    highGain.gain.setValueAtTime(0.18, now);

    // Organic breathing LFOs so the crowd rises and falls like a real live stadium
    const lfoFreq = ctx.createOscillator();
    lfoFreq.type = 'sine';
    lfoFreq.frequency.setValueAtTime(0.13, now);
    const lfoFreqDepth = ctx.createGain();
    lfoFreqDepth.gain.setValueAtTime(110, now);
    lfoFreq.connect(lfoFreqDepth);
    lfoFreqDepth.connect(midFilter.frequency);

    const lfoVol = ctx.createOscillator();
    lfoVol.type = 'sine';
    lfoVol.frequency.setValueAtTime(0.19, now);
    const lfoVolDepth = ctx.createGain();
    lfoVolDepth.gain.setValueAtTime(0.09, now);
    lfoVol.connect(lfoVolDepth);
    lfoVolDepth.connect(midGain.gain);

    src.connect(lowFilter);
    lowFilter.connect(lowGain);
    lowGain.connect(master);

    src.connect(midFilter);
    midFilter.connect(midGain);
    midGain.connect(master);

    src.connect(highFilter);
    highFilter.connect(highGain);
    highGain.connect(master);

    master.connect(ctx.destination);

    src.start(now);
    lfoFreq.start(now);
    lfoVol.start(now);

    this.crowdSource = src;
    this.crowdMasterGain = master;
    this.crowdLfos = [lfoFreq, lfoVol];
    this.crowdActive = true;

    this.scheduleOrganicCrowdWave();
  }

  private scheduleOrganicCrowdWave() {
    if (this.crowdWaveTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.crowdWaveTimer);
      this.crowdWaveTimer = null;
    }
    if (!this.crowdActive || this._muted || this.currentMode !== 'match') return;

    const delayMs = 4500 + Math.random() * 6000;
    this.crowdWaveTimer = window.setTimeout(() => {
      if (!this.crowdActive || this._muted || this.currentMode !== 'match') return;
      const roll = Math.random();
      if (roll < 0.45) {
        // Gentle stadium chant / cheering wave
        this.filteredNoise(1.4, 740 + Math.random() * 260, 0.9, 0.042, 0, 0.32, 980);
      } else if (roll < 0.78) {
        // Distant rhythmic stadium applause swell
        this.filteredNoise(1.1, 1450 + Math.random() * 300, 1.15, 0.028, 0, 0.25, 1100);
      } else {
        // Subtle stadium fan drumbeat pulse (3 distant muffled beats)
        for (let b = 0; b < 3; b++) {
          this.tone(76, 0.14, 'triangle', 0.045, 44, b * 0.24);
        }
      }
      this.scheduleOrganicCrowdWave();
    }, delayMs);
  }

  /** Briefly swells the live stadium crowd volume on goals, saves, or big plays */
  public swellCrowd(multiplier = 1.85, durationSec = 1.6) {
    if (!this.crowdActive || !this.crowdMasterGain || !this.ctx || this._muted) return;
    const now = this.ctx.currentTime;
    const g = this.crowdMasterGain.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(Math.max(0.01, g.value), now);
    g.linearRampToValueAtTime(CROWD_BASE_GAIN * multiplier, now + 0.14);
    g.exponentialRampToValueAtTime(CROWD_BASE_GAIN, now + durationSec);
  }

  private stopMatchAmbience(immediate: boolean) {
    if (this.crowdWaveTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.crowdWaveTimer);
      this.crowdWaveTimer = null;
    }
    if (!this.crowdActive) return;

    const src = this.crowdSource;
    const master = this.crowdMasterGain;
    const lfos = this.crowdLfos;
    this.crowdSource = null;
    this.crowdMasterGain = null;
    this.crowdLfos = [];
    this.crowdActive = false;

    const ctx = this.ctx;
    if (!ctx || !master || !src) return;

    const now = ctx.currentTime;
    const stopDelay = immediate ? 0.04 : 0.35;
    try {
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.001, master.gain.value), now);
      master.gain.exponentialRampToValueAtTime(0.0005, now + stopDelay);
      src.stop(now + stopDelay + 0.02);
      for (const lfo of lfos) {
        lfo.stop(now + stopDelay + 0.02);
      }
    } catch {
      // Ignore already-stopped nodes
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    gainVal = 0.08,
    endFreq?: number,
    delay = 0,
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  private noiseBuffer: AudioBuffer | null = null;

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 1.6);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private filteredNoise(
    duration: number,
    freq: number,
    q: number,
    gainVal: number,
    delay = 0,
    attack = 0.02,
    endFreq?: number,
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), now + duration);
    }
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + Math.min(attack, duration * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration);
  }

  playClick() {
    this.tone(580, 0.055, 'square', 0.05, 760);
  }

  playGreet() {
    this.tone(520, 0.07, 'triangle', 0.08, 780);
    this.tone(780, 0.09, 'triangle', 0.07, 1040, 0.06);
  }

  playPass() {
    // Crisp stick-to-puck / boot pass tap with brief ice scrape
    this.tone(185, 0.065, 'triangle', 0.11, 78);
    this.filteredNoise(0.055, 1900, 1.8, 0.05, 0, 0.005, 900);
  }

  playShot(powerRatio = 0.7) {
    // Punchy stadium slapshot / strike thump + high-velocity air crack
    const p = Math.max(0.2, Math.min(1.2, powerRatio));
    this.tone(150 + p * 95, 0.14, 'triangle', 0.16, 48);
    this.tone(240 + p * 160, 0.09, 'sawtooth', 0.08, 72);
    this.filteredNoise(0.11, 2400 + p * 900, 1.4, 0.085 * p, 0, 0.006, 750);
  }

  playTimedFinish() {
    // Crisp EA FC green/gold perfect-timed shot chime
    this.tone(880, 0.09, 'triangle', 0.085, 1174, 0);
    this.tone(1318, 0.15, 'sine', 0.075, 1760, 0.045);
  }

  playBoardHit() {
    // Solid cushioned dasher-board thud
    this.tone(118, 0.09, 'triangle', 0.12, 46);
    this.filteredNoise(0.07, 620, 1.6, 0.06, 0, 0.005, 240);
  }

  playPostClang() {
    // Authentic metallic steel goalpost CLANG!
    this.tone(740, 0.34, 'triangle', 0.13, 718, 0);
    this.tone(1485, 0.28, 'sine', 0.09, 1460, 0);
    this.tone(2210, 0.18, 'sine', 0.05, 2170, 0);
    this.filteredNoise(0.06, 3200, 3.0, 0.07, 0, 0.004, 1400);
  }

  playTackle() {
    // Realistic ice-carving skate slide + shoulder body-check swoosh
    this.filteredNoise(0.22, 3400, 1.2, 0.11, 0, 0.015, 1100);
    this.tone(165, 0.14, 'triangle', 0.11, 52, 0.01);
  }

  playCrowdOoh() {
    // Short stadium crowd gasp/reaction on big saves or near misses
    this.swellCrowd(1.45, 0.9);
    this.filteredNoise(0.55, 820, 1.4, 0.085, 0, 0.08, 520);
  }

  playWhistle() {
    // Realistic stadium referee pea-whistle with rapid pitch trill
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2720, now);
    osc.frequency.setValueAtTime(2840, now + 0.15);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(34, now);
    lfoGain.gain.setValueAtTime(115, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.095, now + 0.025);
    gain.gain.setValueAtTime(0.085, now + 0.32);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.43);
    lfo.stop(now + 0.43);
  }

  playAbility() {
    this.tone(330, 0.09, 'square', 0.09, 660, 0);
    this.tone(660, 0.12, 'triangle', 0.1, 1100, 0.08);
    this.tone(880, 0.18, 'sine', 0.08, 1320, 0.16);
  }

  playGoalHorn() {
    // Deep stadium goal horn + roaring stadium crowd swell + broadcast chime
    this.swellCrowd(2.2, 2.4);
    this.tone(130.8, 0.62, 'sawtooth', 0.11, 130.8, 0);
    this.tone(164.8, 0.62, 'sawtooth', 0.095, 164.8, 0);
    this.tone(196.0, 0.68, 'triangle', 0.09, 196.0, 0.04);
    // Stadium crowd explosion roar (two layered bandpass swells)
    this.filteredNoise(1.45, 780, 0.85, 0.15, 0.04, 0.12, 1250);
    this.filteredNoise(1.35, 1650, 1.1, 0.075, 0.08, 0.16, 980);
    // Crisp stadium fanfare motif
    [523, 659, 784, 1046].forEach((f, idx) => {
      this.tone(f, 0.15, 'triangle', 0.065, f, 0.34 + idx * 0.085);
    });
  }

  playCountdown(go = false) {
    if (go) {
      this.tone(880, 0.26, 'square', 0.1, 1046);
    } else {
      this.tone(440, 0.11, 'square', 0.07);
    }
  }

  playVictory() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) => {
      this.tone(f, i === 5 ? 0.35 : 0.12, 'square', 0.07, f, i * 0.11);
    });
  }

  playDefeat() {
    [392, 349, 311, 261].forEach((f, i) => {
      this.tone(f, 0.18, 'triangle', 0.09, f * 0.96, i * 0.15);
    });
  }

  /** Tense bass thump + rising pulse while a pack with a new hero shakes */
  playPackHeartbeat(intensity = 1) {
    const base = 70 + intensity * 14;
    this.tone(base, 0.14, 'triangle', 0.14, 42, 0);
    this.tone(base * 1.25, 0.1, 'sine', 0.1, 48, 0.16);
    this.tone(240 + intensity * 90, 0.22, 'sawtooth', 0.045, 420 + intensity * 130, 0.04);
  }

  /** Ascending crystal chime as rarity escalates (Común -> Poco Común -> Raro -> Épico -> Mítico -> Legendario) */
  playRarityStep(stepIndex: number, isFinal = false) {
    const notes = [330, 392, 493.88, 587.33, 739.99, 987.77];
    const freq = notes[Math.min(notes.length - 1, Math.max(0, stepIndex))];
    this.tone(freq, isFinal ? 0.34 : 0.16, 'triangle', isFinal ? 0.12 : 0.08, freq * 1.02, 0);
    this.tone(freq * 1.5, isFinal ? 0.28 : 0.12, 'sine', isFinal ? 0.08 : 0.05, freq * 1.52, 0.03);
    if (isFinal) {
      this.tone(110, 0.3, 'sawtooth', 0.12, 55, 0);
    }
  }

  /** Mysterious rising cosmic power charge while the dark silhouette hovers */
  playSilhouetteCharge() {
    this.tone(110, 0.65, 'sawtooth', 0.07, 440, 0);
    this.tone(220, 0.75, 'triangle', 0.07, 880, 0.12);
    this.tone(65, 0.2, 'triangle', 0.14, 45, 0);
    this.tone(72, 0.2, 'triangle', 0.14, 45, 0.42);
    this.tone(82, 0.22, 'triangle', 0.16, 48, 0.8);
  }

  /** Explosive thunder impact + soaring heroic fanfare when the new hero breaks out of shadow! */
  playEpicHeroReveal(tierIndex = 2) {
    const highTier = tierIndex >= 3; // Épico, Mítico, Legendario
    // Impact shockwave bass drop
    this.tone(160, 0.48, 'sawtooth', 0.16, 36, 0);
    this.tone(95, 0.55, 'triangle', 0.15, 32, 0.02);
    // Shimmering starburst hit
    this.tone(highTier ? 1318 : 1046, 0.22, 'square', 0.07, highTier ? 1760 : 1318, 0.04);

    // Soaring Avengers-style heroic brass/arcade chord progression
    const melody = highTier
      ? [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5]
      : [261.63, 329.63, 392.0, 523.25, 659.25];
    melody.forEach((f, idx) => {
      const delay = 0.14 + idx * 0.095;
      const dur = idx === melody.length - 1 ? 0.65 : 0.16;
      this.tone(f, dur, 'sawtooth', 0.075, f, delay);
      this.tone(f * 0.5, dur, 'triangle', 0.08, f * 0.5, delay);
    });
    if (highTier) {
      // Grand final triumph chord
      this.tone(523.25, 0.75, 'square', 0.055, 523.25, 0.62);
      this.tone(659.25, 0.75, 'square', 0.055, 659.25, 0.62);
      this.tone(783.99, 0.8, 'triangle', 0.07, 783.99, 0.62);
    }
  }
}

export const soundEngine = new RetroSoundEngine();
