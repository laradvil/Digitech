// Test-only shim for `@console/data-access`.
//
// The users spec imports the documented composition-root switch
// `provideConsoleData({ mode: 'mock', ... })` from `@console/data-access`.
// That provider is implemented in `@console/data-access-mock`; re-exporting
// it from the provider-neutral `@console/data-access` barrel would violate
// the Nx module boundaries (`type:data-access` must not depend on
// `type:mock`). In tests only, re-export the real contracts plus the mock
// switch. App code keeps using `@console/data-access-mock` via the shell.
export * from '../libs/console/data-access/src/index';
export { provideConsoleData } from '../libs/console/data-access-mock/src/lib/mock-data.config';
