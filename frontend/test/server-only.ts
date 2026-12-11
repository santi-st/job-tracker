// Stand-in for the `server-only` package in tests. The real one throws when imported
// outside a React Server environment, which is exactly what Vitest (jsdom) is.
export {};
