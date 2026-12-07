import { computed, inject, Service } from '@angular/core';
import type { ConsoleCapability } from '@lib/console-domain';
import { hasCapability } from '@lib/console-domain';
import type { UserRole } from '@lib/shared-domain';

import { AuthRepo } from './repos/auth.repo';

@Service({ autoProvided: false })
export class RoleAccessService {
  private readonly auth = inject(AuthRepo);

  readonly role = computed<UserRole | null>(
    () => this.auth.currentUser()?.role ?? null,
  );

  can(capability: ConsoleCapability): boolean {
    return hasCapability(this.role(), capability);
  }
}
