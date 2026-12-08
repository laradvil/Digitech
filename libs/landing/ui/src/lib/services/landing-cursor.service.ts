import { computed, Injectable, signal } from '@angular/core';
import { LandingBuddyPersona, LandingCursorConfig } from '@lib/landing-data-access';

@Injectable({ providedIn: 'root' })
export class LandingCursorService {
  readonly point = signal({ x: -200, y: -200 });
  readonly cursor = signal<LandingCursorConfig | null>(null);
  readonly buddy = signal<LandingBuddyPersona | null>(null);
  readonly visible = computed(() => this.cursor() !== null || this.buddy() !== null);
  private target = { x: -200, y: -200 };
  private frame: number | null = null;

  move(x: number, y: number): void {
    this.target = { x, y };
    if (this.frame === null && typeof requestAnimationFrame !== 'undefined') {
      this.frame = requestAnimationFrame(() => this.animate());
    }
  }

  setCursor(config: LandingCursorConfig | null): void {
    this.cursor.set(config);
  }

  setBuddy(persona: LandingBuddyPersona | null): void {
    this.buddy.set(persona);
  }

  private animate(): void {
    const current = this.point();
    const x = current.x + (this.target.x - current.x) * 0.28;
    const y = current.y + (this.target.y - current.y) * 0.28;
    if (Math.abs(this.target.x - x) < 0.5 && Math.abs(this.target.y - y) < 0.5) {
      this.point.set(this.target);
      this.frame = null;
      return;
    }
    this.point.set({ x, y });
    this.frame = requestAnimationFrame(() => this.animate());
  }
}
