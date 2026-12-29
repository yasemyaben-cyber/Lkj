class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  public isMuted(): boolean {
    return this.muted;
  }
  public setMuted(m: boolean): void {
    this.muted = m;
  }
  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }
  private getCtx(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as {
        webkitAudioContext: typeof AudioContext;
      }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }
  private tone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.14, delay = 0, endFreq?: number): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }
  private noiseBurst(duration: number, volume = 0.08, delay = 0, filterFreq = 1800): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.4, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
  }
  public playClick(): void {
    this.tone(680, 0.06, 'triangle', 0.08, 0, 880);
  }
  public playDiceRoll(): void {
    const taps = [0, 0.06, 0.13, 0.21, 0.3, 0.38];
    taps.forEach((t, i) => {
      this.noiseBurst(0.035, 0.09 - i * 0.008, t, 1400 + i * 240);
      this.tone(240 + i % 3 * 75, 0.045, 'triangle', 0.07, t, 140);
    });
  }
  public playDiceLand(value: number): void {
    this.noiseBurst(0.06, 0.14, 0, 900);
    this.tone(175, 0.11, 'sine', 0.16, 0, 85);
    if (value === 6) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.12, 0.03 + i * 0.045));
    } else {
      this.tone(360 + value * 42, 0.12, 'sine', 0.08, 0.02);
    }
  }
  public playPawnHop(stepIndex: number): void {
    const pentatonic = [392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0, 987.77, 1174.66];
    const freq = pentatonic[stepIndex % pentatonic.length];
    this.tone(freq, 0.13, 'triangle', 0.13, 0, freq * 1.03);
    this.tone(freq * 0.5, 0.07, 'sine', 0.07, 0.01);
  }
  public playDeploy(): void {
    this.tone(330, 0.12, 'triangle', 0.12, 0, 520);
    this.tone(523.25, 0.2, 'sine', 0.12, 0.08, 659.25);
  }
  public playSafeStar(): void {
    [659.25, 880, 1318.5].forEach((f, i) => {
      this.tone(f, 0.24, 'sine', 0.09, i * 0.05);
    });
  }
  public playCapture(): void {
    this.tone(140, 0.28, 'sawtooth', 0.16, 0, 42);
    this.noiseBurst(0.18, 0.22, 0, 650);
    this.tone(520, 0.22, 'triangle', 0.12, 0.04, 180);
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      this.tone(f, 0.28, 'triangle', 0.11, 0.14 + i * 0.05);
    });
  }
  public playGiftOpen(): void {
    this.noiseBurst(0.08, 0.12, 0, 2600);
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98];
    notes.forEach((f, i) => {
      this.tone(f, 0.34, 'sine', 0.11, i * 0.042);
      this.tone(f * 2, 0.2, 'triangle', 0.04, i * 0.042 + 0.02);
    });
  }
  public playHomeEntry(): void {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((f, i) => {
      this.tone(f, 0.48, 'triangle', 0.13, i * 0.06);
    });
  }
  public playShield(): void {
    this.tone(320, 0.3, 'sine', 0.12, 0, 640);
    this.tone(480, 0.35, 'triangle', 0.09, 0.05, 960);
  }
  public playTurbo(): void {
    this.noiseBurst(0.24, 0.14, 0, 2000);
    this.tone(240, 0.3, 'sawtooth', 0.09, 0, 920);
  }
  public playFreeze(): void {
    [1480, 1760, 1318.5, 2093].forEach((f, i) => {
      this.tone(f, 0.22, 'sine', 0.09, i * 0.045, f * 0.92);
    });
  }
  public playThrowGift(): void {
    this.tone(360, 0.18, 'sine', 0.1, 0, 740);
    this.tone(880, 0.22, 'triangle', 0.1, 0.24, 1180);
  }
  public playChestTap(stage: number): void {
    const base = 280 + stage * 130;
    this.noiseBurst(0.06, 0.12, 0, 1200 + stage * 400);
    this.tone(base, 0.16, 'triangle', 0.14, 0, base * 1.25);
  }
  public playChestUnlock(): void {
    this.noiseBurst(0.14, 0.16, 0, 2200);
    const fanfare = [392, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    fanfare.forEach((f, i) => {
      this.tone(f, 0.55, 'triangle', 0.13, i * 0.055);
    });
  }
  public playVictory(): void {
    const melody = [{
      f: 523.25,
      t: 0,
      d: 0.18
    }, {
      f: 659.25,
      t: 0.14,
      d: 0.18
    }, {
      f: 783.99,
      t: 0.28,
      d: 0.22
    }, {
      f: 1046.5,
      t: 0.44,
      d: 0.55
    }, {
      f: 783.99,
      t: 0.44,
      d: 0.55
    }, {
      f: 659.25,
      t: 0.44,
      d: 0.55
    }];
    melody.forEach(n => this.tone(n.f, n.d, 'triangle', 0.14, n.t));
  }
  public playDefeat(): void {
    [440, 392, 349.23, 293.66].forEach((f, i) => {
      this.tone(f, 0.32, 'triangle', 0.1, i * 0.16);
    });
  }
}
export const sound = new SoundEngine();
