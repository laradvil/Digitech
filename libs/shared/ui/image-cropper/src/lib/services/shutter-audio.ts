import { Injectable } from '@angular/core';

/** Produces a short local shutter sound without loading an external audio asset. */
@Injectable()
export class ShutterAudio {
  private context: AudioContext | null = null;

  /** Creates/resumes the audio context during the crop action's user gesture. */
  prepare(): void {
    if (typeof AudioContext === 'undefined') return;
    try {
      this.context ??= new AudioContext();
      if (this.context.state === 'suspended') {
        void this.context.resume().catch(() => undefined);
      }
    } catch {
      // Audio is optional; browser policy or device support may prevent playback.
    }
  }

  /** Plays a brief two-part mechanical click. */
  play(): void {
    const context = this.context;
    if (!context || context.state !== 'running') return;

    try {
      const start = context.currentTime;
      this.playClick(context, start, 1450, 0.045);
      this.playClick(context, start + 0.035, 620, 0.055);
    } catch {
      // Sound must never prevent an image crop from completing.
    }
  }

  destroy(): void {
    const context = this.context;
    this.context = null;
    if (context && context.state !== 'closed') {
      void context.close().catch(() => undefined);
    }
  }

  private playClick(
    context: AudioContext,
    start: number,
    frequency: number,
    duration: number,
  ): void {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(
      frequency * 0.38,
      start + duration,
    );
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.12, start + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }
}
