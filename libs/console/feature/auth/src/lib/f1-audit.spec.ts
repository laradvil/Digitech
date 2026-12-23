import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// The verification matrix runs Vitest from the workspace root.
const root = resolve(process.cwd());

const IMPORT_PATHS = [
  'libs/console/feature',
  'libs/console/shell',
  'libs/console/data-access',
  'apps/console',
];

const PHASE00_PATHS = [
  'libs/console/feature/auth',
  'libs/console/shell',
  'libs/console/data-access',
];

// Storage-touching Phase 00 source files: the opaque session id lookup key
// (store) and non-sensitive stale-attempt/email drafts (screens). None are
// guards and none decide auth/access from storage.
const STORAGE_SOURCE_ALLOWLIST = new Set([
  'libs/console/data-access/src/lib/stores/auth-session.store.ts',
  // Defines the single-use dev quick-login handoff key (comment mentions
  // sessionStorage); never read by a guard or an access decision.
  'libs/console/data-access/src/lib/build-specifics/dev-testing-panel.ts',
  'libs/console/feature/auth/src/lib/admin-mfa/admin-mfa-pending.page.ts',
  'libs/console/feature/auth/src/lib/bootstrap/bootstrap.page.ts',
  'libs/console/feature/auth/src/lib/password-reset/change-password.page.ts',
  'libs/console/feature/auth/src/lib/sign-in/sign-in.page.ts',
  'libs/console/feature/auth/src/lib/password-reset/password-reset.page.ts',
]);

const FIREBASE_IMPORT =
  /(?:from\s+['"](?:firebase|@angular\/fire)[^'"]*['"]|require\(\s*['"](?:firebase|@angular\/fire)[^'"]*['"]\s*\))/;
const STORAGE_ACCESS = /\b(?:sessionStorage|localStorage)\b/;
const GUARD_FILE = /(?:^|[\\/])(?:.*-guard|sign-in-entry\.guard)\.ts$/;

function walk(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    if (entry.isFile() && /\.(?:ts|html)$/.test(entry.name)) return [full];
    return [];
  });
}

function toRepoPath(file: string): string {
  return resolve(file).slice(root.length + 1);
}

function scan(paths: string[], predicate: (content: string) => boolean) {
  const hits: string[] = [];
  for (const path of paths) {
    for (const file of walk(join(root, path))) {
      if (predicate(readFileSync(file, 'utf8'))) hits.push(toRepoPath(file));
    }
  }
  return hits;
}

describe('F1 import boundary', () => {
  it('has no Firebase SDK imports in feature/shell/data-access/app sources', () => {
    expect(scan(IMPORT_PATHS, (content) => FIREBASE_IMPORT.test(content))).toEqual(
      [],
    );
  });
});

describe('F1 storage inventory', () => {
  it('uses no localStorage in the Phase 00 auth/shell/data-access source files', () => {
    expect(
      scan(PHASE00_PATHS, (content) => /\blocalStorage\b/.test(content)).filter(
        (file) => !/\.spec\.ts$/.test(file),
      ),
    ).toEqual([]);
  });

  it('limits sessionStorage usage to known non-granting files and never in guards', () => {
    const touching: string[] = [];
    const guardHits: string[] = [];
    for (const path of PHASE00_PATHS) {
      for (const file of walk(join(root, path))) {
        if (/\.spec\.ts$/.test(file)) continue;
        if (!STORAGE_ACCESS.test(readFileSync(file, 'utf8'))) continue;
        const repoPath = toRepoPath(file);
        touching.push(repoPath);
        if (GUARD_FILE.test(repoPath)) guardHits.push(repoPath);
      }
    }

    expect(guardHits).toEqual([]);
    expect(
      touching.filter((file) => !STORAGE_SOURCE_ALLOWLIST.has(file)),
    ).toEqual([]);
  });
});