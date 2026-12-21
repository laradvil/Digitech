import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(process.cwd());
const i18nDir = resolve(root, 'apps/console/public/i18n/shell');

function flatten(
  value: unknown,
  prefix = '',
  out: string[] = [],
): string[] {
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, out);
    }
  } else {
    out.push(prefix);
  }
  return out;
}

function getValue(source: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>(
    (acc, key) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[key] : undefined),
    source,
  );
}

function readJson(name: string): unknown {
  return JSON.parse(readFileSync(resolve(i18nDir, name), 'utf8'));
}

function stripTemplate(template: string): string {
  return template
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/\{\{[^}]*\}\}/g, ' ')
    .replace(/\bt\([^)]*\)/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

describe('F4 i18n completeness', () => {
  it('has identical en/id key sets with no empty values', () => {
    const en = flatten(readJson('en.json'));
    const id = flatten(readJson('id.json'));

    expect(new Set(id)).toEqual(new Set(en));

    for (const key of en) {
      const value = getValue(readJson('en.json'), key);
      expect(typeof value === 'string' ? value.trim() : '').not.toBe('');
    }
  });

  it('has no hard-coded user-facing sentences in the fixed pages', () => {
    const templates = [
      'libs/console/feature/auth/src/lib/sign-in/sign-in.page.html',
      'libs/console/feature/auth/src/lib/password-reset/password-reset.page.html',
      'libs/console/feature/auth/src/lib/password-reset/change-password.page.html',
      'libs/console/feature/auth/src/lib/password-reset/admin-password-reset.page.html',
    ].map((path) => readFileSync(resolve(root, path), 'utf8'));

    for (const template of templates) {
      expect(stripTemplate(template).match(/\b[a-zA-Z]{2,}(?:\s+[a-zA-Z]{2,}){2,}/)).toBeNull();
    }
  });
});