import { Pipe, PipeTransform } from '@angular/core';
import { StringUtil } from '@lib/shared-utils';

@Pipe({
  standalone: true,
  name: 'hexToRgba',
})
export class HexToRgbaPipe implements PipeTransform {
  transform(hex: string, alpha: number): string {
    return StringUtil.hexToRgba(hex, alpha);
  }
}
