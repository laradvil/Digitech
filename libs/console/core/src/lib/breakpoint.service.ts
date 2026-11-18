import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { inject, Service } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

@Service()
export class BreakpointService {
  readonly breakpoints = inject(BreakpointObserver);

  readonly sm = toSignal(
    this.breakpoints
      .observe([
        Breakpoints.Small,
        Breakpoints.Medium,
        Breakpoints.Large,
        Breakpoints.XLarge,
      ])
      .pipe(map((x) => x.matches)),
  );

  readonly md = toSignal(
    this.breakpoints
      .observe([Breakpoints.Medium, Breakpoints.Large, Breakpoints.XLarge])
      .pipe(map((x) => x.matches)),
  );

  readonly lg = toSignal(
    this.breakpoints
      .observe([Breakpoints.Large, Breakpoints.XLarge])
      .pipe(map((x) => x.matches)),
  );

  readonly xl = toSignal(
    this.breakpoints.observe([Breakpoints.XLarge]).pipe(map((x) => x.matches)),
  );
}
