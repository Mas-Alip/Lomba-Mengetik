class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    endFreq?: number,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.01);
  }

  public keyClick(combo = 0): void {
    const pitchBoost = Math.min(180, combo * 6);
    const jitter = (Math.random() - 0.5) * 28;
    this.playTone(460 + pitchBoost + jitter, 0.045, 'triangle', 0.06, 260);
  }

  public wordComplete(): void {
    this.playTone(620, 0.08, 'sine', 0.075, 880);
  }

  public typo(): void {
    this.playTone(170, 0.11, 'sawtooth', 0.07, 115);
  }

  public turboActivated(): void {
    this.playTone(520, 0.12, 'triangle', 0.08, 920);
    setTimeout(() => this.playTone(780, 0.16, 'sine', 0.08, 1180), 65);
  }

  public countdownBeep(isGo: boolean): void {
    if (isGo) {
      this.playTone(880, 0.24, 'triangle', 0.11, 1046);
    } else {
      this.playTone(440, 0.14, 'sine', 0.08);
    }
  }

  public victoryFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playTone(freq, 0.22, 'triangle', 0.09);
      }, idx * 95);
    });
  }
}

export const soundEngine = new SoundEngine();
