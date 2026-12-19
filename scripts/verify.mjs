#!/usr/bin/env node
// Verification matrix for Reviewer rounds.
//
// Defaults to the auth/data-access matrix used in review:
//   typecheck + lint for the feature/data-access/data-access-mock libs,
//   build for those libs plus the console app,
//   and the matching Vitest suites.
//
// Usage:
//   pnpm verify
//   pnpm verify --projects @console/feature-auth,@console/data-access
//   pnpm verify --tests libs/console/feature/auth
//   pnpm verify --full
//   pnpm verify --no-build
import { spawnSync } from 'node:child_process';

const DEFAULT_PROJECTS = [
  '@console/feature-auth',
  '@console/data-access',
  '@console/data-access-mock',
];
const DEFAULT_TESTS = [
  'libs/console/data-access-mock',
  'libs/console/data-access',
  'libs/console/feature/auth',
];
const APP_BUILD_PROJECT = '@app/console';

const args = process.argv.slice(2);
const opts = {
  projects: DEFAULT_PROJECTS,
  tests: DEFAULT_TESTS,
  buildApp: true,
  full: false,
  skipBuild: false,
};

const help = `Verification matrix

Usage:
  pnpm verify [options]

Options:
  --projects a,b,c   Projects for typecheck/lint/build
                     (default: ${DEFAULT_PROJECTS.join(',')})
  --tests a,b,c      Vitest project/paths to run
                     (default: ${DEFAULT_TESTS.join(',')})
  --full             All Nx projects/targets and the full Vitest suite
  --no-build         Skip the build step
  -h, --help         Show this help

Environment:
  Uses the local pnpm-executable nx/vitest (no new installs).
`;

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  const next = () => args[i + 1];
  if (arg === '--projects') opts.projects = next().split(',').map((s) => s.trim()).filter(Boolean);
  else if (arg === '--tests') opts.tests = next().split(',').map((s) => s.trim()).filter(Boolean);
  else if (arg === '--no-build') opts.skipBuild = true;
  else if (arg === '--full') {
    opts.full = true;
    opts.projects = null;
    opts.tests = null;
  } else if (arg === '-h' || arg === '--help') {
    console.log(help);
    process.exit(0);
  } else {
    console.error(`Unknown argument: ${arg}\n\n${help}`);
    process.exit(2);
  }
}

const run = (label, cmd, cmdArgs) => {
  console.log(`\n▶ ${label}`);
  console.log(`  ${cmd} ${cmdArgs.join(' ')}`);
  const result = spawnSync(cmd, cmdArgs, { stdio: 'inherit' });
  if (result.error) {
    console.error(`  ✖ ${label}: ${result.error.message}`);
    return false;
  }
  if (result.status !== 0) {
    console.error(`  ✖ ${label} exited ${result.status}`);
    return false;
  }
  console.log(`  ✔ ${label}`);
  return true;
};

const nxArgs = (target) => {
  const args = ['exec', 'nx', 'run-many', '-t', target];
  if (opts.full) args.push('--all');
  else if (opts.projects) args.push(`--projects=${opts.projects.join(',')}`);
  return args;
};

const results = [];
const check = (label, cmd, cmdArgs) => {
  const ok = run(label, cmd, cmdArgs);
  results.push({ label, ok });
  return ok;
};

const summary = () => {
  const failed = results.filter((r) => !r.ok);
  console.log('\n=== Summary ===');
  if (failed.length > 0) {
    console.error(`${failed.length} step(s) failed:`);
    failed.forEach(({ label }) => console.error(`  - ${label}`));
    process.exit(1);
  }
  console.log(`All ${results.length} step(s) passed.`);
};

// Fast signals first; skip the slow build/tests if they fail.
const typecheckOk = check('typecheck', 'pnpm', nxArgs('typecheck'));
const lintOk = check('lint', 'pnpm', nxArgs('lint'));
if (!typecheckOk || !lintOk) {
  summary();
}

const buildProjects = opts.full ? null : [...opts.projects, APP_BUILD_PROJECT];
if (!opts.skipBuild) {
  const buildArgs = ['exec', 'nx', 'run-many', '-t', 'build'];
  if (opts.full) buildArgs.push('--all');
  else if (buildProjects) buildArgs.push(`--projects=${buildProjects.join(',')}`);
  check('build', 'pnpm', buildArgs);
}

const testArgs = opts.full
  ? ['exec', 'vitest', 'run']
  : ['exec', 'vitest', 'run', ...opts.tests];
check('tests', 'pnpm', testArgs);

summary();