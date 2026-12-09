import { Component, computed, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { PosInteractiveCardDirective, PosTone } from '@lib/shared-ui-common';
import { StringUtil } from '@lib/shared-utils';

export type SimpleItemCardConfig = {
  title: string;
  subtitle: string;
  iconName: string;
  badgeLabel: string;
  hexColor: string;
  imageUrl?: string;
  status?: 'success' | 'info' | 'danger' | 'warn' | 'mute';
};

@Component({
  selector: 'pos-console-ui-simple-item-card',
  templateUrl: './simple-item-card.html',
  styleUrl: './simple-item-card.css',
  imports: [MatIcon, PosInteractiveCardDirective],
})
export class SimpleItemCard {
  readonly config = input<SimpleItemCardConfig>({
    title: 'Untitled',
    subtitle: 'Undefined',
    hexColor: '',
    badgeLabel: 'Undefined',
    iconName: 'bolt',
    status: 'mute',
  });

  protected readonly resolvedAccent = computed(
    () => this.config().hexColor || 'var(--pos-sys-kaya)',
  );

  protected readonly borderColor = computed(() => {
    const hex = this.config().hexColor;
    return hex ? StringUtil.hexToRgba(hex, 0.6) : 'var(--pos-sys-kaya-border)';
  });

  protected readonly meshAlpha = computed(() => {
    const hex = this.config().hexColor;
    return hex
      ? StringUtil.hexToRgba(hex, 0.26)
      : 'var(--pos-sys-kaya-container)';
  });

  protected readonly meshFaint = computed(() => {
    const hex = this.config().hexColor;
    return hex
      ? StringUtil.hexToRgba(hex, 0.08)
      : 'var(--pos-sys-kaya-container)';
  });

  protected readonly meshBg = computed(() => {
    const hex = this.config().hexColor;
    return hex
      ? StringUtil.hexToRgba(hex, 0.07)
      : 'var(--pos-sys-surface-container-low)';
  });

  protected readonly scrimBackground = computed(() => {
    const { hexColor, imageUrl } = this.config();
    const tint = hexColor
      ? StringUtil.hexToRgba(hexColor, imageUrl ? 0.35 : 0.38)
      : 'var(--pos-sys-kaya-container)';
    const base = imageUrl
      ? 'color-mix(in srgb, var(--pos-sys-surface-container-lowest) 85%, transparent)'
      : 'var(--pos-sys-surface-container)';
    return `linear-gradient(135deg, ${base} 0%, ${tint} 100%)`;
  });

  protected readonly statusTone = computed<PosTone | null>(() => {
    switch (this.config().status) {
      case 'success':
        return 'yasha';
      case 'info':
        return 'kaya';
      case 'danger':
        return 'dagon';
      case 'warn':
        return 'radiance';
      default:
        return null;
    }
  });
}
