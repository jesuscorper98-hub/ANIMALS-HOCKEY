// Synthesized 16-bit retro ice hockey audio engine (Web Audio API)

class RetroSoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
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

  playClick() {
    this.tone(580, 0.055, 'square', 0.05, 760);
  }

  playGreet() {
    this.tone(520, 0.07, 'triangle', 0.08, 780);
    this.tone(780, 0.09, 'triangle', 0.07, 1040, 0.06);
  }

  playPass() {
    this.tone(240, 0.07, 'triangle', 0.1, 110);
  }

  playShot(powerRatio = 0.7) {
    const base = 180 + powerRatio * 220;
    this.tone(base, 0.13, 'sawtooth', 0.12, 65);
    this.tone(base * 1.5, 0.08, 'square', 0.06, 95);
  }

  playBoardHit() {
    this.tone(130, 0.08, 'square', 0.08, 55);
  }

  playTackle() {
    this.tone(210, 0.16, 'sawtooth', 0.11, 55);
  }

  playWhistle() {
    this.tone(2450, 0.14, 'sine', 0.09, 2600, 0);
    this.tone(2550, 0.24, 'sine', 0.1, 2400, 0.16);
  }

  playAbility() {
    this.tone(330, 0.09, 'square', 0.09, 660, 0);
    this.tone(660, 0.12, 'triangle', 0.1, 1100, 0.08);
    this.tone(880, 0.18, 'sine', 0.08, 1320, 0.16);
  }

  playGoalHorn() {
    this.tone(146.8, 0.55, 'sawtooth', 0.12, 146.8, 0);
    this.tone(185, 0.55, 'sawtooth', 0.1, 185, 0);
    this.tone(220, 0.65, 'square', 0.08, 220, 0.05);
    // Cheerful retro arpeggio
    [523, 659, 784, 1046].forEach((f, idx) => {
      this.tone(f, 0.14, 'square', 0.06, f, 0.35 + idx * 0.09);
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
