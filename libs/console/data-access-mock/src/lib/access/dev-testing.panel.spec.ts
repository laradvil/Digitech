import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import {
  DEV_QUICK_LOGIN_STORAGE_KEY,
  DEV_TESTING_PANEL_REGISTRATION,
  Phase00AuthRepo,
} from '@console/data-access';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { provideConsoleDataAccessMock } from '../mock-data.config';
import { MockPhase00AuthRepo } from '../repos/mock-phase00-auth.repo';
import { DevTestingPanel } from './dev-testing.panel';

interface TestedPanel {
  enabled(): boolean;
  online(): boolean;
  accounts: readonly {
    email: string;
    password: string;
    labelKey: string;
    totpHint?: string;
  }[];
  setOnline(online: boolean): void;
  quickLogin(account: TestedPanel['accounts'][number] | null): void;
}

function setup(
  repoOverride?: unknown,
): { panel: TestedPanel; repo: MockPhase00AuthRepo; navigateByUrl: ReturnType<typeof vi.fn> } {
  const navigateByUrl = vi.fn(() => Promise.resolve(true));
  TestBed.configureTestingModule({
    providers: [
      ...(repoOverride === undefined
        ? [provideConsoleDataAccessMock({ latencyMs: 0 })]
        : [{ provide: Phase00AuthRepo, useValue: repoOverride }]),
      { provide: Router, useValue: { navigateByUrl } },
    ],
  });
  const repo = TestBed.inject(Phase00AuthRepo) as MockPhase00AuthRepo;
  const panel = TestBed.runInInjectionContext(
    () => new DevTestingPanel(),
  ) as unknown as TestedPanel;
  return { panel, repo, navigateByUrl };
}

describe('DevTestingPanel', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  it('self-gates: rendered only when the mock Phase 00 repo is active', () => {
    expect(setup().panel.enabled()).toBe(true);
    TestBed.resetTestingModule();
    expect(setup({}).panel.enabled()).toBe(false);
  });

  it('registers the panel loader only through the mock data providers', async () => {
    setup();
    const registration = TestBed.inject(DEV_TESTING_PANEL_REGISTRATION);
    expect(registration.enabled).toBe(true);
    await expect(registration.load()).resolves.toBe(DevTestingPanel);
  });

  it('wires the online toggle to MockPhase00AuthRepo.setOnline only', () => {
    const { panel, repo } = setup();
    expect(panel.online()).toBe(true);

    panel.setOnline(false);
    expect(repo.isOnline).toBe(false);
    expect(panel.online()).toBe(false);

    panel.setOnline(true);
    expect(repo.isOnline).toBe(true);
    expect(panel.online()).toBe(true);
  });

  it('does nothing when the repo is not the mock', () => {
    const { panel } = setup({ isOnline: true, setOnline: vi.fn() });
    expect(panel.enabled()).toBe(false);
    panel.setOnline(false);
    expect(panel.online()).toBe(true);
  });

  it('lists all nine seeded accounts with role labels and admin TOTP hints', () => {
    const { panel } = setup();
    expect(panel.accounts).toHaveLength(9);
    expect(new Set(panel.accounts.map((account) => account.email)).size).toBe(9);
    for (const account of panel.accounts) {
      expect(account.labelKey).toMatch(/^shell\.devTesting\.account/);
      expect(account.password.length).toBeGreaterThan(0);
    }
    const admins = panel.accounts.filter(
      (account) => account.email.includes('admin@') || account.email.includes('admin-unenrolled@'),
    );
    expect(admins).toHaveLength(2);
    for (const admin of admins) expect(admin.totpHint).toBe('123456');
    for (const other of panel.accounts.filter((account) => !admins.includes(account))) {
      expect(other.totpHint).toBeUndefined();
    }
  });

  it('writes the single-use handoff and navigates to sign-in on quick login', () => {
    const { panel, navigateByUrl } = setup();
    const owner = panel.accounts.find((account) => account.email === 'owner@phase00.example.test');
    if (!owner) throw new Error('owner fixture missing');

    panel.quickLogin(owner);

    expect(navigateByUrl).toHaveBeenCalledWith(
      '/auth/sign-in',
      expect.objectContaining({ onSameUrlNavigation: 'reload' }),
    );
    const raw = sessionStorage.getItem(DEV_QUICK_LOGIN_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw as string)).toEqual({
      email: owner.email,
      password: owner.password,
    });
  });
});
