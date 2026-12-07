import { Service, signal } from '@angular/core';

@Service()
export class ShellLoaderService {
  readonly backdropVisible = signal(false);
  readonly backdropTitle = signal('Processing Change');
  readonly backdropMessage = signal('Updating register...');
  readonly topLineVisible = signal(false);
  readonly topLineTitle = signal('Loading');
  readonly topLineMessage = signal('Updating register...');

  openBackdrop(title: string, message: string): void {
    this.backdropTitle.set(title);
    this.backdropMessage.set(message);
    this.backdropVisible.set(true);
  }

  closeBackdrop(): void {
    this.backdropVisible.set(false);
  }

  openTopLine(title: string, message: string): void {
    this.topLineTitle.set(title);
    this.topLineMessage.set(message);
    this.topLineVisible.set(true);
  }

  closeTopLine(): void {
    this.topLineVisible.set(false);
  }
}
