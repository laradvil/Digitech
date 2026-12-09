import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { Router } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { AuthRepo } from '@lib/console-data-access';
import { PosCyberSurfaceDirective } from '@lib/shared-ui-common';

@Component({
  selector: 'pos-console-no-accessible-destination',
  templateUrl: './no-accessible-destination.html',
  providers: [provideTranslocoScope('shell')],
  imports: [
    MatButtonModule,
    MatIcon,
    PosCyberSurfaceDirective,
    TranslocoDirective,
  ],
})
export class NoAccessibleDestination {
  private readonly auth = inject(AuthRepo);
  private readonly router = inject(Router);

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigateByUrl('/signin');
  }
}
