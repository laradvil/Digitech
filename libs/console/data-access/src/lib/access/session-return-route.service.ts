import { Service, signal } from '@angular/core';

@Service()
export class SessionReturnRouteService {
  private readonly route = signal<string | null>(null);

  remember(url: string): void {
    if (url.startsWith('/console')) this.route.set(url);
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
