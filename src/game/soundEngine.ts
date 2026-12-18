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
}

export const soundEngine = new RetroSoundEngine();
