/**
 * `server-only` throws by design when it is imported outside a React Server
 * Component. Vitest runs in plain Node, so importing a query module would trip that
 * guard before a single assertion ran.
 *
 * Aliasing it to this empty module in vitest.config.ts says explicitly: these tests
 * ARE the server. It does not weaken the guard for the application build, where the
 * real package still refuses to be pulled into a client bundle.
 */
export {};
