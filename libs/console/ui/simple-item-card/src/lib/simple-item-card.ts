import {
  Component,
  computed,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { HexToRgbaPipe } from '@lib/console-core';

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
  imports: [HexToRgbaPipe, MatIcon],
  providers: [HexToRgbaPipe],
  encapsulation: ViewEncapsulation.None,
})
export class SimpleItemCard {
  readonly hexToRgba = inject(HexToRgbaPipe);
  readonly config = input<SimpleItemCardConfig>({
    title: 'Untitled',
    subtitle: 'Undefined',
    hexColor: '#00F0FF',
    badgeLabel: 'Undefined',
    iconName: 'bolt',
    status: 'mute',
  });

  readonly scrimBackground = computed(() => {
    const config = this.config();
    return config.imageUrl
      ? `linear-gradient(135deg, rgba(10, 12, 20, 0.85) 0%, ${this.hexToRgba.transform(config.hexColor, 0.35)} 100%)`
      : `linear-gradient(135deg, #101320 0%, ${this.hexToRgba.transform(config.hexColor, 0.38)} 100%)`;
  });
}
