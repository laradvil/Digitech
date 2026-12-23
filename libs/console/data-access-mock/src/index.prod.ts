/**
 * Production replacement for the `@console/data-access-mock` barrel
 * (swapped in by the `@app/console` production `fileReplacements`).
 *
 * Only `shell.config.ts` consumes this barrel, and only for
 * `provideConsoleDataAccessMock`. Exporting just the prod stub keeps
 * the entire dev mock layer - repositories, seeds/credentials and the
 * dev testing panel - out of the production module graph.
 */
export { provideConsoleDataAccessMock } from './lib/mock-data.config.prod';
export type { ConsoleDataConfig } from './lib/mock-data.config.prod';
