import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { TestBed } from '@angular/core/testing';
import {
  Phase00AuthRepo,
  RepoError,
} from '@console/data-access';
import { beforeEach, describe, expect, it } from 'vitest';

import { FIREBASE_WEB_CONFIG } from './firebase-config';
import {
  FirebasePhase00AuthRepo,
  provideConsoleDataAccessFirebase,
} from './firebase-phase00-auth.repo';

const root = resolve(process.cwd());

const NOW = '2026-12-20T00:00:00.000Z';

function setup(): FirebasePhase00AuthRepo {
  TestBed.configureTestingModule({
    // Empty web config: the adapter must fail safe, never throw at startup.
    providers: provideConsoleDataAccessFirebase({}),
  });
  return TestBed.inject(Phase00AuthRepo) as FirebasePhase00AuthRepo;
}

describe('FirebasePhase00AuthRepo (unconfigured)', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
  });

  it('fails safe with SERVICE_UNAVAILABLE on sign-in without a web config', async () => {
    const repo = setup();
    const result = await repo.signIn({
      email: 'owner@phase00.example.test',
      password: 'owner-password',
    });
    expect(result).toEqual({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
  });

  it('fails safe with SERVICE_UNAVAILABLE on session operations', async () => {
    const repo = setup();
    const read = await repo.readSession({ sessionId: 'session-1' });
    expect(read).toEqual({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
    const signOut = await repo.signOut({
      sessionId: 'session-1',
      idempotencyKey: 'key-1',
    });
    expect(signOut).toEqual({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
  });

  it('validates operation input before touching the boundary', async () => {
    const repo = setup();
    await expect(
      repo.lockSession({ sessionId: '', idempotencyKey: '' }),
    ).rejects.toBeInstanceOf(RepoError);
  });

  it('keeps the config token injectable', () => {
    setup();
    expect(TestBed.inject(FIREBASE_WEB_CONFIG)).toEqual({});
  });
});

describe('Firebase SDK confinement', () => {
  const scanned = [
    'libs/console/feature',
    'libs/console/shell',
    'libs/console/data-access',
    'libs/console/domain',
    'apps/console',
  ];
  const FIREBASE_IMPORT =
    /(?:from\s+['"](?:firebase|@angular\/fire)[^'"]*['"]|require\(\s*['"](?:firebase|@angular\/fire)[^'"]*['"]\s*\))/;

  function walk(dir: string): string[] {
    const entries = readdirSync(dir, { withFileTypes: true });
    return entries.flatMap((entry) => {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) return walk(full);
      if (entry.isFile() && /\.(?:ts|html)$/.test(entry.name)) {
        if (/\.spec\.ts$/.test(entry.name)) return [];
        return [full];
      }
      return [];
    });
  }

  it('imports Firebase only inside the production adapter lib', () => {
    const hits: string[] = [];
    for (const path of scanned) {
      for (const file of walk(join(root, path))) {
        if (FIREBASE_IMPORT.test(readFileSync(file, 'utf8'))) {
          hits.push(resolve(file).slice(root.length + 1));
        }
      }
    }
    expect(hits).toEqual([]);
  });
});
