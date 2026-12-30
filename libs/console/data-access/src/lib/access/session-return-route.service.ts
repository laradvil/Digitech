import { Service, signal } from '@angular/core';
import { CONSOLE_BASE_URL } from '@console/domain/constants';

@Service()
export class SessionReturnRouteService {
  private readonly route = signal<string | null>(null);

  remember(url: string): void {
    if (url.startsWith(CONSOLE_BASE_URL)) this.route.set(url);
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
