import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class SessionReturnRouteService {
  private readonly route = signal<string | null>(null);

  remember(url: string): void {
    if (url.startsWith('/terminal/')) this.route.set(url);
  }

  peek(): string | null {
    return this.route();
  }

  take(): string | null {
    const route = this.route();
    this.route.set(null);
    return route;
  }
}
