const MUTE_KEY = 'coinroot_muted_v1';

// Warm C-major pentatonic frequencies (C5..G6)
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98] as const;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastTickAt = 0;
  private lastAffordAt = 0;
  private lastHoverAt = 0;
  private lastTapAt = 0;
  private lastBuyAt = 0;
  private buyCombo = 0;
  private tapCombo = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    if (!this.muted) {
      this.unlock();
      this.playTone(659.25, 'triangle', 0.08, 0.08, 0, 880);
    }
    return this.muted;
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    gainPeak: number,
    delay = 0,
    freqEnd?: number
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== undefined && freqEnd > 0) {
      osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  hover(): void {
    const now = performance.now();
    if (now - this.lastHoverAt < 55) return;
    this.lastHoverAt = now;
    this.playTone(420 + Math.random() * 60, 'triangle', 0.032, 0.025, 0, 520);
  }

  press(): void {
    this.unlock();
    this.playTone(210, 'triangle', 0.04, 0.055, 0, 140);
  }

  deny(): void {
    this.unlock();
    this.playTone(170, 'triangle', 0.065, 0.06, 0, 130);
    this.playTone(135, 'triangle', 0.08, 0.05, 0.055, 105);
  }

  buyRoot(): void {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, 'triangle', 0.22, 0.11, i * 0.055);
      this.playTone(n * 2, 'sine', 0.14, 0.035, i * 0.055 + 0.01);
    });
    this.playTone(160, 'sine', 0.16, 0.11, 0, 80);
  }

  buy(rank: number, isMax: boolean): void {
    this.unlock();
    const now = performance.now();
    if (now - this.lastBuyAt < 900) {
      this.buyCombo = Math.min(PENTATONIC.length - 1, this.buyCombo + 1);
    } else {
      this.buyCombo = Math.min(4, Math.max(0, rank - 1));
    }
    this.lastBuyAt = now;

    const base = PENTATONIC[this.buyCombo] ?? PENTATONIC[0];
    this.playTone(190, 'sine', 0.09, 0.09, 0, 95);
    this.playTone(base, 'triangle', 0.14, 0.095, 0);
    this.playTone(base * 1.25, 'triangle', 0.18, 0.085, 0.045);

    if (isMax) {
      this.playTone(base * 1.5, 'triangle', 0.24, 0.09, 0.095);
      this.playTone(base * 2, 'sine', 0.3, 0.06, 0.145);
    }
  }

  ringBloom(): void {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, 'triangle', 0.26, 0.065, i * 0.055);
    });
  }

  affordable(): void {
    const now = performance.now();
    if (now - this.lastAffordAt < 380) return;
    this.lastAffordAt = now;
    this.playTone(1046.5, 'sine', 0.11, 0.028, 0);
    this.playTone(1318.51, 'sine', 0.14, 0.022, 0.045);
  }

  tick(isCrit: boolean, isSurge: boolean, tickRate: number): void {
    const now = performance.now();
    const minGap = isSurge ? 120 : isCrit ? 140 : 210;
    if (now - this.lastTickAt < minGap) return;
    this.lastTickAt = now;

    // Soften normal ticks when pulsing quickly so it stays cozy and never fatiguing
    const rateAtten = Math.max(0.28, Math.min(1, 1.6 / Math.max(1, tickRate)));
    if (isSurge) {
      this.playTone(587.33, 'triangle', 0.13, 0.06 * rateAtten, 0, 880);
      this.playTone(1174.66, 'sine', 0.16, 0.04 * rateAtten, 0.035);
    } else if (isCrit) {
      this.playTone(783.99, 'triangle', 0.11, 0.05 * rateAtten, 0, 1046.5);
    } else {
      this.playTone(523.25 + (Math.random() - 0.5) * 18, 'sine', 0.065, 0.028 * rateAtten, 0, 620);
    }
  }

  tap(isCrit: boolean, isAuto: boolean): void {
    if (!isAuto) this.unlock();
    const now = performance.now();
    if (now - this.lastTapAt < (isAuto ? 150 : 45)) return;
    if (!isAuto) {
      if (now - this.lastTapAt < 420) {
        this.tapCombo = (this.tapCombo + 1) % 6;
      } else {
        this.tapCombo = 0;
      }
    }
    this.lastTapAt = now;
    const vol = isAuto ? 0.018 : 0.06;
    const f = isAuto ? 660 : (PENTATONIC[this.tapCombo] ?? PENTATONIC[0]);
    this.playTone(f, 'triangle', 0.075, vol, 0, f * 1.18);
    if (isCrit && !isAuto) {
      this.playTone(f * 1.5, 'sine', 0.12, 0.05, 0.025);
    }
  }

  coinPickup(): void {
    this.unlock();
    this.playTone(987.77, 'triangle', 0.09, 0.09, 0);
    this.playTone(1318.51, 'triangle', 0.2, 0.095, 0.055);
  }
}

export const sound = new SoundEngine();
