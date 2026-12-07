import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { User } from '@lib/shared-domain';
import { describe, expect, it } from 'vitest';

import { PosAccessForDirective } from './pos-access-for.directive';
import { RoleAccessService } from './role-access.service';
import { AuthRepo } from './repos/auth.repo';

@Component({
  standalone: true,
  imports: [PosAccessForDirective],
  template: `
    <span *posAccessFor="'orders.read'" data-read>Read</span>
    <span *posAccessFor="'orders.write'" data-write>Write</span>
  `,
})
class AccessDirectiveHost {}

describe('PosAccessForDirective', () => {
  it('reacts to role changes using read and write capabilities', async () => {
    const currentUser = signal<User | null>({
      id: 'u-owner',
      handle: 'owner',
      displayName: 'Owner',
      email: 'owner@posisu.local',
      role: 'OWNER',
      status: 'ACTIVE',
      workspaceId: 'ws-default',
      avatarUrl: null,
      bio: null,
      createdAt: '2026-01-01T00:00:00Z',
    });
    TestBed.configureTestingModule({
      imports: [AccessDirectiveHost],
      providers: [
        { provide: AuthRepo, useValue: { currentUser } },
        RoleAccessService,
      ],
    });

    const fixture = TestBed.createComponent(AccessDirectiveHost);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-read]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-write]')).toBeNull();

    const owner = currentUser();
    if (!owner) throw new Error('Owner test session must be signed in.');
    currentUser.set({
      ...owner,
      id: 'u-cashier',
      handle: 'cashier',
      role: 'CASHIER',
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-read]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-write]')).not.toBeNull();
  });
});
