/** @type {import('@jest/types').Config.InitialOptions} */
const config = {
  displayName: 'keystatic',
  testEnvironment: 'jsdom',
  clearMocks: true,
  setupFilesAfterEnv: ['<rootDir>/jest-setup.ts'],
  transform: {
    '^.+\\.[tj]sx?$': ['babel-jest', { rootMode: 'upward' }],
  },
  moduleNameMapper: {
    // y-provider publishes a `require` condition pointing at a nonexistent
    // dist/index.cjs; map to the ESM build so jest can resolve it
    '^y-provider$':
      '<rootDir>/../../node_modules/.pnpm/y-provider@0.10.0-canary.9_yjs@13.6.11/node_modules/y-provider/dist/index.js',
  },
  extensionsToTreatAsEsm: ['.ts', '.tsx'],
};

export default config;
