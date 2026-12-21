import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(process.cwd());
const authDir = resolve(root, 'libs/console/feature/auth/src/lib');

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return entry.isFile() && entry.name.endsWith('.html') ? [full] : [];
  });
}

describe('F4 responsive/density', () => {
  it('uses the mobile-first pattern and no fixed heights in auth templates', () => {
    const templates = walk(authDir);
    expect(templates.length).toBeGreaterThan(0);
    const page =
      /sign-in\.page|password-reset\.page|change-password\.page|admin-password-reset\.page|activation\.page|bootstrap\.page|admin-mfa-pending\.page/;
    for (const template of templates) {
      const html = readFileSync(template, 'utf8');
      expect(html).not.toMatch(/\bheight:\s*\d/);
      expect(html).not.toMatch(/min-h-\[\s*\d/);
      if (page.test(template)) {
        expect(html).toContain('min-h-dvh');
        expect(html).toContain('max-w-md');
      }
    }
  });

  it('applies density globally via data-density and the Material compact token', () => {
    const m3 = readFileSync(resolve(root, 'apps/console/src/m3.scss'), 'utf8');
    const index = readFileSync(resolve(root, 'apps/console/src/index.html'), 'utf8');
    expect(m3).toContain("html[data-density='compact']");
    expect(index).toContain('data-density="loose"');
    expect(index).toContain('data-density');
  });
});