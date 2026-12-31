// Exclude e2e tests from default vitest run, but allow them to run via separate script
export default {
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['tests/**/*.test.js'],
    // M-6 FIX: Remove tests/e2e/** from exclude so e2e tests can run
    exclude: ['node_modules', 'tests/mocks/**'],
    setupFiles: ['./tests/setup.js'],
    mockReset: true,
    clearMocks: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: ['node_modules/', 'tests/', 'scripts/', 'server.js', 'sw.js', '**/*.html'],
    },
    testTimeout: 5000,
    restoreMocks: true,
  },
};
