import {
  Component,
  input,
  model,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatFormFieldModule, MatSuffix } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';

@Component({
  selector: 'pos-console-ui-simple-search',
  styleUrl: './simple-search.css',
  templateUrl: './simple-search.html',
  encapsulation: ViewEncapsulation.None,
  imports: [MatFormFieldModule, MatIcon, MatIconButton, MatInput, MatSuffix],
})
export class SimpleSearch {
  readonly searchQuery = model<string>('');
  readonly clear = output<void>();
  readonly placeholder = input<string>('Search...');
  readonly iconName = input<string>('search');
}
