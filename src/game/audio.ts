export class Foley {
  muted = false;
  private ducked = false;
  private context?: AudioContext;
  private master?: GainNode;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted || this.ducked ? 0 : 0.18, this.context!.currentTime, 0.025);
  }

  duck(ducked: boolean): void {
    this.ducked = ducked;
    if (this.master) this.master.gain.setTargetAtTime(ducked || this.muted ? 0 : 0.18, this.context!.currentTime, 0.04);
  }

  play(kind: "hover" | "clack" | "tap" | "timber" | "cable" | "snap" | "stamp" | "spark"): void {
    if (this.muted) return;
    try {
      this.context ??= new AudioContext();
      if (this.context.state === "suspended") void this.context.resume();
      this.master ??= this.context.createGain();
      this.master.gain.value = this.muted || this.ducked ? 0 : 0.18;
      this.master.connect(this.context.destination);
      const now = this.context.currentTime;
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      const settings = {
        hover: [620, 0.035, "sine"],
        clack: [170, 0.075, "square"],
        tap: [520, 0.045, "sine"],
        timber: [125, 0.16, "triangle"],
        cable: [760, 0.12, "triangle"],
        snap: [82, 0.24, "sawtooth"],
        stamp: [190, 0.11, "square"],
        spark: [920, 0.07, "sine"],
      } as const;
      const [frequency, duration, waveform] = settings[kind];
      oscillator.type = waveform;
      oscillator.frequency.setValueAtTime(frequency, now);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(35, frequency * 0.56), now + duration);
      gain.gain.setValueAtTime(0.0001, now);
      const peak = kind === "snap" ? 0.65 : kind === "hover" ? 0.11 : kind === "clack" ? 0.25 : 0.34;
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain);
      gain.connect(this.master);
      oscillator.start(now);
      oscillator.stop(now + duration + 0.01);
    } catch (error) {
      console.warn("Web Audio is unavailable; continuing without foley.", error);
    }
  }
}
