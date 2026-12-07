import { Component, computed, input, model, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

export type SteamLoaderMode = 'backdrop' | 'top-line';

@Component({
  selector: 'pos-shared-ui-shell-loader',
  styleUrl: './shell-loader.css',
  templateUrl: './shell-loader.html',
  imports: [MatIconModule],
  host: {
    '[attr.data-mode]': 'mode()',
  },
})
export class ShellLoader {
  readonly visible = model(false);
  readonly mode = input<SteamLoaderMode>('backdrop');
  readonly title = input('Processing Change');
  readonly message = input('Updating register...');

  private readonly titleOverride = signal<string | null>(null);
  private readonly messageOverride = signal<string | null>(null);
  protected readonly displayTitle = computed(
    () => this.titleOverride() ?? this.title(),
  );
  protected readonly displayMessage = computed(
    () => this.messageOverride() ?? this.message(),
  );

  open(title?: string, message?: string): void {
    this.titleOverride.set(title ?? null);
    this.messageOverride.set(message ?? null);
    this.visible.set(true);
  }

  close(): void {
    this.visible.set(false);
    this.titleOverride.set(null);
    this.messageOverride.set(null);
  }
}
