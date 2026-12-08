import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
// These imports intentionally cross packaged entry points within this library.
import {
  PosPopoverDirective,
  PosPopoverSize,
  PosPopoverTheme,
} from '@pos/popover';

interface AccentPreset {
  readonly label: string;
  readonly color: string;
}

const ACCENT_PRESETS: readonly AccentPreset[] = [
  { label: 'Cyan', color: '#00e5ff' },
  { label: 'Indigo', color: '#6366f1' },
  { label: 'Rose', color: '#f43f5e' },
  { label: 'Emerald', color: '#10b981' },
  { label: 'Amber', color: '#f59e0b' },
];

@Component({
  selector: 'pos-example-resizable-theme',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButton, PosPopoverDirective],
  template: `
    <ng-template #panelTpl>
      <div class="flex flex-col gap-2 text-sm">
        <div class="font-semibold" [style.color]="'var(--pos-popover-accent)'">
          Resizable &amp; Accent-Aware Panel
        </div>
        <p class="m-0 opacity-85">
          Drag any edge or corner handle to resize within bounded CSS tokens.
        </p>
        <div
          class="rounded-md px-2.5 py-1.5 text-xs font-medium"
          [style.background]="'var(--pos-popover-accent-soft)'"
          [style.color]="'var(--pos-popover-accent)'"
        >
          Theme: {{ theme() }} · Accent: {{ accent() ?? 'theme default' }}
        </div>
      </div>
    </ng-template>

    <div class="mb-3 flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium opacity-75">Theme:</span>
      <button type="button" matButton="outlined" (click)="theme.set('auto')">
        Auto (System)
      </button>
      <button type="button" matButton="outlined" (click)="theme.set('system')">
        System
      </button>
      <button type="button" matButton="outlined" (click)="theme.set('light')">
        Light
      </button>
      <button type="button" matButton="outlined" (click)="theme.set('dark')">
        Dark
      </button>
    </div>

    <div class="mb-3 flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium opacity-75">Accent:</span>
      @for (preset of accentPresets; track preset.color) {
        <button
          type="button"
          matButton="tonal"
          (click)="accent.set(preset.color)"
        >
          <span
            class="mr-1.5 inline-block size-2.5 rounded-full align-middle"
            [style.background]="preset.color"
          ></span>
          {{ preset.label }}
        </button>
      }

      <label class="inline-flex items-center gap-1.5 text-xs">
        <span>Custom:</span>
        <input
          type="color"
          aria-label="Custom popover accent color"
          class="h-7 w-9 cursor-pointer rounded border border-current/20 bg-transparent p-0.5"
          [value]="accent() ?? '#00e5ff'"
          (input)="onColorPicked($event)"
        />
      </label>

      <button type="button" matButton="text" (click)="accent.set(undefined)">
        Reset Accent
      </button>
    </div>

    <div class="mb-4 flex flex-wrap items-center gap-3">
      <button
        type="button"
        matButton="outlined"
        (click)="useScopedTokens.set(!useScopedTokens())"
      >
        {{
          useScopedTokens()
            ? 'Scoped Host Tokens: ON'
            : 'Scoped Host Tokens: OFF'
        }}
      </button>

      @if (lastSize(); as size) {
        <span class="text-xs opacity-80">
          Size: {{ size.width }}px × {{ size.height }}px
        </span>
      }
    </div>

    <button
      type="button"
      matButton="filled"
      [style.--pos-popover-radius]="useScopedTokens() ? '16px' : null"
      [style.--pos-popover-padding]="useScopedTokens() ? '18px' : null"
      [style.--pos-popover-min-width]="useScopedTokens() ? '240px' : null"
      [style.--pos-popover-max-width]="useScopedTokens() ? '540px' : null"
      [posPopover]="panelTpl"
      posPopoverPlacement="bottom"
      [posPopoverResizable]="true"
      [posPopoverTheme]="theme()"
      [posPopoverAccent]="accent()"
      (posPopoverResized)="lastSize.set($event)"
    >
      Resizable Popover ({{ theme() }})
    </button>
  `,
})
export class PosExampleResizableThemeComponent {
  protected readonly accentPresets = ACCENT_PRESETS;
  protected readonly theme = signal<PosPopoverTheme>('auto');
  protected readonly accent = signal<string | undefined>('#00e5ff');
  protected readonly useScopedTokens = signal(true);
  protected readonly lastSize = signal<PosPopoverSize | null>(null);

  protected onColorPicked(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.accent.set(event.target.value);
    }
  }
}
